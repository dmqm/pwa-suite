# Tasks

## 1. 规格与品牌文案

- [x] 1.1 建立 `rename-animal-match-brand` 变更并写入提案、规格增量、设计与任务，运行 `openspec validate rename-animal-match-brand --strict` 通过。
- [x] 1.2 更新 `animal-match-pwa` 页面标题、品牌栏、Manifest、图标 `aria-label` 与主题警告文案为「动物消消乐」，递增手写 Service Worker 缓存版本。
- [x] 1.3 更新门户卡片、页面描述、manifest 描述与图标 `aria-label`，递增 `portal/sw.js` 的 `CACHE_NAME`。
- [x] 1.4 更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md` 与 OpenSpec 当前规格。

## 2. 验证与收尾

- [x] 2.1 执行 `npm --prefix animal-match-pwa run build`。
- [x] 2.2 用生产构建预览在 390×844 与 1440×1200 视口检查门户卡片、应用标题与品牌栏、Manifest 名称，控制台无未捕获错误。
- [x] 2.3 勾选任务，归档变更并运行 `openspec validate --all --strict`、`openspec list`，确认无构建产物或临时文件进入提交；提交、合并到 main、推送并清理 worktree。
