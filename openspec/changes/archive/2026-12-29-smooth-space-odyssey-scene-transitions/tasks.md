# Tasks

## 1. 过渡遮罩与控制器

- [x] 1.1 在 `index.html` 的 `#app` 内新增 `#transition` 遮罩节点，在 `styles.css` 增加覆盖层、`data-covered` 淡入淡出与 `prefers-reduced-motion` 处理。
- [x] 1.2 新增 `src/ui/transition.ts` 的 `SceneTransition`：`cover()` / `reveal()` Promise、重复调用合并、减少动态效果短路与 `phase` 读取。

## 2. 导航流程与切换竞态

- [x] 2.1 重构 `main.ts` 场景生命周期：拆分 `ensureScene`（缓存 + `pendingScenes` 去重 + 预加载）与 `attachScene`（遮罩下同步摘挂、切雾、复位场景、重置镜头）。
- [x] 2.2 用令牌与 `transitionHolding` 串联 `showMenu` / `openMission` / `beginRun`：所有场景、雾、相机、HUD 与面板切换在遮罩覆盖后提交；进入任务时任务时钟在揭开后推进；启动首屏保持无过渡。
- [x] 2.3 处理加载失败与并发：`openMission` / `beginRun` 失败时提示并揭开回原视图，不残留半状态；快速连点/加载中返回/重复重试只生效最后一次操作。
- [x] 2.4 复用菜单背景 `Backdrop`（进入关卡只摘挂不释放，画质切换/降级/卸载时释放），保持场景缓存与显存计数稳定。
- [x] 2.5 扩展调试接口：`start` / `retry` / `next` / `menu` 返回过渡完成后的 Promise，`snapshot()` 新增 `transitionPhase` 与 `transitioning`。

## 3. 相机连续过渡与遮挡冻结

- [x] 3.1 重构 `CameraRig`：相对机位（follow/chase/cinematic/cockpit）统一偏移阻尼与注视点偏移阻尼，`cockpit` 不再瞬移；相对机位与世界机位互切时从当前视点播种。
- [x] 3.2 修正 `focusVisible` 兜底：世界机位不被硬拽到 `cinematic` 偏移并来回振荡，过渡期间目标保持在画面内。
- [x] 3.3 删除电影机位固定 7 秒自动回跟随，改为保持到 `stage-resolved` 统一回跟随；`runner` 暴露只读 `awaitingEpilogue`，`applyEpilogueCamera` 在全部阶段完成后才切收尾机位。
- [x] 3.4 `engine/lights.ts` 增加 `resetSunLight`，`showMenu` 在遮罩下恢复默认太阳与阴影范围，菜单背景不继承上一关灯光。
- [x] 3.5 `renderFrame` 在失败/结算/暂停时以 `dt = 0` 冻结场景与相机，电影机位计时与场景动画不在面板背后继续。

## 4. 文档与验证

- [x] 4.1 更新 `space-odyssey-pwa/README.md`：说明关卡切换遮罩过渡、机位连续过渡与电影机位保持、失败/结算冻结、收尾机位门控与调试接口新字段/异步语义。
- [x] 4.2 执行 `npm --prefix space-odyssey-pwa run lint` 与 `npm --prefix space-odyssey-pwa run build`，均以 0 退出。
- [x] 4.3 双视口（390×844、1440×1200）浏览器走查：菜单→简报→运行→失败/结算→重玩/下一关/返回菜单全程无场景硬切、无控制台未捕获错误；六关机位往返连续；快速连点/加载中返回终态正确；减少动态效果与加载失败兜底；`gpu` 计数稳定。
- [x] 4.4 勾选任务，归档 OpenSpec 变更并运行 `openspec validate --all --strict` 与 `openspec list`。

## Workflow follow-up

- 实现完成、验证通过后归档本变更，把增量合并回 `openspec/specs/space-odyssey-game/spec.md`。
