# 太空奥德赛 · Space Odyssey

以真实航天任务为蓝本的分阶段 3D 任务小游戏（`pwa-suite` 的子应用之一）。

- **星舰起飞与回收**：推进剂加注与终结局 → 点火 → 最大动压 Max-Q（≈ T+1:02）→ 热分离（≈ T+2:41）→ 助推器返航点火（≈ T+2:48）→ 再入 → 着陆点火（≈ T+6:30）→ 发射塔「筷子」捕获（≈ T+6:54，Flight 5 首次成功捕获）
- **阿波罗 11 号登月**：动力下降点火 PDI → 制动段至 High Gate（≈ 7,515 ft / 506 ft·s⁻¹）→ 1202 程序警报 → Low Gate（≈ 500 ft / 下降 16 ft·s⁻¹）→ 约 410 ft 转 P66 手动接管 → 接触灯亮起后关机
- **暴风雪号（1988-11-15）**：能源号点火 → 四助推器分离 → 芯级分离与入轨 → 绕地两圈 → 自动再入 → 侧风进场自动着陆（玩家是「监控与放行」角色，过多干预会扣分）

## 玩法

每一关是一份**任务脚本**：按任务时钟依次激活的阶段卡。

- **指令卡**：2–4 个候选操作，只有一项正确；选错立即中止任务并给出现在真实出处与后果。
- **参数卡**：把推力/时序/速度/姿态中的参数拖进目标容差窗口后提交；落窗按偏差给分，超窗或超时判失败。
- 每个阶段都有提交窗口（秒），窗口耗尽判失败；失败后可从本关倒计时重新开始。
- 每阶段按权重计分，总分归一化到 100，按关卡阈值给 1–3 星；进度（已解锁关卡、各关最佳分与星级）存在本机 `localStorage`。
- 阶段未完成时，后续阶段到点只会播放环境通话，不会越过判定。

## 操作

| 操作 | 键盘 | 触屏 / 鼠标 |
| --- | --- | --- |
| 暂停 / 继续 | `空格` 或 `Esc` | HUD 右下「暂停」按钮 |
| 选择指令 | 数字键 `1`–`4` | 点击选项 |
| 提交参数 | `Enter` | 拖动滑块后点「提交参数」 |
| 快进（暴风雪号两圈） | — | HUD 右下「快进 ×20」按钮 |
| 静音 / 画质 | — | HUD 右下「声音」「画质」按钮 |

画质分高/低两档：`auto`（默认）在连续两个 3 秒窗口平均帧率低于 45fps 时自动降到低画质（只降不升），也可以手动切换并持久化。

## 本地运行与构建

```bash
# 安装依赖（首次）
npm ci

# 开发服务器 → http://localhost:5173
npm run dev

# 类型检查 + 生产构建（含 tsc -b 类型检查）
npm run build

# 预览构建产物 → http://localhost:8791
npm run preview

# 只做类型检查
npm run lint
```

构建产物在 `dist/`：`index.html`、`assets/*`、`icon.svg`、`manifest.json`、`sw.js`、`workbox-*.js`。
所有场景、贴图、音效均为程序化生成，运行期不请求任何外部资源；首次加载完成后可离线打开。

## 目录

```text
src/
  main.ts            全局状态机（菜单 / 简报 / 任务 / 失败 / 结算）与调试接口
  engine/            renderer（WebGL/DPR/上下文丢失）、loop（60Hz 固定步）、camera、quality
  scenes/            common（程序化贴图/星空/星球）、starship、apollo、buran、backdrop
  missions/          types（DSL）、runner（判定/计分）、三关关卡脚本（纯数据 + 纯函数）
  flight/profile.ts  飞行剖面：单调三次插值求遥测（高度/速度/推进剂/姿态）
  ui/                hud（遥测/阶段清单/字幕）、cards（菜单/简报/指令卡/失败/结算）
  audio.ts           WebAudio 合成音效（发动机/提示音/静音）
  storage.ts         localStorage 读写、逐字段校验与整体回退
```

`missions/` 与 `flight/` 不 import three，判定逻辑可用 Node 直接断言：

```bash
node --experimental-strip-types /path/to/assert-runner.mjs
```

## 视觉尺度说明

- 星舰：1 单位 = 10 m；阿波罗：1 单位 = 5 m；暴风雪号：1 单位 = 10 m。
- 轨道高度与地面距离经过压缩，HUD 与结算展示的是真实量级参考值（km / ft / km·h⁻¹ / ft·s⁻¹）。
- 任务时序与关键参数在每阶段的「真实出处」里写明（SpaceX Flight 5（2024-10-13，首次塔架捕获）时间线、NASA Apollo 11 动力下降时间线、1988-11-15 暴风雪号无人飞行记录）。玩法时钟把再入段压缩，具体「玩法压缩时钟 / 历史参考」在关卡简报与结算页分别标注。

## 调试接口

自动化走查使用挂在 `window.__spaceOdyssey` 上的接口（不参与玩法，供脚本驱动）：

```js
const api = window.__spaceOdyssey;
await api.start('starship');       // 打开关卡（展示简报）
await api.retry();                 // 直接开始 / 重试本关
api.snapshot();                    // 当前视图、任务时钟、激活阶段、可选参数、阶段状态
api.choose('option-id');           // 选择指令
api.submit({ throttle: 100 });     // 提交参数
api.pause(); api.resume();         // 暂停 / 继续
api.setTimeScale(20);              // 时间倍率（验证用，正常玩法只用快进按钮）
```

## 与其他子应用的关系

- 独立安装依赖、独立构建；不依赖根目录 `node_modules`。
- `base: './'` 是承重条件：产物部署在门户的 `space-odyssey-pwa/` 子目录下。
- 不修改其他子应用；门户接入见根 `README.md` 与 `portal/js/config.js`。
