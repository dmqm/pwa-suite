# Tasks

## 1. 小游戏纯逻辑与数据校验

- [x] 1.1 新增 `three-body-pwa/src/minigame/logic.js`：实现 `MINIGAME_GAMES`、`createMinigame()` 统一接口与 `tune`、`wires`、`aim`、`locate`、`steer`、`ledger` 六种纯逻辑引擎（640×360 逻辑坐标、固定种子随机、成功/失败/进度/视图数据），并用临时 Node 脚本验证各引擎成功、失败与重置路径。
- [x] 1.2 在 `logic.js` 实现 `validateMinigame()`：检查引擎名、prompt/hint/success、配置字段类型/范围与引用完整性（目标恒星存在、账本 ID 唯一等），并用临时 Node 脚本确认合法配置通过、缺目标/越界/未知引擎等非法配置报错。

## 2. Canvas 渲染与视图挂载

- [x] 2.1 新增 `three-body-pwa/src/minigame/render.js`：按六种引擎与 `view()` 数据绘制 Canvas 2D 画面（目标区、容差、进度、计时、失败/成功状态），DPR 上限 2，`prefers-reduced-motion` 下关闭装饰动画；用本地预览确认六种画面按逻辑状态正确渲染且无控制台错误。
- [x] 2.2 新增 `three-body-pwa/src/minigame/mount.js`：实现 `attach()/detach()/destroy()`、`requestAnimationFrame` 固定步推进、Pointer 坐标换算、键盘监听、`aria-live` 状态更新、失败重试面板与每种引擎的 DOM 辅助控件；用临时 Node/浏览器检查确认退出场景后监听与动画帧被清理、重挂载保留同一实例。

## 3. 场景数据与内容自检

- [x] 3.1 将 8 个关键场景的 `interaction` 改为 `minigame` 配置：`p1-red-coast`（tune）、`c2-guzheng`（wires）、`d1-spell`（aim）、`f4-broadcast`（locate）、`b1-broadcast`（tune）、`y6-halo-escape`（steer/escape）、`g5-outside-time`（steer/deadline）、`z2b-ledger`（ledger），保留叙事文本、观察点、过场绑定与档案奖励；通过节点导入检查 8 章覆盖与其余六类交互仍存在。
- [x] 3.2 扩展 `three-body-pwa/scripts/verify-content.mjs`：`INTERACTION_TYPES` 加入 `minigame` 并调用 `validateMinigame()`；严格模式新增每章至少 1 个小游戏、总数不少于 8、六种旧交互类型仍存在的检查；运行 `npm --prefix three-body-pwa run verify:content` 与 `STRICT_CONTENT=1` 验证均通过，并临时注入非法配置确认会报错。

## 4. 场景页集成、样式与文档

- [x] 4.1 修改 `three-body-pwa/src/ui.js`：接入 `minigame` 的未完成/已完成渲染、失败计数（新增 `recordFailure()` 不重渲染）与成功复用 `completeScene()`、完成页不展示标准答案、`render()` 重挂载保持游戏状态并在离开时销毁；用浏览器验证首次完成 +150、失败重试后 +100、展开观察点不重置小游戏。
- [x] 4.2 在 `three-body-pwa/src/styles.css` 新增小游戏面板、Canvas、DOM 辅助控件、状态区与失败重试样式；用 375px 与桌面视口确认无横向溢出、按钮可点击、`prefers-reduced-motion` 下不出现持续闪烁。
- [x] 4.3 更新 `three-body-pwa/README.md`：说明第七类 `minigame` 交互、8 个场景与六种机制、操作方式、无障碍/减少动态与新增目录 `src/minigame/`；对照实际命令与界面确认文档一致。

## 5. 集成验证

- [x] 5.1 运行 `npm --prefix three-body-pwa run build`，确认 Vite 单文件构建成功且 `dist/index.html` 不包含外部请求资源。
- [x] 5.2 运行 `npm --prefix three-body-pwa run verify:content` 与 `STRICT_CONTENT=1 npm --prefix three-body-pwa run verify:content`，确认 8 章 / 50 场景 / 120 档案 / 8 过场 / 不少于 30,000 汉字全部通过。
- [x] 5.3 用临时 Node 断言脚本覆盖六种引擎的纯逻辑成功/失败路径与 `validateMinigame()`，完成后删除临时脚本。
- [x] 5.4 启动 preview 做浏览器冒烟：至少验证两个不同类型小游戏可操作完成、失败重试、刷新后进度保留、已完成场景展示成功文案，以及 375px 移动端布局。

## Workflow follow-up

- 实现、审查与用户确认后，按 `openspec-archive-change` 归档本变更并合并 delta 到主规格。
