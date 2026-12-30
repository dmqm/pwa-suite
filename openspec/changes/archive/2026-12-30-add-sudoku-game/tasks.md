# Tasks

## 0. 规格与脚手架

- [x] 0.1 复核 `openspec/changes/add-sudoku-game/spec.md` 与 `design.md` 的契约一致：core 文件为 `src/core/{rng,difficulty,sudoku,generator,hints,game}.js`，data 文件为 `src/data/{storage,daily,stats,achievements}.js`，难度 id 为 `easy/medium/hard/expert`、显示名为 `入门/进阶/挑战/大师`。
- [x] 0.2 在 `sudoku-pwa/` 建立单文件构建脚手架：`package.json`（dev/build/preview 8795/test 脚本，仅开发依赖 `vite` 与 `vite-plugin-singlefile`）、`vite.config.js`（`base: './'`、`viteSingleFile`、dev 5173、preview 8795、构建时生成 `dist/sw-precache.js` 并修正 manifest 相对路径与 id）、`index.html`；`npm --prefix sudoku-pwa ci` 装好依赖。
- [x] 0.3 建立 `src/core/`、`src/data/`、`src/js/`、`public/` 目录与前端文件（无 `src/ui/`，界面逻辑在 `src/main.js` + `index.html` + `styles.css` + `extras.css` + `audio.js`），创建 `public/manifest.json`（名称「九章数独」、`id: 'jiuzhang-sudoku-local'`、standalone、`start_url`/`scope` 相对）、`public/icon.svg`、`public/apple-touch-icon.png` 与样式入口。

## 1. 内核（core 纯逻辑）

- [x] 1.1 实现 `src/core/rng.js`：`hashStringToSeed`（FNV-1a + Murmur 收尾）、`createRng`（mulberry32）、`shuffle`（Fisher–Yates 返回新数组，无 `randInt`）；保证同一字符串种子两次生成完全相同的序列，生成逻辑不依赖 `Math.random`。
- [x] 1.2 实现 `src/core/difficulty.js`：四档难度 id/显示名/描述/`clueRange`（easy 38–42、medium 32–36、hard 27–31、expert 23–27）、默认 `easy`、未知 id 回退 `easy` 与 `getDifficulty`。
- [x] 1.3 实现 `src/core/sudoku.js`：81 格索引与行列宫辅助、`parseGrid`/`formatGrid`、`peersOf`、`isValidSolved`、`getConflicts`、`countSolutions(grid, 2)`、`solveGrid`；用已知多解、无解、唯一解题样本验证求解与计数正确。
- [x] 1.4 实现 `src/core/generator.js`：`generateSolved`、180° 旋转对称挖空（40 组镜像格对 + 中心格，每步 `countSolutions(puzzle, 2) === 1`）、`ratePuzzle` 人类技巧评级（裸单/隐单/锁定候选/显性数对/隐性数对/显性三数组）、按难度验收与重试上限（easy 24 / medium 32 / hard 128 / expert 320；hard 96 次后、expert 128 次后放宽 `rating.solved`）、范围内最优唯一解回退、`id = difficulty-seed`、`symmetry = 'rotational-180'`；验证四档线索范围、唯一解、同一 `difficulty + seed` 可复现。
- [x] 1.5 实现 `src/core/hints.js`：`findHint(grid, solution)` 无选中格参数，按 `fix-error`（已填错误格覆盖为正确值）→ `naked-single` → `hidden-single` → `reveal`（扫描顺序首个空格）优先级返回 `{ index, value, technique, title, explanation, highlights }` 或 `null`；中文解释含坐标/数字。
- [x] 1.6 实现 `src/core/game.js`：`HISTORY_LIMIT = 200`，`status` 为 `'playing' | 'won'`、`paused` 独立布尔、`notes` 为 0–511 位掩码、`history/future` 快照 `{ board, notes, mistakes, hintsUsed }`；实现选格/移动、填数（含替换）、笔记切换、擦除、多步撤销/重做（还原棋盘、笔记、失误与提示次数，不回退 `elapsedMs`）、自动清理同行列宫候选笔记（按 `autoCleanNotes`）、即时判错/失误计数（按 `autoCheck`）、满盘错误 `fullWrong`、完成判定、暂停、`applyHint`、`fillNotes`、`getDigitCounts`/`getRemainingCounts`、`serializeGame` 与健壮 `restoreGame`（恢复后 `paused` 恒为 `false`）。
- [x] 1.7 编写并运行 Node 测试 `tests/core.test.mjs`（38 项）与 `tests/data.test.mjs`（31 项）：`npm --prefix sudoku-pwa test` 共 69 项通过，覆盖生成唯一解/线索范围/技巧评级/旋转对称、提示优先级与 `applyHint`、笔记/撤销重做/判错开关/完成/恢复、存储降级、备份校验、每日连胜与 7 成就。

