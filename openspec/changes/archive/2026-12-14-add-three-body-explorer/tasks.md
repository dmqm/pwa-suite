# Tasks

## 1. 脚手架与构建外壳

- [x] 1.1 创建 `three-body-pwa/` 脚手架（`package.json`、`vite.config.js`、`index.html`、`.gitignore`、`public/manifest.json`、`public/icon.svg`、`public/sw.js`、`src/main.js`、`src/styles.css`），技术栈对齐 `animal-match-pwa`（Vite 5 + `vite-plugin-singlefile`，`base: './'`，dev 5173 / preview 8793）；运行 `npm --prefix three-body-pwa install` 生成 lock 文件，并验证 `npm --prefix three-body-pwa run build` 产出单文件 `dist/index.html`。
- [x] 1.2 实现 `vite.config.js` 的 `closeBundle` 预缓存生成（扫描 `dist`，写入真实存在的 `sw-precache.js`）与 manifest 路径修正；配置 `public/sw.js`（`three-body-cache-v1`，导航 network-first 3 秒、静态 cache-first、预缓存缺失自愈、只清理本应用旧缓存），验证 `dist/` 含 manifest、SW 与预缓存清单。

## 2. 内容数据

- [x] 2.1 实现 `src/data/codex.js`：43 条档案（人物 9、事件 14、设定 11、地点 9），每条含 `id/title/category/summary/detail`，档案 id 全局唯一。
- [x] 2.2 实现 `src/data/chapters.js`：序章 + 危机/威慑/广播/掩体/银河五个纪元共 6 章、16 个场景；每场景含标题、地点、时间、2–4 段原创叙事、一次交互（choice/text/number）与 2–3 个档案奖励；文案为原创概述。
- [x] 2.3 实现 `scripts/verify-content.mjs`（零依赖）并在 `package.json` 挂 `verify:content`：校验章节/场景/档案 id 唯一、场景奖励档案存在、交互答案非空、选项 id 唯一、章节与场景非空；运行脚本 exit 0。

## 3. 状态、判定与路由

- [x] 3.1 实现 `src/state.js`：`three-body-explorer.v1` 存档读取/清洗/写入，派生观测值、章节进度、解锁状态、已解锁档案、下一场景；坏数据回退空存档且不写回；`pagehide` / `visibilitychange` flush。
- [x] 3.2 实现 `src/logic.js`：三类交互判定（choice / text 归一化 / number 容差）、首次奖励计算、场景完成记录、重复游玩不计分；用 Node 直接 import 依赖-free 模块，对全半角、标点、数值容差与重复计分做断言。
- [x] 3.3 实现 `src/router.js` 与 `src/main.js`：hash 路由（`#/`、`#/chapter/<id>`、`#/scene/<id>`、`#/codex`、`#/about`）、未知路由回退时间线、渲染与事件委托骨架；验证刷新后停留当前页。

## 4. 时间线与章节视图

- [x] 4.1 实现时间线视图：总览（观测值、档案收集、总进度）与 6 张章节卡（序号、名称、年代、进度条、锁定/完成态）；锁定章节点击只提示；验证首次进入只有序章可进入。
- [x] 4.2 实现章节视图：返回、章节简介、场景列表（已完成/当前/锁定）、章末结算（场景数、档案数、观测值、首次答对次数）与下一章入口；验证完成序章后危机纪元立即解锁。

## 5. 场景视图与交互

- [x] 5.1 实现场景叙事页：章节/场景进度点、地点时间、叙事段落、交互卡与 `aria-live` 提示区；验证 375px 下无横向溢出、键盘可完成一次选择。
- [x] 5.2 实现三种交互的表单与判定反馈：选择按钮、文本输入（Enter 提交）、数值输入；答错显示提示并计入次数、不推进；答对展示成功反馈与解锁档案；验证文本全半角/标点差异判对、错误答案可继续重试。
- [x] 5.3 实现已完成场景的回顾态：只读叙事与正确答案、无重复计分、可返回章节或继续下一场景；验证重玩后观测值与档案数不变。

