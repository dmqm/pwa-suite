# Tasks

## 1. 脚手架与构建形态

- [x] 1.1 创建 `space-odyssey-pwa/`：`package.json`（`three` 运行时依赖，`vite`/`vite-plugin-pwa`/`typescript` 开发依赖，`dev`/`build`（`tsc -b && vite build`）/`preview`/`lint` 脚本）、`tsconfig*.json`、`index.html`；执行 `npm ci` 与 `npm run build` 均以 0 退出。
- [x] 1.2 按 `my-things-pwa/vite.config.ts` 建 `vite.config.ts`：`base: './'`、`VitePWA({ registerType: 'autoUpdate', includeAssets: ['icon.svg'], manifest: { display: 'standalone', orientation: 'any', icons: [icon.svg] } })`、开发端口 5173 `strictPort`、预览端口 8791；`npm run build` 后 `dist/manifest.json` 与 `dist/sw.js` 存在且 manifest 图标路径为相对路径。
- [x] 1.3 建 `public/icon.svg`（火箭轮廓，`sizes: 'any'`）与应用外壳样式（暗色太空主题、`prefers-reduced-motion` 关闭非必要动画）；`npm run build` 后 `dist/icon.svg` 存在，`dist/index.html` 不含任何外链 `http(s)://` 资源。
- [x] 1.4 写 `space-odyssey-pwa/README.md`（玩法、关卡、操作、本地运行/构建命令），按其中命令实跑一遍确认可执行。

## 2. 引擎骨架

- [x] 2.1 实现 `engine/renderer.ts`：`WebGLRenderer` 创建、尺寸与 DPR 处理、场景/相机/雾初始化、`webglcontextlost` 监听；本地 `npm run dev` 打开后出现星空背景且 console 无错误。
- [x] 2.2 实现 `engine/loop.ts`：固定步长累加器（判定用 60Hz 逻辑步）+ 渲染回调，暂停时不推进逻辑时钟；用临时日志打印 10 秒内逻辑步数，暂停后计数不再增长。
- [x] 2.3 实现 `engine/camera.ts` 与 `engine/quality.ts`：跟随/追尾/固定机位切换与阻尼、FPS 3 秒窗口采样、连续两窗口 <45fps 时 high→low 只降不升；用 DevTools CPU 节流验证触发降级并在 HUD 显示提示。
- [x] 2.4 实现 WebGL 兜底：无法创建上下文时隐藏画布、显示降级说明与三关简报、提供返回门户按钮；用 `--disable-webgl` 启动浏览器（或在启动前把 `getContext` 打桩）确认页面不白屏、不抛未捕获异常。

## 3. 程序化场景与素材

- [x] 3.1 实现 `scenes/common.ts`：CanvasTexture 噪声/金属材质、`Points` 星空（高 3,000 / 低 800）、地球与月球球体、太阳方向光与环境光；浏览器中确认星空、地球、月面渲染正常且无外部网络请求。
- [x] 3.2 实现 `scenes/starship.ts`：星舰（圆柱 + 头锥 + 栅格舵）、超重型（含 33 发动机简化环）、发射塔桁架与可旋转筷子臂、海面平台；截图确认外形可辨、筷子臂在捕获阶段能合拢到箭体。
- [x] 3.3 实现 `scenes/apollo.ts`：土星五号远景、LM（八棱下降级 + 球形上升级 + 着陆腿）、CSM、月面地形与着陆点标记；截图确认 LM 舷窗视角机位可用、月面有起伏与阴影。
- [x] 3.4 实现 `scenes/buran.ts`：能源号芯级 + 4 助推器、暴风雪号机身与三角翼、跑道与侧风旗标；截图确认起飞、分离、进场、着陆四个机位均能看到完整飞行器。
- [x] 3.5 关卡切换时释放资源：`scene.traverse` dispose 几何/材质/纹理；三关来回切换 5 次后 `renderer.info.memory` 不持续增长。

## 4. 任务引擎与关卡脚本

