# PWA Suite — 个人 PWA 工具集

将多个本地优先的 Progressive Web App 聚合在一个 monorepo 中，统一部署到 GitHub Pages。

## 在线访问

部署后：

| 入口 | 地址 |
|------|------|
| **应用中心（门户）** | https://dmqm.github.io/pwa-suite/ |
| 小日常 | https://dmqm.github.io/pwa-suite/habit-tracker-pwa/ |
| 收纳簿 | https://dmqm.github.io/pwa-suite/my-things-pwa/ |
| 图像工坊 | https://dmqm.github.io/pwa-suite/image-hub-pwa/ |
| 一页日记 | https://dmqm.github.io/pwa-suite/diary-pwa/ |
| 喵汪消消乐 | https://dmqm.github.io/pwa-suite/animal-match-pwa/ |
| 山河集章 | https://dmqm.github.io/pwa-suite/travel-spots-pwa/ |
| 太空奥德赛 | https://dmqm.github.io/pwa-suite/space-odyssey-pwa/ |
| 光影簿 | https://dmqm.github.io/pwa-suite/video-log-pwa/ |
| 健康簿 | https://dmqm.github.io/pwa-suite/health-log-pwa/ |
| 三体 · 纪元回响 | https://dmqm.github.io/pwa-suite/three-body-pwa/ |

## 包含的应用

| 应用 | 目录 | 说明 |
|------|------|------|
| 小日常 | `habit-tracker-pwa/` | 习惯追踪（保留较新版本，含热力图、加密备份） |
| 收纳簿 | `my-things-pwa/` | 物品收纳与保质期管理 |
| 图像工坊 | `image-hub-pwa/` | 搜图、AI 生图、图像处理 |
| 一页日记 | `diary-pwa/` | 本地优先的私人日记（心情天气、标签检索、图片、备份） |
| 喵汪消消乐 | `animal-match-pwa/` | 猫狗主题交换式三消（无尽关卡、主题切换、离线可玩） |
| 山河集章 | `travel-spots-pwa/` | 全国 5A 景区收集打卡（省份进度、成就徽章、JSON 备份、离线可玩） |
| 太空奥德赛 | `space-odyssey-pwa/` | 星舰／阿波罗 11 号／暴风雪号三关分阶段 3D 任务（three.js + TS，程序化场景，离线可玩） |
| 光影簿 | `video-log-pwa/` | 本地优先的影视记录与年度统计（电影/剧集、追剧进度、评分短评，数据只存本机，离线可用） |
| 健康簿 | `health-log-pwa/` | 本地优先的健康记录与梳理（指标趋势、语音日志、自动周报，数据只存本机，离线可用） |
| 三体 · 纪元回响 | `three-body-pwa/` | 《三体》三部曲主题叙事探索（8 章 50 个场景、六类交互与场景观察、120 条档案、8 段过场、24 个成就与 3 种结局，本地存档，离线可玩） |

> `everyday-habit-pwa`（极简版习惯打卡）功能与 `habit-tracker-pwa` 重叠，未纳入本仓库。

## 应用中心（门户）

门户是一个零依赖的静态启动器：iOS 桌面式的 **4 列圆角图标网格 + 底部常驻「常用 Dock」**。Dock 默认放小日常、收纳簿、一页日记、图像工坊，这 4 个应用同时保留在网格里（快捷方式与全部应用的关系，不隐藏任何应用）。

- 图标下只显示应用名称；副标题、描述与标签收在详情浮层里——点图标角上的 ⓘ 或长按图标打开，浮层里有「打开应用」按钮。
- 页头「关于」浮层承接离线优先、数据保存在本机、可添加到主屏幕的说明。
- 应用清单、图标路径与 Dock 标记的唯一数据源是 `js/config.js`（`icon` / `emoji` / `dock` 字段）；`emoji` 只在 SVG 加载失败时兜底。
- 应用图标在 `icons/apps/<id>.svg`，统一「应用色圆角底板 + 白色线性符号 + 顶部内高光」。
- 门户安装图标仍是 SVG（`icons/icon.svg` 为 `any`、`icons/icon-maskable.svg` 为 `maskable`），**不生成 PNG**。
- 新增应用：在 `js/config.js` 加条目 → 在 `icons/apps/` 放一个同构 SVG → 在 `sw.js` 的 `PRECACHE` 补一行。

## 仓库结构

```text
pwa-suite/
├── index.html              # 应用中心门户（4 列图标网格 + 常用 Dock）
├── manifest.json / sw.js   # 门户 PWA（安装图标仍为 SVG，不生成 PNG）
├── css/ js/
├── icons/                  # 门户图标：icon.svg + icon-maskable.svg
│   └── apps/               # 10 个应用的 96×96 SVG 图标
├── scripts/build-site.sh   # 统一构建脚本
├── habit-tracker-pwa/      # 子应用源码
├── image-hub-pwa/
├── my-things-pwa/
├── diary-pwa/
├── animal-match-pwa/
├── travel-spots-pwa/
├── space-odyssey-pwa/
├── video-log-pwa/
├── health-log-pwa/
├── three-body-pwa/
└── .github/workflows/deploy.yml
```

## 本地开发

### 门户（静态）

```bash
python -m http.server 8000
# 打开 http://localhost:8000/（macOS/Linux 也可用 python3）
```

### 子应用（独立开发）

```bash
npm run dev:habit    # 小日常 → :5173
npm run dev:image    # 图像工坊 → :5173
npm run dev:things   # 收纳簿 → :5173
npm run dev:diary    # 一页日记 → :5173
npm run dev:animal   # 喵汪消消乐 → :5173
npm run dev:spots    # 山河集章 → :5173
npm run dev:space    # 太空奥德赛 → :5173
npm run dev:video    # 光影簿 → :5173
npm run dev:health   # 健康簿 → :5173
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

## 从旧仓库迁移

若之前使用独立仓库部署，合并后旧链接将失效，需更新书签和主屏幕快捷方式：

| 旧地址 | 新地址 |
|--------|--------|
| `dmqm.github.io/habit-tracker-pwa/` | `dmqm.github.io/pwa-suite/habit-tracker-pwa/` |
| `dmqm.github.io/my-things-pwa/` | `dmqm.github.io/pwa-suite/my-things-pwa/` |
| `dmqm.github.io/image-hub-pwa/` | `dmqm.github.io/pwa-suite/image-hub-pwa/` |
| `dmqm.github.io/everyday-habit-pwa/` | 已弃用，请使用 `habit-tracker-pwa` |

各应用数据存储在浏览器本地，迁移仓库**不会**自动迁移用户数据；可通过各应用内的 JSON 导出/导入功能迁移。

## 许可证

各子应用保留原有许可证。monorepo 门户部分可自由使用。
