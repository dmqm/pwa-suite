# PWA Suite — 个人 PWA 工具集

将多个本地优先的 Progressive Web App 聚合在一个 monorepo 中，统一部署到 GitHub Pages。

## 在线访问

部署后：

| 入口 | 地址 |
|------|------|
| **应用中心（门户）** | https://dmqm.github.io/pwa-suite/ |
| 岁时记 | https://dmqm.github.io/pwa-suite/life-log-pwa/ |
| 动物消消乐 | https://dmqm.github.io/pwa-suite/animal-match-pwa/ |
| 九章数独 | https://dmqm.github.io/pwa-suite/sudoku-pwa/ |
| 星合 2048 | https://dmqm.github.io/pwa-suite/stellar-2048-pwa/ |
| 山河集章 | https://dmqm.github.io/pwa-suite/travel-spots-pwa/ |
| 太空奥德赛 | https://dmqm.github.io/pwa-suite/space-odyssey-pwa/ |
| 三体 · 纪元回响 | https://dmqm.github.io/pwa-suite/three-body-pwa/ |

## 包含的应用

| 应用 | 目录 | 说明 |
|------|------|------|
| 岁时记 | `life-log-pwa/` | 统一记录与收藏入口，承载日记、物品、影音、健康与打卡五个模块；直接读写原有本地数据库与 `localStorage` 存档 |
| 动物消消乐 | `animal-match-pwa/` | 猫、狗、鸟三套主题交换式三消（无尽关卡、主题切换、离线可玩） |
| 九章数独 | `sudoku-pwa/` | 四档难度、每日一题、笔记与提示、本地存档、离线可玩的数独 PWA |
| 星合 2048 | `stellar-2048-pwa/` | 深空玻璃星块风格的 2048 合成游戏（经典与每日星图、连合粒子、多步撤销、12 成就、统计图鉴、本地备份，离线可玩） |
| 山河集章 | `travel-spots-pwa/` | 全国 5A 景区收集打卡（省份进度、成就徽章、JSON 备份、离线可玩） |
| 太空奥德赛 | `space-odyssey-pwa/` | 星舰／阿波罗 11 号／暴风雪号三关分阶段 3D 任务（three.js + TS，程序化场景，离线可玩） |
| 三体 · 纪元回响 | `three-body-pwa/` | 《三体》三部曲主题叙事探索（8 章 50 个场景、六类交互与场景观察、120 条档案、8 段过场、24 个成就与 3 种结局，本地存档，离线可玩） |

> `everyday-habit-pwa`（极简版习惯打卡）功能已被岁时记「打卡」模块覆盖，未纳入本仓库。

## 应用中心（门户）

门户是一个零依赖的静态应用入口：全部应用以**紧凑的手机抽屉式图标网格**展示（手机 4 列、480px 及以上 5 列，宽屏内容区居中且不超过 600px），不分页、不设底部 Dock。

- 每个应用以「小尺寸圆角图标 + 名称」呈现（图标手机 48px、中等屏 52px、宽屏 56px），磁贴内不显示副标题、描述或标签；整块磁贴就是打开应用的链接。顶部搜索框支持按名称、用途描述与标签实时筛选，无结果时显示空状态与清除入口。
- 页头「关于」浮层承接离线优先、数据保存在本机、可添加到主屏幕的说明。
- 应用清单与图标路径的唯一数据源是 `portal/js/config.js`（`icon` / `emoji` / `tags` 字段）；`emoji` 只在 SVG 加载失败时兜底。
- 应用图标在 `portal/icons/apps/<id>.svg`，统一「应用色圆角底板 + 白色线性符号 + 顶部内高光」。
- 门户安装图标采用「蓝紫满版渐变底 + 3×3 多彩应用磁贴」构图：`portal/icons/icon.svg`、`icon-192.png`、`icon-512.png` 为 `any`，`portal/icons/icon-maskable.svg`（3×3 磁贴按中心 80% 安全区缩放）为 `maskable`，`icon-180.png` 为全出血 Apple Touch Icon。
- 新增应用：在 `portal/js/config.js` 加条目 → 在 `portal/icons/apps/` 放一个同构 SVG → 在 `portal/sw.js` 的 `PRECACHE` 补一行。
- 统一返回应用中心：7 个子应用在门户子目录部署时顶部显示小程序式胶囊栏与右侧「返回应用中心」胶囊，应用内容整体位于胶囊栏下方，不会遮挡标题、顶栏按钮或游戏 HUD；点击胶囊或浏览器/Android 系统返回一次回到门户首页（不再逐条回放岁时记/三体的内部 hash 历史）；直接打开子应用时替换到 `../` 门户首页，返回后可在门户切换其他应用。运行时为各应用自带的 `portal-return` 模块，本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。

