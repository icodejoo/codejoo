# @codejoo/expandable-text

多行文本“展开 / 收起”Web Component：折叠靠 CSS（`max-height` + 末行浮动按钮），不测量 DOM 判断是否溢出，文本不足行数时自动不显示按钮。零依赖，与框架无关。

## 安装

```bash
pnpm add @codejoo/expandable-text
```

## 使用

```ts
import "@codejoo/expandable-text"; // 引入即注册 <expandable-text>，样式已内置，无需再引 css
```

```html
<expandable-text>很长的一段文本……</expandable-text> <expandable-text more-text="...展开全部" less-text="收起" collapse-align="right" style="--excerpt-lines: 2" animatable>…</expandable-text>
```

组件使用 open Shadow DOM 隐藏内部的 `input` / `label`，正文留在 Light DOM，所以页面的字体、颜色、行高等继承样式照常生效，搜索、选择、翻译也不受影响。

## 全局配置

```ts
import { ExpandableText } from "@codejoo/expandable-text";

ExpandableText.configure({
  more: "…阅读全文",
  less: "收起",
  animatable: true, // 展开 / 收起带高度过渡
  duration: 300, // 毫秒
  easing: "ease-in-out",
});
```

未传的字段保持原值，页面上已有实例会立即刷新。优先级：实例属性 / 插槽 > 全局配置 > 内置默认值。

| 配置项       | 默认值         | 说明                                             |
| ------------ | -------------- | ------------------------------------------------ |
| `more`       | `...Read more` | 折叠态末行文案                                   |
| `less`       | `Show less`    | 展开态文案                                       |
| `animatable` | `false`        | 是否有过渡动画；系统开启“减少动态效果”时始终关闭 |
| `duration`   | `200`          | 动画时长（毫秒）                                 |
| `easing`     | `ease`         | 任意 CSS 缓动函数                                |

## 实例级设置

| 方式                                  | 说明                                                                  |
| ------------------------------------- | --------------------------------------------------------------------- |
| `--excerpt-lines`                     | CSS 变量，折叠行数，默认 `3`                                          |
| `--excerpt-bg`                        | CSS 变量，遮挡层背景，默认 `Canvas`；容器背景不是 Canvas 时需设成一致 |
| `more-text` / `less-text`             | 属性，覆盖本实例文案                                                  |
| `<b slot="more">` / `<b slot="less">` | 具名插槽，用任意节点替换按钮内容（优先于属性）                        |
| `animatable` / `animatable="false"`   | 本实例开启 / 关闭动画，覆盖全局                                       |
| `duration="300"`                      | 本实例动画时长（毫秒）                                                |
| `collapse-align="right"`              | 收起按钮靠右，默认紧跟正文                                            |
| `::part(more)` / `::part(less)`       | 外部样式改按钮外观，如 `expandable-text::part(more) { color: blue }`  |

## 避免首屏闪动

组件由 JS 注册，注册前浏览器会把正文完整显示，注册后才折叠，页面上就会看到“先展开再收起”。在页面的全局样式里加一条规则，让未注册的元素也按折叠高度显示：

```css
expandable-text:not(:defined) {
  display: block;
  max-height: calc(var(--excerpt-lines, 3) * 1lh);
  overflow: clip;
}
```

`--excerpt-lines` 默认值要和你使用的行数一致；服务端渲染时这条规则尤其必要。

## 浏览器要求

产物编译到 ES2019（不使用 `#` 私有字段，也不依赖 `Array.prototype.at`），需要 Custom Elements、Shadow DOM 以及 `shape-outside`、`clip-path`、`overflow: clip`。

`lh` 单位有降级：不支持时（`CSS.supports("height", "1lh")` 为 false），组件在连接时读一次宿主的 `getComputedStyle().lineHeight`，把实测像素写进 `--excerpt-line`。

- 支持 `lh` 的浏览器完全不读样式，仍是零测量。
- 行高为 `normal` 时按字号 × 1.2 估算，可能与真实行高差几个像素；建议给页面显式设置 `line-height`。
- 降级只在连接和属性 / 全局配置变化时重新测量，之后字体或行高变化不会自动更新。
- 页面里的 `expandable-text:not(:defined)` 规则用到 `lh`，不支持时可用 `@supports (height: 1lh) { … }` 包起来。

各特性的具体最低版本没有逐一实测，以 MDN 兼容数据为准。

## 参考

[CSS 实现文本“不定行数”截断](https://segmentfault.com/a/1190000040859105)
