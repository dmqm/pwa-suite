# Design

## Context

见 `proposal.md` 的 Why。当前 `MissionRunner` 仅支持 `command` 与 `param` 两类阶段（`src/missions/types.ts` / `runner.ts`），所有输入都是离散点击或一次提交；`GameLoop` 已以 60 Hz 固定步长驱动 `runner.tick(dt)`，暂停时冻结逻辑步，这为实时手操提供了现成的确定性时间轴。场景层 `LevelScene.update(state, dt)` 已接收任务时钟与遥测，可扩展一个可选手操状态用于表现偏移。

约束：不改动现有 6 关的功能阶段、判定与存档 schema；不引入 three 之外的依赖；手操物理/判定必须纯函数可断言，不能依赖 DOM、three 或真实时钟。

## Goals / Non-Goals

**Goals:**

- 在 DSL / Runner 中支持多轴实时手操阶段，与既有判定、权重归一化、练习模式、勋章和调试接口完整衔接。
- 每关一个可见、可学、可重复游玩的 3D 手操节点；键盘与触屏均可操作，移动端可用。
- 扰动随尝试轻度变化且可由种子复现；纯逻辑可被 Node 断言。

**Non-Goals:**

- 不重做已有指令卡、参数卡与关卡顺序，不新增关卡。
- 不引入真实飞行动力学仿真、碰撞物理或外部素材。
- 不改变存档 `localStorage` 结构，不改变「精准指挥」只统计参数阶段的口径。
- 不实现自由环视相机（优先把交互投入手操阶段本身）。

## Decisions

### 1. `pilot` 阶段 DSL

- `missions/types.ts` 增加 `PilotAxis`、`PilotStage`，`Stage` 联合扩展为 `CommandStage | ParamStage | PilotStage`。
- `PilotAxis` 字段：`id`、`label`、`unit`、`min`、`max`、`target`、`tolerance`、`speed`（满舵每秒位移）、`drift?`（恒定扰动速度）、`gust?`（周期扰动速度幅值）、`gustHz?`、`initialOffset?`、`decimals?`。
- `PilotStage` 字段：`axes`、`holdSec`（累计在窗口内多少秒通过）、`windowSec`（总窗口）、`variance?`（扰动随机幅度，默认 0.15）。
- 通过条件：所有轴在各自 `target ± tolerance` 内同时成立时累计 `holdSec`；任一轴出窗则保持进度暂停（不回退），但该步精度按 0 计入均值，促使玩家尽快回中。
- 计分：每条逻辑步计算各轴 `accuracy = clamp01(1 - |value - target| / tolerance)`，取轴平均；阶段系数为自激活以来的时间加权平均精度。通过时写入 `StageOutcome.factor`，失败时为 0。
- 理由：一维/二维轴复用同一套模拟；`speed > |drift| + |gust|` 保证物理上可修正；`holdSec` 短于 `windowSec` 一半，使「果断决策」可达成。
- 备选：为每关写独立物理——放弃，判定与测试成本高且体验不一致。

### 2. 纯逻辑 `missions/pilot.ts`

- 导出 `PilotInputs`、`PilotAxisSnapshot`、`PilotSnapshot`、`PilotSession`、`createPilotSession(stage, seed)`。
- `PilotSession` 内部保存各轴 `value`、初始偏移、扰动相位与倍率、`elapsed`、`hold`、`accuracySum`；`step(dt, inputs)` 纯步进并在 `hold >= holdSec` 时置 `finished = true`。
- 随机性使用轻量确定性 PRNG（mulberry32）：`createPilotSession` 按 seed 生成每轴的扰动倍率 `1 + (rand*2-1)*variance` 与相位；`initialOffset` 保持固定，避免开局不可控。相同 seed 复现同一轨迹，不同 seed 产生轻度变化。
- `PilotSnapshot` 每条轴包含 `value`、`error`、`inside`、`accuracy`、`offset`（相对目标的归一化偏差 -1..1）以及 `hold`、`progress`、`factor`、`finished`，供 UI、场景与调试接口共用。
- 理由：Runner 与场景都不实现物理，只消费快照；Node 断言可直接 `createPilotSession(...)`。

