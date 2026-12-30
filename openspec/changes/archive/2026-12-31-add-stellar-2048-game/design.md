# Design

## Context

本设计对应 `proposal.md` 与 `specs/stellar-2048-game/spec.md`，记录 pwa-suite 第 7 个子应用 `stellar-2048-pwa/`（品牌「星合 2048」）的落地方案与团队接口契约。仓库约束来自 `AGENTS.md` 与 `DEVELOPMENT.md`：

- 假 monorepo，无根级依赖；新应用自带 `package.json` / `package-lock.json`，只使用开发依赖 `vite@^5.2.11` 与 `vite-plugin-singlefile@^2.3.3`。
- 单文件构建：`base: './'`、`viteSingleFile`、构建插件生成 `dist/sw-precache.js`；开发端口 5173，预览端口 **8797**（`strictPort`）。
- 门户接入：`portal/js/config.js` 卡片、`portal/icons/apps/stellar-2048.svg`、`portal/sw.js` 的 `SUB_APPS` / `PRECACHE` / `CACHE_NAME`（`pwa-hub-v25` → `pwa-hub-v26`）、`scripts/build-site.sh`、根 `package.json` 的 `dev:stellar` / `build:stellar`、根文档与 `portal-app-return` 规格（6 → 7 个子应用）。
- `src/js/portal-return.js` 必须与其他 4 个 JS 子应用副本完全一致（md5 相同），入口第一行导入；遵守 `pwa-portal-parent` / `--pwa-portal-bar-height` 顶部偏移约定。

## Goals / Non-Goals

**Goals**

- 规则纯正、手感一流：标准 4×4 2048 规则，移动 / 合成 / 生成动画顺滑，粒子、飘分、连合、音效形成完整正向反馈。
- 纯逻辑与数据层可独立单测：`src/core/` 不碰 DOM/存储/网络；`src/data/` 只处理数据模型与 `localStorage`（可注入 storage）。
- 经典 + 每日星图双模式、20 步撤销、12 个成就、统计与图鉴、本地备份、损坏降级。
- 视觉原创且完成度高：深空玻璃星块「星夜」与月白「晨曦」双主题，桌面双栏、移动单栏，390×844 与 1440×1200 首屏可玩。
- 离线 PWA 与门户一次返回完整接入，缓存只清理自身前缀。

**Non-Goals**

- 不做 5×5 或其他尺寸、多人联机、排行榜、账号云同步、外部字体/图片/音频、统计上报、AI 自动演示。
- 不修改其他子应用业务逻辑；不重构门户或构建流程。

## 产品与品牌

- 名称：**星合 2048**；副标题「掌心星图 · 合成登阶」；目录 `stellar-2048-pwa/`；门户 id `stellar-2048`；品牌主色 `#5B4BE8`。
- 主题：`dark`「星夜」深空靛蓝 + 玻璃星块；`light`「晨曦」月白底 + 同色系玻璃星块；默认 `theme: 'system'` 跟随系统。
- 星块等级：2 / 4 / 8 / 16 / 32 / 64 / 128 / 256 / 512 / 1024 / 2048 / 4096，8192 及以上统一使用 `tile-v8192` 超级样式；每级有独立渐变与光晕，2048 与 4096 有星环/流光强调。
- 核心文案：分数 / 最高 / 模式（经典模式、每日星图）/ 最高星块 / 下一星阶 / 撤销 / 新局 / 每日星图 / 统计 / 设置 / 「星合 2048」/「星轨暂歇」/「连合 ×N」/「今日星标已点亮」/「成就解锁」。

## 模块划分与文件所有权

```
stellar-2048-pwa/
  index.html                  # 页面骨架、原生 <dialog>、首帧主题脚本（Lead）
  package.json / package-lock.json
  vite.config.js              # base './'、singlefile、precache、dev 5173、preview 8797（Lead）
  public/
    manifest.json             # 名称「星合 2048」、id 'stellar-2048-local'（Lead）
    sw.js                     # 手写 SW，stellar-2048-cache-v1（Lead）
    sw-precache.js            # 源码占位，构建生成 dist 版（Lead）
    icon.svg / apple-touch-icon.png（Lead + 视觉协作）
  src/
    js/portal-return.js       # 与其它 JS 子应用 md5 一致（Lead，直接复制）
    core/
      rng.js                  # hashStringToSeed、createRng、shuffle（引擎）
      engine.js               # 规则状态机、移动、生成、结束判定、恢复（引擎）
      ranks.js                # TILE_RANKS、getRankClass、getNextRank 等纯常量/辅助（引擎）
    data/
      storage.js              # 单键存档、清洗、备份导入导出（数据）
      daily.js                # 日期键、每日种子/元信息、连胜、近 7 天、每日进度（数据）
      stats.js                # 统计默认值/清洗/经典与每日进度累计（数据）
      achievements.js         # 12 个成就定义与判定（数据）
    audio.js                  # Web Audio 合成音效 + vibrate（界面视觉/特效负责人）
    effects.js                # 棋盘 canvas 粒子特效（界面视觉/特效负责人）
    styles.css                # 设计令牌、主题、布局、棋盘、星块、动效、响应式（界面视觉）
    main.js                   # 主状态机、渲染、输入、弹层、持久化编排（界面控制）
  tests/
    core.test.mjs             # 引擎 + rng + ranks 单测（引擎）
    data.test.mjs             # 数据层单测（数据）
  README.md / DESIGN.md       # 功能、命令、数据/离线说明；视觉设计说明（Lead + 团队汇总）
```

依赖方向：`main.js` → `data` → `core`；`core` 不感知 `data` / DOM；`data` 可依赖 `core/engine.js` 的 `restoreGameState` 与 `core/rng.js` 的 `hashStringToSeed`；`effects.js` / `audio.js` 不依赖业务模块。

## 核心引擎契约（`src/core/`）

### `rng.js`

- `hashStringToSeed(str)`：FNV-1a 32 位 + Murmur 收尾，返回 `>>> 0` 整数；空串也有稳定值。
- `createRng(seed)`：mulberry32，返回 `() => [0,1)` 函数，同一 seed 序列完全一致。
- `shuffle(list, rng)`：Fisher–Yates 返回新数组，不改原数组。

### `ranks.js`

