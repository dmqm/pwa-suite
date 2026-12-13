# PWA Suite — 个人 PWA 工具集

将多个本地优先的 Progressive Web App 聚合在一个 monorepo 中，统一部署到 GitHub Pages。

## 在线访问

部署后：

| 入口 | 地址 |
|------|------|
| **应用中心（门户）** | https://dmqm.github.io/pwa-suite/ |
| 小日常打卡 | https://dmqm.github.io/pwa-suite/habit-tracker-pwa/ |
| 我的物品 | https://dmqm.github.io/pwa-suite/my-things-pwa/ |
| ImageHub | https://dmqm.github.io/pwa-suite/image-hub-pwa/ |
| 小日记 | https://dmqm.github.io/pwa-suite/diary-pwa/ |
| 动物消除 | https://dmqm.github.io/pwa-suite/animal-match-pwa/ |
| 全国景点收集 | https://dmqm.github.io/pwa-suite/travel-spots-pwa/ |
| 太空奥德赛 | https://dmqm.github.io/pwa-suite/space-odyssey-pwa/ |

## 包含的应用

| 应用 | 目录 | 说明 |
|------|------|------|
| 小日常打卡 | `habit-tracker-pwa/` | 习惯追踪（保留较新版本，含热力图、加密备份） |
| 我的物品 | `my-things-pwa/` | 物品收纳与保质期管理 |
| ImageHub | `image-hub-pwa/` | 搜图、AI 生图、图像处理 |
| 小日记 | `diary-pwa/` | 本地优先的私人日记（心情天气、标签检索、图片、备份） |
| 动物消除 | `animal-match-pwa/` | 猫狗主题交换式三消（无尽关卡、主题切换、离线可玩） |
| 全国景点收集 | `travel-spots-pwa/` | 全国 5A 景区收集打卡（省份进度、成就徽章、JSON 备份、离线可玩） |
| 太空奥德赛 | `space-odyssey-pwa/` | 星舰／阿波罗 11 号／暴风雪号三关分阶段 3D 任务（three.js + TS，程序化场景，离线可玩） |

> `everyday-habit-pwa`（极简版习惯打卡）功能与 `habit-tracker-pwa` 重叠，未纳入本仓库。

## 应用中心（门户）

门户是一个零依赖的静态启动器：iOS 桌面式的 **4 列圆角图标网格 + 底部常驻「常用 Dock」**。Dock 默认放小日常打卡、我的物品、小日记、ImageHub，这 4 个应用同时保留在网格里（快捷方式与全部应用的关系，不隐藏任何应用）。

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
│   └── apps/               # 7 个应用的 96×96 SVG 图标
├── scripts/build-site.sh   # 统一构建脚本
├── habit-tracker-pwa/      # 子应用源码
├── image-hub-pwa/
├── my-things-pwa/
├── diary-pwa/
├── animal-match-pwa/
├── travel-spots-pwa/
├── space-odyssey-pwa/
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
npm run dev:habit    # 习惯打卡 → :5173
npm run dev:image    # ImageHub → :5173
npm run dev:things   # 我的物品 → :5173
npm run dev:diary    # 小日记 → :5173
npm run dev:animal   # 动物消除 → :5173
npm run dev:spots    # 全国景点收集 → :5173
npm run dev:space    # 太空奥德赛 → :5173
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
