# Proposal

## Why

「三体 · 纪元回响」目前把全部互动压缩成表单式答题：单选、填空、排序、多选与配对虽然覆盖六种题型，但玩家始终在“读文本—填答案”，红岸监听、古筝行动、咒语打击、坐标广播、二维化逃亡与归还质量等关键情节都没有真正可动手操作的现场感。现在需要把关键场景升级为可直接操作、即时反馈、可重试的 Canvas 小游戏，同时保持既有叙事体量、进度与无障碍约束。

## What Changes

- 新增第七种场景交互类型 `minigame`：由纯逻辑模块负责状态机与判定，由 Canvas 2D 模块负责绘制与指针输入，并由场景页提供键盘、触屏与 DOM 辅助控件。
- 在全部 8 章各选取 1 个关键场景改为小游戏，共 8 个，复用 6 种机制：
  - 序章 `p1-red-coast`：调频与相位锁定（红岸信号）
  - 危机 `c2-guzheng`：布置三根纳米丝并把握切割时机（古筝行动）
  - 威慑 `d1-spell`：准星瞄准、蓄能并发射光粒（咒语 · 187J3X1）
  - 黑暗森林 `f4-broadcast`：在漂移星图中定位坐标并确认广播
  - 广播 `b1-broadcast`：校准广播载频与相位并锁定发射
  - 掩体 `y6-halo-escape`：操控星环号躲避二维化锋面并冲出画框
  - 银河 `g5-outside-time`：操控飞船穿过死线缺口
  - 归零 `z2b-ledger`：拖拽清点账本，把借来的质量归还大宇宙、把记忆与编号留在小宇宙
- 保留其余场景现有的六类交互；首次即完成仍获得 150 观测值，失败后重试仍只获得 100；失败计入尝试次数且不改变场景解锁、档案与观测值。
- 扩展 `scripts/verify-content.mjs`，校验小游戏交互字段、引擎参数与“每章至少一个小游戏”的约束；更新 README 的玩法、交互与目录说明。
- 不新增运行时依赖或外部资源，不改变 8 章 50 场景、120 档案、8 段过场、24 成就、3 结局、v2 存档结构与单文件构建。

## Capabilities

### New Capabilities

- `three-body-explorer-minigames`: 可复用的场景小游戏交互系统，包括 `minigame` 数据结构、六种机制的纯逻辑判定、Canvas 渲染与指针/键盘/触屏控制、DOM 辅助控件、失败重试、无障碍与减少动态偏好。

### Modified Capabilities

- `three-body-explorer-story`: 场景交互类型从六类扩展为七类（新增 `minigame`），补充小游戏完成/失败语义与关键场景的现场操作要求。

## Impact

- 修改 `three-body-pwa/src/data/chapters/` 下 8 个场景的 `interaction` 数据（其余内容与文本不变）。
- 新增 `three-body-pwa/src/minigame/` 模块（纯逻辑、Canvas 渲染、视图挂载与 DOM 控件）。
- 修改 `three-body-pwa/src/ui.js`、`three-body-pwa/src/styles.css`，接入小游戏渲染、完成/失败/重试与状态播报。
- 修改 `three-body-pwa/scripts/verify-content.mjs` 与 `three-body-pwa/README.md`。
- 不修改其他子应用、门户、根构建脚本，不新增依赖。