- `TILE_RANKS = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]`。
- `tileClassFor(value)`：2..4096 → `tile-v${value}`，≥8192 → `tile-v8192`；其他返回 `tile-v2`。
- `getNextRank(value)`：返回严格大于 `value` 的下一个 `TILE_RANKS` 元素，没有则 `null`。
- `rankProgress(value)`：返回 `{ prev, next, ratio }`，`ratio` 为 `value` 在 `(prev, next]` 区间的对数进度 `0..1`；`value >= 4096` 时 `next = null, ratio = 1`。`prev` 为小于 `value` 的最近档，最小档 `prev = 0`；`ratio = next ? clamp((log2(value) - log2(prev || 2)) / (log2(next) - log2(prev || 2)), 0, 1) : 1`。界面进度条直接用 `ratio`。
- `formatRankName(value)`：返回中文星阶名（如 2 星尘、4 微光、8 萤火、16 流光、32 星屑、64 星砂、128 星辉、256 星芒、512 星环、1024 星冕、2048 星合、4096 超新星，≥8192 星穹）。

### `engine.js`

常量：`SIZE = 4`、`CELL_COUNT = 16`、`TARGET = 2048`、`HISTORY_LIMIT = 20`、`SPAWN_FOUR_RATE = 0.1`、`DAILY_TILE_GOAL = 256`。

状态（纯 JSON，可持久化）：

```js
{
  size: 4,
  seed: 0,            // uint32
  spawnCount: 0,      // 已生成过的星块总数（含初始 2 个）；决定下一次生成
  nextId: 1,          // 下一个星块 id
  grid: [null | { id: 1, value: 2 }, ...16], // 行优先，index = row * 4 + col
  score: 0,
  moves: 0,           // 有效移动次数
  maxTile: 2,
  won: false,         // 本局是否已达成 2048
  winPending: false,  // 达成 2048 后等待玩家确认「继续挑战」
  keepPlaying: false, // 已确认继续
  over: false,        // 棋盘已满且无可合成
  target: 2048
}
```

导出：

- `randomSeed()`：基于 `Date.now()` 与 `Math.random()` 生成 uint32；仅开局使用，引擎纯函数内部不使用 `Math.random`。
- `createInitialState({ seed = randomSeed() } = {})`：生成 2 个初始星块（spawnCount 0、1），moves/score 为 0，`won/winPending/keepPlaying/over=false`，`maxTile` 为初始两颗较大值。同一 seed 必须得到完全相同棋盘。
- `spawnFor(seed, spawnCount, board?)`：确定性生成 `{ index, value }`；两次随机数由 `createRng((seed ^ Math.imul(spawnCount + 1, 0x9E3779B1)) >>> 0)` 派生，第一次选空格下标（`Math.floor(r() * empties.length)`），第二次决定值（`r() < 0.1 ? 4 : 2`）。`board` 可传 state、长度 16 的 grid 或空格下标数组（省略时视为 16 格全空）；初始与后续生成使用同一公式，保证经典可续存、每日可复现。
- `move(state, direction)`：`direction ∈ 'left' | 'right' | 'up' | 'down'`。若 `state.over || state.winPending` 或方向非法，返回 `{ state, moved: false, gained: 0, merges: [], slides: [], spawned: null }`（state 原样返回）。
  - 逐行/列提取非空星块，按移动方向依次紧贴；相邻等值合并一次（例如 `[2,2,2,2]` 向左 → `[4,4]`，`[4,4,8]` 向左 → `[8,8]` 而非 `[16]`）；新合成星块取新 `id`（`nextId++`），保留在结果格。
  - 只有至少一个星块位置或值发生变化时 `moved = true`：清空的原格移除；`score += 每次合并后的数值总和`；`moves += 1`；然后在空格中按 `spawnFor(seed, spawnCount)` 生成一个新星块（`spawnCount += 1`，新 id）；更新 `maxTile`；若 `maxTile >= target` 且此前 `!won`，置 `won = true`、`winPending = true`；最后 `over = isGameOver(next)`。
  - 无可动时返回 `moved: false`，状态不变、不生成、不加步数、不推进 `spawnCount`。
  - `slides`：每个本次发生位移的旧星块一条 `{ id, value, from, to, merged }`，`from/to` 为 0..15 扁平下标；被合并的两颗旧星块都记 `merged: true` 且 `to` 指向合成结果格；未移动且未合并的星块不记录。
  - `merges`：每次合成一条 `{ id, value, index }`，`id` 为合成后的新星块 id，`value` 为合成后的值，`index` 为结果格；合成顺序按行/列扫描顺序。`gained` 等于各次合成值之和。
  - `spawned`：本次新生成的星块 `{ id, value, index }`，无生成时为 `null`。
- `acknowledgeWin(state)`：返回新状态，`winPending = false`，`keepPlaying = true`；不改 `won`；若此时 `isGameOver(state)` 则 `over = true`。
- `isGameOver(state)`：存在空格返回 `false`；否则检查所有水平/垂直相邻格是否存在等值，存在返回 `false`，否则 `true`。
- `getAvailableMoves(state)`：返回当前可产生变化的合法方向数组（顺序 `left/right/up/down`）；`over` 或 `winPending` 时返回 `[]`。
- `getMaxTile(state)`、`getEmptyIndices(state)`、`indexToRC(index)`、`rcToIndex(row, col)`、`cloneState(state)`（深拷贝，兼容 JSON 序列化），`serializeState(state)`（返回纯 JSON 副本）。
- `restoreGameState(raw)`：健壮校验并清洗，返回合法 state 或 `null`。校验：`grid` 为长度 16 数组；每格 `null` 或 `{ id: 正整数, value: 2 的幂且 2 ≤ value ≤ 2^30 }`；`id` 全局唯一；`seed/spawnCount/moves/score` 必须存在且为有限数值（缺失或非数值返回 `null`），再分别规范化为 uint32 与非负整数；`nextId` 至少为最大 id + 1；`maxTile` 由棋盘重算；`target` 固定 2048；`won = Boolean(raw.won) || maxTile >= 2048`；`winPending = Boolean(raw.winPending) && won`；`keepPlaying = Boolean(raw.keepPlaying)`；`over = isGameOver(state)` 重算（忽略 raw.over）。非法返回 `null`，不抛错。
- 撤销栈不在引擎内：由界面层保存 `state` 快照数组（最多 `HISTORY_LIMIT = 20` 条，超出移除最旧），撤销时取回上一状态。

### 引擎测试要点（`tests/core.test.mjs`）

