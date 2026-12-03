import { STYLES } from "./styles";

const TAG_NAME = "expandable-text";
const MORE_ATTRIBUTE = "more-text";
const LESS_ATTRIBUTE = "less-text";
const ALIGN_ATTRIBUTE = "collapse-align";
const ANIMATABLE_ATTRIBUTE = "animatable";
const DURATION_ATTRIBUTE = "duration";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const CLASS_EXPANDED = "is-expanded";
const CLASS_ANIMATED = "is-animated";
const CLASS_RIGHT = "is-right";

/** 不支持 `lh` 单位时，用实测行高（px）覆盖 `.box` 的 `--excerpt-line`。 */
const LINE_VARIABLE = "--excerpt-line";
/** 行高为 `normal` 时按字号估算的倍数。 */
const NORMAL_LINE_RATIO = 1.2;

/** 内部结构：展开按钮、正文、收起按钮；标签之间不留空白，避免多出文本节点影响行内布局。 */
const TEMPLATE = [
  '<div class="box">',
  '<span class="more" part="more"><slot name="more"></slot></span>',
  '<span class="text"><slot></slot></span>',
  '<span class="less" part="less"><slot name="less"></slot></span>',
  "</div>",
].join("");

/** 全局可配置项，可用 `ExpandableText.configure()` 修改，同名属性可在实例上覆盖。 */
export interface IExpandableOptions {
  /** 折叠态末行的展开文案。 */
  more: string;
  /** 展开态的收起文案。 */
  less: string;
  /** 展开 / 收起是否带高度过渡动画，系统开启“减少动态效果”时始终关闭。 */
  animatable: boolean;
  /** 过渡动画时长（毫秒）。 */
  duration: number;
  /** 过渡动画缓动函数，任意 CSS easing。 */
  easing: string;
}

/** shadow 内部用到的节点。 */
interface IParts {
  box: HTMLElement;
  more: HTMLElement;
  less: HTMLElement;
  moreSlot: HTMLSlotElement;
  lessSlot: HTMLSlotElement;
}

/** 内部样式表，所有实例共享；不支持 Constructable Stylesheets 时不使用。 */
let sheet: CSSStyleSheet | undefined;

/**
 * 把组件样式装进 shadow root。
 * @param root 目标 shadow root。
 */
const applyStyles = (root: ShadowRoot): void => {
  if ("adoptedStyleSheets" in root && typeof CSSStyleSheet.prototype.replaceSync === "function") {
    sheet ??= new CSSStyleSheet();
    if (!sheet.cssRules.length) sheet.replaceSync(STYLES);
    root.adoptedStyleSheets = [sheet];
    return;
  }
  const style = root.ownerDocument.createElement("style");
  style.textContent = STYLES;
  root.append(style);
};

/** 当前浏览器能否用纯 CSS 在具体长度与 max-content 之间过渡（`interpolate-size`）。 */
const supportsInterpolateSize = (): boolean => typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("interpolate-size", "allow-keywords");

/** 当前浏览器是否支持 `lh` 单位；不支持时折叠高度改由 JS 实测行高。 */
const supportsLh = (): boolean => typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("height", "1lh");

/**
 * 多行正文展开 / 收起组件，内部结构放在 open Shadow DOM 中，样式已内置，状态由类名驱动。
 * 正文通过默认插槽传入，展开 / 收起文案可用 `more` / `less` 具名插槽或 `more-text` / `less-text` 属性替换；
 * 内部按钮暴露 `::part(more)` 与 `::part(less)`。
 * @example
 * ```html
 * <expandable-text style="--excerpt-lines: 2" more-text="...展开" less-text="收起" animatable>长文本</expandable-text>
 * ```
 */
export class ExpandableText extends HTMLElement {
  /** 变化后需要重新解析配置的实例属性。 */
  static observedAttributes = [MORE_ATTRIBUTE, LESS_ATTRIBUTE, ALIGN_ATTRIBUTE, ANIMATABLE_ATTRIBUTE, DURATION_ATTRIBUTE];

