# Design

## Context

约束来自现有仓库形态与已验证先例：

- 假 monorepo：子应用各自 `npm ci`，无测试套件；验证 = 构建通过 + 浏览器手工走查（见根 `AGENTS.md`）。
- 3D 依赖必须打包进子应用，`base: './'` 是承重条件（GitHub Pages 子目录）。
- 离线外壳现成路径有二：`habit-tracker-pwa`（单文件 + 自写 precache）与 `my-things-pwa`/`diary-pwa`（`vite-plugin-pwa`）。three.js 体积大，单文件不合适，选后者。
- 门户 `js/config.js` 出卡片，`sw.js` 用 `SUB_APPS` 放行子应用路径；当前 `CACHE_NAME = pwa-hub-v3`、`SUB_APPS` 含 4 个应用、根 `package.json` 已有 `dev:diary`/`build:diary`。
- 规格见 `specs/space-odyssey-game/spec.md`，本文件只讲怎么实现。

## Goals / Non-Goals

**Goals:**

- 任务流程引擎数据驱动：三关各是一份任务脚本，引擎与关卡内容解耦。
- 飞行状态用时间轴剖面驱动（可暂停、可回放、可精确判定），不引入物理积分的不确定性。
- 场景、贴图、音效全部程序化生成，零外部资源请求，构建产物多文件、离线可玩。
- 桌面 60fps、移动端可玩；WebGL 不可用时降级为可读简报。
- 任务时序与关键参数有真实出处，可被复核。

**Non-Goals:**

- 不做真实轨道力学（地月距离、入轨速度按视觉比例压缩，不按真实 km/s 换算）。
- 不做自由驾驶/摇杆物理飞行；不做多人、排行榜、云端存档、账号。
- 不做外部 3D 模型（GLTF）、外部贴图/字体/音频；不接 CDN。
- 不做关卡编辑器、VR/WebGPU、多语言；仅简体中文。
- 不改动现有五个子应用业务逻辑；不与在途的 `add-animal-match-pwa` 耦合（`CACHE_NAME` 以实施时的当前值为基准递增）。

## Decisions

### 1. 形态：Vite + TypeScript + three.js 多文件构建

- `three` 作为运行时依赖（`import * as THREE from 'three'`），Vite 打包；`base: './'`。
- PWA 用 `vite-plugin-pwa`（`registerType: 'autoUpdate'`、`includeAssets: ['icon.svg']`），形态照抄 `my-things-pwa/vite.config.ts`，不写自定义 SW。
- 预览端口 `8791`（`habit-tracker-pwa` 预览占 8787、在途 `animal-match-pwa` 规划 8789；开发端口仍用 5173 并 `strictPort`，一次只起一个子应用）。
- 备选：`vite-plugin-singlefile` 单文件。放弃原因：three.js 内联后单 HTML 约 2MB+，首屏解析变慢，且失去独立 chunk 缓存收益。

### 2. 模块划分

```
src/
  main.ts                 // 挂载、全局状态机（菜单 / 简报 / 任务 / 结算）
  engine/renderer.ts      // WebGLRenderer、场景/相机/雾/尺寸、上下文丢失处理
  engine/loop.ts          // 固定步长累加器（判定用）+ 渲染帧回调
  engine/quality.ts       // 画质档、FPS 采样与自动降级
  engine/camera.ts        // 跟随/追尾/电影机位，阻尼 lookAt
  scenes/common.ts        // 程序化材质（CanvasTexture 噪声/金属）、星空、地月、光照
  scenes/starship.ts      // 星舰 + 超重型 + 发射塔/筷子 + 海面平台
  scenes/apollo.ts        // 土星五号（远景）+ LM + CSM + 月面
  scenes/buran.ts         // 能源号 + 4 助推器 + 暴风雪号 + 跑道
  missions/types.ts       // 阶段 DSL 类型
  missions/starship.ts    // 关卡脚本
  missions/apollo.ts
  missions/buran.ts
  missions/runner.ts      // 阶段状态机、容差判定、计分、事件分发
  flight/profile.ts       // 按 MissionClock 求值的高度/速度/燃料曲线
  ui/hud.ts               // 时钟、高度、速度、推进剂、阶段清单、字幕
  ui/cards.ts             // 指令卡、参数滑块、结算页、简报页、降级提示
  audio.ts                // WebAudio 合成（轰鸣/哔声/提示音/静音开关）
  storage.ts              // localStorage 读写、校验与回退
```

`missions/` 只放数据与少量纯函数，不 import three；`scenes/` 只负责表现，不参与判定。这样关卡内容可独立调整，判定逻辑可用 Node 断言。

### 3. 任务 DSL