- rng：`hashStringToSeed` 稳定且非负；`createRng` 同种子同序列、不同种子不同；`shuffle` 不改原数组且为排列。
- ranks：`tileClassFor` 分档与 ≥8192 归并；`getNextRank`；`rankProgress` 单调、端点正确；`formatRankName`。
- 初始：2 个星块、位置不重叠、值 ∈ {2,4}、同 seed 完全一致、不同 seed 有差异。
- 移动：四个方向各覆盖移动、合并、不移动（返回 `moved:false` 且 score/spawnCount/moves 不变）；`[2,2,2,2]→[4,4]`、`[2,2,4]→[4,4]`、`[4,4,8]→[8,8]` 一次只合一次；`slides`/`merges`/`spawned`/`gained` 字段一致；`[2,4,2,2]` 等不连续等值不合并；合并得分正确；每次有效移动只生成 1 个新块且落在空格；无移动不生成。
- 构造辅助：通过 `restoreGameState` 构造指定棋盘（确保 id 合法）。
- 胜利：构造合出 2048 的棋盘，`won/winPending=true`、`moves+1`；`winPending` 时 `move` 无效；`acknowledgeWin` 后可继续 (`keepPlaying=true, winPending=false`)；达到 4096 不重复触发 pending。
- 结束：满盘无可合成 → `over=true`、`getAvailableMoves=[]`、后续 `move` 无变化；满盘但可合成 → `over=false`。
- 恢复：合法状态往返一致；坏 grid 长度、坏值（3、1、0、非数）、重复 id、缺字段、`null` 返回 `null`；`over/maxTile/nextId` 自愈；`won` 与 maxTile 自愈。

## 数据层契约（`src/data/`）

### 存储键与数据结构

唯一键：`STORAGE_KEY = 'stellar-2048.v1'`。

```json
{
  "version": 1,
  "settings": { "theme": "system", "sound": true, "haptics": true, "effects": "full" },
  "stats": {
    "classic": { "bestScore": 0, "bestTile": 0, "gamesPlayed": 0, "wins": 0, "totalMoves": 0, "totalMerges": 0, "highestCombo": 0 },
    "daily": { "bestScore": 0, "bestTile": 0, "highestCombo": 0, "bestStreak": 0, "completedDates": [], "records": {} },
    "updatedAt": 0
  },
  "achievements": {},
  "classic": null,
  "daily": null
}
```

- `settings`：`theme ∈ 'system'|'light'|'dark'`（默认 `system`），`sound/haptics` 布尔（默认 `true`），`effects ∈ 'full'|'lite'`（默认 `full`）；未知值回退默认。
- `achievements`：`{ [achievementId]: unlockedAtMs }`；只保留已定义 id 且值为正数。
- `classic`：`{ state, history, usedUndo, winCredited, savedAt }`（保存前经 `restoreGameState` 清洗；`history` 为至多 20 条合法 state 快照，从旧到新；`usedUndo` 标记本局是否用过撤销；`winCredited` 标记本局 2048 胜利是否已计入 `stats.classic.wins`）。
- `daily`：`{ dateKey, state, history, usedUndo, winCredited, savedAt }`，`dateKey` 匹配 `/^\d{4}-\d{2}-\d{2}$/`；过期日期对局在加载后的界面层丢弃，数据层保留原样读取能力。
- `stats.classic`：`bestScore/bestTile/gamesPlayed/wins/totalMoves/totalMerges/highestCombo` 均非负整数。`totalMoves` 只统计经典模式有效移动；`bestScore/bestTile` 只增不减（撤销不回退）。
- `stats.daily`：`bestScore/bestTile/highestCombo/bestStreak` 非负整数；`completedDates` 去重升序的 `YYYY-MM-DD` 字符串数组；`records` 为 `{ [dateKey]: { score, maxTile, moves } }`，只记录已点亮（达到 256）日期中的最佳成绩（分数更高，或同分时 maxTile 更高、步数更少）。

### `storage.js`

- `STORAGE_KEY`、`defaultSettings()`、`normalizeSettings(raw)`、`defaultData()`、`loadData(storage = defaultStorage())`、`saveData(data, storage = defaultStorage())`、`buildBackup(data, now = Date.now())`、`validateBackup(raw)`、`restoreBackup(raw, storage = defaultStorage())`、`clearAllData(storage = defaultStorage())`。
- `defaultStorage()` 在 `typeof localStorage !== 'undefined'` 时返回它，否则返回 `null`；所有读写对 `null` / 抛错（隐私模式、配额满）静默降级：`loadData` 返回 `defaultData()`，`saveData` 返回 `false`。
- `loadData`：读取并解析失败/结构非法 → 返回 `defaultData()`（不回写、不抛错）；逐字段清洗（settings、stats、achievements、classic、daily），损坏的某个对局字段置 `null` 而不影响其余数据；`daily` 的 `dateKey` 非法置 `null`；`classic/daily` 的 `history` 逐条经 `restoreGameState` 过滤，`usedUndo/winCredited` 转布尔，`savedAt` 取正数。
- `saveData`：写入 `JSON.stringify` 清洗后的数据（至少保证 settings/stats/achievements），成功 `true`，失败 `false`。
- `buildBackup(data, now)`：`{ app: 'stellar-2048', version: 1, exportedAt: new Date(now).toISOString(), data }`，`data` 为完整存档副本。
- `validateBackup(raw)`：返回 `{ ok: true, data }` 或 `{ ok: false, error }`（中文错误文案）。校验：对象、`app === 'stellar-2048'`、`version === 1`、`data` 为对象；`data` 中的 `settings/stats/achievements` 经清洗；若 `classic`（或 `daily`）非空，则其 `state` 必须能经 `restoreGameState` 通过、`history` 全数合法，否则整体拒绝（提示「备份中的对局数据无效」）；接受结构完整但字段可选为空缺的合法备份。不接受字符串（界面层先 `JSON.parse`）。
- `restoreBackup(raw, storage)`：先 `validateBackup`，失败返回 `{ ok:false, error }` 且**不写存储**；成功则 `saveData`，写入失败返回 `{ ok:false, error:'写入本地存储失败' }`，成功返回 `{ ok:true, data }`。
- `clearAllData(storage)`：`removeItem(STORAGE_KEY)`，失败静默；返回 `defaultData()`。

### `daily.js`

