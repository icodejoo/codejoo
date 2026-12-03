import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExpandableText } from "./index";

const DEFAULTS = { more: "...Read more", less: "Show less", animatable: false, duration: 200, easing: "ease" };

/** 挂载一个组件并返回实例。 */
const mount = (html: string): ExpandableText => {
  document.body.innerHTML = html;
  return document.querySelector("expandable-text")!;
};

/** 取 shadow 内的节点。 */
const part = (el: ExpandableText, selector: string): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>(selector)!;

/** 读取 shadow 内某按钮的文案（插槽默认内容）。 */
const label = (el: ExpandableText, name: "more" | "less"): string | null | undefined => el.shadowRoot!.querySelector(`slot[name="${name}"]`)?.textContent;

/** 模拟浏览器是否支持 interpolate-size。 */
const stubInterpolateSize = (supported: boolean): void => {
  vi.stubGlobal("CSS", { supports: () => supported });
};

/** 模拟浏览器是否支持 lh 单位，其余特性一律视为支持。 */
const stubLh = (supported: boolean): void => {
  vi.stubGlobal("CSS", { supports: (_property: string, value: string) => supported || value !== "1lh" });
};

/** 让 getComputedStyle 返回固定的行高与字号，并返回它的 spy。 */
const stubComputedStyle = (lineHeight: string, fontSize = "16px") => {
  const spy = vi.fn(() => ({ lineHeight, fontSize }));
  vi.stubGlobal("getComputedStyle", spy);
  return spy;
};

