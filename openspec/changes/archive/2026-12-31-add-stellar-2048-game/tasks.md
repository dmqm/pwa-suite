# Tasks

## 0. 规格、契约与团队脚手架（Lead）

- [x] 0.1 建立 OpenSpec 变更 `add-stellar-2048-game`：`proposal.md`、`design.md`、`tasks.md`、`specs/stellar-2048-game/spec.md`、`specs/portal-app-return/spec.md`，明确引擎/数据/界面/动效契约与团队文件所有权。
- [x] 0.2 组建团队并分派互不冲突的文件所有权：引擎（`src/core/` + `tests/core.test.mjs`）、数据（`src/data/` + `tests/data.test.mjs`）、视觉（`styles.css` + `public/icon.svg` + `apple-touch-icon.png` + `portal/icons/apps/stellar-2048.svg`）、界面控制与音效特效（`index.html` 协作、`main.js`、`audio.js`、`effects.js`）、独立验收（只读审计与浏览器走查）。
- [x] 0.3 在 `stellar-2048-pwa/` 建立单文件构建脚手架：`package.json`（dev/build/preview 8797/test）、`package-lock.json`、`vite.config.js`（`base:'./'`、`viteSingleFile`、预缓存生成插件、preview 8797）、`public/manifest.json`、`public/sw.js`、`public/sw-precache.js`、`src/js/portal-return.js`（复制并 md5 核对）、`index.html` 完整 DOM 钩子与首帧主题脚本，执行 `npm ci` 装好依赖。
- [x] 0.4 运行 `openspec validate add-stellar-2048-game --strict`，校验通过后进入实现。

## 1. 引擎（core 纯逻辑，引擎成员）

- [x] 1.1 实现 `src/core/rng.js`：`hashStringToSeed`（FNV-1a + Murmur 收尾）、`createRng`（mulberry32）、`shuffle`（不改原数组）。
- [x] 1.2 实现 `src/core/ranks.js`：`TILE_RANKS` 12 档、`tileClassFor`、`getNextRank`、`rankProgress`、`formatRankName`。
- [x] 1.3 实现 `src/core/engine.js`：`SIZE/CELL_COUNT/TARGET/HISTORY_LIMIT/SPAWN_FOUR_RATE/DAILY_TILE_GOAL`、`randomSeed`、`createInitialState`、`spawnFor`（确定性 90% 2 / 10% 4）、`move`（四向紧贴、单次合并、计分、生成、`slides/merges/spawned/gained`、胜负状态）、`acknowledgeWin`、`isGameOver`、`getAvailableMoves`、`getMaxTile`、`getEmptyIndices`、`indexToRC/rcToIndex`、`cloneState/serializeState`、健壮 `restoreGameState`。
- [x] 1.4 编写 `tests/core.test.mjs` 覆盖 rng/ranks/初始生成/四向移动/合并只合一次/无效移动无副作用/确定性生成/胜利与继续/结束/恢复校验/自愈；`node --test tests/core.test.mjs` 全绿。

## 2. 数据（data 存储与统计，数据成员）

- [x] 2.1 实现 `src/data/storage.js`：单键 `stellar-2048.v1`、`defaultSettings/normalizeSettings/defaultData/loadData/saveData/buildBackup/validateBackup/restoreBackup/clearAllData`，注入 storage、损坏降级、坏对局隔离、严格备份校验且失败不写存储。
- [x] 2.2 实现 `src/data/daily.js`：`DAILY_GOAL=256`、`getDateKey`（本地日期）、`shiftDateKey`、`getDailySeed`、`getDailyMeta`、星期/日期中文标签、`isDailyCompleted`、`getDailyStreak`、`getLastNDays`、`recordDailyProgress`（最佳只增不减、完成日期去重、bestStreak 重算）。
- [x] 2.3 实现 `src/data/stats.js`：`defaultStats/normalizeStats/recordClassicStart/recordClassicProgress/recordClassicWin`，纯函数不改入参。
- [x] 2.4 实现 `src/data/achievements.js`：12 个成就定义（id/name/description/glyph）与 `findNewAchievements` 条件判定、跳过已解锁、跨模式最高星块/连合、无损登星依赖 `usedUndo`。
- [x] 2.5 编写 `tests/data.test.mjs` 覆盖存储往返/损坏降级/备份校验/每日日期种子连胜 7 天/统计累计/12 成就逐项与去重；`node --test tests/data.test.mjs` 全绿。

## 3. 界面视觉、动效与控制器（界面成员 + 特效成员）

