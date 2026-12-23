# AGENTS.md

`pwa-suite` 是「1 个静态门户 + 10 个独立 Vite 子应用」的 **假 monorepo**：没有 npm workspaces、没有根级依赖、没有测试套件。根目录只负责聚合与部署，各子应用彼此独立。

## 开发流程（必须遵守）

所有开发、修复、文档与部署改动都必须先阅读并遵守 `DEVELOPMENT.md`。核心要求：

- **需求先行**：用户可观察行为、数据模型/备份格式、缓存/离线/部署策略、门户联动或应用增删，必须先建立并校验 OpenSpec 变更；纯文档修正、无行为变化的内部重构，以及恢复既有规格的 bug 修复可豁免。
- **规格即事实**：`openspec/specs/` 是当前行为的主规格；`openspec/changes/` 只放未完成变更。完成后必须归档变更、同步主规格，并确保 `openspec validate --all --strict` 通过且 `openspec list` 无遗留已完成变更。
- **规格覆盖**：门户由 `app-center-portal` 覆盖；10 个子应用分别由 `life-log-app`、`personal-habit-tracker`、`personal-things-inventory`、`personal-diary`、`animal-match-game`、`travel-spot-*`、`space-odyssey-game`、`personal-video-log`、`personal-health-*`、`three-body-explorer-*` 覆盖。
- **验证方式**：本仓库没有测试套件。每次代码改动必须执行受影响应用的构建 + 可用 lint/`verify:*` + 390×844 与 1440×1200 浏览器手工冒烟；涉及离线、缓存、数据或备份时还必须做对应专项验证（详见 `DEVELOPMENT.md`）。
- **收尾同步**：功能/命令/存储/离线变化更新对应 README；流程或横切规则变化更新本文件与 `DEVELOPMENT.md`；不提交 `dist/`、`_site/`、`node_modules/`。

## 关键事实（先看这些）

- **没有测试**。全仓没有任何 `*.test.*` / `*.spec.*`，根与各子应用都无 `test` 脚本。验证 = 构建通过 + 手工在浏览器里点。
- **子应用各自装依赖**，根目录无 `node_modules`。子应用有各自 `package-lock.json`，用 `npm ci`，不要指望根目录 `npm install`。
- **根 `npm run build` 是 bash 脚本**（`scripts/build-site.sh`）。本机 `bash` 解析到 `C:\WINDOWS\system32\bash.exe`（WSL），跨文件系统跑 node/npm 可能失败。要么用 Git Bash 执行，要么直接按子应用构建（见下），不要假设根 build 在 PowerShell 里能一把过。
- 全部文件是 **UTF-8 无 BOM**，PowerShell 5.1 会把中文读成乱码。用 `read`/`edit` 工具或 Node 处理，别用 `Get-Content | ConvertFrom-Json`。

## 目录与职责

| 路径 | 是什么 | 技术栈 |
|---|---|---|
| `portal/` | 门户（纯静态、零依赖）：`index.html` `css/` `js/` `icons/` `manifest.json` `sw.js`；构建时整体复制到 `_site/` 根 | 原生 ES module |
| `portal/js/config.js` | **门户的应用清单**，卡片唯一数据源 | — |
| `scripts/build-site.sh` | 全量构建：逐个子应用 `npm ci && npm run build`，产物汇总到 `_site/` | bash |
| `habit-tracker-pwa/` | 小日常；**单文件构建**（`vite-plugin-singlefile`）；已作为「打卡」模块并入生活簿，旧入口并行保留 | Vite 5 + 原生 JS |
| `life-log-pwa/` | 生活簿；统一外壳承载日记、收纳、影音、健康、打卡（小日常）五模块，与旧应用共享本地数据库与 `localStorage` | React 19 + TS + Vite 8 + Dexie |
| `my-things-pwa/` | 收纳簿；构建含 `tsc -b` 类型检查 | React 19 + TS + Vite 8 + Dexie |
| `diary-pwa/` | 一页日记 | React 19 + TS + Vite 8 + Dexie |
| `animal-match-pwa/` | 喵汪消消乐；猫狗主题三消，**单文件构建**（`vite-plugin-singlefile`） | Vite 5 + 原生 JS |
| `travel-spots-pwa/` | 山河集章；5A 打卡，**单文件构建** | Vite 5 + 原生 JS |
| `space-odyssey-pwa/` | 太空奥德赛；星舰/阿波罗/暴风雪三关分阶段 3D 任务，构建含 `tsc -b` | 无 React · three.js + TS + Vite 8 |
| `video-log-pwa/` | 光影簿；电影/剧集记录、追剧进度、年度统计，构建含 `tsc -b` | React 19 + TS + Vite 8 + Dexie |
| `health-log-pwa/` | 健康簿；指标趋势、语音日志（系统输入法）、规则汇总与可选 AI 摘要，构建含 `tsc -b` | React 19 + TS + Vite 8 + Dexie |
| `three-body-pwa/` | 三体 · 纪元回响；8 章 50 场景叙事解谜、六类交互、场景观察、120 条档案图鉴、8 段过场、24 个成就与 3 种结局，**单文件构建** | Vite 5 + 原生 JS |