- `DAILY_GOAL = 256`（由 `engine.js` 的 `DAILY_TILE_GOAL` 再导出亦可）；`DAILY_SEED_PREFIX = 'stellar-2048-daily:'`。
- `getDateKey(date = new Date())`：本地时区 `YYYY-MM-DD`（不用 `toISOString`）；接受 `Date` 或 `YYYY-MM-DD` 字符串时直接返回规范化字符串。
- `shiftDateKey(dateKey, delta)`：基于 UTC 正午计算避免夏令时误差，返回 `YYYY-MM-DD`。
- `getDailySeed(dateKey)`：`hashStringToSeed('stellar-2048-daily:' + dateKey)`。
- `getDailyMeta(dateKey, todayKey = getDateKey())`：`{ dateKey, seed, goal: 256, isToday, weekdayLabel:'周三', displayDate:'12月31日', fullLabel:'12月31日 · 周三' }`（周几按该日期真实星期）。
- `getWeekdayLabel(dateKey)`、`formatDateLabel(dateKey)`（中文月日）。
- `isDailyCompleted(state)`：`Boolean(state && state.maxTile >= DAILY_GOAL)`。
- `getDailyStreak(completedDates, todayKey = getDateKey())`：返回 `{ current, best }`。`current`：今天已完成则从今天向前连续计数；今天未完成则从昨天向前连续计数；昨天也未完成则为 0。`best`：扫描全部完成日期的最长连续天数。输入去重、容错非法项。
- `getLastNDays(completedDates, todayKey = getDateKey(), n = 7)`：按日期升序返回 `[{ dateKey, weekdayLabel, dayNumber, done, isToday }]`，最后一项为今天。
- `recordDailyProgress(stats, dateKey, state, { merges = 0, combo = 0, todayKey = getDateKey() } = {})`：返回新 `stats`。刷新 `daily.bestScore = max`、`daily.bestTile = max`、`daily.highestCombo = max`；若 `isDailyCompleted(state)`：把 `dateKey` 加入 `completedDates`（去重升序），用 `state.score/maxTile/moves` 与旧记录比较并保留更优记录；重算 `bestStreak = max(旧 bestStreak, getDailyStreak(completedDates, todayKey).best)`；`updatedAt` 由调用方或本函数写入 `Date.now()`（可传 `now` 选项便于测试）。

### `stats.js`

- `defaultStats()`、`normalizeStats(raw)`（非负整数/布尔清洗，records 清洗，completedDates 去重升序，`bestStreak` 至少不小于由 `completedDates` 推导的最长连续）。
- `recordClassicStart(stats)`：`classic.gamesPlayed += 1`，返回新 stats。
- `recordClassicProgress(stats, { state, merges, combo })`：`bestScore = max(bestScore, state.score)`、`bestTile = max(bestTile, state.maxTile)`、`totalMoves += 1`、`totalMerges += merges`、`highestCombo = max(highestCombo, combo)`；返回新 stats。
- `recordClassicWin(stats)`：`classic.wins += 1`，返回新 stats。
- 所有函数纯函数（不修改入参），`updatedAt` 使用 `Date.now()`（或可选 `now` 参数）。

### `achievements.js`

导出 `ACHIEVEMENTS`（按展示顺序 12 项）与 `findNewAchievements(stats, unlocked, context)`：

| id | 名称 | 说明 | 解锁条件 |
|---|---|---|---|
| `first-merge` | 初合星光 | 完成第一次星块合成 | 本步实际发生合成（`context.merges > 0`）；初始星块随机为 4 但首步仅滑动不触发 |
| `tile-128` | 星辉初绽 | 合成 128 星块 | 历史最高星块 ≥ 128 |
| `tile-512` | 星环成形 | 合成 512 星块 | ≥ 512 |
| `tile-1024` | 星冕加身 | 合成 1024 星块 | ≥ 1024 |
| `tile-2048` | 星合 2048 | 合成 2048 星块 | ≥ 2048 |
| `tile-4096` | 超新星 | 合成 4096 星块 | ≥ 4096 |
| `combo-3` | 连锁星轨 | 单步合成 3 次及以上 | 经典或每日 `highestCombo >= 3` |
| `steps-200` | 步步生星 | 单局走满 200 步 | 当前局 `moves >= 200` |
| `score-10000` | 万分星图 | 单局分数达到 10000 | 当前局 `score >= 10000` |
| `daily-first` | 每日星标 | 首次点亮每日星图 | `completedDates.length >= 1` |
| `daily-7` | 七日星轨 | 每日星图连续 7 天 | `daily.bestStreak >= 7` |
| `no-undo-2048` | 无损登星 | 不使用撤销合成 2048 | `!context.usedUndo && state.maxTile >= 2048` |

- 每项含 `{ id, name, description, glyph }`（glyph 为单字，如 `合/辉/环/冕/星/超/链/步/万/标/轨/净`）。
- `findNewAchievements(stats, unlocked, context = {})`：`context = { state, mode, merges, combo, usedUndo }`，`unlocked` 为 `{ id: ts }`；返回本次新解锁 id 数组（已解锁跳过）；`state` 用于当前局条件，`bestTileAcross = max(stats.classic.bestTile, stats.daily.bestTile, state.maxTile)`；`highestComboAcross = max(stats.classic.highestCombo, stats.daily.highestCombo, context.combo)`。不修改入参。

### 数据测试要点（`tests/data.test.mjs`）

- 使用内存 mock storage（实现 `getItem/setItem/removeItem`），另测抛错 storage 与 `null` storage。
- storage：默认值、清洗非法设置/统计、损坏 JSON 回退默认、坏对局不影响好对局、备份往返、拒绝非法 app/version/缺 data/坏 state/坏 history 且不写存储、保存失败返回错误、clear 只删单键。
- daily：`getDateKey` 本地口径、`shiftDateKey` 跨月/跨年、种子确定性、元信息星期、连胜（今天已完成/今天未完成但昨天完成/断签/无记录）、最长连胜、近 7 天、`recordDailyProgress` 最佳记录只增不减与重复完成不重复计数。
- stats：经典进度、开局、胜利累计；入参不可变。
- achievements：12 项定义与条件逐项触发、已解锁不重复、`no-undo-2048` 依赖 `usedUndo`、跨模式最高星块/连合计入。

## 界面层契约（`index.html` / `main.js` / `styles.css` / `effects.js` / `audio.js`）

### DOM 结构与固定钩子（`index.html`，Lead 维护；视觉可加样式类但不得改 id/data 属性）

