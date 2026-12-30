# Design

## Context

本设计对应 `proposal.md` 与 `specs/sudoku-game/spec.md`，记录 `pwa-suite` 第六个子应用 `sudoku-pwa/`（品牌「九章数独」）的已落地方案。仓库约束来自 `AGENTS.md` 与 `DEVELOPMENT.md`：

- 假 monorepo，无根级依赖；除 `sudoku-pwa` 自带 Node 逻辑/数据测试 `npm test`（69 项）外，其余子应用没有自动化测试。验证以构建 + 浏览器手工冒烟为准。
- 单文件构建形态与 `animal-match-pwa` 一致：Vite 5 + `vite-plugin-singlefile`、`base: './'`、`public/manifest.json`、手写 `public/sw.js`，构建插件生成 `dist/sw-precache.js`；开发端口 5173、预览端口 8795（`strictPort`）。
- 门户 `portal/js/config.js` 的 `APPS` 出卡片；`portal/sw.js` 用 `SUB_APPS` 放行子应用、`PRECACHE` 预缓存图标，当前已由 `pwa-hub-v24` 递增为 `pwa-hub-v25`。
- 全部 JS 子应用入口第一行导入逻辑一致的 `src/js/portal-return.js`（已用 `md5sum` 核对与动物消消乐、三体、山河集章副本一致），并遵守 `pwa-portal-parent` / `--pwa-portal-bar-height` 顶部偏移约定。

## Goals / Non-Goals

**Goals**

- 纯逻辑与数据层可独立测试：`src/core/` 不碰 DOM 与存储，`src/data/` 只处理本地数据模型与 `localStorage`。
- 四档难度在唯一解前提下由线索范围与人类技巧评级共同区分；同一 `difficulty + seed` 确定性复现同一题。
- 每日一题按本地日期确定性生成；每日最佳只在更优时更新；连胜/最长连胜每次由完成记录推导。
- 对局可自动保存、刷新恢复、复盘；数据损坏按键降级；备份导出/导入严格校验且失败不破坏现有数据。
- 移动端 390×844 与桌面 1440×1200 首屏可用；明暗主题、键盘操作、原生 `<dialog>` 焦点管理与减少动态效果完整。
- 单文件离线可用、门户缓存隔离、统一胶囊栏与一次返回门户。

**Non-Goals**

- 不实现数独变体、多人/联机、账号、云同步、排行榜、自定义题目导入、手写题库。
- 不引入运行时依赖、外部字体/图片/音频、网络请求或统计上报。
- 不修改其他子应用业务逻辑；仅同步门户配置、构建脚本、根文档与 `portal-app-return` 规格。

## 模块划分

实际目录（无 `src/ui/`；界面渲染、事件与全部弹层逻辑集中在 `src/main.js` + `index.html` + 样式 + `audio.js`）：

```
sudoku-pwa/
  index.html                 # 页面骨架、原生 <dialog> 弹层、首帧主题防闪烁脚本
  package.json               # dev / build / preview(8795) / test(node --test)
  vite.config.js             # base './'、viteSingleFile、生成 sw-precache.js、dev 5173、preview 8795
  public/
    manifest.json            # 名称「九章数独」、id 'jiuzhang-sudoku-local'、standalone
    sw.js                    # 手写 Service Worker（sudoku-cache- 前缀，CACHE_NAME 'sudoku-cache-v1'）
    sw-precache.js           # 预缓存清单（构建生成 dist/sw-precache.js 的占位/基线）
    icon.svg                 # 品牌 SVG 图标
    apple-touch-icon.png     # 180×180 安装图标
  src/
    main.js                  # 主状态机、渲染、输入、计时、弹层、存档装配
    audio.js                 # Web Audio 合成短音效 + Vibration 封装
    styles.css               # 设计令牌、明暗主题、棋盘/布局/动效
    extras.css               # 提示角标、吸底操作条等补充样式
    js/portal-return.js      # 与其他 JS 子应用 md5 一致的返回应用中心运行时
    core/                    # 纯逻辑：不访问 DOM / localStorage / 网络
      rng.js                 # hashStringToSeed、createRng(mulberry32)、shuffle
      difficulty.js          # DIFFICULTIES 四档定义、clueRange、DEFAULT_DIFFICULTY
      sudoku.js              # 81 格索引、units/peers、冲突检测、候选、countSolutions(limit=2)、solveGrid
      generator.js           # generateSolved、ratePuzzle、generatePuzzle
      hints.js               # findHint(grid, solution)
      game.js                # 对局状态机、HISTORY_LIMIT=200、fillNotes、序列化/恢复、统计辅助
    data/                    # 本地数据层：存储、日期、统计、成就
      storage.js             # STORAGE_KEYS、默认值/清洗、读写、备份构建校验恢复、清空
      daily.js               # getDateKey、shiftDateKey、每日元信息/题目、getDailyStreak、getLastNDays
      stats.js               # defaultStats/normalizeStats、recordGameStart、recordGameResult、查询
      achievements.js        # ACHIEVEMENTS 7 项、findNewAchievements
  tests/
    core.test.mjs            # core 逻辑测试（38 项）
    data.test.mjs            # data 层测试（31 项）
  README.md / DESIGN.md      # 子应用功能、命令、数据/备份/离线说明与视觉设计
```

依赖方向：`main.js` → `data` → `core`；`core` 不感知 `data`/`ui`。`main.js` 把设置中的 `autoCheck`、`autoCleanNotes` 作为变换参数传给 `core/game.js`，并负责计时、持久化与弹层编排。

## 关键数据模型与存储键

所有键仅存浏览器 `localStorage`（不可用/抛错时捕获并退回内存状态，不崩溃）。注意：`settings`、`current` 无 `version` 字段；仅 `stats` 与备份文件顶层有 `version: 1`。

