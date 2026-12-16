# Proposal

## Why

ImageHub（`image-hub-pwa`）在实际使用中出现「页面很卡、在线页打不开」。排查后确认首屏被第三方字体样式表阻塞：`index.html` 在 `<head>` 中同步引入 `fonts.googleapis.com` 的 Google Fonts CSS，当该域名不可达或响应缓慢时，浏览器会一直等待样式表，导致整页不渲染。Playwright 模拟该域名不可达后，20 秒内未触发 DOMContentLoaded，35 秒内页面没有任何可见内容，与「卡 / 打不开」的现象一致。

同时确认了画室 Studio 的两个功能缺陷：旋转/翻转后点击「撤销」画布不发生变化；内置 SVG 素材导入 Studio 后画布只有 200×150，导出图片分辨率明显偏低。内置素材还使用 8 张带实时 `feGaussianBlur`（stdDeviation 60–90）的 SVG 作为缩略图，在移动端同屏渲染时存在滚动卡顿风险。

## What Changes

- 移除 `index.html` 中对 `fonts.googleapis.com` / `fonts.gstatic.com` 的同步字体引用，改用系统字体栈并提供一致的本地回退，首屏渲染不再依赖第三方字体域名。
- 修正 Studio 的撤销/重做：`historyIdx` 变化时按历史帧重绘画布，使撤销/重做产生可见效果，并明确参数微调是否进入历史栈。
- 修正内置 SVG 素材的固有尺寸（显式 `width`/`height` 或等价方案），保证导入 Studio 后的画布分辨率与导出清晰度。
- 将内置素材缩略图的重型实时 SVG 模糊滤镜替换为静态渐变/预渲染方案，降低移动端滚动与首屏渲染开销。
- 不新增运行时依赖，不改变现有页面结构、导航与 API Key 存储方式。

## Capabilities

### New Capabilities

- `image-hub-app-shell`: 定义 ImageHub 首屏可用性与第三方资源依赖约束——在第三方字体/静态资源不可达时仍能正常渲染与使用，离线缓存不因外部资源失败而失效。
- `image-hub-studio`: 定义画室 Studio 的编辑行为——撤销/重做必须反映到画布，导入的内置素材必须保持足够的分辨率与导出清晰度。

### Modified Capabilities

<!-- 无：本次不改变既有 `image-search` 规格中的检索回退行为。 -->

## Impact

- 代码：`image-hub-pwa/index.html`、`image-hub-pwa/src/index.css`、`image-hub-pwa/src/data/presets.ts`、`image-hub-pwa/src/components/Studio.tsx`，以及可能同步调整的 `MemeMaker.tsx` / `CreatorSpace.tsx` 中的内置素材引用。
- 构建：`npm --prefix image-hub-pwa run build`（tsc + vite）。
- 依赖：不新增；移除对 Google Fonts 的运行期依赖。
- 部署：随 `pwa-suite` 的 GitHub Pages 流水线发布，无构建脚本或路径变更。
