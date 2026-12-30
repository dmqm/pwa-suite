# 开发流程

本文件定义 `pwa-suite` 的标准开发流程，适用于后续所有功能、修复、文档与部署改动。开始工作前先阅读本文件与 `AGENTS.md`；两者冲突时以更具体、更新的说明为准。

## 1. 仓库前提

- 本仓库是「1 个静态门户 + 7 个独立 Vite 子应用」的假 monorepo：没有 npm workspaces、没有根级依赖、没有跨应用测试套件（仅 `sudoku-pwa` 与 `stellar-2048-pwa` 各自自带 `npm test`）。
- 每个子应用独立维护 `package.json`、`package-lock.json` 与 `node_modules`。安装依赖使用 `npm ci`（在子应用目录内执行，或 `npm --prefix <app> ci`），不要在根目录执行 `npm install`。
- `dist/`、`_site/`、`node_modules/` 都是构建或安装产物，不提交、不手改，尤其不要手改 `dist/` 中自动生成的 Service Worker 预缓存文件。
- 所有源文件与文档使用 UTF-8 无 BOM；中文文档用中文书写，OpenSpec 的结构标题保留 `Requirement` / `Scenario` 等英文关键字。
- 所有子应用保持相对路径 `base: './'`，否则部署到 GitHub Pages 子目录会 404。
- `openspec/` 随仓库版本控制；主规格、变更与归档记录必须一起提交，不要将其重新加入 `.gitignore`。

## 2. 需求规格与变更规则

`openspec/specs/` 描述系统当前已实现的行为；`openspec/changes/` 保存尚未归档的变更计划；归档后变更进入 `openspec/changes/archive/`。

以下改动必须先建立 OpenSpec 变更，再实现：

- 新增或修改用户可观察的功能、交互、文案含义、校验规则或验收标准；
- 修改本地数据结构、存储键、备份格式、导入兼容性；
- 修改缓存策略、Service Worker、离线行为、PWA 安装或部署路径；
- 新增、删除或重命名子应用，或修改门户与子应用的联动；
- 其他跨应用的行为变化。

以下改动可以不走 OpenSpec 变更：

- 纯文档修正、拼写修正、注释或无行为变化的内部重构；
- 修复实现偏离既有规格的 bug：直接修复并在需要时补充验收场景；若验收标准本身要变，仍须走 OpenSpec。

常用命令：

```bash
openspec list --specs                 # 查看现有能力与主规格
openspec new change <kebab-name>      # 新建变更
openspec validate <change> --strict   # 校验变更
openspec archive <change> --yes       # 合并增量到主规格并归档
openspec validate --all --strict      # 全量严格校验
openspec list                         # 工作区不应遗留已完成的活跃变更
```

## 3. 标准开发流程

### 第 1 步：读上下文

1. 阅读 `AGENTS.md`、本文件、目标应用 README 与相关 `openspec/specs/<capability>/spec.md`。
2. 查看目标应用源码、现有实现与相关 Git 改动，确认哪些修改已存在、哪些属于本次范围。
3. 确认目标子应用的构建、lint 与预览端口（见下方验证矩阵），避免端口冲突。

### 第 2 步：建立 OpenSpec 变更

1. 运行 `openspec list --specs`，确认是修改已有 capability 还是新增 capability。
2. 创建变更并写入完整规划产物：
   - `proposal.md`：为什么改、改什么、影响范围；
   - `specs/<capability>/spec.md`：增量规格，使用 `## ADDED Requirements` / `## MODIFIED Requirements` / `## REMOVED Requirements` / `## RENAMED Requirements`，每条需求至少一个 `#### Scenario`；
   - `design.md`：实现方案、数据迁移、兼容与风险；
   - `tasks.md`：可勾选的任务清单。
3. 运行 `openspec validate <change> --strict`，通过后再改代码。

### 第 3 步：准备依赖与开发

```bash
npm --prefix <app> ci
npm run dev:<alias>   # 所有 dev 默认使用 5173，同一时刻只启动一个
```

遵守以下实现约束：

- 只改与本次变更相关的文件，不顺手重构无关代码或修复无关问题；
- 沿用目标应用现有的组件、样式变量、状态管理与数据访问方式；
- 不把构建产物、临时文件或无关修改带入提交；
- 不新增根级依赖；子应用依赖只装在其自身目录。

### 第 4 步：验证

本仓库没有跨应用统一自动化测试；`sudoku-pwa` 与 `stellar-2048-pwa` 各自带纯逻辑/数据测试 `npm --prefix <app> test`，其余子应用没有自动化测试。验证由「构建 + 静态检查 + 可用专项脚本/测试 + 浏览器手工冒烟」组成。至少执行：

