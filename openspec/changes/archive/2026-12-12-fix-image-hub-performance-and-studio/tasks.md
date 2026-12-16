# Tasks

## 1. 移除外部字体阻塞

- [x] 1.1 删除 `image-hub-pwa/index.html` 中 `fonts.googleapis.com` / `fonts.gstatic.com` 的 `preconnect` 与样式表引用，确认构建产物 `dist/index.html` 不再包含该域名
- [x] 1.2 将 `image-hub-pwa/src/index.css` 的 `--font-family` 改为系统字体栈（含中文回退），确认界面与画布文字都走该栈
- [x] 1.3 同步更新 `MemeMaker.tsx`、`CreatorSpace.tsx` 中 Canvas `ctx.font` 的字体串为系统栈回退，确认无残留 `Outfit` 强依赖
- [x] 1.4 用 Playwright 拦截 `fonts.googleapis.com` 与 `fonts.gstatic.com`，验证页面 5 秒内出现导航与首屏内容、无空白页

## 2. 修正 Studio 撤销/重做

- [x] 2.1 在 `Studio.tsx` 增加以 `historyIdx` 为触发源的历史帧重绘逻辑，撤销/重做后画布立即显示目标帧，确认连续快速点击不会旧图覆盖新图
- [x] 2.2 撤销/重做时把微调与滤镜参数复位为中性值，与旋转/翻转后的现有行为一致，确认画布不重复叠加滤镜
- [x] 2.3 用 Playwright 验证：导入内置素材 → 旋转 → 撤销恢复旋转前画面 → 重做恢复旋转后画面，且按钮禁用状态正确

## 3. 修正内置素材分辨率

- [x] 3.1 为 `src/data/presets.ts` 中每张 SVG 根节点补 `width="800" height="600"`，保留 `viewBox`，确认 `new Image()` 解码尺寸为 800×600
- [x] 3.2 验证导入 Studio 后画布尺寸为 800×600，下载图片像素尺寸与画布一致

## 4. 降低缩略图滤镜开销

- [x] 4.1 将 `presets.ts` 中的 `feGaussianBlur` 滤镜替换为多层 `radialGradient` 圆斑，保留原有色相与布局
- [x] 4.2 在搜索页与 Studio 素材条确认缩略图视觉无明显突兀，滚动时无持续重绘导致的掉帧

## 5. 缓存与集成验证

- [x] 5.1 将 `image-hub-pwa/public/sw.js` 的 `CACHE_NAME` 递增到 `imagehub-cache-v3`，确认旧缓存会被清理
- [x] 5.2 执行 `npm --prefix image-hub-pwa run build` 与 `npm --prefix image-hub-pwa run lint`，确认均以退出码 0 结束
- [x] 5.3 执行集成交互脚本：搜图 → 收藏 → 画廊显示 → 导入画室 → 收藏，确认无控制台错误

## Workflow follow-up

- 实现完成并验证后，按 `openspec-archive-change` 归档本变更。
