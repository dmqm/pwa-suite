# Tasks

## 1. 规格与品牌文案

- [x] 1.1 建立 `rename-life-log-brand` 变更并写入提案、规格增量、设计与任务，运行 `openspec validate rename-life-log-brand --strict` 通过。
- [x] 1.2 更新生活簿界面品牌、标题、Manifest、图标 aria-label 与「我的」页文案为「岁时记」。
- [x] 1.3 统一导出文件名前缀与旧品牌备份提示/错误文案，保持备份格式标识不变。
- [x] 1.4 更新门户卡片、页面描述、manifest 描述并递增 `portal/sw.js` 的 `CACHE_NAME`。
- [x] 1.5 更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md`、`life-log-pwa/README.md`。

## 2. 验证与收尾

- [x] 2.1 执行 `npm --prefix life-log-pwa run build` 与 `npm --prefix life-log-pwa run lint`。
- [x] 2.2 用生产构建预览在 390×844 与 1440×1200 视口检查门户卡片、生活簿标题与品牌条、Manifest 名称与导出/隐私文案，控制台无未捕获错误。
- [x] 2.3 勾选任务，归档变更并运行 `openspec validate --all --strict`、`openspec list`，确认无构建产物或临时文件进入提交。
