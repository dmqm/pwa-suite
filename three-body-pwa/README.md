# 三体 · 纪元回响（three-body-pwa）

以《三体》三部曲纪元为背景的叙事探索小游戏：沿时间线重访红岸与七个纪元，在 8 章 50 个场景里阅读故事、完成七类交互（含 8 个可直接操作的小游戏）与场景观察，把人物、事件、设定、地点收进图鉴。无账号、无后端，运行期不发起任何网络请求，进度只存本机 `localStorage`，支持离线游玩。

> 非官方同人作品，基于刘慈欣《三体》三部曲，仅供个人学习与娱乐，不作商业用途。场景叙事为原创概述与改写，不使用原著长段落，也不包含影视或插画素材。

## 玩法

- **8 章 50 个场景**：序章（红岸往事）、危机纪元、威慑纪元、黑暗森林、广播纪元、掩体纪元、银河纪元、归零 · 宇宙尽头；每章 5–9 个场景，章节与场景均可自由进入，已完成章节可重玩与回放过场。
- **七类交互**：单选、文本填空、数值输入、排序、多选、配对，以及场景小游戏 `minigame`。答错或操作失败会给出提示并保留当前作答，可以继续重试，不清空已有进度。
- **八章场景小游戏**：每章至少有 1 个可直接动手玩的场景，共 8 个、复用 6 种机制——调频锁定（红岸信号、引力波广播）、纳米丝布置与切割（古筝行动）、准星蓄能发射（咒语 · 187J3X1）、星图坐标定位（说出口的坐标）、飞船机动穿越（星环号驶出画框、死线）、质量分类账本（647 号小宇宙）。支持鼠标拖拽、触屏与键盘操作，Canvas 下方提供等价的 DOM 辅助控件；失败会给出原因并可原地重试，首次完成仍按首次作答奖励计分。
- **场景观察**：每个场景有 2–3 个可展开的观察点；部分观察点会解锁隐藏档案。观察记录随存本机，刷新后保留。
- **经典场景过场**：八个可播放的 Canvas 2D 动画——红岸信号、古筝行动、末日之战、太阳系二维化、三日凌空、咒语 · 恒星毁灭、黑暗战役、引力波广播。共用同一套播放器：暂停、重播、跳过、Esc 关闭，尊重系统的「减少动态效果」设置，不改变任何进度。
- **观测值与首次奖励**：首次完成场景得 100 观测值，首次即答对或首次即完成小游戏额外 +50；重玩可回顾剧情，但不重复计分。
- **图鉴**：120 条档案，分人物、事件、设定、地点四类，支持按纪元筛选、查看关联档案与来源场景跳转；未解锁显示「？？？」。
- **纪元抉择与结局**：威慑、广播、银河三章各有一个章末抉择，汇成 3 种结局（执剑人 / 远航者 / 归零者）；抉择不影响观测值与档案。
- **成就**：24 个成就，覆盖纪元推进、档案收集、解谜、场景观察、过场与结局，全部由存档自动派生。
- **本地优先**：进度存于本机 `localStorage`（键名见 `src/state.js`，存档版本 v2，兼容 v1 迁移），刷新与离线可恢复；关于页提供二次确认的清除进度。

## 技术栈

- 原生 JS + Vite，构建使用 `vite-plugin-singlefile`，产物是**单个 `index.html`**（CSS/JS/内容数据全部内联）
- `base: './'`：产物可部署到任意子目录（门户里的 `./three-body-pwa/`）
- 零运行时依赖；无路由库（hash 路由）、无 UI 框架、无第三方网络请求
- 自带 `sw.js` + 构建期生成的 `sw-precache.js` 实现离线可用（缓存名 `three-body-cache-v4`）

## 本地开发

```bash
cd three-body-pwa
npm install          # 首次；仓库其余子应用同理，根目录没有 node_modules
npm run dev          # http://localhost:5173
npm run build        # 产物 dist/index.html
npm run preview      # http://localhost:8793
npm run verify:content                     # 结构校验
STRICT_CONTENT=1 npm run verify:content    # 体量阈值校验（8 章 / 50 场景 / 120 档案 / ≥30,000 字 / 8 过场）
```