### `jiuzhang-sudoku.current.v1`（进行中/待复盘对局）

保存 `serializeGame(state)` 的 JSON 对象：

```json
{
  "puzzle": [81 个 0–9 整数，给定格非 0],
  "solution": [81 个 1–9 整数],
  "board": [81 个 0–9 整数，当前盘面],
  "notes": [81 个 0–511 整数位掩码（bit n-1 表示候选数 n）],
  "difficulty": "easy",
  "mode": "classic",
  "date": null,
  "puzzleId": "easy-123456789",
  "seed": 123456789,
  "clues": 40,
  "selected": 40,
  "notesMode": false,
  "mistakes": 0,
  "hintsUsed": 0,
  "elapsedMs": 0,
  "paused": false,
  "status": "playing",
  "startedAt": 1798617600000,
  "completedAt": null,
  "history": [
    { "board": [81 个整数], "notes": [81 个整数], "mistakes": 0, "hintsUsed": 0 }
  ],
  "future": [],
  "lastAction": { "type": "placed", "index": 40, "digit": 5 }
}
```

- **状态机字段**：`status` 只有 `'playing'` 与 `'won'`；暂停是独立布尔 `paused`，不是 status 枚举。`mode` 为 `'classic'` 或 `'daily'`；每日对局 `date` 记 `YYYY-MM-DD`，`difficulty` 固定 `medium`。
- **笔记**：0–511 位掩码（1–9 对应 bit0–bit8），有数字的格笔记恒为 0。
- **撤销/重做**：`history` / `future` 为快照栈，每个快照 `{ board, notes, mistakes, hintsUsed }`，长度上限 `HISTORY_LIMIT = 200`。撤销/重做**同时还原**棋盘、笔记、失误次数与提示次数，但**不回退** `elapsedMs`；笔记切换、填数、擦除、提示、`fillNotes` 都会入栈并清空 `future`；`status === 'won'` 或 `paused` 时选格、填数、擦除、撤销、重做、提示等均为 no-op。
- **恢复**：`restoreGame(raw)` 做健壮清洗——`puzzle`/`solution` 非法、`puzzle` 不是 `solution` 子集、`board` 长度/值域非法时返回 `null`；给定格强制对齐 `puzzle`；`notes` 越界清 0 且非空格清零；损坏的 `history`/`future` 快照逐条丢弃；盘面等于 `solution` 时 `status='won'` 并保留/补齐 `completedAt`；**恢复后 `paused` 恒为 `false`**，刷新/重开回到可继续游玩状态，不保留暂停遮罩；`elapsedMs` 沿用已保存值。
- **自动保存**：每次用户动作、暂停/继续、完成、`visibilitychange` 隐藏、`pagehide`、切后台前以及完成后保存（`saveCurrent` 会把当前计时增量并入 `elapsedMs`）；解析/读取失败返回 `null`，不抛错。

### `jiuzhang-sudoku.settings.v1`（设置）

```json
{
  "theme": "system",
  "autoCheck": true,
  "autoCleanNotes": true,
  "sound": true,
  "haptics": true
}
```

- `theme`: `'system' | 'light' | 'dark'`，默认 `system`；`light` 为「晨笺」，`dark` 为「夜读」。
- `autoCheck`（界面名「即时判错」，默认 `true`）：开启时填错立即标红并 `mistakes + 1`；关闭时不标红、不计失误，HUD 失误显示 `—`。注意字段名是 `autoCheck`，不存在 `immediateCheck`。
- `autoCleanNotes`（默认 `true`）：填入**正确**数字时清除同行/同列/同宫其他格该数字的候选位；关闭则保留。
- `sound` / `haptics` 默认 `true`；`createAudio` 在首次手势后初始化，不支持或抛出异常时静默降级。
- `normalizeSettings` 对非枚举/非布尔字段回退默认值；读取损坏 JSON 或缺失返回默认设置，读取阶段不回写。

### `jiuzhang-sudoku.stats.v1`（成绩、每日记录、成就）

```json
{
  "version": 1,
  "games": {
    "played": 0,
    "won": 0,
    "totalMs": 0,
    "byDifficulty": {
      "easy": { "played": 0, "won": 0, "bestMs": null, "totalMs": 0 },
      "medium": { "played": 0, "won": 0, "bestMs": null, "totalMs": 0 },
      "hard": { "played": 0, "won": 0, "bestMs": null, "totalMs": 0 },
      "expert": { "played": 0, "won": 0, "bestMs": null, "totalMs": 0 }
    }
  },
  "daily": {
    "completed": {
      "2026-12-30": {
        "difficulty": "medium",
        "timeMs": 412000,
        "mistakes": 1,
        "hintsUsed": 0,
        "completedAt": "2026-12-30T08:10:00.000Z"
      }
    }
  },
  "achievements": {
    "first-solve": { "unlockedAt": "2026-12-30T08:10:00.000Z" }
  },
  "updatedAt": "2026-12-30T08:10:00.000Z"
}
```

口径（与 `data/stats.js` 一致）：

- `recordGameStart(stats, difficulty)`：每次新开局（经典选难度开局、每日一题开局或每日重玩、替换未完成局）使 `games.played` 与 `byDifficulty[difficulty].played` 各 +1；恢复已有对局不增加；未知难度忽略。
- `recordGameResult(stats, result)`：仅在本次会话首次进入 `won` 时由 `main.js` 的 `handleWin` 调用一次（`winDialogHandled` 守卫）。累加 `games.won`、`games.totalMs`、对应难度 `won`/`totalMs`；若该难度 `bestMs` 为空或本次 `timeMs` 更小则更新并 `isBest=true`（经典与每日统一口径，首次完成也算新纪录）。
- 每日记录：`result.mode === 'daily'` 且日期合法时，以 `{difficulty:'medium', timeMs, mistakes, hintsUsed, completedAt}` 写入 `daily.completed[date]`；已有记录时仅当更优（`timeMs` 更小 → `mistakes` 更少 → `hintsUsed` 更少）才替换，更差重玩不改写；返回 `{ dateKey, firstToday, improved, streak }`。
- 连胜：不在 stats 中持久化 `longestStreak`/`lastCompletedDate`；每次调用 `getDailyStreak(stats.daily.completed, todayKey)` 推导：
  - `todayDone`：今天键是否在 `completed` 中；
  - `current`：今天已完成则从今天向前数连续天数；今天未完成则从昨天向前数；昨天也未完成则为 0；
  - `best`：按日期升序扫描全部完成日期得到的历史最长连续天数。
