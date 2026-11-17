import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { asEl, FakeEl, stubSvgEnv } from "./helpers.ts";
import type { SvgEnv } from "./helpers.ts";

/** svg 环境桩的状态（生成的 blob / 释放的 URL） */
let env: SvgEnv;

beforeEach(() => {
  vi.resetModules();
  env = stubSvgEnv();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("按主题高光色和时长生成 SVG，写到根的内联变量", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  f.vars["--skz-duration"] = "750ms";
  expect(applySvg(asEl(f))).toBe(true);
  expect(env.made).toHaveLength(2);
  expect(env.made[0]).toContain('stop-color="#eceff3"');
  expect(env.made[0]).toContain('dur="750ms"');
  expect(env.made[1]).toContain('dur="1500ms"');
  expect(f.props.get("--skz-svg-shimmer")).toBe('url("blob:1")');
  expect(f.props.get("--skz-svg-pulse")).toBe('url("blob:2")');
});

it("applySvg 成功才写 skz-engine=svg；参数没变再调一次仍返回 true", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  expect(f.getAttribute("skz-engine")).toBeNull();
  expect(applySvg(asEl(f))).toBe(true);
  expect(f.getAttribute("skz-engine")).toBe("svg");
  f.attrs.delete("skz-engine");
  expect(applySvg(asEl(f))).toBe(true);
  expect(f.getAttribute("skz-engine")).toBe("svg");
  expect(env.made).toHaveLength(2);
});

it("releaseSvg 摘掉 skz-engine 和内联变量；没挂过也不报错", async () => {
  const { applySvg, releaseSvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  applySvg(asEl(f));
  releaseSvg(asEl(f));
  expect(f.getAttribute("skz-engine")).toBeNull();
  expect(f.props.size).toBe(0);
  expect(() => releaseSvg(asEl(f))).not.toThrow();
});

it("环境不支持 blob：返回 false，摘掉之前挂的东西（含 engine 属性）", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  expect(applySvg(asEl(f))).toBe(true);
  vi.stubGlobal("Blob", undefined);
  expect(applySvg(asEl(f))).toBe(false);
  expect(f.getAttribute("skz-engine")).toBeNull();
  expect(f.props.size).toBe(0);
});

it("同参数复用同一份 blob；最后一个根释放时才 revoke", async () => {
  const { applySvg, releaseSvg } = await import("../src/full/svg.ts");
  const a = new FakeEl();
  const b = new FakeEl();
  applySvg(asEl(a));
  applySvg(asEl(b));
  expect(env.made).toHaveLength(2);
  releaseSvg(asEl(a));
  expect(env.revoked).toHaveLength(0);
  expect(a.props.size).toBe(0);
  releaseSvg(asEl(b));
  expect(env.revoked).toEqual(["blob:1", "blob:2"]);
});

it("参数变了重新生成并释放旧的；参数没变不重复生成", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  applySvg(asEl(f));
  applySvg(asEl(f));
  expect(env.made).toHaveLength(2);
  f.vars["--skz-highlight"] = "#ff0000";
  applySvg(asEl(f));
  expect(env.made).toHaveLength(4);
  expect(env.revoked).toEqual(["blob:1", "blob:2"]);
});

it("读不到主题变量（样式表未加载）时不生成、不写 engine，返回 false，退回 fade", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  f.vars = {};
  expect(applySvg(asEl(f))).toBe(false);
  expect(env.made).toHaveLength(0);
  expect(f.props.size).toBe(0);
  expect(f.getAttribute("skz-engine")).toBeNull();
});

it("shimmer 光带两侧按 smoothstep 缓动：9 个色标，透明度 0 → 1 → 0 对称", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  applySvg(asEl(new FakeEl()));
  const shimmer = env.made.find((s) => s.includes("animateTransform"));
  const stops = [...(shimmer ?? "").matchAll(/<stop offset="([\d.]+)" stop-color="[^"]+" stop-opacity="([\d.]+)"\/>/g)].map((m) => [Number(m[1]), Number(m[2])]);
  expect(stops).toEqual([
    [0, 0],
    [0.125, 0.156],
    [0.25, 0.5],
    [0.375, 0.844],
    [0.5, 1],
    [0.625, 0.844],
    [0.75, 0.5],
    [0.875, 0.156],
    [1, 0],
  ]);
});

