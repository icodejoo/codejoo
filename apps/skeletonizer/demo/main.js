// demo 页入口脚本：由 index.html 以 <script type="module" src> 引入（Vite 构建时才会打包它）
// 走完整版源码入口（等同 import "skeletonizer"（完整版））：demo 要用到 engine / text 全部能力
import { Bone, enable, disable } from "../src/full/index.ts";
import { defineSkzBox } from "../src/element.ts";
// 注册 global / svg 两个方案（完整版入口自带的方案注册；样式由下方 loadTier 按档位加载）
import "../src/full/variants/global.ts";
import "../src/full/variants/svg.ts";

// ---------- 自带 shadow DOM 的演示组件 ----------
/** 演示用的 shadow DOM 卡片：验证骨架对 shadow 内部内容的处理 */
class DemoCard extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
:host { display: block; border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; background: #f1f5f9; color: #0f172a; }
h3 { margin: 0 0 6px; font-size: 16px; } p { margin: 0; font-size: 14px; }
.dot { display: inline-block; width: 28px; height: 28px; border-radius: 50%; background: #6366f1; margin-bottom: 6px; }
    </style><span class="dot"></span><h3>${this.getAttribute("heading")}</h3><p>${this.getAttribute("text")}</p>`;
  }
}
customElements.define("demo-card", DemoCard);
defineSkzBox();

// ---------- 内容填充 ----------
/** querySelector 的简写 */
const $ = (s) => document.querySelector(s);
// 文字统一用 <span skz-text> 包在块元素内层：round 下行内元素逐行圆角条，直接标在块元素上会变整块；四个对比根各写自己的 skz-text-mode
const mixedContent = `
  <h1 class="big"><span skz-text>大标题：夏季新品发布</span></h1>
  <h3><span skz-text>三号标题：限时折扣信息</span></h3>
  <p style="max-width:300px"><span skz-text>这是一段比较长的正文，会在窄容器里折成好几行，最后一行应该明显比前面短，用来检查骨头是不是跟着真实文字行走。</span></p>
  <p class="tiny"><span skz-text>小字号：更新于昨天，共 128 条评论。</span></p>
  <div><span skz-text>价格：<b>¥ 5.00</b> 起，<em>包邮</em></span></div>
  <p><span skz-text>嵌套：<span>外层 <em>斜体中的 <strong>加粗</strong> 内容</em> 收尾</span></span></p>
  <ul><li><span skz-text>列表项一：第一条说明</span></li><li><span skz-text>列表项二：第二条说明比较长一点点</span></li></ul>`;
for (const id of ["round", "clip", "underline", "leaf"]) $(`#cmp-${id}`).innerHTML = mixedContent;

$("#cards").innerHTML = [1, 2, 3]
  .map(
    (i) => `
  <div class="box card">
    <img class="avatar" skz-bone src="${Bone.image(48)}" alt="">
    <div class="body">
<h3><span skz-text>用户昵称 ${i}</span></h3>
<small skz-text>发布于 3 小时前</small>
<p><span skz-text>${i === 1 ? "一条很短的描述。" : "这里是一段稍长的个人简介，用来看多行文字在卡片里的骨头形状。"}</span></p>
<i class="icon-star" skz-bone></i>
<button class="btn" skz-bone>关注</button>
    </div>
  </div>`,
  )
  .join("");

/** 演示用的"真实图片"（内联 SVG），对比 mock 占位图 */
const realImg =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="160" height="100" fill="#34d399"/><text x="20" y="58" font-size="22" fill="#064e3b">REAL IMG</text></svg>');
$("#img-mock").src = Bone.image(160, 100);
$("#img-real").src = realImg;
$("#vendor-img").src = realImg;
$("#media video").setAttribute("src", "");
for (const id of ["cv", "cv2"]) {
  const c = document.getElementById(id),
    g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, c.width, 0);
  grad.addColorStop(0, "#60a5fa");
  grad.addColorStop(1, "#a78bfa");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  g.font = "16px sans-serif";
  g.fillText("CANVAS", 10, 34);
}

$("#bones").innerHTML = `
  <div class="box"><h4 skz-ignore>Bone.text(24) / text(60)</h4>
    <code class="out"><span skz-text>${Bone.text(24)}</span></code>
    <p class="narrow"><span skz-text>${Bone.text(60)}</span></p></div>
  <div class="box"><h4 skz-ignore>Bone.lines(3)</h4><p class="narrow"><span skz-text>${Bone.lines(3, { perLine: 22 })}</span></p></div>
  <div class="box"><h4 skz-ignore>Bone.cjk(40)</h4><p class="narrow"><span skz-text>${Bone.cjk(40)}</span></p></div>
  <div class="box"><h4 skz-ignore>Bone.number(5)</h4><h3><span skz-text>余额：${Bone.number(5)} 元</span></h3></div>`;

// 列表项内层用 <span skz-text> 包文字，round 下按文字宽度出条
const list100 = Array.from({ length: 100 }, (_, i) => `<div style="padding: 10px; border-bottom: 1px solid var(--line)"><span skz-text>列表项 ${i + 1}</span></div>`).join("");
document.querySelectorAll("[data-demo-fit]").forEach((el) => (el.innerHTML = list100));

// ---------- 开关与控制 ----------
/** 普通演示根：由 enable() / disable() 驱动 */
const roots = [...document.querySelectorAll("[data-demo-root]")];
/** 演示 <skz-box> 的宿主：不调 enable()，靠 loading 属性与 effect / text / engine 属性驱动 */
const skzBoxes = [...document.querySelectorAll(".demo-skzbox")];
skzBoxes.forEach((box) => box.querySelectorAll("img.avatar").forEach((img) => (img.src = Bone.image(48))));
/** 演示 fit 的长列表根 */
const fitRoots = [...document.querySelectorAll("[data-demo-fit]")];
/** 控制面板的当前状态 */
const state = { loading: true, dark: true, effect: "shimmer", engine: "global", tier: 3, text: "round", shimmerMode: "even", fit: true };

/** 把 state 同步到页面：主题、各演示根的骨架开关与按钮文案 */
function apply() {
  document.documentElement.setAttribute("data-skz-theme", state.dark ? "dark" : "light");
  roots.forEach((el) => {
    const text = el.dataset.fixedText ?? state.text;
    if (state.loading) enable(el, { effect: state.effect, text, shimmerMode: state.shimmerMode, engine: state.engine });
    else disable(el);
    el.setAttribute("skz-effect", state.effect);
    el.setAttribute("skz-text-mode", text);
  });
  skzBoxes.forEach((box) => {
    box.setAttribute("effect", state.effect);
    box.setAttribute("text", state.text);
    box.setAttribute("engine", state.engine);
    box.loading = state.loading;
  });
  fitRoots.forEach((el) => {
    if (state.loading) enable(el, { effect: state.effect, text: state.text, shimmerMode: state.shimmerMode, engine: state.engine, fit: state.fit });
    else disable(el);
  });
  $("#btn-loading").textContent = `loading：${state.loading ? "开" : "关"}`;
  $("#btn-dark").textContent = `深色：${state.dark ? "开" : "关"}`;
  $("#btn-fit").textContent = `fit：${state.fit ? "开" : "关"}`;
}

// 按层叠顺序排列的样式分片（与 src/styles/entries/full.scss 的输出顺序一致：base -> global（svg 先于 firewall，Sass 同一模块只输出一次）；
// core 的合并现代档 _modern 不在这里，demo 走完整版）。build-demo 脚本按这一行解析，保持单行
const CSS_FILES = ["_theme", "tier0", "_marks", "tier1", "tier2", "_effects-core", "_fit", "_driver", "_driver-color", "_lazy", "_svg", "_firewall"];
// 返回 Promise：样式表全部加载完才 resolve（fit 要按已生效的样式测量，所以 apply 要等它）
function loadTier(n) {
  document.querySelectorAll("link[data-skz-css]").forEach((l) => l.remove());
  // 档位只影响 skz-auto 区域里的推导；显式 skz-text 标记在 tier1 里，要 n>=2 才有文字骨头（skz-bone / skz-leaf / skz-ignore 在 _marks 里，各档都有）
  // n=0 无推导（只有主题、标记）；n=1 + 第 0 档和全部效果；n=2 + 第 1 档；n=3 + 第 2 档
  const want = ["_theme", "_marks", "_fit"];
  if (n >= 1) want.push("tier0", "_effects-core", "_driver", "_driver-color", "_lazy", "_svg", "_firewall");
  if (n >= 2) want.push("tier1");
  if (n >= 3) want.push("tier2");
  const loads = CSS_FILES.filter((f) => want.includes(f)).map(
    (f) =>
      new Promise((resolve) => {
        const l = document.createElement("link");
        l.rel = "stylesheet";
        // 开发服务直接吃 scss；静态构建用 build-demo 预编好的 css（带 base 前缀，子路径部署也能解析）
        l.href = import.meta.env.DEV ? `../src/styles/${f}.scss` : `${import.meta.env.BASE_URL}styles/${f}.css`;
        l.dataset.skzCss = f;
        l.onload = l.onerror = resolve;
        document.head.appendChild(l);
      }),
  );
  return Promise.all(loads);
}

$("#btn-loading").onclick = () => {
  state.loading = !state.loading;
  apply();
};
$("#btn-dark").onclick = () => {
  state.dark = !state.dark;
  apply();
};
$("#btn-fit").onclick = () => {
  state.fit = !state.fit;
  apply();
};
$("#sel-effect").onchange = (e) => {
  state.effect = e.target.value;
  apply();
};
$("#sel-engine").onchange = (e) => {
  state.engine = e.target.value;
  apply();
};
$("#sel-tier").onchange = (e) => {
  state.tier = +e.target.value;
  loadTier(state.tier).then(apply);
};
$("#sel-text").onchange = (e) => {
  state.text = e.target.value;
  apply();
};

$("#sel-shimmer-mode").onchange = (e) => {
  state.shimmerMode = e.target.value;
  apply();
};

// ---------- 空闲省电 ----------
// 骨架动画会让页面持续出帧（GPU 常驻占用），demo 开着没人看时没必要：无操作 IDLE_MS 后在 <html> 上写 data-demo-idle，CSS 据此停掉所有根的动画，操作后立刻恢复
const IDLE_MS = 20000;
/** 两次重置计时器的最小间隔：pointermove 每秒几十次，没必要每次都重新 setTimeout */
const WAKE_THROTTLE_MS = 500;
const idleOn = $("#chk-idle");
let idleTimer = 0;
let lastWake = 0;
/** 记一次用户活动：撤掉空闲标记，并重新计时 */
function wake() {
  const now = performance.now();
  if (now - lastWake < WAKE_THROTTLE_MS && !document.documentElement.hasAttribute("data-demo-idle")) return;
  lastWake = now;
  document.documentElement.removeAttribute("data-demo-idle");
  clearTimeout(idleTimer);
  if (idleOn.checked) idleTimer = setTimeout(() => document.documentElement.setAttribute("data-demo-idle", ""), IDLE_MS);
}
// capture：内部可滚动容器（fit-scroll 等）的 scroll 事件不冒泡，只有捕获阶段才收得到
for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"]) addEventListener(type, wake, { passive: true, capture: true });
idleOn.onchange = () => {
  lastWake = 0;
  wake();
};

await loadTier(state.tier);
apply();
wake();
window.__sk = { state, apply, loadTier, enable, disable, wake };
