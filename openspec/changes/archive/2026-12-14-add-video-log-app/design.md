# Design

## Context

`pwa-suite` 是「1 个静态门户 + 7 个独立 Vite 子应用」的假 monorepo：没有 workspaces、没有测试套件，验证方式是构建通过 + 浏览器手点。记录类应用已有两个可复用的范式：`diary-pwa`（React 19 + TS + Vite 8 + Dexie，`vite-plugin-pwa` 自动更新，图片压缩后存独立表）与 `my-things-pwa`（同栈，构建含 `tsc -b`）。门户需要 5 处同步（`js/config.js`、`sw.js`、`scripts/build-site.sh`、根 `package.json`、`README.md`）。

需求见 `specs/personal-video-log/spec.md`；动机见 `proposal.md`。本次完全离线，不接外部片库 API。

## Goals / Non-Goals

**Goals:**

- 复用 `diary-pwa` 的工程骨架（tsconfig / eslint / vite PWA 配置 / 图片压缩 / Dexie 封装风格），降低新增应用的维护面。
- 数据模型一次演进到位：电影与剧集同一张表，用 `type` 区分，剧集额外带 `seasons`，避免两张表带来的统计与筛选分叉。
- 统计视图从同一份本地数据推导，不落冗余聚合表，避免数据与统计不一致。

**Non-Goals:**

- 不做外部检索、海报抓取、云同步、账号体系。
- 不做 JSON 备份导入导出（本次未纳入范围）。
- 不追求精确到每一集的勾选清单；季级「已看集数」已能表达追剧进度，逐集清单会让表单沉重。

## Decisions

### 数据模型：单表 + 季级进度

Dexie 库 `VideoLogDatabase`，版本 1：

- `videos` 表，索引 `id, type, status, watchedAt, year, *tags, *genres, title, updatedAt`
  - `id: string`（`crypto.randomUUID` 兜底同 diary）
  - `type: 'movie' | 'series'`
  - `title: string`（必填，去首尾空白）
  - `year?: number`（发行年，1900–2100）
  - `status: 'want' | 'watching' | 'done' | 'dropped'`（默认 `want`）
  - `rating?: number`（0–10，0.5 步进；`undefined` 表示未评分，**不要用 0 表示未评分**）
  - `review?: string`
  - `tags: string[]`（自定义标签）
  - `genres: string[]`（预设题材 key，见 `lib/genres.ts`）
  - `watchedAt?: string`（`YYYY-MM-DD`；状态改为 `done` 且为空时自动填当天）
  - `seasons?: SeasonProgress[]`（仅 `type === 'series'`；`{ number: number; episodes: number; watched: number }`）
  - `createdAt: string` / `updatedAt: string`（ISO）
- `posters` 表：`id, videoId` + `blob: Blob`（压缩后），删除条目时同事务级联删除
- `settings` 表：`key` → `{ key, value }`，存上次选择的统计年份等轻量 UI 偏好

理由：单表让「按状态/类型/题材筛选」与「年度统计」都只需一次 `toArray()` 内存过滤，条目量在数千级以内完全够用；两张表（电影/剧集）会让排序、搜索、统计各写两遍。

### 剧集进度用季级计数而不是逐集

`SeasonProgress` 只有 `episodes`（总集数）与 `watched`（已看集数）。总体进度 = Σwatched / Σepisodes；另有「下一集」快捷按钮，把当前未看完的最后一季 `watched + 1`（不超过 `episodes`），完成后状态自动置 `done` 并补观看日期。
备选：逐集 `{ season, episode, watched }` 列表——表达力更强，但表单和迁移成本高，统计也用不上。本应用目的是「记录看过什么」，季级足够。

### 表单使用受控单页模态，编辑即整条覆盖

沿用 diary 的教训：用整条 `put()` 覆盖写，而不是 `update()`，这样清空评分/短评/观看日期时字段会被真正删除（Dexie `update` 会忽略 `undefined`）。评分用 `<input type="range" min=0 max=10 step=0.5>` + 「清除评分」按钮，保证能回到未评分状态。

### 海报压缩复用 diary 的本地压缩策略

`lib/compressImage.ts` 参照 `diary-pwa/src/lib/compressImage.ts`：`createImageBitmap` + canvas 缩放到最长边 600px、`quality 0.82` 的 JPEG Blob。海报只存独立表，列表用 `URL.createObjectURL` 缩略图（组件卸载时 revoke）。

### 界面结构

单页应用，三个视图用顶部分段控件切换（不引路由库，保持零额外依赖）：

- **片库**：顶部搜索框 + 筛选条（类型、状态、题材、标签、年份）+ 排序下拉；条目卡片显示海报缩略图（无海报显示标题首字占位）、标题、年份、类型徽标、状态徽标、评分、剧集进度条、标签；点击卡片打开详情/编辑模态。右下角浮动「+ 记录」按钮。
- **统计**：年份选择器（默认今年，可选数据中出现过的年份）+ 指标卡（已看电影数、已看剧集数、总集数、平均评分）+ 题材分布条形图 + 月度观看量条形图 + 评分分布（0–10 按 1 分档直方图）。纯 CSS 条形图，不引图表库。
- **设置**（轻量）：暂无；把「关于/数据只存本机」说明放页脚即可，不单开视图。

状态一律用中文文案：想看 / 在看 / 已看 / 弃看。

### 视觉方向

深色影院感与门户其它浅色应用区分：背景 `#0f0d16` 系、卡片 `#1a1725`、强调色紫罗兰 `#a78bfa`、评分用琥珀 `#fbbf24`。`theme_color` 与门户卡片色统一取 `#6D28D9`，`index.html` 与 manifest 同步。字体沿用系统栈，避免网络字体。

### 门户接入

- `js/config.js` 追加卡片：`id: 'video-log'`、`name: '光影簿'`、`url: './video-log-pwa/'`、`color: '#6D28D9'`、`icon: './icons/apps/video-log.svg'`、`emoji: '🎬'`、`tags: ['影视', '记录']`、`dock: false`。
- `sw.js`：`SUB_APPS` 追加 `'video-log-pwa'`；`PRECACHE` 追加 `'./icons/apps/video-log.svg'`；`CACHE_NAME` 从 `pwa-hub-v8` 升到 `pwa-hub-v9`（改了门户 js 必须递增）。
- `scripts/build-site.sh` 追加 `build_app "video-log-pwa"`；根 `package.json` 加 `dev:video` / `build:video`；`README.md` 两张表各加一行。

## Risks / Trade-offs

- [INDEX 索引覆盖不到内存过滤] → `videos` 表规模小（个人片库，几千条内），筛选与统计统一走 `toArray()` + 内存过滤，索引仅用于粗过滤与排序，避免复合索引维护成本。
- [剧集季级进度无法表达「跳集看」] → 短评里写明，或后续变更再加逐集明细；当前进度条只求概览。
- [Dexie 库名与 diary 不同库，数据不互通] → 符合预期，两个应用各自独立；库名固定 `VideoLogDatabase`，后续升级只走 `version(2)`。
- [门户 SW 缓存版本忘记递增会导致新卡片不出现] → 任务清单把「递增 `CACHE_NAME`」列为独立验收项。
- [深色主题与门户浅色风格不一致] → 门户只托管入口卡片，子应用自带主题，视觉差异是刻意的。
- [复制 diary 骨架时带入日记专属代码] → 任务要求只复用配置与工具函数，业务代码全部新写，并由 `tsc -b` 与构建检查兜底。