/** 取生成的 shimmer 图文本 */
const shimmerOf = (): string => env.made.find((s) => s.includes("animateTransform")) ?? "";

/** 取一段 SMIL 属性（values / keyTimes）拆成数组 */
const listOf = (svg: string, attr: string): string[] => (new RegExp(`${attr}="([^"]*)"`).exec(svg)?.[1] ?? "").split(";");

it("svg 光带宽 60（图宽 = 骨头宽的 60%），扫过占 80%：从 -60 走到 100，之后停住，与 CSS 关键帧一致；与视口宽无关", async () => {
  vi.stubGlobal("window", { innerWidth: 1600 });
  const { applySvg } = await import("../src/full/svg.ts");
  applySvg(asEl(new FakeEl()));
  expect(shimmerOf()).toContain('<rect width="60"');
  const values = listOf(shimmerOf(), "values");
  const keyTimes = listOf(shimmerOf(), "keyTimes");
  expect(values[0]).toBe("-60 0");
  expect(values.at(-1)).toBe("100 0");
  expect(keyTimes[0]).toBe("0");
  expect(keyTimes.at(-1)).toBe("0.8");
});

it("frameCount：按 24 次/秒取整，至少 2 步，至多 240 步", async () => {
  const { frameCount } = await import("../src/full/svg.ts");
  expect(frameCount(1600)).toBe(38);
  expect(frameCount(1000)).toBe(24);
  expect(frameCount(10)).toBe(2);
  expect(frameCount(600000)).toBe(240);
});

it("shimmer 用 SMIL 离散步进（降频），2s 默认时长：扫过段 38 步 → 39 个位置，位置单调递增，keyTimes 与位置一一对应", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  applySvg(asEl(new FakeEl()));
  expect(shimmerOf()).toContain('calcMode="discrete"');
  const xs = listOf(shimmerOf(), "values").map((v) => Number.parseFloat(v));
  const keyTimes = listOf(shimmerOf(), "keyTimes").map(Number);
  expect(xs).toHaveLength(39);
  expect(keyTimes).toHaveLength(39);
  for (let i = 1; i < xs.length; i++) {
    expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    expect(keyTimes[i]).toBeGreaterThan(keyTimes[i - 1]);
  }
});

it("pulse 用 SMIL 离散步进：透明度 0 → 1 → 0，峰值在半程，每半程 48 步（默认 2s）", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  applySvg(asEl(new FakeEl()));
  const pulse = env.made.find((s) => s.includes("<animate ")) ?? "";
  expect(pulse).toContain('calcMode="discrete"');
  const ys = listOf(pulse, "values").map(Number);
  expect(ys).toHaveLength(96);
  expect(ys[0]).toBe(0);
  expect(ys[48]).toBe(1);
  expect(Math.max(...ys)).toBe(1);
  expect(ys.every((y) => y >= 0 && y <= 1)).toBe(true);
  // 对称：上升段与下降段镜像
  expect(ys[24]).toBeCloseTo(ys[72], 3);
});

it("没写 --skz-duration：shimmer 2s，pulse 来回 4s", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  applySvg(asEl(new FakeEl()));
  expect(shimmerOf()).toContain('dur="2000ms"');
  expect(env.made.find((s) => s.includes("<animate "))).toContain('dur="4000ms"');
});

it("用户写了 --skz-duration：shimmer 与 pulse 都用它", async () => {
  const { applySvg } = await import("../src/full/svg.ts");
  const f = new FakeEl();
  f.vars["--skz-duration"] = "1s";
  applySvg(asEl(f));
  expect(shimmerOf()).toContain('dur="1000ms"');
  expect(env.made.find((s) => s.includes("<animate "))).toContain('dur="2000ms"');
});