  /** 未被实例覆盖时使用的全局配置。 */
  private static _options: IExpandableOptions = {
    more: "...Read more",
    less: "Show less",
    animatable: false,
    duration: 200,
    easing: "ease",
  };

  /** 已连接到文档的实例，用于全局配置变化后刷新。 */
  private static _instances = new Set<ExpandableText>();

  /** shadow 内部节点，首次连接时创建。 */
  private _parts?: IParts;

  /** 当前是否展开。 */
  private _expanded = false;

  /** 兜底动画用：由 ResizeObserver 持续缓存的 box 高度，避免点击时强制布局取起点。 */
  private _height = 0;

  /** 兜底动画用的尺寸观察者。 */
  private _observer?: ResizeObserver;

  /** 兜底动画实例，新一轮切换前先取消。 */
  private _animation?: Animation;

  /**
   * 更新全局配置，未传的字段继续使用原值，并刷新页面上已有实例。
   * @param options 要修改的配置项。
   * @example
   * ```ts
   * ExpandableText.configure({ more: "…阅读全文", less: "收起", animatable: true, duration: 300 });
   * ```
   */
  static configure(options: Partial<IExpandableOptions> = {}): void {
    this._options = { ...this._options, ...options };
    this._instances.forEach((element) => element._sync());
  }

  /** 当前是否展开；赋值等同于点击展开 / 收起（同样遵循动画配置）。 */
  get expanded(): boolean {
    return this._expanded;
  }

  set expanded(value: boolean) {
    this._setExpanded(value);
  }

  /** 首次连接时创建结构，每次连接都登记实例并解析配置。 */
  connectedCallback(): void {
    const line = this._measureLine(); // 先读后写，避免读取时强制刷新刚写入的样式
    if (!this._parts) this._render();
    ExpandableText._instances.add(this);
    this._sync(line);
  }

  /** 断开时移除登记并停止观察，避免全局持有已卸载实例。 */
  disconnectedCallback(): void {
    ExpandableText._instances.delete(this);
    this._observe(false);
  }

  /** 属性变化后重新解析配置。 */
  attributeChangedCallback(): void {
    this._sync();
  }

  /** 在 open Shadow DOM 中创建结构并绑定点击。 */
  private _render(): void {
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    applyStyles(root);
    root.innerHTML = TEMPLATE;

    const query = (selector: string): HTMLElement => root.querySelector<HTMLElement>(selector)!;
    const parts: IParts = {
      box: query(".box"),
      more: query(".more"),
      less: query(".less"),
      moreSlot: root.querySelector<HTMLSlotElement>('slot[name="more"]')!,
      lessSlot: root.querySelector<HTMLSlotElement>('slot[name="less"]')!,
    };
    parts.more.addEventListener("click", () => this._setExpanded(true));
    parts.less.addEventListener("click", () => this._setExpanded(false));
    this._parts = parts;
  }

  /**
   * 不支持 `lh` 时实测一行的高度（px）；支持 `lh` 或读不到有效值时返回 undefined。
   * 行高为 `normal` 时按字号估算，其余情况取浏览器解析出的 px 值。
   */
  private _measureLine(): number | undefined {
    if (supportsLh() || typeof getComputedStyle !== "function") return undefined;
    const style = getComputedStyle(this);
    const lineHeight = parseFloat(style.lineHeight);
    const line = style.lineHeight === "normal" ? parseFloat(style.fontSize) * NORMAL_LINE_RATIO : lineHeight;
    return line > 0 ? line : undefined;
  }

