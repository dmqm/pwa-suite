# Design

## Context

见 `proposal.md` 的 Why。宿主状态机 `src/main.ts` 在 `showMenu` / `openMission` / `beginRun` 中同步拆挂场景、清/设雾、重建/释放背景并 `rig.setFraming + rig.reset()`；`src/engine/camera.ts` 的 `reset()` 让下一帧直接对齐目标机位，`cockpit` 机位无阻尼，`pad/tower` 世界机位切回跟随机位时未从当前视点播种偏移，`focusVisible` 兜底会把世界机位硬拽到 `cinematic` 偏移；失败/结算视图下 `renderFrame` 仍以真实 `dt` 推进场景与相机。`openMission` / `beginRun` 是 async 且没有取消令牌，`mission` 在 `await` 前就被改写。

约束：不改任务判定、`GameLoop` 固定步语义、评分/勋章/存档 schema；不引入新依赖或外部资源；启动时 WebGL 不可用 / 运行中上下文丢失的降级路径保持可用。

## Goals / Non-Goals

**Goals:**

- 所有跨视图的关卡场景切换都经遮罩过渡，不在可见状态下瞬切场景、雾与相机。
- 任务内机位切换（含舱内与固定机位往返）位置与朝向连续；失败/结算/暂停时镜头冻结，任务时钟不推进。
- 导航流程对快速连点、加载中返回、重复重试具备确定性；加载或提交失败不白屏、不半状态、不永久卡在遮罩下。
- 调试接口与自动化走查语义稳定，可观测过渡阶段。

**Non-Goals:**

- 不重做菜单/简报/阶段卡/结算面板的视觉样式与信息结构。
- 不改阶段卡内部交互、不引入新的相机模式或自由视角。
- 不改任务时序、手操判定、挑战勋章口径与存档格式。
- 不处理门户与其他子应用的转场。

## Decisions

### 1. 过渡遮罩与控制器

- `index.html` 在 `#app` 内、所有兄弟节点之后新增 `<div id="transition" aria-hidden="true" data-covered="false"></div>`，覆盖 `#stage #hud #overlay`（`position: absolute; inset: 0;` 深空径向渐变背景、`opacity: 0; pointer-events: none; z-index: 50;`），`#app` 位于门户胶囊栏下方且 `overflow: hidden`，因此遮罩不会遮挡胶囊栏。
- 遮罩 `data-covered='true'` 表示处于遮盖阶段，`pointer-events: none` 始终不拦截点击。`@media (prefers-reduced-motion: reduce)` 下控制器同步切换、不播放淡入淡出。
- 新增 `src/ui/transition.ts` 导出 `SceneTransition`：构造时读取 `matchMedia('(prefers-reduced-motion: reduce)')`；提供 `cover()`、`reveal()` 两个 Promise 方法。淡入（220ms）/淡出（260ms）由控制器按墙钟时间（`performance.now` + 16ms `setTimeout` 步进）直接驱动内联 `style.opacity`，不依赖 CSS transition 的帧时间线：`cover()` 在结束回调中先把 `style.opacity` 同步写为精确 `1`、阶段置为 `covered` 后才 resolve，因此无论设备帧率多低，场景/相机/界面切换都一定发生在遮罩完全不透明之后；`reveal()` 淡到精确 `0` 后才 resolve。重复 `cover()`/`reveal()` 合并等待；方向被反向调用打断时旧等待者立即 resolve 并从当前 opacity 继续动画；`reduced` 时同步切换 `data-covered`/opacity 并立即 resolve；`reset()` 立即撤销遮罩（停动画、opacity=0）并放行等待者，用于上下文丢失降级。暴露 `phase: 'open' | 'covering' | 'covered' | 'revealing'` 供调试快照读取。
- 备选：用 CSS overlay 淡入淡出代替独立遮罩——`#overlay` 的 `data-open` 语义被 `screens.isOpen` 与自动化依赖，改动风险大；独立遮罩可以完全复用现有 `Screens` 逻辑。

### 2. 统一导航流程与竞态收敛

