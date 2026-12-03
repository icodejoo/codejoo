import { defineConfig } from "vite-plus";

// 单入口 ESM：引入即注册 <expandable-text>；样式文件由 scripts/copy-assets.mjs 原样拷到 dist。
export default defineConfig({
  pack: {
    entry: { index: "src/index.ts" },
    format: "esm",
    platform: "browser",
    target: "es2019",
    fixedExtension: true,
    dts: { tsgo: true },
    clean: true,
  },
});
