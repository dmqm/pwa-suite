# Design

## Context

当前 `three-body-pwa` 是零运行时依赖的原生 ES module 应用，内容全部在 `src/data/chapters/`，场景页由 `src/ui.js` 整体重渲染，判定与计分在 `src/logic.js`，过场动画已有独立的共享 Canvas 2D 播放器（`src/cutscene/`）。交互目前由 `renderInteraction()` 输出表单，`onClick` / `onSubmit` 调 `checkAnswer()` 后调用 `completeScene()` 或 `failAttempt()`。新增小游戏需要在不引入框架与外部资源、不破坏单文件构建、v2 存档与内容自检的前提下，接入同一套完成/失败语义。

## Goals / Non-Goals

**Goals:**
- 提供可复用的 `minigame` 交互类型：数据驱动配置、纯逻辑可单测、Canvas 直接操作、键盘/触屏/DOM 辅助控件可用。
- 每个章节至少一个可玩场景，8 个场景复用 6 种机制，且与对应剧情、过场入口、观察点、档案奖励并存。
- 失败重试、首次奖励、草稿次数、场景完成与解锁语义和现有题型完全一致。
- 场景重渲染（如展开观察点）不丢失当前小游戏进度。
- 375px 移动端不横向溢出，减少动态偏好与 `aria-live` 播报可用。

**Non-Goals:**
- 不改写剧情正文、档案文本、过场动画、结局与成就定义。
- 不新增场景或删除场景，不引入服务器、账号、音效资源或第三方库。
- 不修改其他子应用、门户、根构建配置与部署流程。

## Decisions

### 1. 数据契约：`interaction.type = 'minigame'`

场景数据保持“一个场景恰好一个交互”，小游戏使用：

```js
{
  type: 'minigame',
  game: 'tune' | 'wires' | 'aim' | 'locate' | 'steer' | 'ledger',
  prompt: '场景内的操作指令',
  hint: '失败后的提示',
  success: '完成反馈',
  config: { /* 引擎参数，纯 JSON 可序列化 */ }
}
```

理由：与现有 `choice` / `match` 等结构同层，`renderInteraction` / `renderDoneInteraction` 只增加一个分支即可；`verify-content.mjs` 能直接静态校验。备选是为小游戏另建字段 `scene.game`，放弃原因是会破坏“每个场景恰好一个交互”的既有约束，且完成页/尝试计数需要分叉。

### 2. 纯逻辑与 Canvas 分离

- `src/minigame/logic.js`：固定逻辑画布 640×360，提供 `MINIGAME_GAMES`、`createMinigame(interaction, options)`、`validateMinigame(interaction)`。每个引擎暴露统一接口：`step(dt)`、`pointerDown/Move/Up(x, y)`、`keyDown/keyUp(key)`、`action(name, payload)`、`reset()`、`retry()`、`view()`，以及只读 `status`（`playing` / `won` / `failed`）、`message`、`progress`。逻辑不碰 DOM、Canvas、计时器，可在 Node 中直接断言。
- `src/minigame/render.js`：只负责按 `game.view()` 的 `kind` 绘制 640×360 画面，DPR 上限 2；`prefers-reduced-motion` 时关闭闪烁、粒子与背景漂移等装饰动画，保留核心目标与计时。
- `src/minigame/mount.js`：建立 Canvas 与 DOM 辅助控件的连接、`requestAnimationFrame` 循环、指针/键盘监听、`aria-live` 文本与失败重试面板；提供 `attach(container)` / `detach()` / `destroy()`，便于场景重渲染时复用同一个游戏实例。
- 引擎使用固定种子伪随机（配置 `seed`）生成缺口/漂移相位，保证同一配置行为可预测、可测试。

理由：判定纯逻辑与过场播放器“场景模块只管绘制”的思路一致，既方便 Node 断言，也避免 Canvas 像素逻辑污染状态机。备选是把判定写进 DOM 事件回调，放弃原因是无法无浏览器测试且重挂载易丢状态。

### 3. 六种机制与场景映射

| 引擎 | 机制 | 场景 | 关键状态/判定 |
|---|---|---|---|
| `tune` | 调频与相位锁定 | `p1-red-coast`、`b1-broadcast` | 两个 0–100 参数，落入目标 ± 容差后保持 `holdMs` 成功；离开容差进度回落 |
| `wires` | 纳米丝布置与切割 | `c2-guzheng` | 3 根丝拖到结构线 ± 容差；全部对准后切割成功；未对准切割/倒计时耗尽失败 |
| `aim` | 准星蓄能发射 | `d1-spell` | 移动目标沿小圆轨道漂移；准星跟踪、按住蓄能；松开时蓄能 ≥ 下限且距目标 ≤ 容差即命中；不足/脱靶/超时失败 |
| `locate` | 星图坐标定位 | `f4-broadcast` | 5 颗恒星带坐标并缓慢漂移；选出与目标坐标一致者成功，选错/超时失败 |
| `steer` | 飞船机动穿越 | `y6-halo-escape`（逃亡）、`g5-outside-time`（死线） | 上下机动；自动前进、穿过带缺口障碍；逃亡变体另有追击领先值，落后即失败；死线变体碰撞即失败；到终点成功 |
| `ledger` | 账本质量分类 | `z2b-ledger` | 拖拽/辅助按钮把卡片分到「归还/保留」；提交时借来的质量必须全部归还、记忆与编号保留，否则标出错误项并失败 |

