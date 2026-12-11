# ImageHub PWA - 智能搜图、AI生图、设计与表情包制作工坊

这是一个高颜值、体验流畅的 Progressive Web App (PWA)，适配 iPhone (iOS Standalone) 独立 App 模式。

## 🌟 核心功能
1. **在线搜图 & 本地以色搜图**：支持 Pixabay API，无网时无缝降级到本地图库；支持上传图片在本地图库中进行色彩相似度排序。
2. **AI 文本生图**：支持免费免 Key 引擎和硅基流动 (SiliconFlow) 极速引擎，集成 DeepSeek 进行中文提示词翻译润色。
3. **表情包工坊 (iOS Pro)**：支持拖拽移动文字与贴纸，个性化修改字体大小、颜色和描边，支持微信/QQ一键粘贴直发。
4. **创意设计坊**：提供全屏平铺水印防盗图、半透明毛玻璃语录日签海报、微信圆形个性头像框。
5. **图像处理 Studio**：基础参数微调、艺术滤镜（像素画、赛博朋克等）、手绘涂鸦和历史撤销重做栈。

---

## 🔑 API Key 前提

- **需要自备 API Key**：在线搜图（Pixabay）、AI 生图（SiliconFlow）与中文提示词优化（DeepSeek）。Key 在应用内「系统设置」中填写，仅保存在浏览器 `localStorage`。
- **无需 Key 即可使用**：本地图库与以色搜图、内置素材、表情包工坊、创意设计坊、图像处理 Studio，以及 Pollinations 免费生图路径。
- 在线检索失败或未配置 Pixabay Key 时，搜图会自动切到本地图库并重跑当前查询。

---

## 💻 本地运行与预览
在本地安装 Node.js 后，进入项目根目录：

1. **安装依赖**：
   ```bash
   npm install
   ```
2. **启动本地开发服务器**：
   ```bash
   npm run dev
   ```
   启动后可在浏览器中打开：`http://localhost:5173/` 进行体验。

---

## 🚀 部署（GitHub Pages）

本应用是 `pwa-suite` 仓库下的子项目，**不单独建仓库、也不需要在本目录初始化 git**。发布完全由根仓库的统一流水线完成：

- 工作流：`.github/workflows/deploy.yml`，推送到 `main` 分支时触发
- 构建：根 `scripts/build-site.sh` 依次构建各子应用，把本应用的 `dist/` 复制为 `_site/image-hub-pwa/`
- 发布：`peaceiris/actions-gh-pages` 把 `_site/` 推送到 `gh-pages` 分支
- 访问地址：`https://<您的GitHub用户名>.github.io/pwa-suite/image-hub-pwa/`

所有子应用都以 `base: './'` 构建，产物引用 `./assets/...` 相对路径，部署在仓库子目录下也能正常加载。

仓库首次启用时还需要两步仓库设置（都在 GitHub 网页上完成，无需本地 git 操作）：

1. **Settings → Actions → General → Workflow permissions** 选择 "Read and write permissions" 并保存。
2. **Settings → Pages** 中把 **Source** 设为 "Deploy from a branch"，**Branch** 选 `gh-pages`、目录 `/ (root)`，保存。

---

## 📱 苹果 iPhone (iOS PWA) 安装指南

得益于完整的 iOS Viewport 适配和 Safe Area 处理，您可以在 iPhone 上将其作为独立 App 运行：

1. 用 iPhone 自带的 **Safari 浏览器** 打开您的 GitHub Pages 在线地址。
2. 点击 Safari 底部工具栏的 **分享** 按钮（带箭头的方框）。
3. 在弹出的菜单中向下滚动，选择 **“添加到主屏幕” (Add to Home Screen)**。
4. 确认名称并点击右上角的 **“添加”**。
5. 此时，您的 iPhone 桌面上就会出现 ImageHub 图标。点击图标启动，它将以**全屏独立 App** 模式运行，完美避开 Safari 地址栏，且支持完整的离线缓存秒开！
