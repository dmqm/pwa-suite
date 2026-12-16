# Tasks

## 1. 共享图片工具与状态基础

- [x] 1.1 新增 `image-hub-pwa/src/utils/image.ts`：实现 `blobToDataUrl`、`fetchRemoteImageDataUrl`（超时）、`preloadImage`、`fetchRemoteImageDataUrlWithRetry`、`ensurePngBlob`、`copyImageSourceToClipboard`、`downloadImageSource`、`getAverageColor`；验证：`npm --prefix image-hub-pwa run build` 通过（`tsc -b` 无类型错误）。
- [x] 1.2 改造 `AppContext`：用 `galleryRef` 合并新增/删除，首次 IndexedDB 回读与内存条目按 id 合并；验证：连续收藏两张后刷新页面，两张都在画廊与 IndexedDB 中。

## 2. 本地画廊

- [x] 2.1 `Gallery` 复制改用 `copyImageSourceToClipboard`，JPEG/SVG 条目均能写入 PNG；验证：用 Playwright 对 JPEG 条目点击复制，控制台无 `NotAllowedError`，剪贴板可读到 `image/png`。
- [x] 2.2 下载扩展名按 MIME 决定（jpg/svg/png），`handleDelete` 返回是否已删除，取消时不关闭抽屉；验证：下载 Studio 收藏项得到 `.jpg`，取消删除后抽屉仍在。
- [x] 2.3 `Settings` 备份导出改用 Blob + ObjectURL，文件名使用本地日期；验证：导出的 `.json` 可被导入并恢复条目。

## 3. 表情包

- [x] 3.1 `MemeMaker` 墨镜贴纸改用半透明镜片填充，移除 `clearRect`；验证：添加墨镜后画布 alpha=255 像素数等于总像素数，下载图片无透明孔洞。
- [x] 3.2 导入底图使用 cover 裁剪 helper（横图/竖图不变形）；验证：导入 800×600 预设后画面比例正确，无拉伸。
- [x] 3.3 双击文字选中并聚焦输入框；验证：双击默认文字后输入框获得焦点，单击拖拽不聚焦。

## 4. 创意画坊

- [x] 4.1 头像模式收藏输出 PNG，复制/下载保持 PNG；验证：收藏头像后在画廊查看角落为透明而非黑色。
- [x] 4.2 绘制前把底图最长边限制到 2048，水印平铺步长按限制后尺寸计算；验证：上传 4000×3000 图片生成水印，页面不长时间卡死且输出比例一致。

## 5. 画室 Studio

- [x] 5.1 涂鸦结束后调用 `resetAdjustments()`，与旋转/翻转一致，避免滤镜二次叠加；验证：反色 → 涂鸦 → 调亮度，画面仍只反色一次（颜色不回到原色）。
- [x] 5.2 画布与事件区设置 `touchAction: 'none'`；验证：Playwright 移动视口下触摸拖动画布时页面 `scrollY` 不变。
- [x] 5.3 历史栈上限 30 帧，`pushHistoryState` 裁剪最旧帧并同步 `historyIdx`；验证：连续 35 次旋转后稀疏采样 `canvas.toDataURL()` 变化正常、撤销可逐步回退。
- [x] 5.4 下载/收藏捕获 `SecurityError` 并提示跨域限制；验证：模拟远程图片时给出提示，不产生损坏下载。

## 6. AI 生图

- [x] 6.1 免费引擎改为 `fetchRemoteImageDataUrlWithRetry`，失败后用 `<img>` 预热再重试；仍失败时显示风控/限流原因与硅基流动建议；验证：在可联网环境生成一张图，控制台无未捕获异常；断网/拦截时显示明确错误。
- [x] 6.2 生成结果标记 `isRemote`：远程结果收藏/导入前再本地化，失败则拒绝并提示；下载按钮在远程时改为「打开原图」；验证：远程结果不进入画室，收藏成功后画廊条目为 data URL。
- [x] 6.3 修改提示词或点击灵感标签时清空 `optimizedPrompt`；验证：润色后修改描述再生成，请求使用新描述（可在网络面板检查 prompt 参数）。
- [x] 6.4 免费与硅基流动请求都带超时；验证：拦截请求 90 秒时加载状态结束并显示超时错误。

## 7. 应用外壳

- [x] 7.1 搜图与画廊根节点限制 `maxWidth: 600px` 并居中，`.nav-links` 同步限制；验证：1280px 视口截图缩略图宽度约 190–220px，导航内容居中。
- [x] 7.2 `index.html` 记录 `hadController`，仅在已有控制器时 `controllerchange` 刷新；验证：首次访问只发生一次页面加载。
- [x] 7.3 `public/sw.js` 缓存名递增到 `v4`；验证：打开应用后 Application → Cache Storage 只保留 `imagehub-cache-v4`。

## 8. 验证与收尾

- [x] 8.1 运行 `npm --prefix image-hub-pwa run build` 与 `npm --prefix image-hub-pwa run lint`；两者均通过。
- [x] 8.2 用 Playwright 走查搜图 → 画室 → 表情包 → 画坊 → 画廊 → 设置导出，记录关键断言全部通过；删除临时脚本与截图。
- [x] 8.3 运行 `openspec validate fix-image-hub-usability --strict`，确认规格与任务结构无错误。

## Workflow follow-up

- 完成后执行 `openspec archive fix-image-hub-usability`，把 delta 合并进主 specs。
- 若确认部署，按根 `scripts/build-site.sh` 构建并提交（用户未要求时不要自行提交或推送）。