全部机制共用 `interaction.prompt/hint/success` 文案与 `config` 参数；具体场景配置写入各自章节数据文件。备选是为每个场景写独立代码，放弃原因是重复的循环、指针映射、重试与无障碍逻辑会失控，且难以保证一致体验。

### 4. 场景页接入与重渲染保持

- `renderInteraction(scene)` 对 `minigame` 输出标题、提示、挂载容器与统一的失败反馈区；`renderDoneInteraction(scene, record)` 输出「首次即完成 / N 次尝试」、操作指令、成功文案与下一场景入口，不显示标准答案。
- `render()` 在写入 `app.innerHTML` 前调用当前小游戏视图的 `detach()`；写入后若当前场景仍是同一小游戏且未完成，用同一逻辑实例重新 `attach()` 新容器并重绘，因此点击观察点或打开/关闭过场不会重置进度。切换到其他路由/场景或完成场景时调用 `destroy()` 停止 RAF 与监听。
- 小游戏失败回调调用新增的 `recordFailure(scene)`：仅增加 `drafts[scene.id]` 与 `lastSceneId`，不重渲染、不清空现有场景进度；视图展示失败原因、提示语与「重新尝试」按钮（同时可重置本局）。成功回调复用 `completeScene(scene)`，沿用 `previousAttempts + 1` 与 `firstTry = previousAttempts === 0` 的 150/100 计分规则。
- 键盘事件仅在场景页小游戏挂载时注册，忽略来自 `input`、`button`、`select`、`textarea` 的事件，避免与 DOM 辅助控件/焦点导航冲突；`Escape` 仍归全局弹层逻辑。

### 5. DOM 辅助控件与无障碍

每种引擎在 Canvas 下方渲染可聚焦的标准控件，作为鼠标/触屏之外的等价输入：

- `tune`：两个 `input[type=range]` 旋钮；`wires`：三个 range + 「切割」按钮；`aim`：可聚焦的「按住充能 / 松开发射」按钮；`locate`：每颗恒星的辅助选择按钮（显示编号与坐标）；`steer`：「上 / 下」按住按钮；`ledger`：每个条目的「归还 / 保留」按钮与「归还并广播」提交按钮。
- Canvas 通过 `aria-label` 说明目标与操作，DOM 状态区用 `aria-live="polite"` 播报里程碑、失败和成功；不依赖 hover；触屏使用 Pointer Events 并设置 `touch-action: none`。
- 样式沿用现有深空蓝青配色与圆角面板，Canvas 以 `width:100%` 自适应，在 375px 下单列、按钮换行、无横向溢出。

### 6. 内容自检扩展

- `verify-content.mjs` 的 `INTERACTION_TYPES` 增加 `minigame`，并在 `validateInteraction()` 中调用 `validateMinigame()` 检查引擎名、必需字段、数值范围与答案引用（如目标恒星存在、账本条目 ID 唯一等）。
- 严格模式额外断言：8 章每章至少有 1 个 `minigame`，总数不少于 8，六种旧交互类型仍然全部存在，同时保留现有 8 章 / 50 场景 / 120 档案 / 8 过场 / 3 万字门槛。

## Risks / Trade-offs

- [小游戏操作时长拖慢叙事节奏] → 单局目标时长控制在 8–20 秒，失败即时提示且可原地重试，不增加额外动画过场。
- [Canvas 手势与页面滚动冲突] → 仅在小游戏 Canvas 上设置 `touch-action: none`，页面其余区域正常滚动；移动端提供足够大的按钮作为替代操作。
- [场景重渲染导致小游戏重置] → `detach()` / `attach()` 复用同一逻辑实例；只有在成功、切换场景或主动销毁时释放。
- [用户重复失败后拿不到首次奖励而产生挫败] → 沿用既有规则（失败后仍得 100），提示语明确可重试，场景可无限重玩。
- [纯函数与 Canvas 绘制坐标不一致] → 逻辑与渲染共用 640×360 逻辑坐标，指针坐标统一从 `getBoundingClientRect()` 换算，避免 CSS 尺寸影响判定。
- [小游戏配置写错导致运行时报错] → `validateMinigame()` 在校验脚本与开发期都可用，所有 8 个配置纳入 `verify:content` 严格模式。
- [无障碍退化] → 每种机制都有 DOM 等价控件与键盘路径，Canvas 不是完成场景的唯一方式；减少动态偏好只关闭装饰动画。

## Migration Plan

1. 新增 `src/minigame/` 纯逻辑与校验模块，先用 Node 断言覆盖六种引擎，再补渲染与挂载层。
2. 在 8 个章节数据文件中把目标场景的 `interaction` 替换为 `minigame` 配置，保持场景文本、观察点、过场与档案字段不变。
3. 接入 `ui.js` / `styles.css`，实现完成页与失败重试语义，并更新 `verify-content.mjs` 与 README。
4. 运行构建、内容自检（普通与严格）、逻辑断言和浏览器冒烟；不涉及存档迁移，回滚只需恢复 8 个场景数据并移除小游戏接入。
