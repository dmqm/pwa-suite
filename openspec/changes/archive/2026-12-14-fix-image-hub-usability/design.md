# Design

## Context

ImageHub 是无后端、无运行时测试的 React 19 + Vite 8 静态 PWA：所有图片以 data URL 存在 IndexedDB（localforage），在线能力靠用户自备的 Pixabay / SiliconFlow / DeepSeek Key，免费生图直连 Pollinations。外部服务的风控与 CORS 行为会直接变成前端故障，因此本次修复集中在「浏览器内可验证的输出正确性」和「外部失败的可解释降级」。约束：不新增依赖、不引入后端、不改变存储键与备份 JSON 结构、保持 `base: './'` 子路径部署。

## Goals / Non-Goals

**Goals:**

- 把已复现的故障（画廊复制 MIME、贴纸透明孔洞、滤镜二次叠加、免费生图 403、桌面端拉伸）修到浏览器可验证通过。
- 用少量共享工具函数统一「远程图片 → 本地 data URL」「任意图片 → PNG Blob」「画布下载」三类操作，避免各组件各写一份。
- 不改变用户可见的信息架构、端口、构建方式与 API Key 模型。

**Non-Goals:**

- 不接入新的 AI 服务商，不搭建 CORS 代理或后端中转。
- 不重构组件树、不引入状态管理库、不改动 IndexedDB schema。
- 不新增单元测试框架；验证仍以 `npm run build` + Playwright 走查为主。

## Decisions

### 1. 新增 `src/utils/image.ts` 作为图片 I/O 单一入口

集中实现：

- `blobToDataUrl(blob)` / `fetchRemoteImageDataUrl(url, timeout)`：远程图片转 data URL，带 `AbortController` 超时。
- `preloadImage(url, timeout)`：用 `new Image()` 触发一次 no-cors 图片请求，让浏览器 HTTP 缓存持有响应；失败或超时抛出。
- `fetchRemoteImageDataUrlWithRetry(url)`：先直接 fetch，失败后 `preloadImage` 再 fetch 一次。Pollinations 对 CORS fetch 偶发 403，而对 `<img>` 放行，利用浏览器缓存可提高成功率。
- `ensurePngBlob(blob)`：JPEG/SVG 等先解码到 canvas 再 `toBlob('image/png')`，供剪贴板使用。
- `copyImageSourceToClipboard(src)`：组合 `fetch` + `ensurePngBlob` + `ClipboardItem`。
- `downloadImageSource(src, filename)`：远程源先本地化，失败则新标签打开；统一创建并移除 `<a>`。
- `getAverageColor(dataUrl)`：16×16 降采样取平均色，替换四处重复实现。

理由：这些逻辑当前在 6 个组件里重复且不一致（尤其 MIME 与 clip 处理），集中后修复一次即可覆盖。替代方案是逐组件打补丁，但会继续留下格式分歧。

### 2. 免费生图采用「fetch → img 预热 → fetch」降级链

Pollinations 对部分 CORS 请求返回 403 `Missing Turnstile token`，但同一 URL 的 `<img>` 请求可返回 200。设计为：

1. `fetchRemoteImageDataUrlWithRetry` 成功 → 结果就是本地 data URL，收藏/导入/下载全部可用。
2. 重试仍失败但 `preloadImage` 成功 → 把远程 URL 作为 `generatedImgUrl` 展示，标记 `isRemote=true`；收藏/导入前再尝试本地化，失败则明确提示「打开原图后手动保存」；下载按钮改成「打开原图」。
3. 全部失败 → 显示包含「稍后重试 / 配置硅基流动」的错误。

理由：完全移除免费路径会损失无 Key 用户的核心能力；直接接受远程 URL 又会在画室导出时污染画布。分级降级让能力与限制都可见。

### 3. 剪贴板统一写 PNG

Chrome 的图片剪贴板只可靠支持 `image/png`，而画廊里同时存在 JPEG（Studio/表情/画坊保存）与 SVG（内置素材收藏）。`ensurePngBlob` 用 `Image` 解码 + canvas 转 PNG，再以 `{'image/png': blob}` 写入。替代方案是按 `blob.type` 动态声明 MIME，但 Chrome 对 `image/jpeg` 会拒绝，因此必须转换。

### 4. 画室：像素提交后重置临时滤镜

当前历史帧保存的是「已烘焙滤镜」的像素，但滑块状态仍保留，下一次滑块变更会再次应用滤镜。设计为在所有提交像素的入口（涂鸦结束、旋转、翻转、清空）统一调用 `resetAdjustments()`，与既有旋转/翻转行为保持一致；同时把历史栈裁剪到最近 30 帧。

### 5. 表情包：贴纸用半透明填充替代 `clearRect`

`clearRect` 会把画布挖成 alpha=0。镜片改为 `rgba(0,0,0,0.35)` 填充白色高光，保证画布始终不透明。导入底图统一用 cover 裁剪 helper，避免 800×600 被拉成 500×500。

### 6. 画坊：头像模式输出 PNG，超大底图先限尺寸

头像画布四角本来就透明，保存为 JPEG 会把透明压成黑色；因此 `activeTool === 'avatar'` 时收藏走 PNG。水印/卡片模式在绘制前把底图最长边限制到 2048，既保留比例又控制平铺循环次数。

### 7. 桌面端宽度与 SW 刷新

搜图与画廊根节点包一层 `maxWidth: 600px; margin: 0 auto`；`.nav-links` 同样 `max-width: 600px; margin: 0 auto`。`index.html` 在注册前记录 `hadController`，`controllerchange` 只在已有控制器时刷新，消除首次访问的二次加载。

### 8. 画廊状态用 ref 合并，备份用 Blob

`AppContext` 用 `galleryRef` 作为最新值来源，新增/删除基于 ref 合并后写回 state 与 IndexedDB；首次回读时与已存在的内存条目按 id 合并。备份导出用 `new Blob([json])` + `URL.createObjectURL`，下载后 `revokeObjectURL`。

## Risks / Trade-offs

- [Pollinations 未来彻底封禁匿名访问] → 降级链会落到明确的错误提示与硅基流动引导；不影响其他功能。
- [img 预热后 fetch 仍 403（缓存未命中）] → 只展示远程结果并限制收藏/导入，行为在 UI 上标明，不产生损坏数据。
- [SVG 转 PNG 在部分浏览器解码失败] → 捕获后提示改用下载；下载仍保留原始 SVG。
- [历史栈上限 30 帧可能让极长编辑丢早期步骤] → 与内存安全取舍，UI 不承诺无限撤销。
- [限制 2048 像素会降低超大图水印输出分辨率] → 对手机端稳定性优先；导出仍保持宽高比。
- [桌面宽度修复改变现有全宽视觉] → 与其余子应用（600px 内容宽度）保持一致，属于统一化。

## Migration Plan

1. 先落共享工具与 `AppContext` 存储合并，再逐组件替换，保证每步 `npm run build` 通过。
2. `public/sw.js` 的缓存名递增到 `v4`；旧缓存由 activate 阶段清理。
3. 无数据迁移：IndexedDB 键、备份 JSON、localStorage 键均不变。回滚只需还原代码与缓存名。

## Open Questions

无。免费引擎的外部策略变化通过运行时降级处理，不需要在实现前确定。