- 背景：`<div class="sky" aria-hidden="true">` 内若干装饰层（CSS 绘制星点/极光）。
- 根容器：`#app.app-shell`；顶栏 `.topbar`：`.brand`（`.brand-mark` 内联 SVG + `.brand-text` 的 `h1`「星合 2048」+ `.brand-sub`「掌心星图 · 合成登阶」）；`.top-actions` 三个按钮 `#btn-daily`（内含 `#daily-dot.dot[hidden]`）、`#btn-stats`、`#btn-settings`。
- 主区 `.workspace`：`main.play-column` + `aside.side-panel`。
- 对局 HUD `.hud`：分数卡 `#score`、飘分 `#score-gain`、最高分 `#best-score`；模式徽标 `#mode-chip`；最高星块 `#best-tile-chip`。
- 棋盘区 `.board-area`：`#board-frame.board-frame` 包含 `#board.board[role=grid][tabindex=0][aria-label="4×4 星合棋盘"]`，其内依次 `#board-bg`（16 个 `.cell` 由 main 生成）、`#tile-layer`、`#fx-canvas.fx-canvas`；`#board-frame` 内还有 `#combo-badge.combo-badge[hidden]`（内含 `#combo-count`）。棋盘下方 `#sr-status.sr-only[aria-live=polite]`。
- 操作区 `.controls`：`.action-row` 含 `#btn-undo`（内含 `#undo-count`）、`#btn-new`、`#btn-sound`（`aria-pressed`）；`.dpad[role=group]` 四个按钮 `.dpad-btn` 的 `data-dir="up|left|down|right"`（aria-label：向上/下/左/右合并）；提示 `#play-tip`。
- 侧栏 `.side-panel`：本局卡 `#side-mode`、`#side-max-tile`、`#side-moves`、`#progress-label`、`#progress-text`、`#progress-fill`、`#btn-side-new`；每日卡 `#side-daily-date`、`#side-daily-status`、`#side-daily-week`、`#btn-side-daily`；图鉴卡 `#tile-dex`、`#dex-note`；操作说明卡。
- 弹层（全部原生 `<dialog>`，`.modal`，点击 backdrop 或关闭按钮可关）：
  - `#dialog-daily`：`#btn-daily-close`、`#daily-dialog-date`、`#daily-dialog-status`、`#daily-week`、`#btn-daily-cancel`、`#btn-daily-start`。
  - `#dialog-stats.modal-wide`：`#btn-stats-close`、`#stats-best-score`、`#stats-best-tile`、`#stats-played`、`#stats-wins`、`#stats-total-moves`、`#stats-total-merges`、`#stats-daily-streak`、`#stats-daily-best-streak`、`#stats-daily-week`、`#stats-tile-dex`、`#achievements-list`、`#btn-stats-done`。
  - `#dialog-settings.modal-wide`：`#btn-settings-close`；主题 radio `input[name="theme"]` 值 `system/light/dark`；`#setting-sound`、`#setting-haptics`、`#setting-effects`（勾选 = full）；`#btn-export-backup`、`#btn-import-backup`、`#input-import-backup[type=file][accept="application/json,.json"][hidden]`、`#backup-status`、`#btn-reset-data`、`#btn-open-help`、`#btn-settings-done`。
  - `#dialog-help.modal-wide`：`#btn-help-close`、`#btn-help-done`。
  - `#dialog-win`：`#win-kicker`、`#win-title`、`#win-score`、`#win-max-tile`、`#win-moves`、`#win-record`、`#win-achievements`、`#btn-win-continue`、`#btn-win-again`、`#btn-win-stats`。
  - `#dialog-over`：`#over-score`、`#over-max-tile`、`#over-moves`、`#over-achievements`、`#btn-over-retry`、`#btn-over-stats`。
  - `#dialog-confirm`：`#confirm-title`、`#confirm-text`、`#btn-confirm-cancel`、`#btn-confirm-ok`。
- 反馈层：`#toast.toast[role=status][aria-live=polite][hidden]`；`#achievement-toast`（内含 `#achievement-toast-glyph`、`#achievement-toast-name`）。

### 星块 DOM 与动画契约（`main.js` 渲染，`styles.css` 定义外观/位移）

- 每个星块元素：`<div class="tile tile-v{value} [tile-new|tile-merged|tile-ghost]" data-id="{id}" data-value="{value}" style="--row:{r}; --col:{c}" role="gridcell" aria-label="第 {r+1} 行第 {c+1} 列，星块 {value}"><span class="tile-num">{value}</span></div>`；值 ≥ 8192 用 `tile-v8192`。
- 位置公式（由 CSS 实现，JS 只写 `--row` / `--col`）：`#tile-layer` 与棋盘网格对齐并内缩 `var(--board-pad)`；`.tile` 宽高 = `calc((100% - 3 * var(--gap)) / 4)`，`aspect-ratio: 1`，`transform: translate(calc(var(--col) * (100% + var(--gap))), calc(var(--row) * (100% + var(--gap))))`；`transition: transform 150ms cubic-bezier(.2,.8,.2,1)`。
- 移动渲染顺序（`SLIDE_MS = 150`；`prefers-reduced-motion: reduce` 时取 0）：
  1. 对 `result.slides` 中每个旧星块：更新对应 DOM 的 `--row/--col` 到目标位置；`merged: true` 的加 `.tile-ghost`。
  2. 若「完整特效 + 无减少动态」开启，立即对每次合成调用 `fx.emit(...)` 并显示飘分/连合徽标；音效即时播放。
  3. `SLIDE_MS` 后：移除所有旧 DOM 中不再存在于新状态的星块（包括 `.tile-ghost`）；按新状态补建缺失 DOM：本次 `merges` 的新星块加 `.tile-merged`，`spawned` 新星块加 `.tile-new`（延迟到同一帧创建），其余位置修正；所有新星块从最终位置出现。
  4. 可在 `SLIDE_MS` 后立刻更新 HUD 分数（或在开始时同步数字、飘分延迟显示）；动画期间用 `locking` 标志忽略输入，动画完成解锁（`setTimeout` 兜底保证不永久锁死）。
- 撤销/恢复/新局：清空 `#tile-layer` 后按当前状态重建星块（可加 `.tile-restored` 淡入）。
- 空棋盘格 `.cell` 16 个，由 main 生成到 `#board-bg`。

### `main.js` 行为