### 3. Runner 集成

- `MissionRunner` 增加可选 `pilotSeed`，保存当前 `PilotSession`、`pilotInputs`。`activate()` 遇到 `pilot` 阶段时创建会话并清空输入；`resolveStage()` / `failStage()` 清空会话。
- 新增 `setPilotInput(inputs)`（各轴 clamp 到 -1..1）与 `pilotSnapshot()`。
- `tick(dt)` 在推进时钟后：若当前为 `pilot` 阶段，先 `session.step(dt, inputs)`；若 `finished` 则 `resolveStage(stage, factor, undefined, detail)` 并返回事件；否则继续既有超时检查。超时文案列出各轴当前值、目标区间与保持进度。
- `acceptingInput()` 对 `pilot` 无需提交入口；暂停时 `tick` 不执行，天然冻结。`remainingWindow()` 继续复用 `activatedAt`。
- 练习模式从 `pilot` 阶段启动时走同一 `activate()`，自动创建新会话并重新掷扰动；成功/T 败都已由 `practice` 标记隔离存档。
- 挑战勋章：`evaluateChallenges` 的「果断决策」已按 `stage.windowSec !== undefined` 过滤所有阶段，自动覆盖 `pilot`；「精准指挥」过滤 `result.kind === 'param'`，保持不把 `pilot` 计入。
- 权重：每个 `pilot` 阶段权重设为 12，总分继续按 `raw / totalWeight * 100` 归一化；不改既有阶段 id、顺序与权重。

### 4. 六关手操节点

| 关卡 | 阶段 id | 标题 | 时刻 / 窗口 | 轴与扰动 |
| --- | --- | --- | --- | --- |
| 星舰 | `reentry-trim` | 再入段 · 栅格舵配平 | 300s / 22s | 横滚偏差（°），恒定漂移 + 阵风 |
| 阿波罗 | `descent-lateral` | 下降段 · 横向修正 | 610s / 22s | 横向偏差（m），恒定漂移 + 阵风 |
| 暴风雪号 | `crosswind-align` | 侧风进场 · 跑道中线修正 | 856s / 22s | 跑道中线偏差（m），侧风漂移 |
| 天问一号 | `hover-translate` | 悬停避障 · 平移对准 | 450s / 22s | 横向偏差（m），悬停漂移 |
| 神舟十二号 | `final-align` | 最终逼近 · 平移对准 | 490s / 22s | 横向 + 纵向两轴（m），两轴各自扰动 |
| 韦伯望远镜 | `mirror-lock` | 镜段校正 · 光轴微调 | 620s / 22s | 光轴偏差（nm），慢漂移 + 微振动 |

所有手操阶段 `holdSec = 3.5`，窗口 22s；玩家可在约 5~8 秒内稳定并保持，满足「果断决策」剩余 ≥ 50% 的边界。插入点均位于现有相邻阶段之间的空档，不与既有 `enterAt` 冲突。

### 5. 输入与 UI