- 完成率：`getWinRate(stats)` = `won / played * 100`（限制 0–100）；`played === 0` 时返回 `null`，界面显示 `—`。
- 累计用时：仅已完成对局用时之和（`games.totalMs` 与各难度 `totalMs`），不含放弃/未完成对局。
- 无 `gameId` 去重字段、无 `totals.completed`、无 `bestTimes` 顶层字段；重复记账由 UI 在恢复已 `won` 状态时设置 `winDialogHandled=true` 且不调用 `recordGameResult` 来避免。
- `normalizeStats` 容错补全缺失字段、丢弃非法值/未知难度/未知成就，保留合法每日记录与成就解锁时间。

### 备份文件格式

```json
{
  "app": "jiuzhang-sudoku",
  "version": 1,
  "exportedAt": "2026-12-30T08:20:00.000Z",
  "data": {
    "settings": { "...完整 settings..." },
    "stats": { "...完整 stats..." },
    "current": null
  }
}
```

- 导出：`buildBackup()` 生成上述对象，界面下载 `jiuzhang-sudoku-backup-YYYY-MM-DD.json`（`application/json`）。
- 校验：`validateBackup(raw)` 严格检查：非空字符串/有效 JSON 对象、`app === 'jiuzhang-sudoku'`、`version === 1`、`data` 为对象、`data.settings` 与 `data.stats` 为对象、`data.current` 为 `null`/`undefined` 或对象且经 `restoreGame` 清洗成功；任一失败返回 `{ ok:false, error:'中文原因' }`。
- 恢复：`restoreBackup(raw)` 先校验，校验失败不改动任何键；通过后写入 `settings`/`stats`，`current` 为 `null` 时移除当前局键。写入任一失败会尽力回滚旧值并报错。界面导入成功会重新加载三键并应用主题；若备份无当前对局，界面随后以默认入门开局（计入开始）；若恢复出 `won` 对局则不再触发结算。
- 清空：`clearAllData()` 只删除三个 `jiuzhang-sudoku.*.v1` 键；界面清空后重新载入并回写默认设置、清空统计/成就，然后开始一局新的入门经典题（`recordGameStart` 计 1 次开始）。已导出备份文件不受影响。

### 损坏降级策略

- `loadSettings` / `loadStats` / `loadCurrentGame` 各自捕获解析与校验异常，返回默认设置 / 默认统计 / `null`，不抛错、不白屏；读取函数本身不回写。
- 三键互相独立：设置损坏时统计与对局仍按可读内容恢复；当前局损坏时按无对局处理并由启动流程开始新入门题；统计损坏时按空统计处理。损坏键会在后续正常写入（新开局、完成、设置修改、清空等）时被合法数据替换；其他可读键不会被清空。
- 备份导入严格校验，失败不写入；写入失败尽力回滚。

## 算法与生成策略

### PRNG（`core/rng.js`）

- `hashStringToSeed(str)`：FNV-1a + Murmur 收尾混合为 uint32。
- `createRng(seed)`：mulberry32，返回 `[0,1)` 生成器；相同 seed 序列完全一致。
- `shuffle(list, rng)`：Fisher–Yates 返回新数组；无 `randInt` 导出。生成器所有随机顺序均来自种子；未传 seed 时用时间与随机数混合生成 uint32 并在返回值中给出。

### 难度（`core/difficulty.js`）

| id | 显示名 | 描述 | 线索范围 `clueRange` | 技巧要求（`meetsDifficulty`） |
|---|---|---|---|---|
| `easy` | 入门 | 熟悉规则，轻松热身 | 38–42 | 技巧评级可解且 `maxTier <= 2`（裸单/隐单） |
| `medium` | 进阶 | 观察候选，稳步推进 | 32–36 | 技巧评级可解且 `maxTier <= 3`（含锁定候选） |
| `hard` | 挑战 | 线索收紧，层层排除 | 27–31 | `maxTier >= 3`；前 96 次尝试要求评级可解，之后允许超出评级器技巧集 |
| `expert` | 大师 | 极简线索，纯逻辑推演 | 23–27 | `maxTier >= 4`（数对/三数组级）；前 128 次要求评级可解，之后允许 `rating.solved=false` |

- 默认 `DEFAULT_DIFFICULTY = 'easy'`；`getDifficulty` 对未知 id 回退 `easy`；每档附带 `bestTargetMs`（仅展示/节奏参考：180000 / 420000 / 720000 / 1200000）。
- 线索范围整体逐档下移（38–42 → 32–36 → 27–31 → 23–27；挑战下限与大师上限均为 27，难度进一步由技巧评级区分），**不是**精确线索数。

### 题目生成（`core/generator.js`）

