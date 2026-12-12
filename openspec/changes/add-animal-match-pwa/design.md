# Design

## Context

见 proposal.md - Why。约束来自现有仓库形态：

- 无 npm workspaces、无测试套件；子应用各自 `npm ci`，验证 = 构建通过 + 浏览器手工走查。
- `habit-tracker-pwa` 是「原生 JS + Vite 5 + `vite-plugin-singlefile`」的现成先例：`base: './'`、`public/manifest.json`、`public/sw.js`，构建时由自定义插件扫描产物生成 `sw-precache.js` 并用 cache-only 策略预缓存。
- 门户由 `js/config.js` 的 `APPS` 出卡片（emoji 图标 + 主色），`sw.js` 用 `SUB_APPS` 放行子应用路径，当前 `CACHE_NAME = pwa-hub-v3`。
- 规格见 `specs/animal-match-game/spec.md`，本文件只讲怎么实现。

## Goals / Non-Goals

**Goals:**

- 一个能在 8×8 棋盘上稳定结算「交换 → 消除 → 下落 → 连锁」的确定状态机，动画不阻塞判定正确性。
- 关卡参数由关卡号确定性推导，棋盘每次随机但必可解。
- 主题是纯数据：猫/狗两套品种，新增动物只加数据文件，游戏逻辑零改动。
- 素材零外部依赖，单文件构建后离线可玩。
- 门户五处接入一次改全，缓存版本同步递增。

**Non-Goals:**

- 不做特殊棋子（条纹/炸弹/彩虹）、障碍物、道具与内购。
- 不做手写关卡表、排行榜、云存档、账号。
- 不做背景音乐、多语言；音效仅保留开关。
- 首版不实现第三种动物，只保证扩展路径存在。
- 不改动现有四个子应用的业务逻辑。

## Decisions

### 1. 形态：原生 JS + DOM 渲染，不用 Canvas

`habit-tracker-pwa` 已验证单文件构建路径；棋子是 64 个 DOM 节点，用 CSS Grid 定位、CSS `transform`/`opacity` 做消除与下落动画。相比 Canvas：

- 无需手写命中检测、无 DPR 缩放问题，点击/拖拽/触屏可直接用指针事件。
- SVG 棋子直接作为 DOM 内联，CSS 变量可换色，DOM 下调试成本更低。

代价：极端粒子特效不方便，本项目不需要。备选 Canvas 放弃原因：动画与命中检测全要自己写，收益为零。

### 2. 模块划分

```
src/
  main.js            // 启动、装配 UI 与游戏循环
  game/board.js      // 棋盘数据结构、匹配检测、交换、结算（纯函数 + 少量状态）
  game/level.js      // 关卡参数推导、PRNG、可解性检测
  game/scoring.js    // 计分与连击倍率
  ui/render.js       // DOM 渲染、动画时序
  ui/input.js        // 指针/触屏/拖拽 -> 交换意图
  ui/themePicker.js  // 首次主题选择弹层与设置里的切换
  assets/themes/index.js  // 主题注册表
  assets/themes/cat.js    // 猫：6 个品种
  assets/themes/dog.js    // 狗：6 个品种
  audio.js           // WebAudio 合成音效（可静音）
  storage.js         // localStorage 读写与容错
```

`game/` 里保持纯逻辑（不碰 DOM），棋盘只存品种索引 0–5，与主题无关；主题只决定「索引 i 画成哪只动物」。这样新增主题无需碰任何游戏代码。

### 3. 状态机与动画时序

状态：`idle → swapping → resolving → settling → idle`，`levelEnd`（过关/失败）为终态弹层。

一次操作的固定顺序：

1. `input` 在 `idle` 才接受；进入 `swapping` 后忽略新输入。
2. 交换 → 检测无三连则回退动画并回到 `idle`（不扣步）。
3. 有消除则扣 1 步，进入 `resolving`：记录消除集合 → 播放消除动画 → 计算下落映射与补充 → 播放下落动画 → 再检测三连，循环；每层递增连击倍率。
4. 稳定后检测死局，必要时播放洗牌动画（不扣步）。
5. 结算胜负：达标 → `levelEnd` 过关；步数为 0 未达标 → `levelEnd` 失败；否则回 `idle`。

动画用 `transitionend` + 超时兜底（如 350ms），避免个别设备不触发事件导致卡死。主题切换按钮只在 `idle` 可用，切换直接重绘 64 个节点的 SVG，不需要重排棋盘。

### 4. 棋盘生成与可解性