## 2. 数据（data 存储与统计）

- [x] 2.1 实现 `src/data/storage.js`：三个固定键（`jiuzhang-sudoku.current.v1`、`jiuzhang-sudoku.settings.v1`、`jiuzhang-sudoku.stats.v1`）；默认设置 `{ theme:'system', autoCheck:true, autoCleanNotes:true, sound:true, haptics:true }`；容错读写与清洗、损坏 JSON 返回安全默认值且读取阶段不回写、storage 不可用/抛错静默降级、`clearAllData` 只删三个键；备份格式 `{ app:'jiuzhang-sudoku', version:1, exportedAt, data:{ settings, stats, current } }`、严格校验（`current` 经 `restoreGame` 清洗失败则整体拒绝）、校验通过才替换三键且写入失败尽力回滚。
- [x] 2.2 实现 `src/data/daily.js`：`getDateKey`（本地 `YYYY-MM-DD`，不用 `toISOString` 截取）、`shiftDateKey`、`getDailyMeta`（`seed = hashStringToSeed('jiuzhang-daily:' + dateKey)`、固定 `medium`、星期与中文日期）、`generateDailyPuzzle`、`getDailyRecord`、`getDailyStreak(completed, todayKey)`（今天已完成从今天向前；今天未完成从昨天向前；昨天也未完成则 0；`best` 扫描全部日期求历史最长）、`getLastNDays(completed, todayKey, 7)`；断言连续、断签、当天未完成等口径。
- [x] 2.3 实现 `src/data/stats.js`：实际结构 `{ version:1, games:{ played, won, totalMs, byDifficulty:{ easy:{played,won,bestMs,totalMs}, ... } }, daily:{ completed }, achievements, updatedAt }`；`recordGameStart`（每次新开局加 1、恢复不重复）、`recordGameResult`（`games.won/totalMs`、各难度 `bestMs` 刷新判断 `isBest`、每日 `completed` 仅在用时→失误→提示更优时更新、调用成就判定并返回 `{ stats, isBest, newAchievements, daily }`）、`getWinRate`（无开局返回 `null`，界面显示 `—`）、`getBestMs`、`getTotalPlayed`、`getDailyRecord`；无 `gameId`/`longestStreak`/`lastCompletedDate` 字段。
- [x] 2.4 实现 `src/data/achievements.js`：7 个成就实际 id 与名称——`first-solve` 初解、`no-hint` 一气呵成、`flawless` 明察秋毫、`master-solve` 登峰造极、`daily-3` 日拱一卒、`daily-7` 七日常明（glyph「耀」）、`ten-wins` 十局成章；`findNewAchievements` 跳过已解锁并返回本次新解锁 id；验证 0 失误 0 提示同时解锁一气呵成与明察秋毫、每日连胜成就与已解锁不重复。
- [x] 2.5 验证数据往返与异常：导出 → 清空 → 导入后 current/settings/stats 逻辑一致（备份含 current 时）；导入非法 JSON、缺 `data`、错误 `app`/`version`、损坏 current 全部拒绝且原数据不变；单键损坏时其他可读键仍恢复；清空后 UI 回写默认设置并开始一局新入门题。

## 3. UI 与交互

