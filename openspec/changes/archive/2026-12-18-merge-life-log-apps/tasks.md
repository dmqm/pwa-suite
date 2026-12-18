# Tasks

## 1. 规格与删除图像工坊

- [x] 1.1 建立 `merge-life-log-apps` 变更并写入提案、规格增量、设计与任务，运行 `openspec validate merge-life-log-apps --strict` 通过。
- [x] 1.2 删除 `image-hub-pwa/` 与 `portal/icons/apps/image-hub.svg`，清理门户、构建脚本、根脚本、文档与图像工坊主规格引用。
- [x] 1.3 在 `portal/js/config.js` 与 `portal/sw.js` 加入生活簿卡片/图标/`SUB_APPS`，移除图像工坊并递增门户 `CACHE_NAME`。

## 2. 新建生活簿工程与统一外壳

- [x] 2.1 创建 `life-log-pwa/` 工程骨架：`package.json`、`vite.config.ts`、`tsconfig*.json`、`eslint.config.js`、`index.html`、图标与 `src/main.tsx`。
- [x] 2.2 实现 `src/App.tsx` 外壳、hash 路由与「今天 / 日常 / 收藏 / 我的」导航，兼容 390×844 与 1440×1200。
- [x] 2.3 实现 `TodayPage` 聚合四模块计数、快捷创建入口与最近记录流。
- [x] 2.4 实现 `DailyPage`（日记/健康）与 `CollectionPage`（物品/影音）分段切换和模块承载容器。

## 3. 迁移四个模块

- [x] 3.1 复制日记模块到 `src/modules/diary/`，适配 `DiaryModule` 与模块样式作用域，保留列表/日历/详情/表单/设置/提醒。
- [x] 3.2 复制收纳模块到 `src/modules/things/`，适配 `ThingsModule` 与模块样式作用域，保留概览/清单/空间/设置与主题。
- [x] 3.3 复制影音模块到 `src/modules/video/`，适配 `VideoModule` 与模块样式作用域，保留片库/统计/详情/表单。
- [x] 3.4 复制健康模块到 `src/modules/health/`，适配 `HealthModule` 与模块样式作用域，保留指标/趋势/日志/汇总/设置。
- [x] 3.5 验证模块样式隔离：外壳与四模块切换后变量不互相串色，固定遮罩与抽屉层级正常。

## 4. 数据兼容与统一备份中心

- [x] 4.1 保持四个既有 Dexie 数据库名与表结构不变，确认生活簿直接读取旧应用已有数据。
- [x] 4.2 实现 `MePage` 数据总览与按模块导出（日记 JSON/Markdown、收纳 JSON、影音 JSON、健康 JSON）。
- [x] 4.3 实现旧版日记/收纳/健康备份与新版影音备份的自动识别、完整校验、确认与导入恢复，失败不修改现有数据。

## 5. 构建、验证与收尾

- [x] 5.1 `npm --prefix life-log-pwa ci && npm --prefix life-log-pwa run build && npm --prefix life-log-pwa run lint` 全部通过。
- [x] 5.2 生产构建预览下用 390×844 与 1440×1200 走查四大模块核心流程、今天页、备份导出与导入，控制台无未捕获错误。
- [x] 5.3 验证旧应用数据在生活簿可见、并行新增互相同步、离线冷启动与门户入口/缓存刷新正常。
- [x] 5.4 更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md` 与 `life-log-pwa/README.md`，确认无图像工坊残留引用。
- [x] 5.5 勾选任务，归档变更并运行 `openspec validate --all --strict`、`openspec list`，确认 `git status` 无构建产物与临时文件。