- 入口：第一行 `import './js/portal-return.js';`，随后导入样式、引擎、数据、`audio.js`、`effects.js`；仅在 `import.meta.env.PROD && 'serviceWorker' in navigator` 注册 `./sw.js`（`updateViaCache: 'none'`）。
- 启动：`loadData()` → 清洗过期每日对局（`daily.dateKey !== 今日` 置 `null`）→ 应用设置/主题/音效/特效 → 绑定事件 → 读取 `classic`：有合法存档则恢复（`history` 过滤）；无存档则 `createInitialState()` 并 `recordClassicStart`、保存；渲染。当前模式由 `sessionStorage` 在标签页内记忆（同一标签页刷新恢复当前模式；重新打开默认经典模式，两种对局均保留）。若恢复时 `winPending` 则打开胜利弹层（不重复计胜，`winCredited` 已为 true 时不再累加；恢复弹层不显示旧局的「新纪录」与本次成就）；`over` 则打开结束弹层。任何普通弹层（每日/统计/设置/帮助）关闭后若存在尚未展示的 `winPending`/`over` 状态，自动补弹对应结算弹层，避免移动动画期间打开其它弹层导致状态卡死。
- 模式切换：进入每日（首屏按钮或顶栏每日弹层确认）时，若 `data.daily` 的 `dateKey` 是今天且 state 合法则继续该局，否则 `createInitialState({ seed: getDailySeed(todayKey) })` 建今日新局并保存；切换不重置经典对局（经典继续保留在 `data.classic`）；顶栏 `#btn-daily` 打开每日弹层，弹层主按钮进入今日对局；回到经典通过顶部/侧栏「经典模式」入口？——约定：HUD 的 `#mode-chip` 是按钮：每日模式下点击可切回经典；经典模式下显示「经典模式」不可点或仍可点无操作。为保持简单，`#mode-chip` 在每日模式下变为可点击按钮「← 返回经典」，`aria-label="返回经典模式"`；经典模式下显示「经典模式」。顶栏新局 `#btn-new` / `#btn-side-new` 在当前模式开始新局（每日模式重开今日、经典模式重开经典）；每日弹层里的 `#btn-daily-start` 文案：未开始「开始今日星图」、进行中「继续今日星图」、已点亮但未达 2048「继续冲击 2048」、已达 2048「重温今日星图」；弹层无强制重置按钮，重新开始由 `#btn-side-new`/`N` 在每日模式下执行（带确认）。
- 输入：键盘（`Arrow*` / `WASD`，`Z` 撤销，`N` 新局，`M` 音效开关，`?` 或 `/` 打开玩法，`Escape` 由原生 dialog 处理）；在任一 `dialog[open]`、焦点在 `input/textarea/select` 或动画锁定时忽略全局快捷键（`Escape` 除外）。棋盘支持 Pointer Events 滑动（`pointerdown` 记录，`pointerup` 计算 dx/dy，主轴位移 ≥ 24px 且大于次轴即触发；`setPointerCapture` 可选；棋盘 `touch-action: none`）；`.dpad-btn` 点击触发对应方向。无效移动时给棋盘轻推提示（`.board-nudge-left` 等或 `.is-bump`，不阻塞）。
- 每次有效移动：`history.push(prev)`（最多 20）→ 更新状态 → 更新统计（经典 `recordClassicProgress`；每日 `recordDailyProgress`）→ 若 `!prev.won && next.won && !winCredited`：经典 `recordClassicWin` 并置 `winCredited = true`（每日也置 `winCredited = true` 但不加经典胜场）→ `findNewAchievements` 写入 `data.achievements[id] = Date.now()` 并弹成就提示 → `saveData` → 动画与 HUD/侧栏/图鉴刷新 → 若每日从 `maxTile < 256` 到 `>= 256` 且今日此前未点亮：toast「今日星标已点亮」+ `fx.celebrate()` + 音效 `daily`；若 `winPending` 且未显示过胜利弹层：展示 `#dialog-win`（稍延迟待动画结束）；否则若 `over`：展示 `#dialog-over`。
- 撤销：history 为空时按钮禁用；取最后快照恢复（不扣统计、不回退 `data` 中最佳分/已解锁成就），`usedUndo = true`，保存并重绘；若撤销后 `winPending/over` 为真，不自动弹层（让玩家继续操作）。
- 新局：当前状态 `moves > 0` 时用 `#dialog-confirm` 确认「重新开始当前对局？」（每日文案说明今日进度将重置）；确认后：经典 `createInitialState()`、`recordClassicStart`、`history=[]`、`usedUndo=false`、`winCredited=false` 并保存；每日 `createInitialState({ seed: getDailySeed(todayKey) })`、重置标记并保存（`recordDailyProgress` 不清除今日已点亮记录与最佳成绩，重开不撤销已点亮）。
- 计时：不需要对局计时器。
- 胜利弹层：主按钮 `#btn-win-continue` → `acknowledgeWin(state)`、保存、关闭；若 `over` 随之触发则展示结束弹层。`#btn-win-again` → 关闭并按当前模式开始新局（经典直接新局 / 每日重置今日）。`#btn-win-stats` → 关闭并打开统计弹层。`#win-record` 在本次刷新经典最高分时显示（比较移动前 `data.stats.classic.bestScore`）。`#win-achievements` 显示最近一次移动解锁的成就（若有）。
- 结束弹层：`#btn-over-retry` 按当前模式开新局；`#btn-over-stats` 打开统计。
- 每日弹层：展示 `getDailyMeta` 日期、状态（今日尚未点亮 / 今日已点亮 · 最佳分数 N / 今日暂无记录）、近 7 天 `#daily-week`、连胜；主按钮按上文进入每日并关闭。`#btn-daily` 的 `#daily-dot` 在今日未点亮时显示。
- 统计弹层：从 `data.stats`、`getDailyStreak`、`getLastNDays`、`TILE_RANKS` 与 `data.achievements` 渲染；经典摘要含最高分、最高星块、经典开局、达成 2048、累计步数、累计合成、最高单步连合；每日摘要含每日最高分、每日最高星块、当前连续、最长连续、累计点亮天数、近 7 天轨迹与「完成日期与每日最佳」列表（按日期倒序，最多展示 8 条并提示更早记录数）；图鉴已点亮与侧栏下一星阶进度均按历史最高星块 `max(stats.classic.bestTile, stats.daily.bestTile, 当前局 maxTile)` 判定（≥4096 时显示「已达最高星阶」100%）；成就卡显示 glyph、名称、说明与解锁状态（未解锁显示 `未解锁` 并弱化）。
- 周轨迹已点亮日期在金色圆点之外增加「✦」星标角标，并带「已点亮/未点亮」可访问标签，不单靠颜色区分。
- 设置弹层：主题切换即时写设置并应用 `data-theme`、`theme-color`；sound/haptics/effects 即时生效并保存；`effects='lite'` 时 `html[data-effects="lite"]` 且 `fx.setEnabled(false)`；导出备份调用 `buildBackup` → `Blob` 下载 `stellar-2048-backup-YYYY-MM-DD.json`（今日日期键），`#backup-status` 显示「已导出备份」；导入读取文件文本 → `JSON.parse` → `restoreBackup`，成功则用返回 `data` 重建全部界面并提示「备份已导入」，失败显示中文错误且现有数据不变；清空数据经 `#dialog-confirm` 确认后 `clearAllData()`、重置内存为默认数据并开始一局新经典（`createInitialState`、`recordClassicStart`、保存），关闭弹层并提示「已清空全部数据」。
- 主题：`resolveTheme(theme)` 返回 `'dark'|'light'`；`system` 监听 `matchMedia('(prefers-color-scheme: dark)')` 变化；`document.documentElement.dataset.theme` 与 `meta#theme-color`（dark `#090D24`，light `#EEF1FB`）。`index.html` 首帧脚本读 `localStorage['stellar-2048.v1']` 的 settings.theme 提前设置 `data-theme` 防闪烁。
- 弹层管理：打开用 `showModal()`，关闭用 `close()`；点击 `dialog` 背景（`event.target === dialog`）关闭；`close` 事件后同步焦点回触发按钮（原生行为即可）；快捷键只在无 `dialog[open]` 时响应。