- [x] 4.1 实现 `missions/types.ts` 与 `missions/runner.ts`：阶段状态机（pending/active/resolved/failed）、`enterAt` 触发、指令卡判定、参数容差判定与超时、阶段权重计分、事件分发；用 `node --input-type=module` 断言脚本覆盖「正确项通过」「错误项失败」「参数边界值通过」「超窗失败」「超时失败」并全部通过。
- [x] 4.2 实现 `flight/profile.ts`：关键帧插值与遥测求值（高度/速度/燃料/姿态），参数结果只影响后续偏移与结局；断言同一时间点两次求值一致、关键帧间数值单调且无跳变。
- [x] 4.3 编写 `missions/starship.ts`（加注与倒计时、点火、Max-Q、热分离约 T+2:24、返航点火、再入、着陆点火、捕获约 T+6:35），每阶段带真实出处 `note`；在浏览器中走通完整成功路径，确认节点顺序与 HUD 时钟一致。
- [x] 4.4 编写 `missions/apollo.ts`（PDI、High Gate 约 7,515 ft/506 ft·s⁻¹、1202 警报、Low Gate、约 410 ft 手动接管、接触灯关闭发动机），每阶段带出处；走通成功路径，并分别触发 1202 选错与接触灯超时两种失败。
- [x] 4.5 编写 `missions/buran.ts`（能源号点火、四助推器分离、芯级分离、入轨、两圈、自动再入、侧风进场、自动着陆），每阶段带出处；走通「全程放行」路径并验证手动接管会扣减阶段得分。
- [x] 4.6 实现结算逻辑：总分归一化到 100、按关卡阈值给 1–3 星、逐阶段得分与出处说明展示；手工制造一个三关全通的存档，确认星级随总分变化且明细与阶段顺序一致。

## 5. HUD 与交互 UI

- [x] 5.1 实现 `ui/hud.ts`：T± 任务时钟、高度/速度/推进剂、当前阶段与阶段清单高亮、字幕通话记录；浏览器中确认起飞前后时钟形态切换、数值每帧更新且无非数值。
- [x] 5.2 实现 `ui/cards.ts`：指令卡（2–4 项、错误项显示后果说明）、参数滑块（显示目标区间与实时偏差）、失败面板（实际值/目标区间/重试）、简报页与结算页；逐项点击确认按钮可用且状态互斥。
- [x] 5.3 实现暂停：键盘（空格/Esc）与触屏按钮暂停，冻结任务时钟与参数窗口；暂停 10 秒后恢复，确认时钟从原值继续且参数窗口未超时。
- [x] 5.4 输入适配：键盘快捷键、鼠标点击、触屏点击与拖动滑块；容器 `touch-action: none` 防滚动，375px 宽度下指令卡与 HUD 不溢出；用设备模拟器逐项确认。
- [x] 5.5 失败与重试：任何阶段失败后显示失败原因与节点，点击重试从本关倒计时重新开始且遥测清零；确认重试不清除已解锁关卡与其他关最佳评级。

## 6. 存档与设置

- [x] 6.1 实现 `storage.ts`：`spaceOdyssey.progress.v1` / `spaceOdyssey.settings.v1` 读写、逐字段校验与整体回退；用 Node 断言覆盖正常读写、非法 JSON、非法字段三种输入并确认回退默认值。
- [x] 6.2 接入进度：通关解锁下一关、结算写入最佳分与星级、刷新恢复；浏览器中通关第一关后刷新确认第二关仍可开始、第一关可重玩。
- [x] 6.3 接入设置：画质（auto/high/low）与静音持久化；切换后刷新确认设置保持，且 auto 档在低帧率时仍会降级。

## 7. 音频

- [x] 7.1 实现 `audio.ts`：首次用户手势后创建 AudioContext，发动机轰鸣（双层锯齿 + 低通）、倒计时哔声、分离/接触灯/捕获提示音、静音开关；确认首次点击后有声、静音后无声、刷新后状态保持，且无自动播放报错。

## 8. PWA 与离线