describe("expandable-text", () => {
  beforeEach(() => {
    ExpandableText.configure(DEFAULTS);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("structure", () => {
    it("keeps the light DOM text untouched and builds buttons inside an open shadow root", () => {
      const el = mount("<expandable-text>hello <b>world</b></expandable-text>");
      expect(el.innerHTML).toBe("hello <b>world</b>");
      expect(part(el, ".text slot:not([name])")).not.toBeNull();
      expect(part(el, ".more").getAttribute("part")).toBe("more");
      expect(part(el, ".less").getAttribute("part")).toBe("less");
    });

    it("does not rebuild structure on reconnect", () => {
      const el = mount("<expandable-text>x</expandable-text>");
      const box = part(el, ".box");
      el.remove();
      document.body.append(el);
      expect(el.shadowRoot!.querySelectorAll(".box")).toHaveLength(1);
      expect(part(el, ".box")).toBe(box);
    });
  });

  describe("expand / collapse", () => {
    it("toggles classes and button visibility on click", () => {
      const el = mount("<expandable-text>x</expandable-text>");
      const box = part(el, ".box");
      expect(box.classList.contains("is-expanded")).toBe(false);
      expect(part(el, ".more").hidden).toBe(false);
      expect(part(el, ".less").hidden).toBe(true);

      part(el, ".more").click();
      expect(el.expanded).toBe(true);
      expect(box.classList.contains("is-expanded")).toBe(true);
      expect(part(el, ".more").hidden).toBe(true);
      expect(part(el, ".less").hidden).toBe(false);

      part(el, ".less").click();
      expect(el.expanded).toBe(false);
      expect(box.classList.contains("is-expanded")).toBe(false);
    });

    it("supports setting expanded before connect and via property", () => {
      const el = document.createElement("expandable-text");
      el.expanded = true;
      document.body.append(el);
      expect(part(el, ".box").classList.contains("is-expanded")).toBe(true);
      el.expanded = false;
      expect(part(el, ".box").classList.contains("is-expanded")).toBe(false);
    });
  });

  describe("config -> classes", () => {
    it("places the collapse button right after the text unless collapse-align is right", () => {
      const el = mount("<expandable-text>x</expandable-text>");
      expect(part(el, ".less").classList.contains("is-right")).toBe(false);
      el.setAttribute("collapse-align", "right");
      expect(part(el, ".less").classList.contains("is-right")).toBe(true);
      el.setAttribute("collapse-align", "inline");
      expect(part(el, ".less").classList.contains("is-right")).toBe(false);
    });
  });

  describe("labels", () => {
    it("uses default labels and lets attributes override them", () => {
      const el = mount('<expandable-text less-text="收起">x</expandable-text>');
      expect(label(el, "more")).toBe("...Read more");
      expect(label(el, "less")).toBe("收起");
      el.setAttribute("more-text", "...展开");
      expect(label(el, "more")).toBe("...展开");
    });

    it("configure() updates existing instances but not overridden ones", () => {
      const el = mount('<expandable-text more-text="own">x</expandable-text>');
      ExpandableText.configure({ less: "Collapse" });
      expect(label(el, "more")).toBe("own");
      expect(label(el, "less")).toBe("Collapse");
    });

    it("configure() does not touch instances removed from the document", () => {
      const el = mount("<expandable-text>x</expandable-text>");
      el.remove();
      ExpandableText.configure({ less: "Gone" });
      expect(label(el, "less")).toBe("Show less");
      document.body.append(el);
      expect(label(el, "less")).toBe("Gone");
    });
  });

  describe("lh fallback", () => {
    it("never reads computed style when lh is supported", () => {
      stubLh(true);
      const spy = stubComputedStyle("26px");
      const el = mount("<expandable-text>x</expandable-text>");
      expect(spy).not.toHaveBeenCalled();
      expect(part(el, ".box").style.getPropertyValue("--excerpt-line")).toBe("");
    });

    it("overrides --excerpt-line with the measured px line height when lh is unsupported", () => {
      stubLh(false);
      stubComputedStyle("26px");
      const el = mount("<expandable-text>x</expandable-text>");
      expect(part(el, ".box").style.getPropertyValue("--excerpt-line")).toBe("26px");
    });

    it("estimates from the font size when line-height is normal", () => {
      stubLh(false);
      stubComputedStyle("normal", "20px");
      const el = mount("<expandable-text>x</expandable-text>");
      expect(part(el, ".box").style.getPropertyValue("--excerpt-line")).toBe("24px");
    });

    it("leaves the variable alone when no usable value can be read", () => {
      stubLh(false);
      stubComputedStyle("");
      const el = mount("<expandable-text>x</expandable-text>");
      expect(part(el, ".box").style.getPropertyValue("--excerpt-line")).toBe("");
    });

    it("measures before touching the DOM on connect", () => {
      stubLh(false);
      const el = document.createElement("expandable-text");
      let renderedAtMeasure: boolean | undefined;
      vi.stubGlobal(
        "getComputedStyle",
        vi.fn(() => {
          renderedAtMeasure = el.shadowRoot !== null;
          return { lineHeight: "26px", fontSize: "16px" };
        }),
      );
      document.body.append(el);
      expect(renderedAtMeasure).toBe(false);
    });
  });

  describe("animation with interpolate-size (CSS transition)", () => {
    it("adds the animated class and duration/easing variables only when enabled", () => {
      stubInterpolateSize(true);
      const off = mount("<expandable-text>x</expandable-text>");
      expect(part(off, ".box").classList.contains("is-animated")).toBe(false);

      ExpandableText.configure({ animatable: true, duration: 300, easing: "linear" });
      const on = mount("<expandable-text>x</expandable-text>");
      const box = part(on, ".box");
      expect(box.classList.contains("is-animated")).toBe(true);
      expect(box.style.getPropertyValue("--excerpt-duration")).toBe("300ms");
      expect(box.style.getPropertyValue("--excerpt-easing")).toBe("linear");

      on.setAttribute("duration", "500");
      expect(box.style.getPropertyValue("--excerpt-duration")).toBe("500ms");
      on.setAttribute("animatable", "false");
      expect(box.classList.contains("is-animated")).toBe(false);
    });

    it("enables animation per instance with the animatable attribute", () => {
      stubInterpolateSize(true);
      const el = mount("<expandable-text animatable>x</expandable-text>");
      expect(part(el, ".box").classList.contains("is-animated")).toBe(true);
    });

    it("never measures layout or calls Web Animations when CSS can do the transition", () => {
      stubInterpolateSize(true);
      ExpandableText.configure({ animatable: true });
      const el = mount("<expandable-text>x</expandable-text>");
      const box = part(el, ".box");
      const animate = vi.fn();
      Object.defineProperty(box, "animate", { value: animate, configurable: true });
      const measure = vi.spyOn(box, "getBoundingClientRect");
      part(el, ".more").click();
      expect(animate).not.toHaveBeenCalled();
      expect(measure).not.toHaveBeenCalled();
    });
  });

  describe("animation fallback (no interpolate-size)", () => {
    /** 给 box 装上假的 animate 与高度读数，依次返回 heights。 */
    const spy = (el: ExpandableText, heights: number[]) => {
      const box = part(el, ".box");
      const animate = vi.fn((_frames: Keyframe[]) => ({ cancel: vi.fn() }));
      Object.defineProperty(box, "animate", { value: animate, configurable: true });
      const measure = vi.spyOn(box, "getBoundingClientRect");
      for (const height of heights) measure.mockReturnValueOnce(new DOMRect(0, 0, 0, height));
      return animate;
    };

    it("animates height between before/after sizes when enabled, not otherwise", () => {
      stubInterpolateSize(false);
      const off = mount("<expandable-text>x</expandable-text>");
      const offAnimate = spy(off, [78, 130]);
      part(off, ".more").click();
      expect(offAnimate).not.toHaveBeenCalled();

      ExpandableText.configure({ animatable: true });
      const on = mount("<expandable-text>x</expandable-text>");
      expect(part(on, ".box").classList.contains("is-animated")).toBe(false);
      const animate = spy(on, [78, 130]);
      part(on, ".more").click();
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.calls[0][0].map((frame) => frame.height)).toEqual(["78px", "130px"]);

      const optOut = mount('<expandable-text animatable="false">x</expandable-text>');
      const optOutAnimate = spy(optOut, [78, 130]);
      part(optOut, ".more").click();
      expect(optOutAnimate).not.toHaveBeenCalled();
    });

    it("skips the animation when the height does not change", () => {
      stubInterpolateSize(false);
      ExpandableText.configure({ animatable: true });
      const el = mount("<expandable-text>x</expandable-text>");
      const animate = spy(el, [26, 26]);
      part(el, ".more").click();
      expect(animate).not.toHaveBeenCalled();
    });
  });
});