### `effects.js` 契约

- `export function createBoardEffects(canvas)` 返回 `{ setEnabled(enabled), resize(), emit(x, y, { value = 2, count = 10 } = {}), celebrate(), clear(), destroy() }`。
- 画布绝对覆盖棋盘（`inset: 0`，`pointer-events: none`），按 DPR 缩放；监听 `ResizeObserver`/窗口 resize 自动 `resize()`。
- `emit(x, y, opts)`：在相对画布 CSS 像素坐标 `(x,y)` 处迸发星屑粒子（颜色按星块档位，12–24 颗、重力/阻尼、约 600–900ms 消散），加一个扩散光环；`celebrate()` 从画布中上部全幅庆祝（粒子更多，≤ 2 秒）；`clear()` 清空粒子并取消绘制；`setEnabled(false)` 时停止 rAF 并清空，之后 `emit/celebrate` 为 no-op。
- 不引入第三方库；`destroy()` 断开 observer 与 rAF；粒子数量与耗时受控（单次 emit ≤ 28 颗，celebrate ≤ 90 颗），不在页面不可见时空转。

### `audio.js` 契约

- `export function createAudio()` 返回 `{ setEnabled(bool), play(name, detail = {}), unlock() }`。
- 惰性创建 `AudioContext`（首次 `play`/`unlock` 时，`window.AudioContext || window.webkitAudioContext`），不可用或异常全部 `try/catch` 静默；不预加载外部音频。
- `play` 支持：`move`（轻短气声/木琴点）、`merge`（随 `detail.value` 或 `detail.level` 升高的清脆双音，`detail.combo` ≥ 2 时叠加上行音）、`spawn`、`undo`、`win`（上行琶音）、`over`（下行短句）、`achievement`（铃音双音）、`daily`（明亮三音）、`tap`（界面轻触）；主增益保守（≤ 0.15），短促不刺耳。
- `export function vibrate(pattern = 12)`：`navigator.vibrate` 存在时调用并返回 `true`，否则/异常返回 `false`。

### `styles.css` 视觉与响应式契约

- 视觉概念「深空玻璃星图」：`dark`（星夜）深空靛蓝底 `#090D24` 向 `#141B45` 渐变、极光光晕（紫 `#6D5DF6` / 青 `#22D3EE` / 玫瑰 `#FB7185` 低饱和）、星点；`light`（晨曦）月白蓝紫底 `#EEF1FB`、柔和紫金光晕；无白框、无大片空白、无外部字体。字体栈使用系统无衬线 + 数字等宽/几何（`"SF Pro Display", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif` 等）；标题可带衬线或几何强调。
- 星块 2→4096 各自独立配色（从冰蓝、青绿、薄荷、青金、琥珀、珊瑚、玫红、紫罗兰、靛蓝、金、白金到超新星），玻璃高光 + 细描边 + 底部柔光；`tile-v2048` 金色星环/流光，`tile-v4096` 彩虹/极光边，`tile-v8192` 超级发光；数字按 1/2/3/4 位与 ≥5 位自适应字号。亮色主题下各档仍保持足够对比（文字深色或白色按档位保证对比度）。
- 布局：桌面 ≥1024px `.workspace` 双栏（主列自适应最大约 520px + 侧栏约 320px，整体居中 `max-width:1120px`）；移动 <1024px 单栏、侧栏隐藏，棋盘宽度 `min(100%, 520px)` 居中；390×844 首屏必须完整显示顶栏、HUD、棋盘、操作区（可略露提示），无横向滚动；按钮触控目标 ≥44×44px（dpad ≥48px）。
- 关键帧：`.tile-new`（从 0.35 放大 + 淡入）、`.tile-merged`（弹至 1.14 再回 1 + 光晕闪烁）、`.tile-restored`、`.is-bump` 方向轻推、`#combo-badge` 弹出淡出、`#toast` 上浮、`#achievement-toast` 滑入、`#board-frame` 2048 星环脉冲。`@media (prefers-reduced-motion: reduce)` 关闭/缩短全部动画；`html[data-effects="lite"]` 关闭背景星点闪烁与重阴影动效。
- 顶部胶囊栏偏移：`:root.pwa-portal-parent .app-shell { padding-top: calc(var(--pwa-portal-bar-height, 44px) + 14px); }`（移动端可减小间距），确保顶栏、HUD、棋盘均在胶囊栏下方；弹层为顶层 `<dialog>` 可覆盖胶囊栏。
- 可访问性：`:focus-visible` 清晰焦点环；`.sr-only`；对比度；`dialog::backdrop` 模糊压暗；prefers-reduced-motion。

## 每日星图口径

- 每日种子只由本地日期键决定：`hashStringToSeed('stellar-2048-daily:' + dateKey)`；初始两星块与后续生成序列均由 `spawnFor(seed, spawnCount)` 决定，因此同一天所有玩家（同版本）开局与生成顺序一致。
- 目标：合成 **256** 即「点亮今日星标」并计入完成日期与连胜；可继续合成至 2048 触发胜利弹层、4096 等。
- 跨零点：每次打开应用/切回前台/点击每日入口时以当前本地日期判断；旧日期对局不再恢复，保留其完成记录与最佳成绩。
- 重开：不删除已完成日期与最佳记录；重开后的当日新局仍使用同一种子。

## 数据与统计口径

- 「最高分 / 最高星块」：经典与每日各自的 `bestScore/bestTile` 只增不减；界面顶部「最高」显示当前模式的最高分（经典 `stats.classic.bestScore`，每日 `stats.daily.bestScore`，若当前局更高则显示当前局分数）；`best-tile-chip` 显示历史最高星块（跨模式最大值与当前局）；侧栏「最高星块」显示当前局最高星块，而下一星阶进度条与图鉴统一使用历史最高星块 `maxEver`。
- 弹层层级：全部使用原生 `<dialog>`（top layer），打开时遮罩可覆盖胶囊栏并拦截胶囊点击，这符合 `portal-app-return` 的「浮层可覆盖胶囊栏、关闭后恢复可点」；浏览器/系统返回仍一次回门户。
- 撤销后本局分数回退，但历史最佳与累计步数/合成数不回退；`usedUndo` 一旦为真在本局内保持为真（撤销本身也置真；重开/清空后重置）。
- 每日 `completedDates` 与 `records` 一旦记录不因重开或撤销消失；`recordDailyProgress` 在撤销时不调用，因此撤销回退的进度不会写入历史最佳；但撤销后玩家 `maxTile` 可能低于 256，不撤销已点亮日期。
- `stats.daily.bestStreak` 为历史最长连续天数；界面「当前连续」由 `getDailyStreak(...).current` 实时推导。