```ts
type Stage = {
  id: string;
  title: string;
  kind: 'command' | 'param';
  enterAt: number;            // 相对任务开始的秒数（不含暂停）
  prompt: string;             // 指令卡标题/通话字幕
  hint?: string;
  options?: { id: string; label: string; correct?: boolean; consequence?: string; action?: Action[] }[];
  param?: {
    label: string; unit: string; min: number; max: number;
    target: number; tolerance: number;    // 通过区间 = target ± tolerance
    windowSec: number;                     // 提交窗口，超时判失败
  };
  camera: CameraShot;
  actions?: Action[];          // 通过后触发：ignition / separation / plume / capture ...
  weight: number;              // 阶段权重，三关内归一化到 100
  note?: string;               // 真实出处说明，结算页展示
}
```

- `Runner` 状态：`pending → active → resolved | failed`；引擎只认 Task Clock（暂停冻结），参数计时基于同一时钟。暂停期间 Runner MUST 拒绝 `choose`/`submit`，只接受恢复。
- 计分：command 阶段正确即满权重；param 阶段 `score = weight * clamp(1 - |value - target| / tolerance, 0, 1)`，落入窗口即 ≥0，超窗直接失败；超时与超窗的失败面板都必须显示实际值与目标区间。
- 终局门槛：星舰必须播完捕获 epilogue（箭体降到塔架高度、臂合拢）才结算；阿波罗必须处于触地状态才结算，得分计入着陆点偏差与剩余推进剂；暴风雪号必须接地才结算，两圈快进不得跳过再入与着陆。
- 超时提交 = 失败，失败后展示实际值/目标区间与真实出处。
- 阶段推进由 `enterAt` 触发；若上一阶段未完成，时钟到达 `enterAt` 只播放环境事件（如 Max-Q 提示），不激活新阶段卡片，避免玩家卡死后剧情越过判定。

### 4. 飞行剖面：时间轴关键帧，而非物理积分

`flight/profile.ts` 用每关一组关键帧 `(t, altitude, velocity, fuel, attitude)` 线性/单调三次插值，参数阶段的结果只影响「该阶段之后的关键帧偏移与结局」（如着陆点偏差、捕获对准度），不回写全局轨迹。理由：

- 判定必须确定性、可暂停、可复现，物理积分在低帧率设备上会漂移。
- 任务重点是时序与判断，不是操控手感；真实数据本身就是给定剖面。
- 备选：真实重力转弯 + 推力积分。放弃：调参成本高、与「分阶段流程」玩法无关，且难以在移动端稳定 60fps。

比例：视觉用「压缩尺度」（近地 1 单位 = 1 m；地月场景压缩距离与星球半径，HUD 显示按真实单位换算的数值），结算页注明「视觉距离压缩，遥测为真实量级参考值」。

### 5. 三关真实时序取值

| 关卡 | 节点（任务相对时间） | 参考值 | 玩法阶段 |
|---|---|---|---|
| 星舰 | 加注与 T− 倒计时 | T−10s 终结局 | 指令卡：确认加注完成 / 进终结局 |
| 星舰 | 点火起飞 | T+0 | 参数：节流 100% |
| 星舰 | 最大动压 Max-Q | 约 T+1:02 | 指令卡：保持节流 / 关发动机等（错误项判失败） |
| 星舰 | 热分离 | 约 T+2:41（Flight 5） | 指令卡：热分离（二级点火）+ 节流 |
| 星舰 | 助推器返航点火 | 约 T+2:48 起（Flight 5） | 参数：返航点火时序 |
| 星舰 | 再入与着陆点火 | 约 T+6:30 起（Flight 5） | 参数：着陆点火高度 |
| 星舰 | 塔架「筷子」捕获 | 约 T+6:54（Flight 5 首次成功捕获） | 参数：横向偏移与姿态角双项，超窗判捕获失败 |
| 阿波罗 11 | 动力下降点火 PDI | 102:33:05，10% 节流起步 | 指令卡：PDI / 继续待机 |
| 阿波罗 11 | 1202 程序警报 | 约 102:38:22（首个 1202） | 指令卡：继续下降（正确）/ 中止 |
| 阿波罗 11 | 制动段 → High Gate | 约 102:41:32 / 7,515 ft / 506 ft·s⁻¹ | 参数：下降率 |
| 阿波罗 11 | Low Gate | 约 500 ft / 60 ft·s⁻¹ 前进 / 16 ft·s⁻¹ 下降 | 参数：垂直速度 |
| 阿波罗 11 | 手动接管避障 | 约 410 ft 转 P66 | 指令卡：接管（正确）/ 继续自动 |
| 阿波罗 11 | 接触灯 → 关闭发动机 | 102:45:40 接触灯 | 指令卡：Engine Stop（超时判硬着陆） |
| 暴风雪号 | 能源号点火起飞 | 1988-11-15 03:00 UTC（莫斯科 06:00） | 参数：节流 |
| 暴风雪号 | 四助推器分离 | 约 T+2:20 | 指令卡：放行自动程序（正确）/ 手动接管（扣分） |
| 暴风雪号 | 芯级分离、轨道器入轨 | 约 T+8:30 | 指令卡：放行 |
| 暴风雪号 | 绕地两圈、自动再入 | 飞行总时长约 3 小时 25 分 | 快进按钮 + 放行，快进不得跳过再入与接地 |
| 暴风雪号 | 侧风进场、自动着陆 | 阵风 15–20 m/s，停机距跑道中线约 3 m | 监控确认，干预扣分 |