- 用一维 `Uint8Array(64)` 存品种索引，`idx = row * 8 + col`。
- 生成时逐格随机，跳过会立刻形成 3 连的品种（左二/上二同品种即禁止），天然满足「无初始三连」。
- 生成后调用 `hasMove()`：遍历每格与右/下相邻交换，只在该交换路径上局部判断是否形成三连，命中即返回。若不可解则整盘重生成（最多 50 次，仍失败则从空盘按上法重建）。
- 死局洗牌 = 保留各品种数量、随机重排，同样满足无三连且 `hasMove()`，重试到通过。
- 品种数由关卡决定：前 10 关只用索引 0–4，第 11 关起用 0–5；棋盘逻辑只认索引范围，不认具体动物。

### 5. 关卡参数与随机源

关卡参数只依赖关卡号，用 `mulberry32(seed = level * 2654435761)` 生成微抖动，保证跨设备可复现：

- 目标分：`round(1000 * 1.10^(level-1) / 10) * 10`。
- 步数上限：`clamp(20 - floor((level-1)/5), 12, 20)`。
- 品种数：`level <= 10 ? 5 : 6`。

参考值：第 1 关 1000 分 / 20 步（约 1–2 分钟），第 5 关约 1460 分 / 20 步，第 10 关约 2360 分 / 18 步，第 20 关约 6100 分 / 16 步。数值是起点，实现时以手工走查的「平均每步得分」校准一次，调整后仍须保持公式单调递增。

棋盘布局用 `Math.random`，与关卡参数分离——同一关每次进布局不同，但参数固定。

### 6. 计分

单层得分 = `消除枚数 × 10 × 层数`（第 1 层 ×1，第 2 层 ×2，以此类推，层数封顶 8）。一次交换的总得分是各层之和；界面在层数 ≥2 时显示「连击 ×N」。

- 备选：按消除枚数平方计分。放弃原因：大群组一次性分数过高，会破坏关卡目标曲线的可预测性。

### 7. 主题注册表与素材

`assets/themes/index.js` 导出 `THEMES` 数组，每项形如：

```js
{ id: 'cat', name: '猫', icon: '🐱', species: [ /* 恰好 6 项 */ ] }
```

每个 `species` 项：`{ id, name, color, pattern, eye, ear }`。校验规则：每套主题必须恰好 6 个品种，`id` 在主题内唯一；启动时若某主题不满足则忽略该主题并回退到第一个合法主题，避免坏数据把游戏卡死。

品种数据（先定，色值在实现时微调）：

| 主题 | 品种 | 主色 | 区分特征（三重） |
|---|---|---|---|
| 猫 | 橘猫 | 橙 | 条纹 / 圆耳 / 琥珀眼 |
| 猫 | 奶牛猫 | 黑白 | 头顶黑斑 + 眼罩 / 圆耳 / 黄眼 |
| 猫 | 三花猫 | 白底橙黑 | 双色斑块 / 圆耳 / 绿眼 |
| 猫 | 黑猫 | 深灰 | 无花纹 / 尖耳 / 亮黄眼 |
| 猫 | 白猫 | 白 | 无花纹 / 尖耳 / 粉耳内 + 蓝眼 |
| 猫 | 暹罗猫 | 米色 | 深色面罩 / 尖耳 / 蓝眼 |
| 狗 | 柴犬 | 橙黄 | 白眉白胸 / 三角立耳 / 深色眼 |
| 狗 | 柯基 | 橙白 | 白脸白胸 / 大立耳 / 黑鼻 |
| 狗 | 哈士奇 | 灰白 | 深色面罩 / 尖立耳 / 蓝眼 |
| 狗 | 边牧 | 黑白 | 白围脖 + 黑脸 / 半垂耳 / 棕眼 |
| 狗 | 金毛 | 金黄 | 无花纹 / 垂耳 / 柔和棕眼 |
| 狗 | 法斗 | 灰白 | 宽额白斑 / 短圆耳 / 大圆眼 |

前 10 关用 5 种 = 每套去掉辨识度最低的一项（猫去掉三花猫，狗去掉法斗），第 11 关起全 6 种。

猫头/狗头共用一套基础结构（脸型 + 耳 + 眼 + 花纹层 + 胡须可选），由 `ear` 决定耳朵路径、`pattern` 叠加花纹、`eye` 选眼睛形状、CSS 变量控制主色。应用图标 `public/icon.svg` 用中性「猫狗各一」组合（一只猫头 + 一只狗头并排）。

- `manifest.json` 图标用 `{ sizes: 'any', type: 'image/svg+xml' }`（Chromium 系支持；不额外生成 PNG）。
- 音效：`audio.js` 用 `AudioContext` + 振荡器合成短促音（消除、连击、过关），开关存 `localStorage`；`AudioContext` 在首次用户手势后创建，避免自动播放策略报错。
- 不下载任何图片、字体、音频；不引 CDN。

### 8. 主题选择交互

