# Tasks

## 1. 规格与门户清理

- [x] 1.1 建立 `retire-merged-legacy-apps` 变更并写入提案、规格增量、设计与任务，运行 `openspec validate retire-merged-legacy-apps --strict` 通过。
- [x] 1.2 删除五个旧应用目录与 `portal/icons/apps/` 下对应 5 个 SVG。
- [x] 1.3 更新 `portal/js/config.js`、`portal/sw.js`（放行名单、预缓存与 `CACHE_NAME`）、`portal/index.html`、`portal/manifest.json`。
- [x] 1.4 更新 `scripts/build-site.sh` 与根 `package.json`，移除五个旧应用的构建与开发脚本。

## 2. 生活簿与文档同步

- [x] 2.1 更新 `life-log-pwa/src/components/MePage.tsx` 中关于旧应用仍在门户的过时说明。
- [x] 2.2 更新 `life-log-pwa/README.md`、根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md`，移除旧应用入口与命令说明。
- [x] 2.3 退役六个旧能力规格（逐条 `REMOVED Requirements`），更新 `life-log-app` 与 `app-center-portal` 增量规格。

## 3. 验证与收尾

- [x] 3.1 执行 `npm --prefix life-log-pwa ci`、`npm --prefix life-log-pwa run build`、`npm --prefix life-log-pwa run lint`。
- [x] 3.2 校验门户清单、图标、`SUB_APPS`、`PRECACHE` 与构建脚本一致，无旧应用残留引用；`bash -n scripts/build-site.sh` 通过。
- [x] 3.3 用生产构建预览在 390×844 与 1440×1200 视口打开门户与生活簿核心流程，控制台无未捕获错误；确认旧应用卡片消失、生活簿数据与备份说明正常。
- [x] 3.4 勾选任务，归档变更并运行 `openspec validate --all --strict`、`openspec list`，确认 `git status` 无构建产物与临时文件。