1. `generateSolved(seed)`：随机化候选数字顺序的回溯填盘，生成合法完整解。
2. 挖空：把 0–80 按 180° 旋转对称分成 40 组镜像格对 `[i, 80-i]` 加中心格 `[40]`；按 rng 洗牌顺序尝试挖空。每对挖空后调用 `countSolutions(puzzle, 2) === 1` 验证唯一解，不唯一立即还原。目标线索数由 `pickTargetClues(diff, rng)` 在该档 `clueRange` 内按难度偏移选取；每步保证不低于下限。
3. 人类技巧评级 `ratePuzzle(puzzle)`：模拟裸单、隐性唯一、锁定候选数（宫→行列 pointing / 行列→宫 claiming）、显性数对、隐性数对、显性三数组；记录 `steps`、`maxTier`（1 裸单 / 2 隐单 / 3 锁定 / 4 数对与三数组）、`score`、`solved`、`contradiction`、`advancedSteps`、`pairSteps` 等。
4. 尝试与回退：`MAX_ATTEMPTS = { easy: 24, medium: 32, hard: 128, expert: 320 }`。每次尝试用派生种子 `jiuzhang-solution|${difficulty}|${seed}|${attempt}` 与 `jiuzhang-dig|...` 确定性生成；按 `candidateRank`（在范围内 → 可解 → 满足技巧档位 → 更接近范围 → 分数）保留最优候选。超限未命中验收时回退到范围内最优唯一解候选（`expert` 个别题会因超出评级器技巧集而 `rating.solved=false`，但 `maxTier >= 4`）。
5. 双重校验：最终必须 `countSolutions(puzzle, 2) === 1` 且 `isValidSolved(solution)`，否则抛错。
6. 返回值：`{ id: '${difficulty}-${seedValue}', difficulty, seed: seedValue, puzzle, solution, clues, symmetry: 'rotational-180', rating }`。同一 `difficulty + seed` 完全复现。

### 提示（`core/hints.js` / `core/game.js`）

实际签名 `findHint(grid, solution)`（无选中格参数），入参非法或盘面已完成返回 `null`，否则返回 `{ index, value, technique, title, explanation, highlights }`。优先级：

1. `fix-error`：扫描已填且与唯一解不符的格，返回正确值，解释如「第 r 行第 c 列当前填的是 x，与唯一解不符，应改为 y。」；`highlights: [index]`。
2. `naked-single`：按行优先扫描空格，当前盘面候选只剩一个且等于答案；`title` 如「唯一候选：第 r 行第 c 列只能填 v」，`explanation` 列出被排除的其他数字；`highlights: [index, ...peersOf(index)]`。
3. `hidden-single`：按行/列/宫顺序扫描单元，某数字在该单元唯一可放且等于答案；中文解释区分行/列/宫；`highlights` 为该单元 9 格。
4. `reveal`：无上述技巧时，按扫描顺序取**第一个空格**（不是优先选中格），`value` 为唯一解对应值，解释「当前盘面无法用裸单或隐性唯一继续推进，直接揭示第 r 行第 c 列的答案：v。」；`highlights: [index]`。盘面已满但仍有错误时已被第 1 步覆盖。

`applyHint(state, { autoCleanNotes })`：暂停/已完成时返回 `hint:null`；否则调用 `findHint`，直接把正确数字写入目标格（覆盖已有错误值，不额外计失误），清空目标格笔记，按设置清除 peers 中该数字候选笔记，`hintsUsed + 1`，`selected = hint.index`，压入 history 并清空 future，`lastAction.type='hint'`；若填后与解一致则置 `status='won'`、补 `completedAt`。`fillNotes` 可一次写入全盘合法候选笔记（带 history），当前 UI 未暴露，供逻辑/扩展使用。

界面：提示按钮右上角 `#hint-count` 角标显示 `hintsUsed`（为 0 也显示，>0 高亮）；底部/棋盘上方 `#hint-card` 显示技巧标签、标题与解释，目标格加 `.is-hint` 描边脉冲（当前 UI 仅标记目标格，`highlights` 数据由 `findHint` 返回供后续使用）；提示后选中目标格并保存。HUD 常驻「用时」与「失误」（`autoCheck` 关闭时失误显示 `—`），提示次数在按钮角标与结算中显示；结算显示 `hintsUsed`。

## 对局状态机与交互

### 状态

- 领域状态：`playing` 或 `won`（`status`），`paused` 布尔独立；每次操作 `core/game.js` 返回新 state，不修改入参。
- 运行态：`game` 为当前对局对象；`runningSince` 为计时起点；`winDialogHandled` 阻止同一局重复结算；`revealWrong` 用于关闭即时判错时满盘错误临时标错；`hintIndex` 用于提示高亮。
- 弹层：原生 `<dialog>`——新局/难度、每日一题、统计与成就、设置（含备份、清空、玩法入口）、玩法说明、完成结算、确认；`openDialog` 使用 `showModal()`，`syncModalClass` 维护 `modal-open`；`dialog[open]` 时全局快捷键直接忽略，Esc 由原生 dialog 或 `cancel` 处理器关闭（结算与确认的 `cancel` 阻止默认并走对应关闭逻辑，其他直接关闭）。

### 输入与对局规则（`core/game.js`）