- 首次打开（存档无 `theme` 字段）时遮罩弹层：两张卡片「猫」「狗」，各自预览 3 个品种；选择后写入存档并进入第 1 关。
- 游戏中顶部设置按钮打开小面板，含主题切换与音效开关；主题切换在 `idle` 时即时生效，按钮在结算期间 disabled。
- 切换主题不写入任何棋盘数据，渲染层按当前主题的 `species[index].svg` 重绘。

### 9. 布局与输入

- 棋盘容器 `aspect-ratio: 1`，`width: min(92vw, 480px)`，`display: grid; grid-template-columns: repeat(8, 1fr)`；每格里放一个 SVG 棋子，按 `translate` 做交换/下落。
- 指针事件统一处理：`pointerdown` 记录起点；`pointerup` 若位移超过格宽的 1/3 则按方向交换，否则视为点击选中；两次点击相邻格则交换。用 `touch-action: none` 防止滑动时页面滚动。
- 进入 `swapping` 时给棋盘加 `pointer-events: none`，出状态后移除，天然防重复触发。
- 竖屏优先：顶部显示关卡、目标分、当前分、剩余步数；底部一行按钮：重开本关、主题/音效、最高分。

### 10. 存档

`localStorage` 键 `animalMatch.progress.v1`，值为 `{ theme: 'cat' | 'dog', level: number, bestScore: number, cleared: number, updatedAt: string }`；音效开关单独存 `animalMatch.settings.v1`。读取时校验字段类型与范围（`theme` 必须是注册表里存在的 id），解析失败或字段非法则回退 `{ theme: null, level: 1, bestScore: 0, cleared: 0 }` 并保持可玩，不回写坏数据；`theme` 为 null 时进入首次选择流程。

- 备选：IndexedDB。放弃原因：数据量只有几个数字和枚举，`localStorage` 足够且同步读取简单。

### 11. PWA 与门户接入

复制 `habit-tracker-pwa` 的构建形态：`base: './'`、`viteSingleFile`、自定义 `closeBundle` 插件生成 `sw-precache.js`（扫描 `dist/index.html` 的 `src`/`href` 与 `assets/`）+ `public/sw.js` cache-only，`manifest.start_url = './index.html'`、`scope: './'`、`id: 'animal-match-local'`。开发端口 5173（与其他子应用互斥，一次只起一个），预览端口用 8789（避开 `agent-gateway` 的 8787 与 `shatter` 的 8765）。

门户五处改动按根 AGENTS.md：

1. `js/config.js` `APPS` 增加 `{ id: 'animal-match', name: '动物消除', subtitle: '猫狗主题三消', description: '主题切换 · 无尽关卡 · 离线可玩', url: './animal-match-pwa/', color: '#F59E0B', icon: '🐾', tags: ['游戏', '消除'] }`。
2. `sw.js` 的 `SUB_APPS` 增加 `'animal-match-pwa'`，`CACHE_NAME` 由 `pwa-hub-v3` 升为 `pwa-hub-v4`。
3. `scripts/build-site.sh` 增加 `build_app "animal-match-pwa"`。
4. 根 `package.json` 增加 `dev:animal` / `build:animal`。
5. `README.md` 访问地址表增加一行。

## Risks / Trade-offs

- [动画与判定脱节导致连点或卡死] → 状态机串行化 + `pointer-events` 锁 + `transitionend` 超时兜底；判定一律基于数据层结果，不基于动画是否播完。
- [低端手机连锁动画过久] → 单层动画时长压到 120–200ms，连锁层数多时后续层加速；超过 8 层直接截断倍率。
- [主题扩成数据后出现非法套件（品种数不是 6）] → 启动时校验并跳过非法主题；缺省回退第一个合法主题。
- [目标分曲线失真] → 公式含单调性约束，实现后用每步平均得分校准一次；若偏差大只调系数，不动关卡结构。
- [SVG 图标在部分浏览器 manifest 中不被识别] → 已知 Chromium 系可用；若需 Safari 再补 PNG，不影响首版。
- [门户缓存旧版] → `CACHE_NAME` 递增到 `pwa-hub-v4`；子应用由自身 SW 管理，门户通过 `SUB_APPS` 放行。
- [无自动化测试] → 以 `npm --prefix animal-match-pwa run build` 为硬性验收，配合浏览器手工走查：初始无三连、非法交换不扣步、连锁计分、死局洗牌、过关/失败/重试、主题切换与持久化、刷新后存档恢复、断网可打开。

## Migration Plan

- 全新子应用，无数据迁移；首次打开即进入主题选择并初始化存档。
- 顺序：先完成 `animal-match-pwa` 自身构建与手工验证，再改门户五处，最后用 Git Bash 跑 `bash scripts/build-site.sh` 确认 `_site/animal-match-pwa/` 产物。
- 回滚：删除 `animal-match-pwa/` 并还原上述五个门户文件；不影响既有应用数据。
