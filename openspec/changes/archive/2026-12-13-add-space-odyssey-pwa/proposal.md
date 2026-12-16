# Proposal

## Why

pwa-suite 现有五个子应用都是工具型（打卡、物品、图像、日记、消除游戏在途），缺一个能展示 3D 能力的沉浸式内容。用户希望做一个太空探索的 3D 小游戏，以真实航天任务为蓝本，关卡覆盖星舰起飞与塔架回收、阿波罗登月、暴风雪号航天飞机三次标志性任务，并把「按真实时序执行任务」本身做成玩法。

## What Changes

- 新增第六个独立子应用 `space-odyssey-pwa/`（Vite + three.js + `vite-plugin-pwa`），多文件构建产物，包在门户 `./space-odyssey-pwa/` 子目录下，横向屏幕优先、触屏可用。
- 真 3D 场景：three.js 渲染程序化建模的火箭与航天器（星舰 + 超重型助推器 + 发射塔与「筷子」回收臂；土星五号登月舱/指令舱 + 月面；能源号 + 暴风雪号 + 跑道），星空、地球、月面都用程序生成，零外部模型/贴图/字体下载。
- 分阶段任务流程玩法：每关是一份「任务脚本」数据，由若干阶段组成；每个阶段给出一张指令卡（选择正确操作）或参数节拍任务（把推力/姿态/时序调进容差窗口）。做错或超时判失败，可重试；成功按精度计分。
- 三关任务时序以真实飞行为蓝本（简化到可玩的步数，节拍与关键参数保留）：
  - **星舰起飞与回收**：T- 倒计时与加注 → 发动机点火 → 最大动压 Max-Q（参考 T+1:02）→ 热分离（参考 T+2:41）→ 助推器返航点火（参考 T+2:48）→ 再入 → 着陆点火（参考 T+6:30）→ 塔架「筷子」捕获（参考 T+6:54，以 2024-10-13 Flight 5 首次成功捕获为准）。
  - **阿波罗登月**：动力下降点火 PDI → 1202 程序警报处置（约 102:38:22）→ 制动段至 High Gate（约 102:41:32 / 7,500 ft / 506 ft·s⁻¹）→ Low Gate（约 500 ft / 60 ft·s⁻¹ 前进速度）→ 约 410 ft 手动接管避障 → 接触灯亮起后关闭发动机。
  - **暴风雪号**：能源号点火 → 四个助推器分离 → 芯级分离 → 轨道器入轨 → 两圈后自动再入 → 侧风进场自动着陆；玩家扮演「监控与放行」角色，关键节点做放行决策，干预过多反而扣分。
- 遥测 HUD：任务时钟（T±）、高度、速度、剩余燃料/推进剂、当前阶段与阶段清单、字幕式通话记录。
- 评分与存档：每阶段按参数偏差与节拍精度计分，关卡结束给 1–3 星评级；进度（已解锁关卡、各关最佳评级）写入 `localStorage`，只存本机。
- 视觉与性能：跟随/电影双机位；画质档（高/低）自动按帧率降级；WebGL 不可用时给出明确提示并保留文本流程，不白屏。
- 音频：WebAudio 合成（发动机轰鸣、倒计时哔声、着陆提示音），可静音。
- 门户接入五处同步：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` 与 `CACHE_NAME` 递增、`scripts/build-site.sh`、根 `package.json` 的 `dev:*` / `build:*`、`README.md` 访问地址表。

## Capabilities

### New Capabilities

- `space-odyssey-game`: 定义太空探索 3D 游戏的玩法行为——三个任务关卡的任务时序与判定、分阶段指令/节拍玩法与容差、失败与重试、评分与星级、进度存档、3D 场景与遥测表现、画质降级与 WebGL 兜底，以及离线可玩与门户集成约束。

### Modified Capabilities

<!-- 无。现有 image-search、personal-diary 能力不受影响；animal-match-game 为在途独立变更。 -->

## Impact

- 新增目录：`space-odyssey-pwa/`（`package.json`、`vite.config.ts`、`index.html`、`src/`（场景、任务数据、UI、音频、存档）、`public/` 图标与 manifest）。
- 修改根文件：`package.json`（新增 `dev:space` / `build:space`）、`js/config.js`（新增卡片）、`sw.js`（`SUB_APPS` 增加 `space-odyssey-pwa`，`CACHE_NAME` 自当前值递增一版）、`scripts/build-site.sh`（新增 `build_app "space-odyssey-pwa"`）、`README.md`（访问地址表）。
- 依赖：新增运行时依赖 `three`；开发依赖 `vite`、`vite-plugin-pwa`、`typescript`（与 `my-things-pwa` 同代际版本）。不新增后端、云存储或第三方网络服务。
- 数据：仅 `localStorage` 存档键（`spaceOdyssey.progress.v1`、`spaceOdyssey.settings.v1`），无上传。
- 真实资料出处（用于任务时序取值）：SpaceX 官方 Flight 12/15 时间线、NASA Apollo 11 动力下降与着陆时间线、1988-11-15 暴风雪号唯一一次无人飞行记录。