- `main.ts` 维护 `let flowToken = 0` 与 `let transitionHolding = false`。每次导航（`showMenu` / `openMission` / `beginRun`）先 `const token = ++flowToken; transitionHolding = true;`、清理旧错误提示，再 `await transition.cover()`；每个 `await` 之后检查 `token !== flowToken` 则直接返回（由最新流程继续持锁与揭开）。
- 只有最新流程在提交完成后执行 `transitionHolding = false; await transition.reveal();`。进入运行态（`beginRun`）时在遮罩揭开后才把 `transitionHolding` 置回 `false`，`stepLogic` 在 `transitionHolding` 时直接返回，任务时钟不会在遮罩下或淡出期间流逝，避免开局窗口被吃掉。
- 遮罩提交与预热帧：场景挂载、雾/灯光/机位重置、界面切换全部在遮罩 `covered` 时完成；`showMenu`、`openMission`、`beginRun` 提交后都等待两个 `requestAnimationFrame`（此时渲染循环仍在遮罩下渲染），让新场景/背景首帧上传纹理、编译着色器、重算阴影并让 `scene.update` 按起始时钟落位，然后才 `reveal()`，避免揭开第一帧卡顿或状态跳变。该帧数不推进任务逻辑（`transitionHolding` 期间 `stepLogic` 直接返回）。
- 场景加载与挂载拆分：
  - `ensureScene(next)` 负责缓存/加载（`sceneCache` + `pendingScenes` Promise 去重），可在 `cover()` 期间并行加载而不触碰当前场景；失败或已降级时返回 `{ ok: false, error }` 而不是 reject（避免未处理 rejection），成功后 `created.setQuality(quality.current)` 再写入缓存。
  - `attachScene(level)` 仅在遮罩完全覆盖后同步执行：`detachScene()`、摘除当前背景（不释放）、切 `renderer.scene.fog`、挂 `level.root`、`level.reset()`、`level.setQuality(quality.current)`；`rig.setFraming/reset/setShot` 由 `openMission`/`beginRun` 紧接其后执行。
  - `openMission`：先启动 `ensureScene` 与 `cover()`，全部就绪且令牌仍有效后在遮罩下提交 `mission`、`scene`、`runner`、HUD、简报界面与 `view='brief'`，再揭开。`mission` 不再在 `await` 之前提前改写。
  - `beginRun`：遮罩下复用/挂载场景并复位、创建 `MissionRunner`（含练习起始阶段）、显示 HUD、关闭面板、设 `view='running'`，再揭开并放开时钟。
  - `showMenu`：遮罩下拆下场景、清雾、确保菜单背景在场景中（复用缓存背景，见决策 4）、恢复中性太阳灯光、重置状态与菜单镜头、隐藏 HUD、显示菜单，再揭开。启动首屏直接调用不带过渡的内部应用函数（无旧场景可遮）。
- 失败与异常兜底：
  - `ensureScene` 失败时若令牌有效，保持原视图状态不变，`notifyError` 在 `#app` 上显示约 4 秒的轻量提示（`#hud` 隐藏的菜单/简报也可见），`transitionHolding=false` 后 `reveal()`。
  - `openMission` / `beginRun` 的提交段（以及 `showMenu` 的 `applyMenuState()`）用 try/catch 包住：进入提交前保存旧的 `mission/scene/runner/summary/view` 等引用；异常时尽量恢复旧引用、旧场景/背景挂载与雾/镜头，`transitionHolding=false`，`notifyError('<关卡名> 切换失败，请重试')`，`await transition.reveal()`，异常不向外抛出，保证遮罩不会永久停留。
  - `enterDegraded` 递增令牌、`transitionHolding=false`、`transition.reset()`，并释放全部缓存场景与背景；`ensureScene` 完成时若已进入降级则直接 `dispose` 新建场景而不入缓存。上下文丢失的 `lossPaused` 在导航提交/进入菜单时重置，`onContextRestored` 仅在 `lossPaused && view === 'running'` 时恢复任务暂停，避免把新一局从暂停中强行恢复或在菜单写日志。