数据出处：SpaceX Flight 5 官方时间线与 2024-10-13 首次助推器捕获记录（Max-Q T+1:02、热分离 T+2:41、返航点火 T+2:48、着陆点火 T+6:30、捕获 T+6:54）、NASA Apollo 11 ALSJ 动力下降逐字稿与任务报告（首个 1202 约 102:38:22、High Gate/P64 约 102:41:32、接触灯 102:45:40、Engine Stop 102:45:44）与 Bennett 报告（High Gate / Low Gate 数值）、1988 年暴风雪号无人飞行记录（autoland、两圈、侧风）。实施时以 `note` 字段把每条 `参考值` 写进关卡脚本，结算页展示；若与原始资料对不上，以资料为准并同步更新本表。玩法压缩时钟与历史参考必须分开标注，不得把合成时间线写成史实。

### 6. 程序化场景与模型

- 几何全部由 `CylinderGeometry`、`ConeGeometry`、`LatheGeometry`、`BoxGeometry` 组合：星舰为不锈钢圆柱 + 头锥 + 栅格舵；超重型为 33 台发动机（低画质用 1 个环形发光面代替）；发射塔为桁架（`LineSegments`）+ 可旋转筷子臂；土星五号为五级配色圆柱，LM 为八棱着陆器 + 球形上升级；能源号为芯级 + 4 助推器，暴风雪号为机身 + 三角翼（`BufferGeometry` 自建）。
- 贴图：`CanvasTexture` 生成噪声/条纹/月壤；星空用 `Points`（高画质 3,000 星、低画质 800）；地球/月面用带噪声的球体材质 + 简单光照，不用外部图。
- 光照：一盏方向光（太阳）+ 环境光；高画质开阴影（1024 图集、仅主角与塔），低画质关阴影、关雾外渐变。
- 场景按关卡做有界缓存：换关只摘挂并 reset，重挂时必须恢复本关的太阳方向、阴影视锥与阴影开关（灯光对象由渲染器全局复用，不随关重建）；页面卸载时统一 dispose。避免每次换关重建材质导致的纹理计数残留，也不把「计数稳定」当作显存已释放的证明。

### 7. 相机与特效

- 机位由 `Stage.camera` 指定：`follow`（侧后方跟拍）、`chase`（正后方追尾）、`pad`（塔架固定机位）、`cockpit`（LM 舷窗视角）、`cinematic:<id>`（分离/着陆逐节点预设）。
- 相机用阻尼插值（位置 `lerp`、`lookAt` 目标单独插值），电影机位是一次性运镜，阶段解决后必须回到 `follow`；切换过程中对目标做视锥检查，越界时立即收拢机位。`flight/profile.ts` 始终提供目标位置，因此「不丢目标」是结构保证，但需用三关关键节点逐帧复核。
- 特效：尾焰用 `MeshBasicMaterial` 锥体 + 粒子（高画质 600、低 150），分离用短暂闪光与碎片点；Max-Q 用屏幕边缘雾化与镜头轻微抖动。

### 8. 画质自动降级

`quality.ts` 每 3 秒计算平均帧率（`requestAnimationFrame` 时间差），连续两个窗口 <45fps 时从 `high` 降到 `low`（只降不升，避免抖动）；`low` 下 pixelRatio 上限 1、关阴影、减粒子与星空。自动降级后用一次性提示告知玩家，并保留手动切换开关（存 `spaceOdyssey.settings.v1`）。

### 9. WebGL 兜底

启动时尝试创建 `WebGLRenderer`；失败时直接进入降级说明。运行中触发 `webglcontextlost` 时先暂停任务时钟，5 秒内恢复则继续，未恢复则：

- 移除画布，显示「本设备无法运行 3D 渲染」+ 三关任务简报（阶段清单与真实时序表仍可读），按钮为「返回门户」。
- 不阻断存档读写；不抛未捕获异常（`window.onerror` 兜底只显示提示）。

