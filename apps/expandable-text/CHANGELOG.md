# 更新日志 / Changelog

版本遵循 semver；1.0 之前，**破坏性变更升次版本号**。

## 0.0.1

首个版本。

- `<expandable-text>` Web Component：open Shadow DOM + 插槽，正文留在 Light DOM，继承页面字体、颜色、行高。
- 折叠靠 CSS（`max-height` + 末行浮动按钮），不测量 DOM；文本不足行数时自动不显示按钮。
- 全局配置 `ExpandableText.configure({ more, less, animatable, duration, easing })`，实例属性优先。
- 可选动画：支持 `interpolate-size` 时纯 CSS 过渡，否则 Web Animations 兜底；尊重“减少动态效果”。
- 兼容：产物目标 ES2019（不用 `#` 私有字段和 `Array.at`）；不支持 `lh` 单位时 JS 实测行高兜底。
- `collapse-align="right"` 收起按钮靠右；`::part(more)` / `::part(less)` 改按钮外观；`--excerpt-lines` / `--excerpt-bg` 变量。
