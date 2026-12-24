# Proposal

## Why

用户为生活簿（`life-log-pwa`）选定新名称「岁时记」：取自《荆楚岁时记》，寓意按四时岁时记下日常点滴，比「生活簿」更有辨识度，也与现有米纸、松绿、宋体标题的视觉气质一致。本次变更只更换应用展示品牌，不改变目录、部署路径与本地数据。

## What Changes

- **应用品牌更名**：界面品牌、页面标题、移动端品牌条与侧栏印章、Web App Manifest 的 `name` / `short_name`、页面描述与门户卡片统一由「生活簿」改为「岁时记」；侧栏与移动端品牌印章首字由「生」改为「岁」。
- **导出与提示文案统一**：备份导出文件名统一以 `岁时记_` 开头；模块内仍带有旧应用名的导出文件名、Markdown 标题、校验错误与导入识别提示改为中性模块名（日记/收纳/影音/健康/打卡备份）。
- **门户与缓存**：`portal/js/config.js` 卡片名称改为「岁时记」，门户页面描述与 manifest 描述同步更新，`portal/sw.js` 递增 `CACHE_NAME`。
- **文档与规格同步**：更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md`、`life-log-pwa/README.md` 及 OpenSpec 当前规格中的品牌称谓，并修正 `portal-app-return` 规格里仍按 10 个子应用计算的过时表述。
- **保持不变的兼容面**：目录与部署路径 `life-log-pwa/`、门户 `url` 与 `SUB_APPS`、IndexedDB 数据库名（`DiaryDatabase` 等）、`localStorage` 键（`habit_tracker_data` 等）、备份格式标识（`diary-pwa-backup`、`health-log-pwa-backup`、`video-log-pwa-backup`、小日常加密包字段）与包名均不修改。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `life-log-app`：当前规格中的品牌称谓由「生活簿」改为「岁时记」，补充安装与标题品牌场景；旧数据兼容与五模块能力保持不变。
- `portal-app-return`：示例与缓存隔离场景中的应用名改为「岁时记」，子应用数量从 10 修正为 5。

## Impact

- 修改：`life-log-pwa/src/**`、`life-log-pwa/index.html`、`life-log-pwa/vite.config.ts`、`life-log-pwa/public/icon.svg`、`portal/js/config.js`、`portal/index.html`、`portal/manifest.json`、`portal/sw.js`、`portal/icons/apps/life-log.svg`、根文档与 OpenSpec 规格。
- 不修改：部署目录/URL、存储键、数据库结构、备份格式解析逻辑、旧备份兼容能力。
- 风险：已安装用户的主屏幕图标名称会在浏览器刷新 manifest 后更新为「岁时记」；应用地址不变，既有本地数据与书签继续可用。
