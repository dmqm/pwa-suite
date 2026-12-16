# Design

## Context

现有任务引擎是确定性的阶段状态机：`MissionRunner` 只按任务时钟推进，`main.ts` 负责把 Runner 事件映射到 HUD、场景和卡片；飞行遥测由剖面插值给出，阶段结果只影响结算。当前没有「空闲加速」概念，阶段完成只写一条 HUD 日志，失败后只能 `beginRun()` 从头重来；进度只有解锁、最佳分与星级。

本次不改任务判定和飞行剖面，只在其外围增加三件事：更紧凑的节奏控制、更清楚的阶段反馈，以及可持久化的重玩目标。练习模式是失败后的辅助入口，必须与正式成绩隔离。

## Goals / Non-Goals

**Goals:**

- 阶段之间的空等可被玩家主动压缩，且不会跳过任何判定窗口。
- 每次阶段完成都能看到「本阶段得了多少、现在多少分、下一步是什么」。
- 通关后有明确的下一轮目标；勋章可持久化、可在菜单和结算页回看。
- 失败后可以只练失败阶段，降低重复整关的成本，同时不污染正式进度。

**Non-Goals:**

- 不新增关卡、剧情分支、自由驾驶或物理操控。
- 不改变现有阶段顺序、容差、权重、星级阈值和真实出处。
- 不做在线排行榜、每日挑战、成就分享或云端存档。
- 不为练习模式单独做关卡编辑器或任意阶段选择；练习入口只来自失败面板。

## Decisions

### 1. 巡航加速：空闲态 ×5，暴风雪号两圈 ×20

- `MissionRunner` 增加 `nextPendingStage()`，返回第一个仍为 `pending` 的阶段；`main.ts` 只在 `view === 'running' && runner.status === 'running' && runner.activeStage === null` 时允许玩家开启巡航。
- 默认巡航倍率为 ×5；暴风雪号 `twolaps` 阶段继续使用现有 `fastForward` 的 ×20 快进。两者共用 HUD 的加速按钮，但按上下文显示不同文案：`加速 ×5` 或 `快进 ×20`。
- 巡航是**会暂停的开关**而非永久倍率：阶段卡出现时立即 `loop.setTimeScale(1)`；阶段解决后如果玩家之前开着巡航，则恢复巡航；玩家手动关闭后不再自动恢复。
- 理由：玩家想跳过的是「没有输入等待」的段落，而不是阶段本身。把开关状态保存在宿主 `cruiseActive`，Runner 不感知时间倍率，判定仍只吃固定步长。
- 备选：给每个 `Mission` 增加 `idleScale` 并让场景自己加速。放弃：会把表现与判定耦合，且无法统一处理阶段卡出现时的急停。

### 2. HUD：下一节点、当前分数、阶段结果条

- `HudState` 增加 `score`、`nextStage`、`nextStageRemaining`、`practice`。`Hud.update()` 每帧只改文本和 `data-*`，不重建 DOM。
- HUD 顶部增加一个「下一节点」徽章：空闲时显示 `下一节点 T−MM:SS · 阶段名`；当前有阶段卡时显示 `当前阶段 · 阶段名`，倒计时由现有 `remaining` 处理。
- 新增独立 `.stage-result` 条（不占用 toast 队列）：阶段解决时显示 `+N 分 · 总分 M · 下一阶段：X`，约 2.5 秒后淡出。它不接收指针事件，不阻塞阶段卡。
- 理由：toast 已被画质降级等系统消息占用，阶段结果需要稳定、可连续出现的反馈位；独立元素可避免互相顶掉。
- 备选：全部塞进 `hud.log`。放弃：日志是滚动历史，玩家在紧张阶段中不容易看到「刚才得了多少」。

### 3. 挑战勋章：统一三类，任务专精由关卡数据定义

- `missions/types.ts` 增加：
  ```ts
  type ChallengeId = 'precision' | 'decisive' | 'special';
  interface MissionChallenge {
    id: ChallengeId;
    name: string;
    description: string;
  }
  ```
- 三关统一包含三枚勋章：
  - `precision` 精准指挥：所有参数阶段 `factor` 的平均值 ≥ 0.85。
  - `decisive` 果断决策：所有带 `windowSec` 的阶段在解决时剩余窗口 ≥ 50%；超时不会通关，因此只看已解决阶段。
  - `special` 任务专精：
    - 星舰：`catch-offset` 与 `catch-attitude` 的平均 `factor` ≥ 0.9。
    - 阿波罗：`lowgate` 与 `contact` 的 `factor` 均 ≥ 0.8。
    - 暴风雪号：`interventions === 0`。
- 暴风雪号 `landing` 阶段的 `windowSec` 从 20 调到 26（`endTime` 915→920）：正确操作要求等主轮接地（约 902）再确认，20 秒窗口会让「正确着陆」与「剩余窗口 ≥ 50%」互斥；26 秒让等待接地后仍有约 14 秒（54%）余量。
- `StageOutcome` 增加 `windowRemaining?: number`，Runner 在 `resolveStage()` 时记录解决时的剩余窗口，供 `decisive` 判定；不把时间信息写进存档。
- 新增 `missions/challenges.ts` 纯函数 `evaluateChallenges(mission, summary)`，返回每枚勋章的 `{ earned, reason }`。它只依赖 `MissionSummary` 与 `Mission`，不依赖 DOM、three 或 localStorage，便于 Node 断言。
- 理由：把「精准」「果断」做成全关通用规则，玩家跨关学习同一种目标；任务专精保留每关的独特性。备选：每关完全自定义三枚勋章，放弃原因是解释成本高、UI 容易失控。

