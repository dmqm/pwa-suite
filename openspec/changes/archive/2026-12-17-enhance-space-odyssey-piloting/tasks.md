# Tasks

## 1. 手操纯逻辑与类型

- [x] 1.1 扩展 `missions/types.ts`：新增 `PilotAxis`、`PilotStage` 并把 `Stage` 联合扩展为 `command | param | pilot`；运行 `npm --prefix space-odyssey-pwa run lint` 确认类型检查通过。
- [x] 1.2 新增纯逻辑模块 `missions/pilot.ts`：实现确定性 PRNG、扰动生成、固定步进、保持计时、精度均值与 `PilotSnapshot`；用临时 Node 断言验证同种子可复现、不同种子有差异、保持达标通过、超窗不计保持、精度范围 0~1。
- [x] 1.3 在 `missions/runner.ts` 接入 `pilot` 阶段：支持 `pilotSeed`、`setPilotInput()`、`pilotSnapshot()`，在 `tick()` 固定步进并即时结算通过/超时，暂停冻结、练习隔离与事件动作正常；用 Node 断言验证通过、超时失败、暂停冻结、练习从手操阶段继续与「果断决策」窗口计算。

## 2. 六关手操节点数据

- [x] 2.1 为星舰、阿波罗、暴风雪号三关新增 `pilot` 阶段（`reentry-trim`、`descent-lateral`、`crosswind-align`），插入现有阶段之间且不改既有阶段 id/时序/权重；用 Node 断言确认三关均含手操阶段、触发时刻无重叠。
- [x] 2.2 为天问一号、神舟十二号、韦伯望远镜三关新增 `pilot` 阶段（`hover-translate`、`final-align` 双轴、`mirror-lock`），插入现有阶段之间且不改既有阶段；用 Node 断言确认六关手操轴配置合法（`speed > |drift| + |gust|`、`holdSec <= windowSec / 2`）。

## 3. 输入、手操界面与样式

- [x] 3.1 在 `main.ts` 实现手操输入合并（键盘方向键/WASD、屏幕按钮、调试输入）、失焦/暂停/阶段切换清理与每逻辑步 `runner.setPilotInput()`；确认键盘输入不会滚动页面，暂停时手操冻结。
- [x] 3.2 在 `ui/cards.ts` 为 `pilot` 阶段增加手操面板与 `updatePilot()` 实时刷新（目标带、位置标记、偏差、保持进度、平均精度、剩余窗口、方向按钮 pointer 持续输入），保留暂停、计时器与阶段关闭清理；确认鼠标/触屏按住与松开行为正确。
- [x] 3.3 在 `styles.css` 补齐手操面板、目标带、标记、进度条与方向按钮样式，包含 390px 移动端紧凑布局与 `prefers-reduced-motion` 处理；用浏览器或截图确认 390×844 下控件完整可见可点。

## 4. 3D 场景联动与调试接口

- [x] 4.1 扩展 `scenes/types.ts` 的 `SceneState` 接收 `pilot` 快照，并在 `main.ts` 渲染循环传入手操状态；用类型检查确认接口贯通。
- [x] 4.2 在六个场景中把手操轴偏移平滑映射到对应飞行器位置/姿态，阶段结束归零且 `reset()` 清理残留；在浏览器中确认每个手操阶段输入时场景可见响应、结束后不破坏既定演出。
- [x] 4.3 扩展 `main.ts` 调试接口：`snapshot()` 暴露 `stageKind` 与 `pilot`，新增 `pilot(input)`；用浏览器调试脚本验证手操可通过、超时失败、暂停冻结且快照字段完整。

## 5. 文档与整体验证

- [x] 5.1 更新 `space-odyssey-pwa/README.md`：记录 `pilot` 阶段玩法、六关手操节点、键盘/触屏操作、挑战勋章口径与调试接口；按 README 描述手工核对。
- [x] 5.2 执行 `npm --prefix space-odyssey-pwa run build`，确认 `tsc -b` 与 Vite 构建以 0 退出；检查 `dist/` 无新增外部资源。
- [x] 5.3 用本地 preview + headless 浏览器或调试接口走查：六关均显示手操阶段、手操面板在桌面与 390px 可操作、场景随输入变化、既有指令/参数阶段与练习模式无回归，并记录结果。

## Workflow follow-up

- 实现完成、用户确认后，走 `openspec-archive-change` 归档本变更，并把 delta 合并回 `openspec/specs/space-odyssey-game/spec.md`。