## 常用命令

```bash
# 单应用开发（端口都默认 5173，同一时刻只能起一个）
npm run dev:habit     # → habit-tracker-pwa
npm run dev:life      # → life-log-pwa
npm run dev:things    # → my-things-pwa
npm run dev:animal    # → animal-match-pwa
npm run dev:space     # → space-odyssey-pwa
npm run dev:video     # → video-log-pwa
npm run dev:health    # → health-log-pwa
npm run dev:three-body # → three-body-pwa

# 单应用构建（推荐用于验证；life-log / my-things / space-odyssey / video-log / health-log 会用 tsc -b 做类型检查）
npm --prefix life-log-pwa run build
npm --prefix my-things-pwa run build
npm --prefix habit-tracker-pwa run build
npm --prefix animal-match-pwa run build
npm --prefix space-odyssey-pwa run build
npm --prefix video-log-pwa run build
npm --prefix health-log-pwa run build
npm --prefix three-body-pwa run build

# lint 存在于 life-log / my-things / diary / video-log / health-log（space-odyssey 的 `lint` 脚本就是 `tsc -b`）
npm --prefix life-log-pwa run lint
npm --prefix my-things-pwa run lint
npm --prefix diary-pwa run lint
npm --prefix video-log-pwa run lint
npm --prefix health-log-pwa run lint

# 门户本地预览（无依赖；只预览门户界面）
python -m http.server 8000 --directory portal   # 打开 http://localhost:8000/
```

- `habit-tracker-pwa` 的 `npm run start` / `preview` 用 **8787** 端口，和同级工作区的 `agent-gateway` 冲突（它也是 8787）。要预览习惯应用先确认 8787 空闲。
- `animal-match-pwa` 的 `preview` 用 **8789**，dev 端口与其他子应用一样是 5173（一次只能起一个）。
- `space-odyssey-pwa` 与 `travel-spots-pwa` 的 `preview` 都用 **8791**（space-odyssey 还要求 `strictPort`），两个同时预览会撞端口；space-odyssey 的 dev 端口同样是 5173。
- `three-body-pwa` 的 `preview` 用 **8793**，dev 端口同样是 5173。
- `_site/` 与各 `dist/` 都是 gitignore 的构建产物，不要提交、不要手改（尤其 `dist/` 里的 `sw-precache.js` 由 `habit-tracker-pwa/vite.config.js` 的 `closeBundle` 生成）。

## 部署（GitHub Pages）

- `.github/workflows/deploy.yml`：push 到 `main` → Node 20 构建 → `peaceiris/actions-gh-pages` 把 `_site/` 推到 `gh-pages` 分支。站点从 `gh-pages` 分支的根目录服务。
- **相对路径 `base: './'` 是承重的**：所有子应用都靠它才能在 `/pwa-suite/<app>/` 子目录下工作。不要改成绝对 `/`。
- 每个子应用的 `dist` 被复制成 `_site/<目录名>/`，所以门户里 `portal/js/config.js` 的 `url` 是 `./<目录名>/`。

## 增删子应用时要同步改的地方

新增/移除一个应用会牵动多处，漏一处就出现「卡片指向 404」「门户 SW 抢缓存」或缺少返回入口：

1. `portal/js/config.js` 的 `APPS`（门户卡片）
2. `portal/sw.js` 的 `SUB_APPS`（让门户 Service Worker **不拦截**子应用路径，否则子应用被门户缓存覆盖）
3. `scripts/build-site.sh` 的 `build_app` 调用
4. 根 `package.json` 的 `dev:*` / `build:*` 脚本
5. `README.md` 的访问地址表
6. 子应用入口第一行导入本应用的 `portal-return` 运行时（TS 应用 `src/lib/portal-return.ts`，JS 应用 `src/js/portal-return.js`，逻辑保持一致），并用 `pwa-portal-parent` / `--pwa-portal-bar-height` 让应用根容器整体位于顶部小程序式胶囊栏下方；该运行时只在部署到门户子目录时生效，本地 dev/preview 根路径自动跳过。

## 服务缓存

- 门户 `portal/sw.js` 是 stale-while-revalidate，**改了门户 `portal/css/`、`portal/js/`、`portal/index.html` 要递增其中的 `CACHE_NAME`**（当前值以 `portal/sw.js` 为准），否则老缓存不失效。`SUB_APPS` 里列出的子应用路径会被门户 SW 直接放行（不接管子应用自己的缓存）。
- 各子应用的 SW 由自身构建生成（habit 是 cache-only；my-things 用 `vite-plugin-pwa` 自动更新），不要在门户层去改它们。