- [x] 8.1 确认 `vite-plugin-pwa` 注册与 `sw.js` 生成：`npm run build` 后 `dist/sw.js`、`dist/workbox-*.js`、`dist/manifest.json` 存在；`npm run preview` 打开 8791 后 DevTools Application 显示 SW 已激活、manifest 可安装。
- [x] 8.2 离线验证：预览页首次加载完成后切离线并刷新，确认应用外壳、当前关场景与存档读写均正常，无 404。
- [x] 8.3 部署路径验证：`vite preview` 下确认 `base: './'` 生效（资源请求为相对路径）；把 `dist` 复制到 `_site/space-odyssey-pwa/` 用本地静态服务器以子目录方式打开，确认可正常运行。

## 9. 门户接入

- [x] 9.1 修改 `js/config.js` 增加 `space-odyssey` 卡片（🚀、`#0EA5E9`、标签「游戏/3D」）；本地起门户确认卡片出现且指向 `./space-odyssey-pwa/`。
- [x] 9.2 修改 `sw.js`：`SUB_APPS` 增加 `'space-odyssey-pwa'`，`CACHE_NAME` 在当前值基础上递增一版；确认门户 SW 不接管该子应用请求、旧缓存被清理。
- [x] 9.3 修改 `scripts/build-site.sh`（`build_app "space-odyssey-pwa"`）、根 `package.json`（`dev:space`/`build:space`）、`README.md` 访问地址表；用 Git Bash 执行 `bash scripts/build-site.sh`，确认 `_site/space-odyssey-pwa/` 产物存在且 `_site/js/config.js` 含新卡片。

## 10. 集成验收

- [x] 10.1 三关成功路径完整走查：每关从简报开始、完成全部阶段、记录总分与星级；确认关键节点镜头、HUD 时钟、字幕与真实出处说明一致。
- [x] 10.2 三关失败路径走查：各制造一次错误指令与一次参数超窗，确认失败原因可读、重试从本关重启、进度不变。
- [x] 10.3 断网与移动端：预览页断网刷新可玩；375×667 与 844×390 两种尺寸下指令卡、滑块、暂停按钮均可操作且不遮挡飞行器。
- [x] 10.4 执行 `npm --prefix space-odyssey-pwa run build` 以 0 退出（含 `tsc -b`），并在根 `AGENTS.md` 的子应用表与「常用命令」中补记新应用。

## 11. 评审修复