### 4. 勋章存档：增量字段，旧档兼容

- `Progress` 增加 `medals: Partial<Record<MissionId, ChallengeId[]>>`，只保存已获得勋章，天然满足「只增不减」。
- `decodeProgress()`：
  - 缺少 `medals` 字段 → 使用 `{}`，旧存档正常恢复。
  - `medals` 存在但不是对象、包含未知关卡、未知挑战、重复挑战或非数组值 → 整体回退默认进度。
- `recordMissionResult()` 增加 `medals?: ChallengeId[]` 参数，按关卡做并集；练习模式不调用该函数。
- 理由：数组比「三个布尔字段」更容易扩展，也避免存档里出现 `false` 噪音。备选：独立 `achievements` 键，放弃原因是进度一致性校验要跨两个键，更容易出现半写入状态。

### 5. 练习模式：从失败阶段重启，但不写正式结果

- `MissionRunner` 构造函数增加可选参数 `{ startStageId?: string; practice?: boolean }`。练习开始时：
  - `clock = startStage.enterAt`；
  - `cursor` 定位到该阶段；
  - 该阶段之前的所有阶段状态标为 `resolved`（不产生 `StageOutcome`），以便完成后能正常走完后续阶段；
  - `practice = true`，`summary()` 带 `practice` 标记。
- `main.ts` 的 `beginRun()` 接受可选 `{ stageId?, practice? }`；失败面板增加 `onPractice`，点击后从 `event.stage.id` 重开。场景仍走 `buildScene()` + `reset()`，遥测从该阶段 `enterAt` 开始采样。
- 练习跑完成后：
  - 正常展示结算页，但标题/顶部显示「练习模式」；
  - 不调用 `recordMissionResult()`，不写最佳分数、星级、勋章或解锁；
  - 不重新判定挑战勋章，结算页的勋章区显示「练习模式不记录勋章」。
- 理由：只允许从失败阶段继续，保留「失败有代价、正式成绩要完整跑」的紧张感；同时让玩家可以反复练一个卡点。
- 备选：允许任意阶段练习。放弃：会绕过关卡解锁和任务完整性，且需要额外的练习入口设计。

### 6. 结算与关卡选择展示

- `Screens.showMenu()` 在关卡卡片上渲染三个小号勋章 chip：已获得高亮，未获得为空心；`aria-label` 包含勋章名与状态。未解锁关卡只显示锁定态，不泄露勋章。
- `Screens.showDebrief()` 增加勋章结果区：本轮获得的勋章、未获得勋章的条件与原因、练习模式提示。原因文案由 `evaluateChallenges()` 生成，避免 UI 自己猜。
- `showFailure()` 增加「从本阶段继续（练习）」按钮；键盘 `P` 可选触发，主操作仍是「从头重飞」。

### 7. 模块与数据流

```text
MissionRunner
  |-- nextPendingStage() ------------+
  |-- StageOutcome.windowRemaining ---+
  |-- summary().practice -------------+
                                      v
main.ts -- cruiseActive / beginRun({stageId, practice}) --> Loop.setTimeScale
   |
   |-- Hud.update({ score, nextStage, practice })
   |-- Hud.showStageResult(outcome, total, next)
   `-- evaluateChallenges(mission, summary)
          |
          v
   recordMissionResult(progress, { ..., medals })
```

### 8. 验收方式

- 纯逻辑 Node 断言：巡航不会改变 Runner 判定；`nextPendingStage()` 在激活/解决阶段时返回正确节点；参数平均系数、窗口剩余 50% 边界、三关专精条件、练习模式不计勋章。
- 构建：`npm --prefix space-odyssey-pwa run build` 退出码 0。
- 浏览器手工走查：三关各走一次空闲加速 → 阶段卡自动 1×；完成阶段看结果条与下一节点；失败后分别走「从头重飞」与「从本阶段继续（练习）」，确认练习不更新最佳/勋章/解锁。
- 存档：旧档缺 `medals` 可恢复；获得勋章后刷新仍在；未知挑战 id 回退默认。
- 视口：桌面与 390px 宽移动端确认勋章 chip、结果条和下一节点不遮挡阶段卡。

## Risks / Trade-offs

- [加速被误认为跳过判定] → 只在无阶段卡时允许，阶段卡出现立即恢复 1×，HUD 明确显示当前倍率；保留手动关闭。
- [阶段结果条干扰紧张操作] → 结果条固定在 HUD 非交互层、2.5 秒自动淡出，不接收 pointer；阶段卡始终在更高层级。
- [勋章条件对玩家不够透明] → 关卡简报列出三枚勋章条件，结算页给出未满足原因；不靠隐藏成就。
- [练习模式被用来刷分] → 练习结果完全不写进度，结算页明确标注；正式成绩仍要求完整跑。
- [旧存档兼容] → 缺少 `medals` 使用空对象，非法值整体回退；新增字段不改变原有 `unlocked`/`best` 校验。
- [无测试套件] → 纯逻辑集中到 `challenges.ts` 与 Runner 可断言方法，构建 + Node 断言 + 三关手工走查作为验收底线。

## Migration Plan

1. 先改类型、Runner 和存档校验，保留旧存档可读。
2. 再接入 HUD 与失败/结算 UI，最后加关卡数据里的勋章定义。
3. 发布后旧用户首次读取时 `medals` 自动补为空对象；回滚只需删除新增字段读取与 UI，旧版本会忽略未知字段。