1. 目标应用构建（TS 应用会自动执行 `tsc -b`）；
2. 目标应用可用的 lint / 数据或内容校验脚本 / 测试（如 `sudoku-pwa`、`stellar-2048-pwa` 的 `npm test`）；
3. 用 390×844 移动视口与 1440×1200 桌面视口各走一遍核心流程，确认控制台无未捕获错误；
4. 逐条对照 OpenSpec 验收场景；
5. 涉及缓存、离线、存储或备份时，执行下方专项验证。

不要声称跑过不存在的测试；除 `sudoku-pwa` 与 `stellar-2048-pwa` 的 `npm test` 外，其余子应用没有 `test` 脚本，按 `AGENTS.md` 的现状说明处理。

### 第 5 步：同步文档与规格

- 功能、命令、存储键、备份格式或离线行为变化：更新对应子应用 `README.md`。
- 应用列表、访问地址、开发入口变化：更新根 `README.md`。
- 仓库级约定、端口、构建或流程变化：更新 `AGENTS.md` 与本文件。
- 新增/移除应用：按第 5 节同步清单逐项修改。
- 在 `tasks.md` 勾选已完成任务，运行：

```bash
openspec archive <change> --yes
openspec validate --all --strict
openspec list
```

归档后主规格必须已包含本次新增/修改需求，且没有残留的 `ADDED/MODIFIED/REMOVED/RENAMED` 增量标题。

### 第 6 步：交付前自查

完成定义（Definition of Done）：

- [ ] 代码改动范围清晰，未触碰无关文件或未提交生成产物；
- [ ] 相关 OpenSpec 场景已逐条验证，变更已归档，`openspec validate --all --strict` 通过；
- [ ] 目标应用构建通过；存在 lint / `verify:*` 脚本时已通过；
- [ ] 移动与桌面视口手工冒烟通过，控制台无未捕获错误；
- [ ] 涉及离线、缓存或数据兼容时，专项验证通过；
- [ ] 相关 README / AGENTS / `DEVELOPMENT.md` 已同步；
- [ ] `git status` 中没有本次产生的 `dist/`、`_site/` 或临时文件。

## 4. 验证矩阵

| 应用 | 目录 | 构建 | Lint / 专项校验 | 预览端口 | 手工冒烟重点 |
|---|---|---|---|---|---|
| 岁时记 | `life-log-pwa` | `npm --prefix life-log-pwa run build` | `npm --prefix life-log-pwa run lint` | 4173 | 今天页（含移动品牌条与跨午夜刷新）、日常（日记/健康/打卡）、收藏（物品/影音）、五个模块统一页头/标签/弹层与明暗主题隔离、打卡旧深色存档主题对齐、我的/备份中心分段与顶部提示（完整备份导出/导入含本地加密与旧版按模块备份兼容）、旧数据兼容与旧版备份导入、路由非法 hash 回退、离线 |
| 动物消消乐 | `animal-match-pwa` | `npm --prefix animal-match-pwa run build` | — | 8789 | 三消操作、关卡/目标、主题、离线 |
| 九章数独 | `sudoku-pwa` | `npm --prefix sudoku-pwa run build` | `npm --prefix sudoku-pwa test` | 8795 | 四档经典/每日一题、笔记/撤销/提示/暂停、结算、统计与成就、明暗主题、存档/备份、离线与返回门户 |
| 星合 2048 | `stellar-2048-pwa` | `npm --prefix stellar-2048-pwa run build` | `npm --prefix stellar-2048-pwa test` | 8797 | 4×4 合成规则、经典/每日星图、键盘/滑动/方向按钮、撤销/新局、胜利/结束弹层、动效音效、统计图鉴与 12 成就、明暗主题、存档/备份、离线与返回门户 |
| 山河集章 | `travel-spots-pwa` | `npm --prefix travel-spots-pwa run build` | `npm --prefix travel-spots-pwa run verify:data` | 8791 | 地图与目录数据、打卡、省份进度、成就、备份 |
| 太空奥德赛 | `space-odyssey-pwa` | `npm --prefix space-odyssey-pwa run build` | `npm --prefix space-odyssey-pwa run lint`（即 `tsc -b`） | 8791（与山河集章冲突） | 关卡流程、HUD/指令、评分/勋章、练习模式、存档兼容 |
| 三体 · 纪元回响 | `three-body-pwa` | `npm --prefix three-body-pwa run build` | `npm --prefix three-body-pwa run verify:content` | 8793 | 章节/场景交互、档案图鉴、过场、成就与结局、存档 |

端口与预览说明：

