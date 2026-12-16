# Proposal

## Why

图像工坊（`image-hub-pwa`）多个真实使用路径当前不可用：本地画廊「复制图片」因 MIME 与声明不一致必然失败；表情包「墨镜」贴纸用 `clearRect` 挖出透明孔洞，保存后出现黑/透明块；画室在滤镜生效时涂鸦会把滤镜烘焙进历史帧，之后再动滑块会重复叠加滤镜（反色两次即恢复原图）；免费 AI 生图引擎在当前 Pollinations 风控下经常直接 403；桌面端搜图/画廊图片被拉到整屏宽。这些是用户能直接感知的功能故障，需要在一次变更里集中修复并补齐回归验证。

## What Changes

- **本地画廊**：复制图片统一转成 PNG 后再写剪贴板（不再因 JPEG/SVG 声明成 `image/png` 而抛 `NotAllowedError`）；下载扩展名按真实 MIME 决定；删除确认后才关闭抽屉；备份导出改用 Blob 下载，避免大 JSON 的 data URI 长度限制。
- **表情包**：墨镜贴纸不再挖透明孔洞；导入底图按 cover 比例裁剪填充，不再拉伸变形；双击文字图层可直接聚焦文字输入框（兑现“双击输入文本”的提示）。
- **创意画坊**：头像模式保存到画廊时输出 PNG，保留圆形透明背景；超大底图先限制处理尺寸，避免平铺水印循环过多导致卡顿。
- **画室 Studio**：涂鸦结束、旋转、翻转等像素提交后重置临时滤镜参数，防止二次叠加；画布启用 `touch-action: none`，触摸绘制不滚动页面；历史栈设上限；跨域图片导出失败时给出明确提示而不是静默失败。
- **AI 生图**：免费引擎改为「直接图片请求 + 失败后用 `<img>` 预热再取字节」的降级链，仍失败时显示可操作提示；生成结果保存/导入前统一转成本地 data URL，跨域失败时明确拒绝而不是产出污染画布；修改提示词时自动清除旧润色结果。
- **应用外壳与布局**：搜图与画廊在桌面端限制内容宽度并居中；Service Worker 首次安装不再触发整页刷新，只有更新接管时才刷新；备份导出与下载使用 Blob/ObjectURL。
- **状态与存储**：画廊增删改用 ref 合并，避免并发保存丢条目；画廊加载完成前新增的条目不会被异步回读覆盖。
- 不改变现有 API Key、隐私模型、部署方式与相对路径 `base: './'`。

## Capabilities

### New Capabilities

- `image-hub-gallery`: 本地画廊条目的复制、下载、删除与备份恢复契约。
- `image-hub-ai-generation`: AI 生图引擎的可用性、失败提示、结果落库与提示词润色生命周期。
- `image-hub-meme-maker`: 表情包画布的贴纸不透明度、导入底图适配与文字编辑入口。
- `image-hub-creator-space`: 创意画坊水印/卡片/头像三种模式的输出格式与大图处理边界。

### Modified Capabilities

- `image-hub-studio`: 增加滤镜与像素提交的组合规则、触摸绘制、历史栈上限与跨域导出提示。
- `image-hub-app-shell`: 增加桌面端内容宽度约束与 Service Worker 更新刷新时机。

## Impact

- 代码：`image-hub-pwa/src/components/{SearchHub,Studio,MemeMaker,CreatorSpace,Gallery,Settings,AIGenerator}.tsx`、`src/context/AppContext.tsx`、新增 `src/utils/image.ts`、`src/index.css`、`index.html`、`public/sw.js`。
- 依赖：不新增运行时依赖，继续使用 React 19、Vite 8、localforage、lucide-react。
- 测试：无既有单测；以 `npm run build`（含 `tsc -b`）+ Playwright 浏览器走查作为验证。验证脚本临时放在项目内，完成后删除。
- 兼容性：不改变存储键、备份 JSON 结构、Service Worker 的预缓存范围与 GitHub Pages 子路径部署方式。
