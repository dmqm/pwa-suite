# Proposal

## Why

pwa-suite 目前有 6 个子应用（岁时记、动物消消乐、九章数独、山河集章、太空奥德赛、三体 · 纪元回响），其中游戏类偏即时反馈与长流程，缺少一个可随时打开、几分钟完成一局的沉静益智入口。新增「九章数独」：本地优先、离线可玩、带书卷气视觉的每日数独 PWA，既补足轻量日常玩法，也把每日一题、统计与成就沉淀为本机长期记录。

## What Changes

- 新增子应用 `sudoku-pwa/`，品牌名「九章数独」，技术形态为原生 JS + Vite + `vite-plugin-singlefile` 单文件构建，`base: './'`，开发端口 5173，预览端口 8795，无运行时网络依赖。
- 标准 9×9 数独核心：行、列、3×3 宫各含 1–9 不重复；给定格不可修改；四档经典难度「入门 / 进阶 / 挑战 / 大师」（`easy / medium / hard / expert`，默认入门），四档线索范围逐档下移（入门 38–42、进阶 32–36、挑战 27–31、大师 23–27），并结合人类技巧评级（裸单、隐性唯一、锁定候选、显性/隐性数对、显性三数组）区分难度；所有题目保证唯一解，采用 180° 旋转对称挖空。
- 每日一题：固定进阶难度，按本地日期确定性生成、跨零日后切换为新日期题目；展示今日日期、状态与近 7 天完成轨迹；重玩只在成绩更优时刷新当天最佳；按连续自然日计算每日连胜与历史最长连胜。
- 完整对局体验：点击/触摸与键盘输入、笔记模式与自动清理候选、多步撤销/重做（同时还原棋盘、笔记、失误与提示次数）、擦除、即时判错（可关，设置字段为 `autoCheck`）与失误计数、提示（先修正已填错误格，再唯一候选/唯一位置并附中文解释，最后逐格揭示）、计时、手动/页面隐藏自动暂停、完成结算、再来一局/留在棋盘/查看统计入口。
- 本地统计与 7 个成就（初解、一气呵成、明察秋毫、登峰造极、日拱一卒、七日常明、十局成章），成就只解锁一次。
- 本地数据三个 `localStorage` 键：`jiuzhang-sudoku.current.v1`（进行中/待复盘对局自动保存，含棋盘、位掩码笔记、用时、失误、提示与 history/future 快照栈）、`jiuzhang-sudoku.settings.v1`、`jiuzhang-sudoku.stats.v1`；损坏时各键独立安全降级且不影响其他可读数据；支持 JSON 备份（`{ app, version, exportedAt, data:{ settings, stats, current } }`）导出/导入与清空全部本地数据。
- 品牌视觉「算经刻本的现代编辑设计」，明暗主题「晨笺 / 夜读」跟随系统并可手动切换持久化；移动端 390×844 与桌面 1440×1200 首屏核心玩法可用，桌面双栏；完整键盘操作、原生 `<dialog>` 模态焦点管理、减少动态效果与音效/震动开关。
- 门户接入：门户应用卡片与图标、门户 Service Worker 放行与预缓存、`scripts/build-site.sh`、根 `package.json` 脚本与仓库文档；入口首行接入与其他 JS 子应用 md5 一致的 `portal-return` 运行时，支持顶部胶囊栏偏移与一次返回门户。
- 独立 Service Worker（`sudoku-cache-` 前缀、当前 `sudoku-cache-v1`）：版本隔离且只清理自身旧缓存；入口导航 network-first 带 3 秒超时并回退可用 HTML 壳，静态资源 cache-first，预缓存清单构建生成，坏壳自愈且不把 `manifest.json` 等非 HTML 当作离线壳。
- 同步更新 `portal-app-return` 能力规格中「全部 5 个子应用」为 6 个（含九章数独），并补充九章数独返回场景。

## Capabilities

### New Capabilities

- `sudoku-game`: 定义九章数独的完整用户可观察行为——标准规则与输入、四档经典难度与唯一解生成、每日一题与连胜、笔记/撤销重做/自动清理、判错/提示/完成判定、计时暂停与结算、统计与成就、本地存档与备份、视觉主题/响应式/可访问性，以及门户集成与离线 PWA 缓存策略。

### Modified Capabilities

- `portal-app-return`: 将「子应用统一的返回应用中心入口」从全部 5 个 pwa-suite 子应用更新为全部 6 个（加入九章数独），保留原有全部 Scenario，并新增九章数独从任意对局/弹层状态一次返回门户的 Scenario。

## Impact

- 新增目录：`sudoku-pwa/`（`package.json`、`vite.config.js`、`index.html`、`src/main.js`、`src/audio.js`、`src/styles.css`、`src/extras.css`、`src/core/`、`src/data/`、`src/js/portal-return.js`、`public/manifest.json`、`public/sw.js`、`public/sw-precache.js`、`public/icon.svg`、`public/apple-touch-icon.png`、`tests/`、`README.md`、`DESIGN.md`）。
- 新增门户图标：`portal/icons/apps/sudoku.svg`。
- 修改根文件：`portal/js/config.js`（新增卡片）、`portal/sw.js`（`SUB_APPS` 增加 `sudoku-pwa`、`PRECACHE` 增加新图标、`CACHE_NAME` 由 `pwa-hub-v24` 递增为 `pwa-hub-v25`）、`scripts/build-site.sh`（新增 `build_app "sudoku-pwa"`）、根 `package.json`（`dev:sudoku` / `build:sudoku`）、`README.md`、`AGENTS.md`、`DEVELOPMENT.md`。
- 依赖：仅开发依赖 `vite` 与 `vite-plugin-singlefile`；不新增后端、云存储、外部字体/图片/音频或第三方网络服务。
- 数据：仅浏览器本地存储三个 `jiuzhang-sudoku.*.v1` 键，支持 JSON 备份导入导出，不上传任何数据。
- 测试：`sudoku-pwa` 自带 Node 测试 `npm test`（`tests/core.test.mjs` + `tests/data.test.mjs`，实测 69 项通过，覆盖纯逻辑与数据层，不覆盖 UI/浏览器交互）。
- 不在本次范围：数独变体（杀手数独/X 数独等）、多人对战、账号与云同步、排行榜、主题商店、经典模式自定义难度、手写固定题库。