- [x] 3.1 实现品牌视觉与主题：算经刻本现代编辑风格（晨笺 `#E9EFEA` 青瓷纸底/青黛主色/朱砂点缀，夜读 `#0F1D1E` 深墨青底/浅青瓷字/柔朱砂），本地衬线数字与宋体标题字体栈、无外部字体/图片；`<head>` 首帧防闪烁脚本；`system` 跟随 `prefers-color-scheme` 并监听变化，手动切换写入设置持久化。
- [x] 3.2 实现响应式布局与首屏：桌面 ≥1024px 居中 `max-width:1120px` 双栏（左棋盘 + 右 318px 侧栏）；移动 <1024px 单栏（侧栏隐藏，经顶栏弹层进入功能）；390×844 首屏包含棋盘、工具行与数字键盘且无横向滚动；81 格棋盘格约 39.4px 为几何上限但整格可点不重叠；其余按钮/数字键触控目标 ≥44×44 CSS 像素。
- [x] 3.3 实现棋盘渲染与状态反馈：给定格/用户数字/笔记候选 3×3 网格；选中格 2px 内描边 + 朱砂三角角标、同行列宫高亮、同数字高亮、错误朱砂描边 + 圆点 + 抖动、提示虚线脉冲、暂停遮罩；选中态与错误态不只依赖颜色。
- [x] 3.4 实现输入与快捷键：点击/触摸选格 + 数字键盘、笔记模式（仅空格可记，可多选/取消）、擦除、撤销/重做、提示、暂停；快捷键 `1–9`、方向键、`Delete/Backspace/0`、`N`、`Z`、`Shift+Z`/`Y`（含 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`、`Ctrl/Cmd+Y`）、`H`、`Space`/`P`、`?`/`/` 玩法说明、`Esc`；弹层打开或焦点在输入控件时不触发全局快捷键；给定格/`won`/`paused` 输入被忽略。
- [x] 3.5 实现 HUD 与计时：常驻用时与失误（`autoCheck` 关闭时失误显示 `—`），提示按钮角标 `#hint-count` 显示本局提示次数；`Date.now()` 累计 + 250ms 刷新；手动暂停与 `visibilitychange` 隐藏自动暂停（回来保持暂停并锁输入）；`pagehide` 保存、`pageshow` 恢复计时；`restoreGame` 恢复后 `paused` 恒 `false`，刷新不会卡暂停遮罩；完成立即停表。
- [x] 3.6 实现完成结算原生 `<dialog>`：展示用时/失误/提示/难度与模式/新纪录/新解锁成就/每日连胜提示；「再来一局」始终按当前难度开始经典新题（每日题从每日弹层重玩），「留在棋盘」关闭结算并锁定完成盘面复盘，「查看统计」打开统计；`winDialogHandled` 保证同一局只结算一次，恢复 `won` 状态不重复记账。
- [x] 3.7 实现设置、统计/成就、每日一题、新局、玩法说明、备份与清空确认弹层（原生 `<dialog>` 焦点管理，Esc/遮罩关闭）：设置项即时生效持久化；统计页展示完成/开局/完成率/累计用时/各难度最佳、每日汇总与 7 天轨迹、7 成就；每日页展示日期/状态/近 7 天轨迹/连胜与最长连胜；备份导出文件名 `jiuzhang-sudoku-backup-YYYY-MM-DD.json`，导入错误提示且不改数据；清空只删三键后回写默认设置并开始入门题。
- [x] 3.8 实现反馈与可访问性收尾：清晰 `:focus-visible` 焦点环、棋盘格 `aria-label`/`aria-selected`、弹层 `aria-labelledby` 与模态语义、`prefers-reduced-motion` 降级、WebAudio 合成短音效与 Vibration 震动（可分别关闭、异常静默）、不支持环境不阻塞玩法。

## 4. PWA 与离线外壳

- [x] 4.1 完善 `public/manifest.json`、`public/icon.svg` 与 `public/apple-touch-icon.png`：品牌「九章数独」、`id: 'jiuzhang-sudoku-local'`、standalone、相对 `start_url`/`scope`、主题色/背景色；确认构建后 `dist/manifest.json` 相对路径、id 与图标正确。
- [x] 4.2 编写 `public/sw.js`：缓存前缀 `sudoku-cache-`、`CACHE_NAME = 'sudoku-cache-v1'`、install/activate 预缓存并容错补齐、activate 只清理自身旧前缀缓存并 `clients.claim`；入口导航 network-first 3 秒超时（覆盖响应体），仅 `text/html`、含 `id="board"` 且长度 > 4000 的可用壳写入请求键与 `./`、`./index.html` 别名；非入口导航与静态资源 cache-first；坏壳就地删除自愈、拒绝把 `manifest.json` 等非 HTML 当离线壳；无可用壳返回最小 503 HTML。
- [x] 4.3 完善 `vite.config.js` 构建插件：`SHELL_URLS` 含 `./`、`index.html`、`manifest.json`、`sw.js`、`sw-precache.js`、`icon.svg`、`apple-touch-icon.png` 及页面引用资源，生成 `dist/sw-precache.js`；`src/main.js` 仅在 `import.meta.env.PROD` 且支持 Service Worker 时注册 `sw.js`（`updateViaCache: 'none'`）。
- [x] 4.4 复制 `src/js/portal-return.js`（实测与动物消消乐/三体/山河集章 md5 一致：`a601a7ebb19e5c71ef15e5adf597899a`），在 `src/main.js` 第一行导入；`.app-shell` 适配 `pwa-portal-parent` 与 `--pwa-portal-bar-height` 顶部偏移，原生 `<dialog>` 位于顶层可覆盖胶囊栏；确认本地 dev/preview 根路径不显示胶囊栏。

## 5. 门户与构建接入