- 所有子应用 `dev` 都是 5173，同一时刻只能启动一个。
- 未显式配置端口的应用使用 Vite 默认预览端口 4173。
- 8791 被山河集章与太空奥德赛共用；启动前先确认端口空闲。
- 8795 为九章数独的预览端口（`strictPort`）。
- 8797 为星合 2048 的预览端口（`strictPort`）。

### 专项验证

- **门户 / 完整站点**：优先用 Git Bash 执行 `npm run build`（CI 使用 Node 20 + Ubuntu 执行 `scripts/build-site.sh`），再用 `npx serve _site` 或静态服务器打开 `_site/`，从门户卡片进入受影响子应用（含九章数独、星合 2048），确认路径与相对资源正常。Windows 下不要假设 `C:\WINDOWS\system32\bash.exe`（WSL）能直接跑通 Node/npm。
- **离线与更新**：必须使用生产构建（`build` 后 `preview`，不要用 `dev`）。首次在线加载至 Service Worker 就绪，切离线后刷新并完成核心操作；若改了缓存版本或更新逻辑，再验证旧缓存清理与新版本更新流程。
- **数据与备份**：验证刷新/重开后的持久化、导出→清空/重置→导入的往返一致性、旧备份兼容、损坏 JSON 的降级（不崩溃且不覆盖现有数据）。
- **门户集成**：门户 Service Worker 放行所有子应用路径；子应用自身 Service Worker 不被门户缓存覆盖；应用清单、图标与 `portal/sw.js` 的 `PRECACHE` 保持一致。
- **返回应用中心**：在 `_site/` 下逐应用确认顶部 44px 胶囊栏与右侧「返回应用中心」胶囊可见，应用标题、日期、顶栏按钮、HUD、地图与游戏区域均位于胶囊栏下方且不被遮挡；从门户进入后点击胶囊与浏览器/系统返回均一次回到门户首页；岁时记与三体内部 hash 导航仍正常、再次返回仍一次回门户；直接打开子应用时可返回门户；离线时返回门户首页可正常渲染；弹层打开时入口不遮挡弹层关闭按钮（固定全屏浮层可覆盖胶囊栏）。

## 5. 横切修改清单

### 新增 / 移除子应用

必须同步检查以下位置，漏一处就会出现卡片 404 或缓存串扰：

1. `portal/js/config.js` 的 `APPS`
2. `portal/icons/apps/<id>.svg`（新增时）
3. `portal/sw.js` 的 `SUB_APPS` 与 `PRECACHE` 图标清单
4. `scripts/build-site.sh` 的 `build_app` 调用
5. 根 `package.json` 的 `dev:*` / `build:*`
6. `README.md` 的访问地址表、应用表与开发命令
7. `AGENTS.md` 的目录职责与命令表
8. `openspec/specs/<capability>/spec.md`（新增或归档能力规格）
9. 子应用入口导入 `portal-return` 运行时，并用 `pwa-portal-parent` / `--pwa-portal-bar-height` 让应用根容器整体位于顶部胶囊栏下方（见根 `AGENTS.md`）

移除应用时同步清理以上条目，并确认门户不再暴露入口且旧路径不被错误缓存。

### 缓存与 Service Worker 版本

- 修改 `portal/index.html`、`portal/css/`、`portal/js/` 任一门户资源：递增 `portal/sw.js` 的 `CACHE_NAME`。
- 修改 `portal-return` 运行时：7 个子应用中的副本必须保持 TS/JS 两份逻辑一致（`md5sum */src/lib/portal-return.ts */src/js/portal-return.js` 核对），并同步递增手写 SW 单文件应用（动物消消乐、九章数独、星合 2048、山河集章、三体）的 `CACHE_NAME`。
- 使用 `vite-plugin-pwa` 的应用：由构建生成 Service Worker，禁止手改 `dist/` 中的生成文件；调整缓存策略后必须验证更新与离线。
- 单文件构建应用：`dist/sw-precache.js` 由构建生成，禁止手改。

### 数据兼容

- 不随意改名已有存储键（如 `habit_tracker_data`、`my-things-theme`、`MyThingsDatabase`）；确需变更时提供迁移或旧数据兼容读取。
- 导出备份结构变化时保留旧备份导入能力，或明确版本迁移方案并在规格/设计中记录。
- 数据解析失败必须降级到安全默认值，不得白屏或覆盖现有可读数据。

## 6. 环境注意

- PowerShell 5.1 读取中文文件时注意编码；读写文本优先使用 UTF-8 工具或 Node。
- 若 PowerShell 拦截全局 OpenSpec 脚本，可通过 `cmd /c openspec ...` 或直接调用其 Node 入口执行。
- 提交前只检查本次改动相关文件；仓库中可能存在其他未完成的本地修改，不要擅自还原、覆盖或一并提交。
