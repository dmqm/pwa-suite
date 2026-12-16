# Design

## Context

ImageHub 是 `image-hub-pwa` 下的 React 19 + Vite 8 单页 PWA，产物由根仓库 GitHub Pages 流水线发布到 `pwa-suite/image-hub-pwa/`。当前 `index.html` 在 `<head>` 中同步引入 Google Fonts 样式表；Studio 用 `history`/`historyIdx` 保存画布帧，但只在参数变化时重绘；内置素材是内联 SVG，`viewBox` 为 800×600 却声明 `width="100%" height="100%"`，且每张都带大半径 `feGaussianBlur`。项目没有测试套件，验证依赖 `npm run build`/`lint` 与浏览器实测。

## Goals / Non-Goals

**Goals:**
- 首屏渲染不依赖任何第三方域名；字体域名不可达时仍能在数秒内显示可用界面。
- Studio 撤销/重做对画布可见，历史栈语义与按钮状态一致。
- 内置素材导入 Studio 后保持 ≥800×600 的分辨率，导出不降质。
- 降低内置素材缩略图的实时滤镜开销，改善移动端滚动流畅度。

**Non-Goals:**
- 不重做视觉风格或导航结构。
- 不引入字体子集化、自托管字体或新的构建插件。
- 不改变在线检索回退逻辑（见 `openspec/specs/image-search/spec.md`）。
- 不改造 Service Worker 的缓存策略，只保证其预缓存范围仍为同源资源。

## Decisions

1. **移除 Google Fonts，改用系统字体栈。**
   `index.html` 删除 `fonts.googleapis.com` / `fonts.gstatic.com` 的 `preconnect` 与样式表；`--font-family` 改为 `system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`。Canvas 文本绘制中的 `"Noto Sans SC"` / `"Outfit"` 字体串改为同一系统栈回退，避免画布文字与界面不一致。
   备选：异步加载字体（`media="print" onload`）——仍会产生 FOUT 与外部请求，且离线不可用；本地自托管——增加数 MB 字体资源与构建复杂度，收益不足。

2. **撤销/重做通过历史帧重绘画布。**
   新增以 `historyIdx` 为触发源的绘制逻辑：读取 `history[historyIdx]` 解码后覆盖画布，并把微调/滤镜参数复位为中性值（与旋转、翻转后的现有行为一致），避免把当前滤镜重复叠加到已烘焙的帧上。使用请求序号或 `cancelled` 标记防止快速连点时旧图覆盖新图。
   备选：撤销只改索引不重绘（现状，缺陷）；把每次滑杆变化都入栈——历史帧数量爆炸且与「像素级操作才入栈」的语义冲突。

3. **为内置 SVG 声明固定固有尺寸。**
   在 `presets.ts` 的每个 SVG 根节点补 `width="800" height="600"`（保留 `viewBox`），使 `new Image()` 解码得到 800×600，Studio 的 `loadImageToCanvas` 不再按默认 200×150 建画布。
   备选：在 Studio 导入时按 `viewBox` 强制设置尺寸——只能修 Studio，缩略图与表情包等其它使用方仍受影响。

4. **用径向渐变替换缩略图上的实时高斯模糊。**
   保留 SVG 结构，移除 `feGaussianBlur` 定义与 `filter="url(#...)"` 引用，改为多层 `<radialGradient>` 圆斑叠加，模拟原有光晕。渐变由 GPU 廉价绘制，避免 8 张图同时实时模糊。
   备选：预生成 PNG/WebP 缩略图——增加二进制资源与构建步骤；保留滤镜仅缩小 `stdDeviation`——移动端仍有明显开销。

5. **Service Worker 缓存版本递增。**
   修改 `public/sw.js` 的 `CACHE_NAME`（`imagehub-cache-v2` → `v3`），确保已安装用户不会继续命中旧的 HTML/字体引用缓存。HTML 本身是 network-first，资源带 hash，递增属于兜底。

## Risks / Trade-offs

- 系统字体导致字重/字距与设计师预期略有差异 → 用接近的 `PingFang SC` / `Microsoft YaHei` 回退，并在真机截图比对。
- 撤销时复位微调参数可能让用户误以为调参丢失 → 与现有旋转/翻转行为保持一致，按钮文案不变；若后续需要「参数级撤销」再单独立项。
- 渐变替代模糊后视觉略有差别 → 保持色相与位置不变，用截图对比确认无明显突兀。
- 无自动化测试，回归依赖人工路径 → 用 Playwright 脚本覆盖：字体域名拦截、旋转→撤销→重做、内置素材导入尺寸、画廊收藏流程，并执行 `npm run build` 与 `npm run lint`。