- [x] 5.1 `portal/js/config.js` 的 `APPS` 增加「九章数独」卡片（`id:'sudoku'`、`url:'./sudoku-pwa/'`、`color:'#1E5B63'`、独立图标、`emoji:'🔢'` 与搜索标签）；新增 `portal/icons/apps/sudoku.svg`。
- [x] 5.2 `portal/sw.js`：`SUB_APPS` 增加 `'sudoku-pwa'`；`PRECACHE` 增加 `'./icons/apps/sudoku.svg'`；`CACHE_NAME` 由 `pwa-hub-v24` 递增为 `pwa-hub-v25`。
- [x] 5.3 `scripts/build-site.sh` 增加 `build_app "sudoku-pwa"`；根 `package.json` 增加 `dev:sudoku` / `build:sudoku` 脚本。
- [x] 5.4 用 Git Bash 执行 `bash scripts/build-site.sh`（或 `npm run build`），确认 `_site/sudoku-pwa/` 产物完整、门户 `_site/js/config.js` 含新卡片、`_site/sw.js` 含新预缓存与放行项。

## 6. 验证

- [x] 6.1 构建与单测验证：`npm --prefix sudoku-pwa test` 69 项通过（core 38 + data 31）；`npm --prefix sudoku-pwa run build` 退出 0；确认 `dist/index.html` 为单文件、`dist/sw-precache.js` 生成且列出资源存在、无外部资源引用。
- [x] 6.2 浏览器冒烟（`npm --prefix sudoku-pwa run preview`，8795，真实 Edge）：在 390×844 与 1440×1200 走查首屏布局、桌面双栏、无横向滚动、44px 触控目标、晨笺/夜读跟随与手动持久化、焦点可见、原生 dialog 焦点管理/Esc、减少动态、音效/震动开关。
- [x] 6.3 核心玩法逐场景验收：四档开局与线索范围/技巧区分、唯一解、点击/触摸与全部键盘快捷键（含 `P`、`?`、`Ctrl/Cmd+Z/Y`）、高亮与选中态非颜色提示、笔记多选与自动清理开关、多步撤销重做（失误/提示随历史还原）、擦除、即时判错开/关、满盘错误反馈、提示优先级（fix-error → 裸单 → 隐单 → reveal）与角标计数、计时/手动暂停/页面隐藏自动暂停/刷新恢复不卡暂停/完成停表、结算内容与三个入口。
- [x] 6.4 每日与数据验收：每日同日同题、日期/状态/近 7 天轨迹、重玩不覆盖更优最佳、连胜（今天未完成从昨天起算、最长连胜）、跨零点后重开每日弹层更新；刷新恢复当前局（棋盘/笔记/用时/失误/提示/history/future）；设置持久化；损坏键降级且不影响其他可读键；备份（`data` 包装）导出→清空→导入往返一致；非法导入报错且不改数据；清空后删三键、回写默认设置并开始新入门题。
- [x] 6.5 离线与缓存专项：断网刷新可打开并继续游玩与提示；缓存名 `sudoku-cache-v1` 与旧缓存仅清理 `sudoku-cache-` 前缀；直接导航 `manifest.json` 不污染离线壳；双壳污染非 HTML 时离线返回 503 中文页、单壳污染回退另一有效壳且在线刷新自愈；临时站点 SW 递增到 `sudoku-cache-v2` 后新版本激活、v1 被清理且门户 `pwa-hub-v25` 保留。
- [x] 6.6 门户与返回验收：从 `_site/` 门户点击卡片进入 `./sudoku-pwa/`；门户 SW 不接管子应用；顶部胶囊栏不遮挡内容；点击胶囊与浏览器/系统返回一次回门户；离线返回门户可渲染；本地 dev/preview 根路径无胶囊栏。
- [x] 6.7 逐条核对 `specs/sudoku-game/spec.md` 与 `specs/portal-app-return/spec.md` 全部 Scenario 并勾选任务清单；`openspec validate add-sudoku-game --strict` 通过。

## 7. 文档

- [x] 7.1 更新根 `README.md`：访问地址表、应用列表、仓库结构、开发/构建命令与 `sudoku-pwa` 测试说明加入九章数独。
- [x] 7.2 更新根 `AGENTS.md` 与 `DEVELOPMENT.md`：6 个应用数量与目录职责、`dev:sudoku`/`build:sudoku`、`sudoku-pwa` 的 `npm test`、验证矩阵（构建、预览端口 8795、冒烟重点）、新能力覆盖说明与横切清单。
- [x] 7.3 补充 `sudoku-pwa/README.md`（功能、命令、目录、存储键、备份格式、离线与门户集成）与 `sudoku-pwa/DESIGN.md`（视觉概念、Token、布局、棋盘状态、动效与无障碍）。

## 8. 归档

- [x] 8.1 已使用 OpenSpec 归档流程将 `add-sudoku-game` 归档为 `2026-12-30-add-sudoku-game`：主规格新增 `openspec/specs/sudoku-game/spec.md`（14 条需求），`openspec/specs/portal-app-return/spec.md` 更新为全部 6 个子应用。
- [x] 8.2 已运行 `openspec validate --all --strict`（14 passed, 0 failed）与 `openspec list`（No active changes found），主规格无残留增量标题。