- 选格：点击/触摸棋盘格触发 `selectCell`；方向键经 `moveSelection` 在 0–80 移动（越界钳制，无选中时落到首个空格或 0）；`won` 或 `paused` 时忽略。
- 填数：数字键盘或 `1–9`。选中为 `null`/给定格/`notesMode` 下已填格/非 1–9 时忽略（界面给出 toast/抖动）。普通模式下若格内已是相同数字也忽略；否则写入数字并清空该格笔记；若正确且 `autoCleanNotes` 开启则清除 peers 中同数字候选位；若错误且 `autoCheck` 开启则 `mistakes + 1`；`event` 含 `{type, index, digit, mistake, completed, fullWrong, correct}`。每次有效输入压入 history、清空 future。`fullWrong` 表示盘面已满但未完成。
- 笔记模式：`N` 或按钮切换；同格 `notes[index] ^= bit` 并压入 history（不限于 `inputDigit`：`fillNotes` 亦可一次生成全盘候选）；笔记模式仅对空格生效。
- 擦除：`Delete`/`Backspace`/`0` 或按钮；清除选中非给定格的数字与笔记；空格无内容或给定格忽略；有变更时入栈。
- 撤销/重做：`Z` / `Shift+Z` / `Y`（亦支持 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`、`Ctrl/Cmd+Y`）；还原快照的 `board/notes/mistakes/hintsUsed`，`elapsedMs` 不变；新操作清空 `future`；`won`/`paused` 忽略。
- 判错与完成：每次填数/提示后 `isComplete(board, solution)`（81 格逐格等于唯一解）判 `won` 并记录 `completedAt`；盘面填满但有错误时 `fullWrong` 为真，`autoCheck` 开启时错误格持续标红并 toast，关闭时 `main.js` 置 `revealWrong=true` 临时标错并 toast，均不判胜。`done` 后 `handleWin` 停止计时、`recordGameResult`、保存、渲染结算弹层并高亮/音频反馈。
- 高亮：选中格 `.is-selected`（2px 内描边 + 左上朱砂三角角标）；同行列宫 `.is-peer`；同数字 `.is-same`；错误 `.is-error`（描边 + 右下角点 + 抖动）；提示 `.is-hint`（虚线描边脉冲）；笔记为格内 3×3 候选网格。选中/错误/提示不单靠颜色。
- 数字键盘同时显示每个数字的剩余可填数（基于正确落盘数计算，9 减已正确数量），剩余为 0 时禁用。

### 计时、暂停与恢复

- 计时：`currentElapsed() = game.elapsedMs + (runningSince ? Date.now() - runningSince : 0)`；250ms 间隔刷新显示 `mm:ss` / `h:mm:ss`；`startClock` 仅在 `status==='playing' && !paused` 且未在计时时启动；`pauseGame` / `stopClock` 提交增量并停止；完成时 `stopClock` 冻结最终 `elapsedMs`。使用本机 `Date.now()` 累计，保存时把增量并入 `elapsedMs`。
- 手动暂停：按钮或 `Space`/`P` 触发 `togglePause`；界面显示 `#pause-layer` 遮罩（「已暂停 / 继续推演」），锁定棋盘/数字/工具/快捷键操作（`onCellClick`、`handleDigit`、`handleErase`、`doUndo`、`doRedo`、`toggleNotes`、`handleHint` 均检查 `paused`，核心 `game` 函数同样 no-op）；继续后 `setPaused(false)`、`saveCurrent`、`startClock`、渲染并聚焦选中格。
- 自动暂停：`visibilitychange` 隐藏时若 `playing && !paused` 调用 `pauseGame({silent:true})` 停止计时并保存；否则提交计时并保存。`pagehide` 停止计时并保存；`pageshow` 若 `playing && !paused` 重启计时。回到前台保持暂停，由用户显式继续。
- 恢复：`loadCurrentGame` 经 `restoreGame` 恢复，`paused` 恒 `false`；`init` 中若状态 `playing` 启动计时，若 `won` 设 `winDialogHandled=true`（只复盘不重复结算）；刷新/重开不会保留暂停遮罩，也不会把离线时间计入。

### 完成结算与再来一局

- `handleWin` 只执行一次（`winDialogHandled`）：停止计时、确保 `completedAt`、清提示、`recordGameResult` 记录成绩/每日/成就、保存统计与当前局、渲染、打开 `#dialog-win`。
- 结算展示：用时、失误（关闭即时判错显示 `—`）、提示次数、难度、难度+模式（每日一题标注）、`#win-record`「新纪录」（`isBest`）、本次新解锁成就（图标+名称）、每日模式连胜提示（`每日一题已记入 · 连续 N 天`）。
- 按钮：
  - 「再来一局」：`startNewGame(game.difficulty, 'classic')`——**始终按当前难度开始一局经典新题**，即使刚完成的是每日一题；计入一次开始，重置计时/失误/提示并关闭全部弹层。
  - 「留在棋盘」：关闭结算弹层，棋盘保持完成盘面并锁定（`won` 下所有操作无效/按钮禁用），可复盘。
  - 「查看统计」：关闭结算并打开统计与成就弹层。
- 新局弹层（顶栏「新局」/难度芯片/侧栏「开始新局」）：选择四档难度（默认当前难度）；如当前对局有进度显示替换警告；确认后 `startNewGame(difficulty, 'classic')` 直接替换旧当前局并 `recordGameStart`。每日一题从「每日」弹层进入；已有同日 `playing` 对局时按钮为「继续今日挑战」（若暂停则解除暂停），否则「开始今日挑战」/「再玩一次」调用 `startNewGame('medium', 'daily', { dateKey })`。无单独的新局二次确认。

### 每日一题交互

- 日期与种子：`getDateKey()` 按本地时区输出 `YYYY-MM-DD`；`getDailyMeta(dateKey)` 产生 `{ dateKey, seed: hashStringToSeed('jiuzhang-daily:' + dateKey), difficulty:'medium', weekday, displayDate }`；`generateDailyPuzzle(dateKey)` 用该 seed 生成进阶题并附加 `date`。同一日期跨设备/时间确定性一致。
- 每日弹层打开时记录 `dailyDialogDateKey = getDateKey()`，展示 `displayDate · weekday`、今日状态（未完成 / 已完成 · 最佳用时 / 进行中→继续按钮）与 `getLastNDays(completed, dateKey, 7)` 的 7 天轨迹（含今天，显示星期/日期/完成 ✓）。跨零点后重新打开弹层或刷新页面会切到新日期题目与轨迹；当前进行中的旧每日对局保留其 `date`，完成时记入该日期。
- 侧栏/每日卡片展示今日日期与状态、当前连胜（`getDailyStreak` 的 `current`；今天未完成时按截至昨日连续天数计算）、最长连胜（`best`）。
- 每日完成经 `recordGameResult` 写入 `daily.completed[date]`：首次记入，后续重玩仅在用时更短 → 失误更少 → 提示更少时替换；`dailyInfo.streak` 用于结算提示。