- 调试接口：`DebugApi` 的 `start` / `retry` / `next` / `menu` 均返回 `Promise<void>`；只有最后一次有效导航保证到达目标视图并在过渡完成、状态提交且遮罩揭开后 resolve，被后续操作取代的旧调用会提前 resolve；加载失败时 Promise 同样 resolve 但保持原视图。`snapshot()` 新增 `transitionPhase`（`open|covering|covered|revealing`）与 `transitioning`（仅 masking 遮盖/揭开阶段为 true；遮罩全覆盖下等待加载时 `transitionPhase='covered'` 而 `transitioning=false`），其余字段语义不变。

### 3. 相机机位连续过渡与冻结

- 重构 `CameraRig.update` 的机位分类：
  - 「相对机位」：`follow` / `chase` / `cinematic` / `cockpit`，统一用 `smoothedOffset = camera.position - focus` 与 `smoothedLookOffset = lookTarget - focus` 做指数阻尼（速率 5/s）。`cockpit` 从瞬移改为与其他相对机位同样的阻尼过渡；进入或离开 `cockpit` 时保留当前偏移作为起点继续阻尼。
  - 「世界机位」：`pad` / `tower`，保留现有的绝对位置与注视点阻尼，并在位置阻尼后补回 `minDistance` 防穿模钳制。
  - 相对机位 ↔ 世界机位切换时，在首帧用当前相机与注视点相对飞行器的偏移播种 `smoothedOffset` / `smoothedLookOffset`，再阻尼到目标；删除当前因 `reset()` 同时置 `initialized=false` 而永远不会触发的「从当前视点起步」死分支，使其真正生效。
- 舱内混合：`setShot` 记录从 `cockpit` 切回相对机位（follow/chase/cinematic）的混合状态；在 `smoothedLookOffset` 收敛到目标（距离 < 0.5）之前跳过 `focusVisible` 兜底，让相机位置与朝向自舱内前视平滑转回跟随，而不是单帧 `lookAt(focusPos)` 约 180° 硬转；收敛后恢复常规兜底。因此舱内前视阶段及其进出过渡期间允许飞行器暂时移出画面，回到跟随收敛后重新保证目标在画面内（已在规格中显式说明）。
- `focusVisible` 兜底：先只把注视点收向飞行器（世界机位注视点取飞行器本身），若仍越界，相对机位回到当前目标偏移并同步 `smoothedOffset` / `smoothedLookOffset`，世界机位保持机位只对焦点注视（仅相机与焦点几乎重合时沿原视线推到 `minDistance`），避免世界机位被硬拽到 `cinematic` 偏移并来回振荡。
- 电影机位保持：删除 `CameraRig` 的固定 7 秒 `CINEMATIC_HOLD` 与 `shotAge` 自动回跟随逻辑；电影机位在 `stage-active` 切入后保持到 `stage-resolved` 统一 `setShot('follow')`，与规格「关键节点切换电影机位、节点结束后回到跟随视角」一致，也避免 12–26 秒窗口的阶段在思考中途被自动切回。
- 收尾机位门控：`MissionRunner` 仅新增只读访问器 `awaitingEpilogue`（映射私有 `awaitingDebrief`，不改判定与事件）；`applyEpilogueCamera` 必须同时满足 `runner.awaitingEpilogue && runner.clock >= epilogue.at` 才 `setShot(epilogue.camera, epilogue.shot)`，避免星舰最终阶段尚未判定完成时提前切到塔架机位。
- 菜单灯光还原：在 `engine/lights.ts` 提供 `resetSunLight(lights)`，把太阳强度/颜色/位置/目标与阴影范围恢复为 `createLightRig` 的默认值（2.1 / `#fff8ea` / `(-260,340,180)` / 原点 / 阴影范围 -260..260, 320..-60, near 0.5, far 2400）；`applyMenuState` 在遮罩下调用，菜单背景不再继承上一关灯光。各关 `applyLighting()` 仍在挂载时按自己的尺度重设太阳与阴影。
- 冻结：`renderFrame` 在 `view === 'failed' || view === 'complete'` 或 `paused` 时向 `scene.update` / `backdrop.update` / `rig.update` 传入 `dt = 0`，`scene.update` 的 `paused` 传 `paused || failed || complete`；`CameraRig.update` 在 `step <= 0` 时完成首帧对齐后直接返回，不运行可见性兜底，确保冻结帧相机位置与朝向完全不变。失败时画面冻结在失败瞬间，重试/练习/重开时 `scene.reset()` 复位手操偏差（主规格「手操与 3D 场景联动」通过本变更的 MODIFIED 需求同步该口径）；`paused` 变量与 `snapshot().paused` 语义不变。
- 理由：只改表现层的阻尼与播种，不触碰 `MissionRunner` 判定逻辑、`GameLoop` 固定步与 `setTimeScale`；遮罩下 `rig.reset()` 仍可直接对齐起始机位，避免开局长时间飞掠。

