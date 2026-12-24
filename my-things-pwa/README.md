# 收纳簿 PWA (My Things)

一款专为个人物品整理与收纳设计的渐进式 Web 应用 (PWA)。灵感来源于 iOS 同名应用，采用现代 iOS 设计语言设计，支持 **100% 离线使用**，无需后端服务器，数据完全保存在您的本地浏览器中。

---

## ✨ 核心特性

- 📱 **iOS 质感视觉**：完美的毛玻璃效果（Glassmorphism）、自适应系统深色/浅色模式、弹性交互动画与移动端安全区域适配（Safe Area）。
- 🔌 **离线优先 (Offline-First)**：采用 PWA Service Worker 预缓存全部静态资源，搭载 `IndexedDB` 本地数据库，无网环境也可正常登记、修改和浏览物品。
- 📊 **多维数据统计**：
  - 概览看板展示物品总数、分类款式、资产总估值。
  - 保质期智能监控，针对“过期”和“30天内临近到期”的食品、药品等物品发出颜色预警。
  - 分类物品占比统计。
- 📦 **层级空间收纳**：支持无限层级的虚拟收纳空间管理（例如：`家 > 客厅 > 电视柜 > 第二抽屉`），并能够快速查看某空间层级下的所有物品。
- 🔍 **高效检索与过滤**：支持关键词全文搜索（匹配名称、备注、标签），以及按分类、空间和自定义标签（Tag）等多维度联合筛选。
- 📸 **图片录入与智能压缩**：允许为物品拍照或上传照片。保存前在客户端用 Canvas 做启发式压缩——最长边缩到 800px，再以 JPEG 质量 0.7 编码，用于减小体积；但压缩不保证单张小于 200KB，超大原图仍可能占用较多浏览器存储。
- 💾 **数据备份与安全**：提供一键“导出 JSON”备份和“导入 JSON”恢复功能，支持用户自主在多台设备迁移数据。

---

## 🛠️ 技术栈

- **核心框架**：React 19 + TypeScript + Vite 8
- **本地存储**：IndexedDB (使用 **Dexie.js** 及其 `dexie-react-hooks` 响应式查询绑定)
- **图标系统**：Lucide React (线条风格 iOS 拟物图标)
- **PWA 支持**：`vite-plugin-pwa` (自动化 Service Worker 及清单管理)
- **部署发布**：由 `pwa-suite` 根仓库的 GitHub Actions 统一构建并发布到 GitHub Pages（本应用内不含 `.github/`）

---

## 🚀 快速开始

### 本地运行

1. **克隆项目并进入目录**：
   ```bash
   cd my-things-pwa
   ```

2. **安装依赖项**：
   ```bash
   npm install
   ```

3. **运行开发服务器**：
   ```bash
   npm run dev
   ```
   这将在本地 `http://localhost:5173/` 启动项目（`vite.config.ts` 使用 `base: './'`，没有子路径前缀）。

4. **进行 PWA 生产环境打包并预览**：
   ```bash
   npm run build
   npm run preview
   ```
   您可以通过浏览器调试工具的 `Application` -> `Service Workers` 栏目检验缓存效果及离线工作状态。

---

## 🌐 部署至 GitHub Pages

本应用**不单独维护 CI**，也没有自己的 `.github/`。仓库 `pwa-suite` 根目录的 `.github/workflows/deploy.yml` 会统一构建全部子应用，把产物复制到 `_site/` 并推到 `gh-pages` 分支。向根仓库 `main` 分支推送代码即自动触发。

- 门户：`https://dmqm.github.io/pwa-suite/`
- 本应用：`https://dmqm.github.io/pwa-suite/my-things-pwa/`

手动部署只需在根目录执行全量构建（`scripts/build-site.sh`）后按根 README 的流程发布，无需在本目录初始化仓库。

---

## 📲 如何安装为桌面 App

由于是标准 PWA，您可以像原生 App 一样将其安装至桌面：

- **iOS (iPhone/iPad)**：使用 Safari 浏览器打开应用网址 -> 点击底部的“分享”按钮 -> 选择 **“添加到主屏幕” (Add to Home Screen)**。
- **Android**：使用 Chrome 浏览器打开 -> 点击右上角菜单 -> 选择 **“安装应用”**。
- **macOS/Windows (Chrome/Edge)**：点击地址栏右侧的“安装”图标即可生成桌面独立窗口应用。

---

## 📝 许可协议

本项目基于 MIT 协议开源。

## 返回应用中心

作为 pwa-suite 子应用部署在门户子目录时，顶部显示统一的小程序式胶囊栏与右侧「返回应用中心」胶囊（`src/lib/portal-return.ts`），应用容器整体位于胶囊栏下方；浏览器/Android 系统返回或点击胶囊一次回到门户首页，直接打开时替换到 `../`。本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。