### 10. 存档

- `spaceOdyssey.progress.v1`：`{ unlocked: 1..3, best: { starship: {score, stars}, apollo: {...}, buran: {...} }, updatedAt }`
- `spaceOdyssey.settings.v1`：`{ quality: 'auto'|'high'|'low', muted: boolean }`
- 读取时逐字段校验（数字范围、枚举）并校验跨字段一致性：`unlocked` 不得超过「已通关数 + 1」、评级必须与分数落入同一阈值区间、未解锁关卡不得有最佳记录；任一不满足整体回退默认 `{ unlocked: 1, best: {} }`；写入用 try/catch（隐私模式配额异常时不崩）。
- 键名符合现有项目「应用名.用途.v1」惯例。

### 11. 音频

`AudioContext` 在首次用户手势后创建；发动机轰鸣用两层锯齿波 + 低通滤波，哔声用方波短音，接触灯/捕获成功用三角波上行。静音开关持久化。不做背景音乐（与 `animal-match-pwa` 决策一致，避免版权与体积）。

### 12. PWA 与门户接入

- `vite.config.ts`：`base: './'`、`VitePWA({ registerType: 'autoUpdate', includeAssets: ['icon.svg'], manifest: { orientation: 'any', display: 'standalone' } })`；图标用 `public/icon.svg`（火箭轮廓，`sizes: 'any'`）。
- 门户五处按根 `AGENTS.md`：
  1. `js/config.js` `APPS` 增加 `{ id: 'space-odyssey', name: '太空奥德赛', subtitle: '3D 航天任务', description: '星舰回收 · 阿波罗登月 · 暴风雪号', url: './space-odyssey-pwa/', color: '#0EA5E9', icon: '🚀', tags: ['游戏', '3D'] }`
  2. `sw.js`：`SUB_APPS` 增加 `'space-odyssey-pwa'`，`CACHE_NAME` 由实施时当前值递增一版（当前 `pwa-hub-v3`；若 `add-animal-match-pwa` 已先合并则从 `v4` 升 `v5`）。
  3. `scripts/build-site.sh` 增加 `build_app "space-odyssey-pwa"`（放在 `diary-pwa` 之后）。
  4. 根 `package.json` 增加 `dev:space` / `build:space`。
  5. `README.md` 访问地址表加一行。

### 13. 验收方式

无测试套件，硬性门槛：

- `npm --prefix space-odyssey-pwa run build` 退出码 0（含 `tsc -b` 类型检查），`dist/index.html`、`dist/sw.js`、`dist/manifest.json`、`dist/icon.svg` 存在。
- 纯逻辑用 Node 断言脚本：runner 计分（正确/错误/容差边界/超时）、profile 插值单调性、storage 回退；脚本不落仓，执行结果记录在验收说明里。
- 三关各手工走通一次成功路径 + 一次失败路径，检查镜头、HUD、暂停冻结、结算星级、刷新恢复、断网重开；移动端用设备模拟器确认触屏与布局。

## Risks / Trade-offs

- [three.js 体积与首屏] → 多文件构建 + 独立 chunk 缓存；不引 GLTF/贴图；首屏只加载当前关场景模块（动态 `import()`）。
- [低端 GPU 掉帧] → 画质自动降级（只降不升）、低画质上限 pixelRatio 1、关阴影、减粒子；任务判定基于固定步长时钟，与渲染帧率解耦。
- [场景尺度失真] → 明示「视觉距离压缩」，遥测与结算用真实量级参考值，避免玩家以为轨道高度就是真实值。
- [任务时序与真实资料偏差] → 每个阶段带 `note` 出处，结算页展示；实施时逐条对照原始时间线核对，不一致以资料为准并更新设计表。
- [无自动化测试] → 构建 + Node 断言 + 三关双路径手工走查作为验收底线；runner 与 storage 保持纯函数化以便断言。
- [相机穿模或丢目标] → 机位全部由 profile 目标点驱动并做阻尼，固定机位加最小距离钳制；手工走查每个节点截图。
- [门户缓存旧版] → `CACHE_NAME` 递增；子应用由自身 SW 管理，门户 `SUB_APPS` 放行。

## Migration Plan

- 全新子应用，无数据迁移；首次打开即「仅第一关解锁」。
- 顺序：先完成 `space-odyssey-pwa` 自身构建、Node 断言与三关手工验证 → 再改门户五处 → 最后用 Git Bash 跑 `bash scripts/build-site.sh` 确认 `_site/space-odyssey-pwa/`。
- 回滚：删除 `space-odyssey-pwa/` 并还原五个门户文件；不影响既有应用数据。