  /**
   * 把属性与全局配置解析成类名、CSS 变量和文案；优先级为实例属性 > 全局配置。
   * @param line 不支持 `lh` 时的实测行高（px），默认现场测量。
   */
  private _sync(line: number | undefined = this._measureLine()): void {
    const parts = this._parts;
    if (!parts) return;

    const options = ExpandableText._options;
    parts.moreSlot.textContent = this.getAttribute(MORE_ATTRIBUTE) ?? options.more;
    parts.lessSlot.textContent = this.getAttribute(LESS_ATTRIBUTE) ?? options.less;

    const animated = this._isAnimatable();
    const useCss = animated && supportsInterpolateSize();
    parts.box.classList.toggle(CLASS_EXPANDED, this._expanded);
    parts.box.classList.toggle(CLASS_ANIMATED, useCss);
    parts.less.classList.toggle(CLASS_RIGHT, this.getAttribute(ALIGN_ATTRIBUTE) === "right");
    parts.more.hidden = this._expanded;
    parts.less.hidden = !this._expanded;
    if (useCss) {
      parts.box.style.setProperty("--excerpt-duration", `${this._duration()}ms`);
      parts.box.style.setProperty("--excerpt-easing", options.easing);
    }
    if (line === undefined) parts.box.style.removeProperty(LINE_VARIABLE);
    else parts.box.style.setProperty(LINE_VARIABLE, `${line}px`);
    this._observe(animated && !useCss);
  }

  /** 本实例是否启用动画：实例属性（`animatable="false"` 关闭）优先于全局配置，且尊重“减少动态效果”。 */
  private _isAnimatable(): boolean {
    if (globalThis.matchMedia?.(REDUCED_MOTION_QUERY).matches) return false;
    const attribute = this.getAttribute(ANIMATABLE_ATTRIBUTE);
    return attribute === null ? ExpandableText._options.animatable : attribute !== "false";
  }

  /** 动画时长（毫秒）：实例属性优先，非法值回退全局。 */
  private _duration(): number {
    const own = Number(this.getAttribute(DURATION_ATTRIBUTE));
    return own > 0 ? own : ExpandableText._options.duration;
  }

  /**
   * 切换展开状态。支持 `interpolate-size` 时只改类名，由 CSS 过渡；否则走 Web Animations 兜底。
   * @param next 目标状态。
   */
  private _setExpanded(next: boolean): void {
    const parts = this._parts;
    if (next === this._expanded) return;
    if (!parts) {
      this._expanded = next;
      return;
    }

    const fallback = this._isAnimatable() && !supportsInterpolateSize();
    const from = fallback ? this._height || parts.box.getBoundingClientRect().height : 0;
    this._expanded = next;
    this._sync();
    if (fallback) this._animateHeight(parts.box, from);
  }

  /**
   * 兜底动画：在切换前后的高度之间过渡。
   * @param box 动画目标。
   * @param from 切换前的高度（px）。
   */
  private _animateHeight(box: HTMLElement, from: number): void {
    if (typeof box.animate !== "function") return;
    this._animation?.cancel();
    const to = box.getBoundingClientRect().height;
    if (from === to) return;

    this._animation = box.animate(
      [
        { height: `${from}px`, maxHeight: `${from}px` },
        { height: `${to}px`, maxHeight: `${to}px` },
      ],
      { duration: this._duration(), easing: ExpandableText._options.easing },
    );
  }

  /**
   * 兜底动画才需要缓存高度；开关观察者。
   * @param on 是否观察。
   */
  private _observe(on: boolean): void {
    if (!on) {
      this._observer?.disconnect();
      this._observer = undefined;
      return;
    }
    if (this._observer || !this._parts || typeof ResizeObserver === "undefined") return;
    this._observer = new ResizeObserver((entries) => {
      this._height = entries[entries.length - 1]?.borderBoxSize[0]?.blockSize ?? 0;
    });
    this._observer.observe(this._parts.box);
  }
}

if (typeof customElements !== "undefined" && !customElements.get(TAG_NAME)) {
  customElements.define(TAG_NAME, ExpandableText);
}

declare global {
  interface HTMLElementTagNameMap {
    "expandable-text": ExpandableText;
  }
}