## 仓库结构

```text
pwa-suite/
├── portal/                 # 应用中心门户（纯静态，构建时复制到 _site/ 根目录）
│   ├── index.html          # 应用抽屉：页头、搜索与图标网格
│   ├── manifest.json / sw.js # 门户 PWA（安装图标含 SVG 与 PNG）
│   ├── css/ js/
│   └── icons/              # 门户图标：icon.svg、icon-maskable.svg 与 180/192/512 PNG
│       └── apps/           # 7 个应用的 96×96 SVG 图标
├── scripts/build-site.sh   # 统一构建脚本
├── life-log-pwa/           # 岁时记：统一外壳与五模块
├── animal-match-pwa/       # 动物消消乐
├── sudoku-pwa/             # 九章数独
├── stellar-2048-pwa/       # 星合 2048
├── travel-spots-pwa/       # 山河集章
├── space-odyssey-pwa/      # 太空奥德赛
├── three-body-pwa/         # 三体 · 纪元回响
└── .github/workflows/deploy.yml
```

## 本地开发

完整开发、验证、OpenSpec 需求与归档流程见 [`DEVELOPMENT.md`](./DEVELOPMENT.md)。

### 门户（静态）

```bash
python -m http.server 8000 --directory portal
# 打开 http://localhost:8000/（macOS/Linux 也可用 python3）
# 注：此方式只预览门户界面，图标链接指向的子应用需完整构建后预览 _site/
```

### 子应用（独立开发）

```bash
npm run dev:life     # 岁时记 → :5173
npm run dev:animal   # 动物消消乐 → :5173
npm run dev:sudoku   # 九章数独 → :5173
npm run dev:stellar  # 星合 2048 → :5173
npm run dev:spots    # 山河集章 → :5173
npm run dev:space    # 太空奥德赛 → :5173
npm run dev:three-body # 三体 · 纪元回响 → :5173
```

九章数独与星合 2048 各自带纯逻辑/数据测试（其余子应用没有自动化测试）：

```bash
npm --prefix sudoku-pwa test
npm --prefix stellar-2048-pwa test
```

### 完整构建（与 CI 一致）

```bash
npm run build
# 产物在 _site/，可用 npx serve _site 预览
```

## 部署

1. 推送本仓库到 `main` 分支（建议将 GitHub 仓库重命名为 `pwa-suite`）
2. 在仓库 **Settings → Actions → General** 中开启 **Read and write permissions**
3. 在 **Settings → Pages** 中选择 `gh-pages` 分支、`/ (root)`

## 已下线应用

图像工坊（`image-hub-pwa`）与已并入岁时记的五个旧应用——一页日记（`diary-pwa`）、收纳簿（`my-things-pwa`）、光影簿（`video-log-pwa`）、健康簿（`health-log-pwa`）、小日常（`habit-tracker-pwa`）——均已从门户、构建与文档中移除，源码保留在 Git 历史中；旧地址不再提供。原独立仓库部署的旧链接（如 `dmqm.github.io/habit-tracker-pwa/`、`dmqm.github.io/my-things-pwa/`）同样已失效，请统一从应用中心进入岁时记。

各应用数据存储在浏览器本地，入口下线**不会**删除同一站点下已有的本地数据；原五个旧应用的数据由岁时记对应模块直接读取，也可通过各应用内的 JSON 导出/导入功能迁移。山河集章未并入岁时记，继续独立保留。

## 许可证

各子应用保留原有许可证。monorepo 门户部分可自由使用。
