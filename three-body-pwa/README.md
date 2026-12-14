# 三体 · 纪元回响（three-body-pwa）

以《三体》三部曲纪元为背景的叙事探索小游戏：沿时间线重访红岸与五个纪元，在场景里做选择、填答案、解谜题，推进剧情并把人物、事件、设定、地点收进图鉴。无账号、无后端，运行期不发起任何网络请求，进度只存本机 `localStorage`，支持离线游玩。

> 非官方同人作品，基于刘慈欣《三体》三部曲，仅供个人学习与娱乐，不作商业用途。场景叙事为原创概述与改写，不使用原著长段落，也不包含影视或插画素材。

## 玩法

- **6 章 16 个场景**：序章（红岸往事）+ 危机、威慑、广播、掩体、银河五个纪元；按顺序解锁，已完成章节可重玩。
- **三类交互**：单选、文本填空、数值输入。答错会给出提示，可以继续重试，不清空已有进度。
- **经典场景过场**：四个可播放的 Canvas 2D 动画——红岸信号（约 19 秒）、古筝行动（约 20 秒）、末日之战（约 25 秒）、太阳系二维化（约 22 秒）。共用同一套播放器：暂停、重播、跳过、Esc 关闭，尊重系统的「减少动态效果」设置，不改变任何进度。
- **观测值与首次奖励**：首次完成场景得 100 观测值，首次即答对额外 +50；重玩可回顾剧情，但不重复计分。
- **图鉴**：43 条档案，分人物、事件、设定、地点四类；完成场景解锁对应条目，未解锁显示「？？？」。
- **本地优先**：进度存于 `localStorage`（键名 `three-body-explorer.v1`），刷新与离线可恢复；关于页提供二次确认的清除进度。

## 技术栈

- 原生 JS + Vite，构建使用 `vite-plugin-singlefile`，产物是**单个 `index.html`**（CSS/JS/内容数据全部内联）
- `base: './'`：产物可部署到任意子目录（门户里的 `./three-body-pwa/`）
- 零运行时依赖；无路由库（hash 路由）、无 UI 框架、无第三方网络请求
- 自带 `sw.js` + 构建期生成的 `sw-precache.js` 实现离线可用（缓存名 `three-body-cache-v1`）

## 本地开发

```bash
cd three-body-pwa
npm install          # 首次；仓库其余子应用同理，根目录没有 node_modules
npm run dev          # http://localhost:5173
npm run build        # 产物 dist/index.html
npm run preview      # http://localhost:8793
npm run verify:content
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
│   ├── router.js           # hash 路由（#/、#/chapter/<id>、#/scene/<id>、#/codex、#/about）
│   ├── state.js            # localStorage 存档：清洗、写入、清除、store
│   ├── logic.js            # 判定（choice/text/number）、计分、章节进度与解锁（纯函数）
│   ├── ui.js               # 时间线 / 章节 / 场景 / 图鉴 / 关于 / 弹层渲染与事件委托
│   ├── styles.css
│   ├── cutscene/
│   │   ├── player.js       # 共用播放器：覆盖层、HUD、字幕、进度、控制与无障碍
│   │   ├── catalog.js      # 场景目录：id → 标题 / 简介 / 场景工厂
│   │   ├── shared.js       # 插值、缓动、固定种子随机等小工具
│   │   ├── red-coast.js    # 红岸信号：雷达峰、脉冲与发射
│   │   ├── guzheng.js      # 古筝行动：纳米丝幕与切开的巨轮
│   │   ├── doomsday.js     # 末日之战：舰墙、水滴与连锁爆炸
│   │   └── flattening.js   # 太阳系二维化：二向箔与平面化的太阳系
│   └── data/
│       ├── chapters.js     # 6 章 16 场景：叙事、交互、档案奖励
│       └── codex.js        # 43 条档案：人物 / 事件 / 设定 / 地点
└── scripts/
    └── verify-content.mjs  # id 唯一性、奖励联动、交互答案完整性自检
```

## 数据与内容

- **章节/场景/档案全部是静态数据**，改内容不需要动渲染与判定逻辑。
- 每个场景声明解锁哪些档案；图鉴的收集进度、观测值、章节完成状态都由「已完成场景集合」派生，不单独存储。
- `npm run verify:content` 会检查章节/场景/档案 id 唯一、场景奖励的档案存在、每个交互答案非空、选项 id 唯一、章节与场景非空。

## 离线与部署

- 构建产物首屏只有一个 `index.html`，外加 manifest、图标与 Service Worker。
- 子应用 Service Worker 只接管自己的作用域；门户 `sw.js` 的 `SUB_APPS` 已加入 `three-body-pwa`，门户不会缓存接管子应用请求。
- GitHub Pages 部署沿用仓库根的工作流：`_site/three-body-pwa/` 由 `scripts/build-site.sh` 生成。