- `main.ts` 维护 `heldKeys`、`touchInputs`、`debugPilotInputs`。每逻辑步对当前手操阶段合并三者，clamp 后 `runner.setPilotInput()`。
- 键盘映射：轴 0 为 `ArrowLeft/A` = -1、`ArrowRight/D` = +1；轴 1 为 `ArrowDown/S` = -1、`ArrowUp/W` = +1。手操激活时对方向键 `preventDefault()`；`window.blur`、暂停、阶段切换时清空输入。
- `Screens.showStage()` 新增 `pilot` 分支：每轴一条目标带轨道（色带显示容差、圆点显示当前值），显示当前值、偏差、是否在窗内；下方显示保持进度条、平均精度与剩余窗口；触屏/鼠标方向按钮用 `pointerdown` / `pointerup` / `pointercancel` / `lostpointercapture` 持续驱动，按钮 `touch-action: none`。
- `Screens.updatePilot(snapshot)` 由 `stepLogic` 每逻辑步调用，只更新文本、`style.left` 与 `data-inside`，不重建 DOM；阶段结束统一 `screens.close()`，避免泄漏监听。
- 新增 `StageHandlers.onPilotAxis(axisId, value)`，由 `main.ts` 写入 `touchInputs`。
- 样式沿用现有深色 HUD 变量与停靠布局，390px 宽时手操面板改为纵向紧凑布局、方向按钮至少 44px 触控目标。

### 6. 3D 场景联动

- `scenes/types.ts` 的 `SceneState` 增加可选 `pilot?: PilotSnapshot | null`；`main.ts` 在 `renderFrame` 传入 `runner?.pilotSnapshot() ?? null`。
- 各场景在 `update()` 读取 `state.pilot?.axes[i]?.offset`（相对目标的归一化偏差，0 为对准），以平滑阻尼应用到对象位置/姿态：
  - 星舰：助推器 z 向偏移与滚转；阿波罗：登月舱 z 向偏移与滚转；暴风雪号：轨道器 z 向偏移与滚转；天问一号：着陆巡视器 z 向偏移与微滚转；神舟：飞船 x/y 平移偏移（对应两轴）；韦伯：望远镜平台 x 偏移与镜段/次镜微偏转。
- 阶段结束或 `pilot` 为空时目标偏移归零，场景恢复遥测基准；场景 `reset()` 同时清零阻尼变量，避免跨局残留。

### 7. 调试接口与文档

- `DebugSnapshot` 增加 `stageKind: 'command' | 'param' | 'pilot' | null` 与 `pilot: PilotSnapshot | null`。
- `DebugApi` 增加 `pilot(input: Record<string, number>): void`，设置 `debugPilotInputs`（传 `{}` 清零）；`stepLogic` 在 `debugPilotInputs !== null` 时优先使用它，便于脚本驱动。
- README 更新玩法、操作、六关手操节点、调试接口与挑战勋章说明。

## Risks / Trade-offs

- [手操与倒计时叠加导致过难] → `holdSec=3.5`、窗口 22s，扰动速度明显低于满舵速度；初始偏移固定且有限，玩家可在 5~8 秒内完成。
- [移动端多指按住冲突] → 按轴分别记录 `touchInputs`，按钮使用 pointer capture 与 `touch-action: none`；轴 0、轴 1 的按钮分区清晰，支持两指同时按住。
- [随机扰动导致测试不稳定] → 随机仅影响漂移倍率与相位，通过 `pilotSeed` 完全可复现；调试接口可注入输入验证通过/失败/暂停。
- [添加手操阶段改变总分分布] → 权重 12 且总分归一化；既有关卡阈值保持不变，手操高分会抵消其他阶段失分，低分会拉低星级。
- [3D 偏移与既有镜头/动作冲突] → 偏移仅叠加在飞行器位置/姿态上，幅度限制在视觉尺度内；阶段结束平滑归零，场景 `reset()` 清理。
- [暂停/失焦残留输入] → 暂停、失焦、阶段切换统一清空 `heldKeys` 与 `touchInputs`，恢复后从零输入开始。

## Migration Plan

1. 先完成纯逻辑 `pilot.ts`、类型与 Runner 集成，用 Node 断言验证通过、超时、随机种子与练习模式。
2. 再接入 `main.ts` 输入循环、`Screens` 手操面板与样式，确认既有 `command` / `param` 阶段无回归。
3. 然后为六关添加手操阶段并接入场景联动与调试接口。
4. 最后更新 README，执行构建、Node 断言与浏览器走查。回滚按文件恢复即可，不涉及存档迁移。