## 6. 图鉴与关于

- [x] 6.1 实现图鉴页：总进度与四类分类进度、分类筛选、档案卡片网格、未解锁占位「？？？」、已解锁详情弹层；验证分类计数与总进度随场景完成同步。
- [x] 6.2 实现关于页：玩法说明、非官方同人声明与原著来源、版本信息、二次确认的清除进度；验证确认前数据不变、确认后回到初始状态。

## 7. 视觉、图标与离线验收

- [x] 7.1 完成深空主题样式（时间线发光竖线、三星与信号弧、衬线叙事正文、移动优先 760px 布局）；验证桌面与 375px 两种视口下时间线、场景、图鉴、结算均无溢出。
- [x] 7.2 生成 `public/icon.svg`、`icons/apps/three-body.svg` 与 `public/apple-touch-icon.png`（180×180），并配置 manifest 的 name/short_name/theme_color/background_color；验证 `dist/manifest.json` 路径均为相对路径。
- [x] 7.3 验证离线：`npm --prefix three-body-pwa run preview` 打开一次后断网重开，外壳、场景与已解锁档案可用；确认 `dist/` 单文件化且无外部网络请求。

## 8. 门户集成与验收

- [x] 8.1 完成门户 6 处集成：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` + `PRECACHE` + `CACHE_NAME` 升到 `pwa-hub-v13`、`scripts/build-site.sh` 的 `build_app`、根 `package.json` 的 `dev:three-body` / `build:three-body`、`README.md` 两张表与目录树、新增 `icons/apps/three-body.svg`；验证 `grep -l "three-body-pwa" js/config.js sw.js scripts/build-site.sh package.json README.md` 全部命中。
- [x] 8.2 同步 `AGENTS.md` 的应用清单与常用命令（子应用计数、`dev:three-body` / `build:three-body`、preview 端口）；验证文档中的命令与 `package.json` 一致。
- [x] 8.3 按 spec 场景做浏览器手工验收（首章解锁、答错重试、刷新恢复、清除进度、分类筛选、离线重开、门户进入）；逐条勾选并把结果记入变更说明。

## 验收记录（2026-12-14）

- `npm --prefix three-body-pwa run build` 通过：`dist/index.html` 单文件 54.24 kB（gzip 24.71 kB），manifest 与 `sw-precache.js` 均为相对路径。
- `npm --prefix three-body-pwa run verify:content` 通过：6 章 / 16 场景 / 43 档案（人物 9、事件 14、设定 11、地点 9）。
- 纯逻辑断言通过：文本全半角与标点归一化、数值单位解析与容差、单选判定、首次奖励 150 / 非首次 100、档案去重、章节顺序解锁。
- Edge headless + CDP 浏览器验收 58 项全部通过：
  - 主流程 25 项：首章解锁、错答提示与重试、文本答案、首次奖励、章节结算、图鉴分类与详情、刷新恢复、清除进度。
  - 选择题与解锁 17 项：错选标记、非首次计分、连续完成危机纪元 4 个场景、统计 700 观测 / 15 档案 / 5 场景、下一章解锁、未解锁直链拦截、390px 无横向溢出。
  - 门户 10 项：第二页出现三体卡片、图标加载、跳转子应用、子应用注册独立 SW。
  - 离线 6 项：SW 激活、6 条预缓存、断网重开、断网进入图鉴。
- 全量 `bash scripts/build-site.sh` 在 `space-odyssey-pwa` 的 `npm ci` 处被本机运行中的 Vite dev server（PID 24768，占用 `@rolldown` 原生模块）以 EPERM 中断；该进程非本次变更启动，未终止。三体子应用单独构建后已复制到 `_site/three-body-pwa/` 完成门户验收；待该 dev server 停止后重跑全量构建。

## Workflow follow-up

- 运行 `openspec validate "add-three-body-explorer" --strict` 并修正校验问题。
- 评审通过后归档变更，并复核归档后的主 spec。
