# Proposal

## Why

太空奥德赛目前的可玩交互集中在「点选项卡 + 拖滑块提交」，3D 场景主要是按任务时钟播放的背景演出，玩家在阶段之间只能等待，缺少持续操控、即时反馈和每局变化。把关键节点升级为实时手操飞行段，才能让玩家真正参与飞行，并给重玩带来操作空间。

## What Changes

- 在任务 DSL 与 `MissionRunner` 中新增 `pilot` 实时手操阶段：支持键盘（方向键 / WASD）与触屏 / 鼠标按住方向控件连续输入，按固定步长推进，带持续扰动、保持在容差窗口内累计达标、按平均精度计分、超时失败与多轴控制。
- 每次尝试对扰动强度与相位做轻度随机变化，并允许注入种子，保证每局有变化且逻辑可被纯函数断言。
- 六个关卡各新增一个手操阶段，放在与任务情境匹配的节点：星舰再入栅格舵配平、阿波罗下降段横向修正、暴风雪号侧风进场跑道中线修正、天问一号悬停避障平移对准、神舟十二号最终逼近二维平移对准、韦伯望远镜镜段光轴微调。
- 阶段卡新增手操面板：目标带、实时位置标记、偏差读数、保持进度、精度与操作提示；手操期间对应的 3D 飞行器位置 / 姿态随输入与偏差实时联动。
- 扩展调试接口：`snapshot()` 暴露 `stageKind` 与 `pilot` 实时状态，新增 `pilot(input)` 供自动化走查驱动控制输入；更新 README。
- 保留既有 6 关的指令 / 参数阶段、时序、阶段 id、挑战勋章判定、练习模式、巡航加速与存档结构；`pilot` 阶段权重计入现有归一化总分，且作为有时限阶段参与「果断决策」勋章判定。

## Capabilities

### New Capabilities

<!-- 无。 -->

### Modified Capabilities

- `space-odyssey-game`: 新增实时手操阶段、手操界面与 3D 联动行为，并扩展输入、暂停、评分与调试能力。

## Impact

- 修改 `space-odyssey-pwa/src/missions/types.ts`、新增 `src/missions/pilot.ts`，修改 `src/missions/runner.ts` 与六关任务数据。
- 修改 `space-odyssey-pwa/src/main.ts`、`src/ui/cards.ts`、`src/scenes/types.ts` 与六个场景文件、`src/styles.css`。
- 修改 `space-odyssey-pwa/README.md`。
- 不新增依赖或外部资源，不改变存档 schema，不修改门户与其他子应用。
