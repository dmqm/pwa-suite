# Tasks

## 1. 任务引擎与巡航加速

- [x] 1.1 扩展 `missions/types.ts` 与相关 summary 类型：新增 `ChallengeId`、`MissionChallenge`、`Mission.challenges`、`StageOutcome.windowRemaining`、`MissionSummary.practice`；用 `npm --prefix space-odyssey-pwa run lint` 确认类型检查通过。
- [x] 1.2 为 `MissionRunner` 增加 `nextPendingStage()`、练习启动参数 `{ startStageId?, practice? }`，在 `resolveStage()` 记录 `windowRemaining`，并让 `summary()` 带 `practice`；用临时 Node 断言脚本验证普通启动、从指定阶段启动、下一待办阶段和剩余窗口计算。
- [x] 1.3 在 `main.ts` 增加 `cruiseActive` 与空闲巡航开关：无阶段卡时按 ×5 加速，阶段卡出现立即恢复 1×，阶段解决后恢复玩家之前开启的巡航；暴风雪号 `fastForward` 仍为 ×20。用 `window.__spaceOdyssey.snapshot()` 验证 `timeScale`、`fastForward` 与阶段卡出现/消失的联动。
- [x] 1.4 扩展调试快照，暴露 `cruiseActive`、`nextStageId`、`nextStageRemaining`、`practice` 与 `medals`，供后续浏览器走查断言；在本地 dev 页面调用快照确认字段存在且数值随阶段推进变化。

## 2. HUD 节奏与阶段反馈

- [x] 2.1 在 `ui/hud.ts` 加入当前总分、下一节点倒计时和练习状态显示；`Hud.update()` 继续只更新文本与 `data-*`，不重建 DOM。用浏览器确认空闲时倒计时递减、阶段卡出现时显示当前阶段、练习态有明确标识。
- [x] 2.2 新增非阻塞阶段结果条：阶段解决时显示 `+N 分 · 总分 M · 下一阶段：X`，约 2.5 秒淡出，且不接收 pointer 事件；用桌面和 390px 视口确认结果条不遮挡阶段卡、连续完成两个阶段时内容会刷新。
- [x] 2.3 在 `styles.css` 补齐下一节点徽章、结果条和练习标签的样式，检查 `prefers-reduced-motion` 下不出现持续动画；用浏览器确认 HUD 在 375×667、390×844、844×390 下不溢出。

## 3. 挑战勋章与存档

- [x] 3.1 在 `missions/types.ts` 与三关任务数据中定义三枚勋章（精准指挥、果断决策、任务专精），并新增 `missions/challenges.ts` 的纯函数 `evaluateChallenges(mission, summary)`；用 Node 断言覆盖三关专精条件、参数平均 0.85 边界、窗口剩余 50% 边界和未满足原因。
- [x] 3.2 扩展 `storage.ts`：`Progress` 增加 `medals`，读取时兼容缺失字段并拒绝未知关卡/未知挑战/重复项/非数组，`recordMissionResult()` 对勋章做并集；用 Node 断言覆盖旧档、正常合并、非法数据和刷新恢复。
- [x] 3.3 在 `ui/cards.ts` 的关卡选择与结算页展示勋章状态、条件和未满足原因；用浏览器确认未解锁关卡不显示勋章、已获得勋章刷新后仍高亮、练习结算不显示获得结果。
- [x] 3.4 更新 `space-odyssey-pwa/README.md` 的玩法、操作和存档说明，加入巡航加速、练习模式、三枚勋章条件与 `medals` 字段；按 README 命令实际执行一次并确认描述与界面一致。

## 4. 失败后的阶段练习

- [x] 4.1 扩展 `FailureData`、`showFailure()` 与失败面板，增加「从本阶段继续（练习）」按钮和可选 `P` 快捷键；点击后 `beginRun({ stageId, practice: true })` 从失败阶段重启，主操作仍为「从头重飞」。用浏览器确认两个按钮都从正确位置开始。
- [x] 4.2 在 `completeMission()` 中分流练习结果：不调用 `recordMissionResult()`，不更新最佳分数、星级、勋章或解锁；用浏览器完成一次练习跑后刷新，确认存档与关卡选择完全未变。
- [x] 4.3 结算页显示练习标识与「本局不记录勋章」，并保留本轮部分阶段明细；用浏览器确认练习结算与正式结算在标题、按钮和说明上有明显区别。

## 5. 浏览器走查与构建

- [x] 5.1 三关各完成一次正式成功路径：检查空闲加速、阶段结果条、下一节点、总分变化与至少一枚勋章获得；记录浏览器快照和截图。
- [x] 5.2 三关各走一次失败路径：分别验证「从头重飞」与「从本阶段继续（练习）」，确认正式/练习的进度隔离、失败原因与阶段卡计时都正确。
- [x] 5.3 用旧存档（缺少 `medals`）和损坏勋章存档各启动一次，确认旧档可玩、坏档回退默认、最佳评级与解锁不被误清除。
- [x] 5.4 执行 `npm --prefix space-odyssey-pwa run build`，确认 `tsc -b` 与 Vite 构建均以 0 退出；检查 `dist/` 中无新增外部资源请求。

## Workflow follow-up

- 实现完成、用户确认后，走 `openspec-archive-change` 归档本变更，并把 delta 合并回 `openspec/specs/space-odyssey-game/spec.md`。