从仓库根目录：

```bash
npm run dev:three-body      # = npm run dev --prefix three-body-pwa
npm run build:three-body    # = npm run build --prefix three-body-pwa
```

## 目录结构

```text
three-body-pwa/
├── index.html              # 应用外壳（#app 根节点 + SW 注册）
├── vite.config.js          # base './'、单文件构建、closeBundle 生成 sw-precache.js
├── public/
│   ├── sw.js               # Service Worker：导航 network-first，资源 cache-first
│   ├── sw-precache.js      # 占位文件，构建时按产物真实资源覆盖
│   ├── manifest.json       # PWA 清单（构建时把 start_url/scope/id 改为相对路径）
│   ├── icon.svg
│   └── apple-touch-icon.png
├── src/
│   ├── main.js             # 入口：读存档 → 建立 store → 挂载界面
│   ├── router.js           # hash 路由（#/、#/chapter/<id>、#/scene/<id>、#/codex、#/achievements、#/ending、#/about）
│   ├── state.js            # localStorage v2 存档：scenes/drafts/observed/flags/endingsSeen、清洗、v1 迁移
│   ├── logic.js            # 表单判定、计分、章节统计、观察点与成就派生（纯函数）
│   ├── ui.js               # 时间线 / 章节回顾 / 场景观察 / 小游戏挂载 / 图鉴 / 成就 / 结局 / 关于渲染与事件委托
│   ├── styles.css
│   ├── minigame/
│   │   ├── logic.js        # 六种小游戏纯逻辑引擎与 validateMinigame() 配置校验（可在 Node 断言）
│   │   ├── render.js       # Canvas 2D 渲染：640×360 逻辑坐标、六种机制画面、减少动态降级
│   │   └── mount.js        # 视图挂载：指针/键盘/触屏、DOM 辅助控件、失败重试、aria-live、重挂载保持
│   ├── cutscene/
│   │   ├── player.js       # 共用播放器：覆盖层、HUD、字幕、进度、控制与无障碍
│   │   ├── catalog.js      # 8 段过场目录：id → 标题 / 简介 / 场景工厂
│   │   ├── shared.js       # 插值、缓动、固定种子随机等小工具
│   │   ├── red-coast.js    # 红岸信号：雷达峰、脉冲与发射
│   │   ├── guzheng.js      # 古筝行动：纳米丝幕与切开的巨轮
│   │   ├── doomsday.js     # 末日之战：舰墙、水滴与连锁爆炸
│   │   ├── flattening.js   # 太阳系二维化：二向箔与平面化的太阳系
│   │   ├── three-suns.js   # 三日凌空：乱纪元的三颗太阳
│   │   ├── spell.js        # 咒语 · 恒星毁灭：187J3X1 与光粒
│   │   ├── dark-battle.js  # 黑暗战役：深空星舰的互相锁定
│   │   └── gravity-broadcast.js # 引力波广播：天线展开与坐标发出
│   └── data/
│       ├── chapters.js     # 聚合导出（兼容旧导入路径）
│       ├── chapters/       # 8 章 50 场景：叙事、七类交互、观察点、档案奖励、纪元抉择
│       ├── codex.js        # 聚合导出（兼容旧导入路径）
│       ├── codex/          # 旧版四类基础档案 + chapters/ 各章新增档案（共 120 条）
│       ├── achievements.js # 24 个成就与 6 个分组
│       └── endings.js      # 3 个结局与按 flags 的评分函数
└── scripts/
    └── verify-content.mjs  # 结构 / 交互 / 观察点 / 关联档案 / 过场目录 / 体量自检
```

## 数据与内容

