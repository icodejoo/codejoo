/**
 * 组件 Shadow DOM 内部样式。状态全部由 JS 增删类名驱动（`is-expanded` / `is-animated` / `is-right`），
 * 选择器保持单层；`--excerpt-lines`、`--excerpt-bg` 等变量可由外部设置并穿透进来。
 */
export const STYLES = `
:host {
  /* grid 让 .box 成为定高的网格项，.more 的 height: 100% 才能解析成整框高度 */
  display: grid;
  min-width: 0;
  /* 允许 max-height 在具体长度与 max-content 之间过渡（不支持的浏览器由 JS 兜底） */
  interpolate-size: allow-keywords;
}

:host([hidden]) {
  display: none;
}

.box {
  --excerpt-line: 1lh;
  --excerpt-max-height: calc(var(--excerpt-lines, 3) * var(--excerpt-line));
  --excerpt-last-line: calc(var(--excerpt-max-height) - var(--excerpt-line));
  position: relative;
  max-height: var(--excerpt-max-height);
  overflow: clip;
  overflow-wrap: anywhere;
  background: var(--excerpt-bg, Canvas);
}

.is-expanded {
  max-height: max-content;
}

.is-animated {
  transition: max-height var(--excerpt-duration, 200ms) var(--excerpt-easing, ease);
}

/* 遮挡层：折叠且文本不足行数时盖住末行的展开按钮。 */
.box::after {
  content: "";
  display: block;
  position: absolute;
  z-index: 1;
  inset-inline: 0;
  height: 100%;
  margin-top: calc(-1 * var(--excerpt-line));
  background: var(--excerpt-bg, Canvas);
}

/* 展开后不要遮挡层。 */
.is-expanded::after {
  display: none;
}

/* 正文叠在遮挡层上方。 */
.text {
  position: relative;
  z-index: 2;
}

/* 继承 .box 背景，避免动画中按钮透明导致与正文视觉重叠。 */
.more,
.less {
  background: inherit;
  cursor: pointer;
}

/* 收起按钮默认紧跟正文，collapse-align="right" 时靠右。 */
.is-right {
  float: right;
}

/* 浮动宽度由文案撑开，环绕和点击区域都限在末行。 */
.more {
  position: relative;
  z-index: 3;
  float: right;
  max-width: 100%;
  height: 100%;
  align-content: end;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  shape-outside: polygon(
    0 var(--excerpt-last-line),
    100% var(--excerpt-last-line),
    100% var(--excerpt-max-height),
    0 var(--excerpt-max-height)
  );
  clip-path: inset(var(--excerpt-last-line) 0 0);
}
`;