## 统计与成就口径

- 统计展示（统计与成就弹层）：完成局数（`games.won`）、开局局数（`games.played`）、完成率（`getWinRate`，无开局显示 `—`）、累计用时（`games.totalMs`）；各难度行显示「完成 won / played 局」与该难度最佳 `bestMs`；每日一题汇总「连续 current 天 · 最长 best 天 · 累计完成 N 天」+ 近 7 天轨迹；7 个成就卡片（glyph/名称/描述/已解锁|未解锁）。
- 成就定义（`data/achievements.js`，顺序即展示顺序）：

| id | 名称 | glyph | 达成条件（`findNewAchievements`） |
|---|---|---|---|
| `first-solve` | 初解 | 初 | `games.won >= 1` |
| `no-hint` | 一气呵成 | 成 | 本次完成 `hintsUsed === 0` |
| `flawless` | 明察秋毫 | 明 | 本次完成 `mistakes === 0 && hintsUsed === 0` |
| `master-solve` | 登峰造极 | 峰 | 本次完成 `difficulty === 'expert'` |
| `daily-3` | 日拱一卒 | 恒 | 每日连胜（current 或 best，取记录推导与本次结果较大值）≥ 3 |
| `daily-7` | 七日常明 | 耀 | 每日连胜 ≥ 7 |
| `ten-wins` | 十局成章 | 章 | `games.won >= 10` |

- 成就判定在 `recordGameResult` 更新完统计与每日记录后执行；已存在 `stats.achievements[id]` 的直接跳过，只把新解锁写入 `{ unlockedAt }` 并返回 id 列表供结算展示；只解锁一次。`normalizeStats` 会丢弃未知成就 id。

## 视觉、布局与可访问性方案

- 视觉：「算经刻本的现代编辑设计」——晨笺主题（`#E9EFEA` 青瓷纸底、`#FAFCF9` 棋盘纸面、墨绿黑字、青黛主色 `#1D5C64`、朱砂点缀 `#B23A2A`）与夜读主题（`#0F1D1E` 深墨青底、浅青瓷文字、青绿主色 `#74BDB6`、柔朱砂 `#DF7A66`）；细线宫格、页边批注式侧栏、完成朱砂「解」印章。总令牌见 `sudoku-pwa/DESIGN.md`。
- 字体：棋盘数字/计时使用本地衬线数字栈（Palatino / Book Antiqua / Georgia 等，`tabular-nums`）；标题用宋体类衬线栈；正文为系统无衬线；全部本地字体，无外链。
- 主题：`html[data-theme="light"|"dark"]`；`<head>` 内联脚本在首帧前读取 `jiuzhang-sudoku.settings.v1` 或系统偏好防止闪烁；`system` 时监听 `prefers-color-scheme` 变化；手动切换写入 `settings.theme` 并持久化；`theme-color` meta 随主题更新。
- 布局：
  - 桌面 ≥1024px：`.workspace` 居中 `max-width:1120px`，左棋盘主列（棋盘 `min(64vh, 560px)`，短屏降为 `min(58vh, 540px)`）+ 右侧 318px 侧栏（本局推演、今日一题、推演记录、键盘说明）；1440×1200 首屏无滚动。
  - 移动 <1024px：单栏，侧栏隐藏（功能通过顶栏「新局/每日/统计/设置」与弹层进入）；≤640px 棋盘 `min(94vw, 460px)`（390 宽下单格约 39.4px），工具行 + 数字键盘在首屏内；≤640px 且矮屏（≤720px）进一步压缩；320px 无横向溢出。