- **章节/场景/档案/成就/结局全部是静态数据**，改内容不需要动渲染与判定逻辑。
- 每个场景声明解锁哪些档案，观察点也可以解锁隐藏档案；图鉴收集进度、观测值、章节完成状态、成就都由存档派生，不单独存储。
- 存档 v2 保存：已完成场景 `scenes`、未完成草稿 `drafts`、最近场景 `lastSceneId`、观察记录 `observed`、纪元抉择 `flags`、已见结局 `endingsSeen`；v1 存档载入时会自动迁移，保留旧进度。
- `npm run verify:content` 会检查章节/场景/档案/观察点 id 唯一、交互答案完整性、`minigame` 引擎与配置合法性、档案关联与隐藏档案引用、过场目录引用、纪元抉择结构；加 `STRICT_CONTENT=1` 时还会校验体量阈值与每场景字数/段落/观察点数量，并断言 8 章每章至少 1 个小游戏、6 种机制全部使用、六种既有交互类型仍有场景使用。

## 场景小游戏

| 章节 | 场景 | 机制 | 操作 |
|---|---|---|---|
| 序章 | `p1-red-coast` 雷达峰上的信号 | `tune` 调频锁定 | 拖动两个旋钮/滑块或方向键，使频率与相位进入容差并保持 |
| 危机纪元 | `c2-guzheng` 运河上的琴弦 | `wires` 纳米丝切割 | 拖动三根纳米丝对准结构线，全部对准后按空格或点击「切割」 |
| 威慑纪元 | `d1-spell` 迟到的回信 | `aim` 准星蓄能 | 移动准星跟踪恒星，按住蓄能、松开发射光粒 |
| 黑暗森林 | `f4-broadcast` 说出口的坐标 | `locate` 星图定位 | 在漂移星图中找到与目标坐标一致的恒星并确认 |
| 广播纪元 | `b1-broadcast` 黑暗里的广播 | `tune` 调频锁定 | 校准广播载频与引力波相位，保持锁定并发射 |
| 掩体纪元 | `y6-halo-escape` 驶出画框 | `steer` 逃亡穿越 | 上下机动穿过碎片缺口，保持领先二维化边界并抵达终点 |
| 银河纪元 | `g5-outside-time` 时间之外 | `steer` 死线穿越 | 上下机动穿过移动缺口，避开死线抵达终点 |
| 归零 | `z2b-ledger` 借来的账本 | `ledger` 质量分类 | 拖动卡片或点击辅助按钮，把借来的质量归还、把记忆与编号留下 |

- 小游戏状态机与 Canvas 渲染分离，`src/minigame/logic.js` 不依赖 DOM，可直接用 Node 断言成功/失败路径。
- 每种机制都提供可聚焦的 DOM 辅助控件（滑块、按钮、按住键等），支持纯键盘完成；状态与失败原因通过 `aria-live` 播报。
- 展开观察点、打开图鉴弹层或播放/关闭过场后返回，小游戏会保持当前进度；离开场景或完成场景时停止动画帧与输入监听。
- 系统启用 `prefers-reduced-motion` 时关闭闪烁、粒子和环境漂移等装饰动画，保留核心目标与计时。

## 离线与部署

- 构建产物首屏只有一个 `index.html`，外加 manifest、图标与 Service Worker。
- 子应用 Service Worker 只接管自己的作用域；门户 `sw.js` 的 `SUB_APPS` 已加入 `three-body-pwa`，门户不会缓存接管子应用请求。
- GitHub Pages 部署沿用仓库根的工作流：`_site/three-body-pwa/` 由 `scripts/build-site.sh` 生成。

## 返回应用中心

作为 pwa-suite 子应用部署在门户子目录时，顶部显示统一的小程序式胶囊栏与右侧「返回应用中心」胶囊（`src/js/portal-return.js`），页面内容整体位于胶囊栏下方；浏览器/Android 系统返回或点击胶囊一次回到门户首页，直接打开时替换到 `../`。本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。内部 hash 路由继续正常工作，浏览器后退不再逐条回放章节/场景历史而是一次返回门户；缓存版本已递增为 `three-body-cache-v4` 并仅清理本应用前缀缓存。