### 4. 背景复用与场景缓存

- 菜单背景 `Backdrop` 改为会话内缓存：进入关卡时只从 `renderer.scene` 摘除而不 `dispose`，返回菜单时重新挂上；仅在画质切换、上下文丢失降级与页面卸载时释放。避免每次返回菜单重建星空/地球造成的掉帧与显存计数抖动。
- `applyQualityLevel` 同步更新所有缓存场景；背景存在时释放，若其原本挂在菜单场景中则按新画质重建并挂回；关卡中只释放，回菜单时再建。
- `sceneCache` 继续按关卡复用，配合 `pendingScenes` 去重并发加载；`buildScene` 旧逻辑拆分后不再在每次挂载时释放背景。

### 5. 样式、提示与可达性

- `#transition` 背景使用深空径向渐变（`#071227 → var(--bg)`），与页面底色一致，淡出后无闪光；不新增外部资源。
- `notifyError` 创建 `#app` 级 `.toast.app-toast`（`z-index: 40`，高于面板、低于遮罩），任意视图可见，约 4 秒自动移除；每次新导航开始时清理旧提示。
- `prefers-reduced-motion: reduce` 下全局规则把动画/过渡压到 `0.001ms`，`SceneTransition` 以同一媒体查询短路轮询，保证结果一致。
- 遮罩 `pointer-events: none`，不影响胶囊栏、HUD 与面板点击；转场期间的重复导航由令牌与遮罩状态收敛，不靠锁死 DOM 事件。

## Risks / Trade-offs

- [转场增加等待] → 遮罩淡入淡出约 220ms（等待实际 opacity 达标，低帧率设备自动延长但上限 1.6s），场景分块加载与淡入并行；进入任务的任务时钟在揭开后启动，不影响可玩窗口。
- [Reduce motion 下过渡 Promise 立即 resolve] → 自动化与用户状态一致；普通模式 `await start/retry` 会等待过渡完成，README 中注明导航方法语义与被取代调用的提前 resolve。
- [相机阻尼改动引入目标出画] → 除舱内前视及其进出混合外保留目标可见兜底，并补充多机位往复 Node 断言；`reset()` 仍用于遮罩下的确定性起始对齐。
- [失败画面冻结与既有手操回归口径] → 通过本变更 MODIFIED「手操与 3D 场景联动」明确：通过后立即回归，失败时冻结画面，重试/练习/重开时复位；需要保留原行为的场景可后续单独评估。
- [背景复用跨画质/上下文丢失残留] → 统一在画质切换、降级（`disposeAllScenes`）与卸载时释放，在途加载完成时若已降级直接 dispose；不跨视图共享雾与灯光状态。
- [提交段异常导致遮罩卡死] → 提交段 try/catch + 状态恢复 + reveal/通知兜底；正常路径不受影响。

## Migration Plan

1. 新增过渡遮罩节点、样式与 `SceneTransition` 控制器。
2. 重构 `main.ts` 导航流程（令牌、`ensureScene`/`attachScene`、`showMenu`/`openMission`/`beginRun`、异常/降级兜底、调试接口 Promise 与快照字段），保持启动首屏同步路径。
3. 重构 `CameraRig` 机位分类、舱内混合与 `renderFrame` 冻结逻辑；实现背景复用与菜单灯光还原。
4. 更新 README 与规格增量，执行构建、类型检查、双视口/减少动态效果/加载失败浏览器走查与机位连续性断言，最后归档 OpenSpec 变更。