- 触控与焦点：按钮、数字键、工具键、弹层关闭键等目标 ≥44×44 CSS 像素；棋盘格受 9 列几何约束约 39–40px，但整格可点、不重叠。所有控件为原生 `button`/`radio`/`checkbox`/`dialog`；`:focus-visible` 2px `--focus` 焦点环；棋盘格 `role="gridcell"`、`aria-selected`、按行/列/值/笔记/错误/提示/选中/暂停组合 `aria-label`，`role="grid"` 棋盘，表单控件有标签。
- 弹层：原生 `<dialog class="modal">` + `showModal()` 提供顶层与焦点陷阱/还原；支持点遮罩关闭（`bindBackdropClose`）与 Esc；结算与确认通过 `cancel` 事件拦截并走对应关闭回调；打开弹层时 `modal-open` 锁定页面滚动。
- 动态与反馈：落子弹入、错误抖动、提示脉冲、完成印章等克制动画；`prefers-reduced-motion: reduce` 关闭抖动/脉冲/弹入/位移缩放，仅保留即时状态变化；音效为 Web Audio 合成短音（`audio.js`），震动用 `navigator.vibrate`（可用时），`sound`/`haptics` 分别开关，异常静默不阻塞玩法。
- 快捷键：`1–9` 填数；方向键移动；`Backspace/Delete/0` 擦除；`N` 笔记；`Z` 撤销；`Shift+Z`/`Y` 重做（含 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`、`Ctrl/Cmd+Y`）；`H` 提示；`Space`/`P` 暂停/继续（焦点在交互控件上时 Space 不劫持）；`?`/`/` 打开玩法说明；`Esc` 关闭提示卡或由原生 dialog 关闭弹层。输入框/文本域/弹层打开时全局快捷键不触发。

## 门户与 Service Worker 策略

### 门户接入（已落地）

1. `portal/js/config.js`：`APPS` 新增 `{ id:'sudoku', name:'九章数独', subtitle:'每日数独推演', description:'四档难度 · 每日一题 · 笔记与提示 · 离线可玩', url:'./sudoku-pwa/', color:'#1E5B63', icon:'./icons/apps/sudoku.svg', emoji:'🔢', tags:['游戏','数独','益智','逻辑','每日','九宫'] }`。
2. 新增 `portal/icons/apps/sudoku.svg`。
3. `portal/sw.js`：`SUB_APPS` 加入 `'sudoku-pwa'`；`PRECACHE` 加入 `'./icons/apps/sudoku.svg'`；`CACHE_NAME` 由 `pwa-hub-v24` 递增为 `pwa-hub-v25`。
4. `scripts/build-site.sh` 增加 `build_app "sudoku-pwa"`；根 `package.json` 增加 `dev:sudoku` 与 `build:sudoku`；`README.md`、`AGENTS.md`、`DEVELOPMENT.md` 已同步 6 个应用、访问地址、命令、测试与验证矩阵。
5. `src/js/portal-return.js` 与其它 JS 子应用 md5 一致（`a601a7ebb19e5c71ef15e5adf597899a`），`src/main.js` 第一行 `import './js/portal-return.js'`；`.app-shell` 在 `pwa-portal-parent` 下用 `padding-top: calc(var(--pwa-portal-bar-height, 44px) + ...)` 避开胶囊栏；原生 `<dialog>` 属 top layer 可覆盖胶囊栏；本地 dev/preview 根路径不显示胶囊栏。同时 `openspec/changes/add-sudoku-game/specs/portal-app-return/spec.md` 以 MODIFIED Requirement 把主规格「全部 5 个子应用」更新为 6 个并补充九章数独场景。

### 应用内 Service Worker 与构建

- `vite.config.js`：`base: './'`、`viteSingleFile({ useRecommendedBuildConfig: true })`、`server.port = 5173`（strictPort）、`preview.port = 8795`（strictPort）。`sudokuPrecache()` 在 `closeBundle` 扫描 `dist/`，生成 `dist/sw-precache.js`：`self.PRECACHE_URLS = [...]`（`SHELL_URLS` 为 `./`、`./index.html`、`./manifest.json`、`./sw.js`、`./sw-precache.js`、`./icon.svg`、`./apple-touch-icon.png`，再合并 `index.html` 中相对 `src`/`href` 与 `assets/` 实际文件，过滤不存在项），并写入 `self.OFFLINE_CACHE_ONLY = true`；同时修正 `dist/manifest.json` 的 `start_url`、`scope`、`id: 'jiuzhang-sudoku-local'` 与图标相对路径。禁止手改产物。
- `public/manifest.json`：`name`/`short_name`「九章数独」、`id: 'jiuzhang-sudoku-local'`、`start_url: './index.html'`、`scope: './'`、`display: 'standalone'`、`lang: 'zh-CN'`、`theme_color: '#164B52'`、`background_color: '#E9EFEA'`、图标 `./icon.svg` 与 `./apple-touch-icon.png`（180×180）。
- `public/sw.js`：`CACHE_NAME = 'sudoku-cache-v1'`、`CACHE_PREFIX = 'sudoku-cache-'`、`NAVIGATE_TIMEOUT = 3000`、`SHELL_ALIASES = ['./', './index.html']`。
  - `install`：`precacheAll()` 按 `PRECACHE_URLS` 仅补抓缺失项（失败记录 `missingPrecache` 留待重试），确认至少有可用 HTML 壳后 `skipWaiting()`；壳未就绪抛错保留旧版本。
  - `activate`：再补一次缺失预缓存；有可用壳时仅删除 `startsWith('sudoku-cache-') && !== CACHE_NAME` 的旧缓存（不碰 `pwa-hub-*` 或其他子应用缓存），随后 `clients.claim()`。
  - `fetch`：仅处理同源 GET。入口文档导航（`navigate/document` 且路径以 `/` 或 `/index.html` 结尾）走 `networkFirst`：`AbortController` 3 秒超时覆盖响应体读取；仅当响应为 `text/html`、包含 `id="board"` 且长度 > 4000 的可用壳时写入请求键与 `./`、`./index.html` 别名；超时/失败回退 `matchUsableShell`（直接键与别名逐一校验，坏的非 HTML 壳就地 `cache.delete` 自愈），无可用壳返回 503 最小 HTML；非入口导航（如 `manifest.json`）与静态资源走 `cacheFirst`（命中返回，未命中回源并写缓存，失败返回最小响应），因此不会污染离线壳。每次 navigate 通过 `event.waitUntil(retryMissingPrecache())` 尝试补齐缺失预缓存。
  - 注册：`main.js` 仅在 `import.meta.env.PROD` 且 `'serviceWorker' in navigator` 时监听 `load` 后注册 `new URL('./sw.js', document.baseURI)`，`updateViaCache: 'none'`。

## 兼容与风险

- **旧数据兼容**：全新应用无历史迁移；`settings`/`current` 通过 `normalizeSettings` / `restoreGame` 清洗，`stats` 通过 `normalizeStats` 清洗并带 `version: 1`；备份只接受 `app:'jiuzhang-sudoku'`、`version: 1` 且 `data` 结构合法。
- **生成耗时与评级回退**：`expert` 最多 320 次尝试、`hard` 128 次，答案唯一解校验每步调用 `countSolutions(..., 2)`；最坏情况出题耗时上升，但每个尝试都用确定性派生种子，超限回退范围内最优唯一解候选（个别 `expert` 题 `rating.solved=false`，仍满足 `maxTier>=4`）。界面在 `startNewGame` 捕获生成异常并提示重试，不破坏当前局。
- **每日确定性**：仅依赖本地 `YYYY-MM-DD` 与 `jiuzhang-daily:` 前缀哈希，不依赖 UTC；跨时区同日期字符串一致。跨零点后需重新打开每日弹层/刷新才刷新显示（无后台定时器），进行中的旧每日对局按自身 `date` 记录。
- **损坏键行为**：读取返回默认值/`null`；应用启动若无有效 current 会立即开始新的入门题并写入 current/stats 开始计数，损坏的 current/stats 会在此时被合法数据替换；其他可读键不受影响。若需保留损坏原始值需另行扩展，本版不保证。
- **重复记账**：`handleWin` 的 `winDialogHandled` 防止同次会话重复记录；初始/导入恢复出 `won` 状态时设 `winDialogHandled=true`，不会再次结算；`recordGameResult` 每次流程只调用一次，无持久 `gameId` 去重字段。
- **计时精度**：使用 `Date.now()` 差值 + 250ms 定时刷新；隐藏自动暂停并提交增量，恢复不补偿离线时间；系统时间被手动大幅调整会影响当次计时。
- **缓存更新**：`CACHE_NAME` 为手写常量，修改外壳资源或发布新版本时须递增 `sudoku-cache-vN`；构建生成的 `sw-precache.js` 不手改。
- **视图与触控**：390px 宽棋盘单格约 39.4px（9 列几何上限），靠整格按钮保证可点；其余控件 ≥44px。移动端隐藏侧栏，每日/统计/设置/新局全部经顶栏弹层进入，需确保首屏按钮可见。
- **提示高亮**：`findHint` 返回 `highlights`（唯一候选含 peers、唯一位置含整单元等），当前界面仅对目标格加 `.is-hint`；若后续要展示整区域高亮需在 UI 消费该字段，不改变 core 契约。
- **无统一测试套件**：`sudoku-pwa` 的 `npm test` 只覆盖 core/data（69 项：core 38 + data 31），UI、离线、门户与浏览器交互仍需手工/真实浏览器验收；`6.5` 坏壳等离线项仍待 QA 复验。

## 验证方案

1. **构建与单测**：`npm --prefix sudoku-pwa ci`、`npm --prefix sudoku-pwa test`（69 项通过）、`npm --prefix sudoku-pwa run build` 退出 0；确认 `dist/index.html` 单文件、`dist/sw-precache.js` 列出资源均存在、`dist/manifest.json` 名称/id/相对路径正确、无外部资源引用。
2. **纯逻辑/数据覆盖**：`tests/core.test.mjs` 覆盖 rng、四档线索范围与唯一解/技巧评级/旋转对称、提示优先级（fix-error → 裸单 → 隐单 → reveal）与 `applyHint`、对局输入/笔记/撤销重做/暂停/完成/恢复；`tests/data.test.mjs` 覆盖存储默认值与损坏降级、备份往返与非法导入、每日日期/种子/连胜/7 天、统计 `recordGameStart`/`recordGameResult` 口径、每日最佳只在更优更新、7 成就与只解锁一次。
3. **浏览器冒烟（`npm --prefix sudoku-pwa run preview`，8795）**：
   - 390×844 与 1440×1200：首屏棋盘/键盘/工具可用、无横向滚动、桌面双栏（≥1024 显示侧栏）、44px 触控目标、晨笺/夜读跟随系统与手动持久化、焦点可见、原生 dialog 焦点管理/Esc、减少动态、音效/震动开关。
   - 核心玩法：四档开局与线索范围/技巧难度、唯一解、点击/触摸与全部快捷键（含 P、?、Ctrl+Z/Y）、选中/同数字/同行列宫高亮与非颜色标记、笔记多选与自动清理开关、多步撤销重做（含失误/提示次数一并还原）、擦除、即时判错开/关、满盘错误临时标错、提示 fix-error/裸单/隐单/reveal 与提示角标、计时/手动暂停/页面隐藏自动暂停/刷新恢复不卡暂停遮罩/完成停表、结算内容与三个入口（再来一局为经典新题、留在棋盘锁定复盘、查看统计）。
   - 每日与数据：同日同题、日期/状态/近 7 天轨迹、重玩更差保持最佳/更优刷新、连胜（今天未完成从昨天起算、最长连胜）、刷新恢复当前局（棋盘/笔记/用时/失误/提示/history/future，`paused` 清为 false）；设置持久化；损坏键降级且不影响其他可读键；导出（`data` 包装）→ 清空 → 导入往返一致（含 current 存在场景）；非法/损坏导入报错不改数据；清空后删三键、回写默认设置并开始新入门题。
4. **离线/缓存专项（6.5 待 QA 完整复验）**：生产预览首次在线加载至 SW 就绪后断网刷新可打开并继续游玩；确认缓存名 `sudoku-cache-v1`、激活只清 `sudoku-cache-*` 旧缓存；直接导航 `manifest.json` 不污染壳；注入非 HTML 坏壳后离线自愈；递增 `CACHE_NAME` 后新版本生效。
5. **门户与返回**：Git Bash 执行 `npm run build` / `bash scripts/build-site.sh`，静态服务器打开 `_site/`，确认门户卡片「九章数独」→ `./sudoku-pwa/`、门户 SW 放行、胶囊栏不遮挡、点击胶囊/浏览器后退/系统返回一次回门户、离线返回门户可渲染、本地根路径无胶囊栏。
6. **规格对照**：逐条核对 `specs/sudoku-game/spec.md` 与 `specs/portal-app-return/spec.md` 全部 Scenario；运行 `openspec validate add-sudoku-game --strict`。

## Migration Plan

- 全新子应用，无历史数据需要迁移；首次打开按默认设置开始入门经典题。
- 实施顺序：脚手架与构建 → core 纯逻辑与测试 → data 存储/每日/统计/成就与测试 → main 界面/弹层/主题/输入 → PWA SW 与离线 → 门户与文档接入 → 验收；当前实现已落盘并完成 69 项测试与多轮真实 Edge 验收（6.5 坏壳等离线项由另一 QA 复验中）。
- 回滚：删除 `sudoku-pwa/`、`portal/icons/apps/sudoku.svg` 并还原门户配置/脚本/文档改动；不影响现有应用与用户数据。
