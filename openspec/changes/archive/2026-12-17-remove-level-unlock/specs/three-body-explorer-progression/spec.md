# Spec Delta

## MODIFIED Requirements

### Requirement: 章节回顾与过场回放

章节页 SHALL 提供「本章回顾」，展示本章场景完成状态、已收集档案与带过场场景的回放入口；回放 MUST 使用与场景页相同的过场与播放器，MUST NOT 改变任何进度。

#### Scenario: 章节回顾

- **WHEN** 玩家进入任一章节
- **THEN** 可看到本章场景状态、档案统计与已完成场景的过场回放按钮

#### Scenario: 回放不改进度

- **WHEN** 玩家从章节回顾中播放并关闭过场
- **THEN** 场景完成状态、观测值、观察记录与档案解锁均保持不变

### Requirement: 进度隔离

成就、纪元抉择与结局 MUST NOT 改变场景完成状态、观测值、首次奖励或档案解锁；清除进度 MUST 同时清空 `observed`、`flags` 与 `endingsSeen`。

#### Scenario: 抉择不刷分

- **WHEN** 玩家反复更改纪元抉择
- **THEN** 观测值与首次奖励保持不变

#### Scenario: 清除后重置

- **WHEN** 玩家确认清除进度后重新打开应用
- **THEN** 成就、观察记录、抉择与已见结局全部回到初始状态