## 关键交互细节

- 键盘：`ArrowLeft/A`、`ArrowRight/D`、`ArrowUp/W`、`ArrowDown/S`；`Z` 撤销；`N` 新局；`M` 音效开关；`?`（`Shift+/`）或 `/` 打开玩法帮助。忽略按键：Ctrl/Meta/Alt 组合（避免拦截浏览器快捷键），焦点在表单控件，任一 dialog 打开，动画锁定中（方向键与 Z/N 等）。
- 滑动：`pointerdown` 记录起点 id；`pointerup` 计算 dx/dy；`Math.max(|dx|,|dy|) >= 24` 且主方向绝对值大于另一方向触发；不依赖 touch 事件；鼠标拖拽同样可用。
- 方向按钮：`click` 触发；`pointerdown` 不重复。
- 音效：首次用户手势后 `audio.unlock()`；`M` 与 `#btn-sound` 切换 `settings.sound` 并保存；`aria-pressed` 同步。
- 首次 `N` 或新局时若 `state.moves === 0` 直接重开不弹确认（保留初始随机种子？直接新建即可）。
- 动画期间输入锁定；使用 `animationDelay`/`setTimeout` 在 `SLIDE_MS` 后解锁；即使定时器被节流，下一次操作前也检查并清理完成态（或用 `animatingToken` 防止过期回调）。
- 页面隐藏或卸载时保存（已每次操作保存，无需额外处理）；`visibilitychange` 可见时刷新每日日期与 dot。

## 门户、PWA 与构建

- `portal/js/config.js` 在数独之后追加：
  `{ id:'stellar-2048', name:'星合 2048', subtitle:'深空星块合成', description:'经典与每日星图 · 连合粒子 · 星阶图鉴 · 离线可玩', url:'./stellar-2048-pwa/', color:'#5B4BE8', icon:'./icons/apps/stellar-2048.svg', emoji:'✨', tags:['游戏','2048','合成','益智','每日','星图'] }`。
- `portal/icons/apps/stellar-2048.svg`：96×96，圆角 22 渐变底（`#6C5CF6 → #2B1B7A`）＋顶部高光＋白色 2×2 圆角星块线稿（其中一块为金色/白实心星形或四角星），与现有图标同构。
- `portal/sw.js`：`CACHE_NAME = 'pwa-hub-v26'`；`SUB_APPS` 加 `'stellar-2048-pwa'`；`PRECACHE` 加 `'./icons/apps/stellar-2048.svg'`。
- `scripts/build-site.sh`：`build_app "stellar-2048-pwa"`。
- 根 `package.json`：`"build:stellar": "npm run build --prefix stellar-2048-pwa"`、`"dev:stellar": "npm run dev --prefix stellar-2048-pwa"`。
- 构建插件：与 sudoku 同构，`PREVIEW_PORT = 8797`，`SHELL_URLS` 含 `./`、`index.html`、`manifest.json`、`sw.js`、`sw-precache.js`、`icon.svg`、`apple-touch-icon.png`；扫描 dist/index.html 的 `./` 资源与 assets；生成 `dist/sw-precache.js`（`self.PRECACHE_URLS`、`self.OFFLINE_CACHE_ONLY = true`）；把 manifest 的 `start_url` 设 `./index.html`、`scope: './'`、`id: 'stellar-2048-local'`、图标路径转相对。
- `public/manifest.json`：`id: 'stellar-2048-local'`、`name/short_name: '星合 2048'`、description、start_url/scope 相对、`display: standalone`、`background_color: '#090D24'`、`theme_color: '#5B4BE8'`、`lang: zh-CN`、icons（icon.svg any + apple-touch-icon.png 180×180）。
- `public/sw.js`：以 sudoku 的 SW 为蓝本，缓存前缀 `stellar-2048-cache-`、`CACHE_NAME = 'stellar-2048-cache-v1'`，离线兜底页标题「星合 2048」与品牌文案；可用壳判定：`Content-Type` 含 `text/html`、内容含 `id="board"` 且长度 > 4000；其余逻辑保持一致（install/activate 自愈预缓存、只删自身前缀、导航 network-first 3 秒 abort、静态 cache-first、拒绝非入口文档污染壳）。
- `public/sw-precache.js` 源码占位：`self.PRECACHE_URLS = []; self.OFFLINE_CACHE_ONLY = false;`。
- `src/js/portal-return.js` 从 `sudoku-pwa/src/js/portal-return.js` 原样复制（不修改），并用 md5 核对与其余 JS 子应用一致。
- `vite.config.js` 注册 SW 仅在 `import.meta.env.PROD`；开发/预览根路径不显示胶囊栏。

## 验证方案

1. `npm --prefix stellar-2048-pwa test`：`node --test tests/core.test.mjs tests/data.test.mjs`，引擎与数据测试全绿。
2. `npm --prefix stellar-2048-pwa run build`：单文件 `dist/index.html`、`dist/sw-precache.js` 生成、manifest 相对路径正确、无外链资源。
3. 浏览器实测（Edge，preview 8797 或 `_site` 门户入口）：390×844 与 1440×1200；核对首屏布局、无横向滚动、明暗主题、动效与音效开关、键盘/滑动/方向按钮、撤销、新局、每日、胜利/结束弹层、统计/成就、设置/备份导入导出/清空、刷新恢复、损坏存档降级、离线刷新与离线核心操作、门户进入与一次返回、门户 SW 不接管子应用。
4. 逐条核对 `specs/stellar-2048-game/spec.md` 与 `specs/portal-app-return/spec.md` 场景。
5. `openspec validate add-stellar-2048-game --strict` → 归档 → `openspec validate --all --strict` → `openspec list` 无残留活跃变更。
6. 更新 README / AGENTS / DEVELOPMENT，`git status` 无构建产物与临时文件。

## 风险与取舍

- 单文件构建体积：全部 CSS/JS 内联，无外部资源；粒子与音频运行时生成，不增加资源请求。
- 每日星图公平性：只由日期种子决定初始与生成序列；撤销不会写入历史最佳，但已点亮日期不回退，属本地可信记录的合理口径。
- 动画与渲染：每步只重建少量星块，DOM 节点 ≤ 16 个；粒子在 canvas 单循环绘制，低端设备或减少动态时禁用；`effects='lite'` 降级。
- 不受支持的浏览器（无 `dialog`、无 `AudioContext`、无 vibration、无 Service Worker）均静默降级，不阻塞玩法；`dialog` 采用现代浏览器（Edge/Chrome/Safari 15.4+）支持。