- [x] 3.1 完成 `src/styles.css`：设计令牌、星夜/晨曦双主题、星点极光背景、顶栏/双栏布局/侧栏卡片、棋盘与星块位移公式、2→4096 独立星块配色与 8192 超级样式、2048 星环/4096 极光、弹层/弹 toast/成就提示条样式、输入与方向键、进度条与图鉴、焦点环与 `.sr-only`、`prefers-reduced-motion` 与 `data-effects="lite"` 降级、`pwa-portal-parent` 顶部偏移；390×844 与 1440×1200 首屏无横向滚动。
- [x] 3.2 完成 `src/effects.js`：`createBoardEffects(canvas)` 的 `setEnabled/resize/emit/celebrate/clear/destroy`，DPR 画布、星屑粒子与光环、颜色随星块档位、粒子上限与生命周期、ResizeObserver、禁用时清空且 no-op。
- [x] 3.3 完成 `src/audio.js`：`createAudio()` 的 `setEnabled/play/unlock`（move/merge/spawn/undo/win/over/achievement/daily/tap，合成随档位升调、连合叠加）与 `vibrate(pattern)`，全部异常静默。
- [x] 3.4 完成 `src/main.js`：启动加载/清洗过期每日/主题应用/首次开局；棋盘构建与星块 DOM 动画编排（`SLIDE_MS`、ghost、merged/new、锁定与撤销重建）；键盘/滑动/方向按钮；撤销/新局/确认；每日星图（确定性、点亮 256、连胜、跨零点、独立存档）；胜利/结束弹层；统计/图鉴/成就展示；设置（主题/音效/震动/特效）；备份导出/导入/清空；成就与每日提示；toast；Service Worker 注册。
- [x] 3.5 完成品牌与安装图标：`public/icon.svg`、`public/apple-touch-icon.png`（180×180）、`portal/icons/apps/stellar-2048.svg`（96×96，与现有应用图标同构），并校验 PNG 尺寸。

## 4. 门户与 PWA 集成（Lead）

- [x] 4.1 `portal/js/config.js` 新增「星合 2048」卡片；新增 `portal/icons/apps/stellar-2048.svg`；`portal/sw.js` 更新 `SUB_APPS`、`PRECACHE`、`CACHE_NAME = 'pwa-hub-v26'`。
- [x] 4.2 `scripts/build-site.sh` 增加 `build_app "stellar-2048-pwa"`；根 `package.json` 增加 `dev:stellar` / `build:stellar`。
- [x] 4.3 核对 `src/js/portal-return.js` md5 与 `animal-match-pwa` / `sudoku-pwa` / `travel-spots-pwa` / `three-body-pwa` 一致；`public/sw.js` 缓存前缀与可用壳校验正确；`vite.config.js` 生成预缓存清单。

## 5. 验证（Lead + 独立验收成员）

- [x] 5.1 单测与构建：`npm --prefix stellar-2048-pwa test` 全部通过；`npm --prefix stellar-2048-pwa run build` 通过，检查 `dist/index.html` 单文件无外链、`dist/sw-precache.js` 条目全部存在、manifest 相对路径正确。
- [x] 5.2 真实浏览器走查（Edge，preview 8797 / `_site` 门户）：390×844 与 1440×1200 截图对比，核对首屏、无横向滚动、明暗主题、星块分档、动画、胜负弹层、统计/成就、设置、方向按钮与键盘/滑动。
- [x] 5.3 核心玩法与数据场景逐条验收：合并规则、无效移动、撤销 20 步与随机序列、新局确认、每日确定性/点亮 256/连胜/跨零点、胜利继续、结束、刷新恢复两种模式、损坏存档降级、备份导出→清空→导入往返、非法备份拒绝、设置持久化、成就条件。
- [x] 5.4 离线与门户专项：生产构建 + 门户 `_site` 预览，从门户卡片进入、胶囊栏不遮挡、一次返回、浏览器后退一次返回；Service Worker 就绪后断网刷新与核心操作；缓存只清自身前缀；`manifest.json` 导航不污染离线壳；直接打开子应用返回门户。
- [x] 5.5 独立验收成员对照 OpenSpec 全部 Scenario 做只读审计与浏览器复核（220 项，分 core/daily/classic/state/a11y/mobile-portal 六组），问题清单修复后复测：补齐统计弹层最高单步连合/每日最高分/星块/累计点亮与完成日期记录列表；修正历史最高 4096 进度条「已达最高星阶」；初合星光改为首步实际合成才解锁；移动动画期间打开帮助/统计/每日/设置弹层不吞结算；Service Worker 每次导航补齐被清空的预缓存；周轨迹星标角标不只依赖颜色；同步规格（2,4,2,2 左移为 2,4,4、恢复弹层不重复宣称新纪录、新标签页默认经典、模态弹层覆盖胶囊栏等）。

## 6. 文档与归档（Lead）

- [x] 6.1 更新根 `README.md`（访问地址、应用列表、仓库结构、开发/构建命令、测试说明）、`AGENTS.md`（7 个应用、目录职责、命令、验证矩阵、规格覆盖）、`DEVELOPMENT.md`（验证矩阵、7 子应用、横切清单）。
- [x] 6.2 编写 `stellar-2048-pwa/README.md`（功能、命令、目录、数据键与备份格式、离线/门户说明）与 `DESIGN.md`（视觉概念、Token、布局、星块、动效、无障碍）。
- [x] 6.3 勾选任务，运行 `openspec archive add-stellar-2048-game --yes`、`openspec validate --all --strict`、`openspec list`；主规格含 `stellar-2048-game`（16 条需求）、`portal-app-return` 已更新为 7 个应用且无残留增量标题；`validate --all --strict` 15/15 通过，无活跃变更。
- [x] 6.4 提交、合并到 main、推送并清理 worktree/临时文件，`git status` 无构建产物。