- [x] 11.1 R1 WebGL 丢失/恢复：`renderer.onContextLost` 暂停任务时钟并起 5 秒计时，5 秒内 `webglcontextrestored` 则恢复；未恢复进入降级说明（三关简报 + 返回门户），不得继续推进任务。验证：`browser-fixed.cjs loss`（钟冻结在 −29.82、5.6 秒后 `view=degraded`、fallback 可见）、`restore`（1.2 秒恢复后 `paused=false` 继续）。
- [x] 11.2 R2 场景重挂恢复灯光：三关 `reset()` 重新应用太阳方向/强度与 `shadow.camera.left/right/top/bottom/far`，`buildScene` 重挂时调用 `reset()`。验证：`camera-fixed.mjs` 中星舰 → 阿波罗 → 星舰后 `{left:-16, far:600}` 与首次一致，阿波罗为 `{-260, 2600}`。
- [x] 11.3 R3 低画质减少已加载场景的星空/粒子：星空按高画质上限建一次，`setQuality` 用 `geometry.setDrawRange` 立即裁剪（阿波罗扬尘同理）。验证：`browser-fixed.cjs gpu` 拦截 `drawArrays(POINTS)`，高 3000 → 低 800。
- [x] 11.4 R4 阿波罗时序与着陆判定：1202 排到 High Gate 之前（T+300 / T+510），剖面在 High Gate 处为 7,516 ft / 505 ft·s⁻¹；终局判定要求接地（>0.5 m 关机判硬着陆）并把剩余推进剂与着陆点偏差计入得分。验证：`logic-fixed.mjs apollo.timeline / apollo.terminal`（提前关机失败；接地 99 分 vs 偏差 70 分）、`verify-gaps.mjs` 的 1202 选错 / 接触灯超时失败路径。
- [x] 11.5 R5 暴风雪两圈与接地：剖面在 540→620 推进 downrange，场景加地球自转与轨道滚转；放行后保持 ×20 直到再入节点；只有接地才结算；`scenes/buran.ts` 补 `flare`（起落架 + 减速伞）与 `touchdown`（扬尘）。验证：`logic-fixed.mjs buran.orbitsAndGrounding`（540/620 downrange 不同；未接地失败）、`browser-fixed.cjs fast`（放行后 ×20，T+700 再入回 ×1）、`camera-fixed.mjs` 轨道世界坐标推进。
- [x] 11.6 R6 星舰 Flight 5 时间线：Max-Q T+1:02 / 热分离 T+2:41 / 返航点火 T+2:48 / 着陆点火 T+6:30（3 km）/ 捕获 T+6:54，`note` 与 `timelineNote` 写 Flight 5 并区分「玩法压缩时钟」，简报与结算页展示 `timelineNote`。验证：`logic-fixed.mjs starship.flight5`（各卡时间与注释一致、epilogue 418 结算）。
- [x] 11.7 R7 相机回跟随与目标保持：阶段解决时宿主 `rig.setShot('follow')`，电影机位超时（7 秒）自动回跟随；每帧对飞行器做 NDC 视锥检查，越界立即收拢注视点/机位。验证：`camera-fixed.mjs` 三种宽高比 × 三关出画帧数 0，`hotstage`/`1202` 解决后 `shot=follow`。
- [x] 11.8 R8 存档跨字段校验：`unlocked ≤ 已通关数+1`、星级与分数阈值一致、未解锁关卡不得有记录，不满足整体回退。验证：`logic-fixed.mjs storage.invariants`（`unlocked=3` 无记录 → 1；1 分 3 星 → 默认；未解锁关卡记录 → 默认）。
- [x] 11.9 R9 暂停冻结判定入口：`MissionRunner.acceptingInput()` 只在 `running` 时接受，暂停期间 `choose`/`submit` 返回空并保持 active；阶段卡显示「已暂停」样式。验证：`logic-fixed.mjs pause.rejectsInput`、`browser-fixed.cjs pause`（暂停后点提交，`ignition` 仍 active、状态 paused）。
- [x] 11.10 R10 超时明细与动作去重：超时失败明细带目标区间（`100±3%`），失败面板补显参数实际值与目标；`stage.actions ∪ option.actions` 按顺序去重。验证：`logic-fixed.mjs failure.timeoutDetail`、`paths.confirm`（重复动作数为 0）。

- [x] 11.11 R11 暂停不锁卡：`Screens.showStage` 的点击/Enter/提交先问 `isInputOpen()`（宿主返回 `view==='running' && runner.status==='running'`），不满足时只弹提示、不 `lock()`；Runner 仍拒绝输入。验证：`review2/browser.cjs pauselock` → `buttonsDisabledAfterResume:[false,false,false]`；补充脚本 `pause-resume.cjs`（暂停误触 → 恢复 → 再点 → `prelaunch=resolved`、`view=running`，非 failed）。
- [x] 11.12 R12 Flight 5 文案清零：`missions/starship.ts` 热分离 hint 改「约 T+2:41（Flight 5）」；`README.md` 时间线与出处句改 Flight 5（Max-Q T+1:02 / 热分离 T+2:41 / 返航 T+2:48 / 着陆点火 T+6:30 / 捕获 T+6:54）。验证：`rg -n "02:24|06:35|Flight 12|Flight 15" space-odyssey-pwa/src space-odyssey-pwa/README.md` 无命中（exit 1）。
- [x] 11.13 R13 暴风雪提前接地文案：`Mission.terminal` 增加 `verb` / `hardLanding`，runner 生成「在 X m 高度{verb}，未接地{（硬着陆）}」；暴风雪用「判定着陆」且不带「硬着陆」，阿波罗保留原话术。验证：`review2/browser.cjs play` → `earlyLand:"在 28.4 m 高度判定着陆，未接地"`、`earlyStop:"在 2.5 m 高度关闭发动机，未接地（硬着陆）"`。

## Workflow follow-up

- 实现完成、用户确认后，走 `openspec-archive-change` 归档本次变更，并核对 `openspec/specs/space-odyssey-game/spec.md` 与门户上线结果。
