# Proposal

## Why

pwa-suite 已有日记、收纳、旅行打卡等记录类应用，但没有任何一个地方能回答「我看过什么、评分如何、剧集追到第几集」。此前 `movie-log` 只停留在设计文档阶段就随工作区清理删除，没有留下代码。现在需要一个完全离线、不依赖后端与外部 API 的影视记录应用，把电影与剧集统一收进门户，并按年度回顾自己的观影量。

## What Changes

- 新增独立子应用 `video-log-pwa/`（React 19 + TypeScript + Vite 8 + Dexie），与 `diary-pwa` 同技术栈，构建包含 `tsc -b` 类型检查与 `vite-plugin-pwa`（`registerType: 'autoUpdate'`）。
- 支持创建 / 编辑 / 删除影视条目，类型为**电影**或**剧集**。
- 剧集支持按季记录：每季填写总集数与已看集数，列表与详情显示总体追剧进度；电影无季/集字段。
- 每条记录包含：标题（必填）、年份、状态（想看 / 在看 / 已看 / 弃看）、评分（0–10 分，0.5 分步进，可留空）、短评、标签、类型（题材，多选预设）、观看日期。
- 支持按关键词、类型（电影/剧集）、状态、题材标签、年份筛选，并提供排序（最近观看 / 评分 / 标题）。
- 提供年度统计视图：按年统计已看数量（电影与剧集分开）、总集数、平均评分、题材分布、月度观看量、评分分布。
- 海报为可选本地图片，写入 IndexedDB 前在本地压缩，不发起任何网络请求；删除条目时级联删除海报。
- 接入门户：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` 与预缓存图标（缓存版本递增）、`scripts/build-site.sh`、根 `package.json` 的 `dev:*` / `build:*`、`README.md` 访问表。
- 明确不做：外部片库 API / 链接抓取（无后端、GitHub Pages 上 API key 无法保密）；云同步与账号；JSON 备份导入导出（本次未纳入范围，留作后续变更）；通知提醒。

## Capabilities

### New Capabilities

- `personal-video-log`: 定义本地优先影视记录的核心行为——电影与剧集条目的创建/编辑/删除、剧集季与集进度、状态与评分短评、标签与题材、观看日期、筛选与排序、年度统计、本地海报、数据只落本机，以及门户集成与离线可用。

### Modified Capabilities

<!-- 无。门户 app-center-portal 的规范只要求「卡片来自 js/config.js」，新增一张卡片不改变其需求 -->

## Impact

- 新增目录：`video-log-pwa/`（源码、`package.json`、`vite.config.ts`、`index.html`、public 图标）。
- 修改根文件：`package.json`（`dev:video` / `build:video`）、`js/config.js`（新增卡片）、`sw.js`（`SUB_APPS` 追加 `video-log-pwa`、`PRECACHE` 追加图标、`CACHE_NAME` 递增到 `pwa-hub-v9`）、`scripts/build-site.sh`（追加 `build_app "video-log-pwa"`）、`README.md`（访问地址表与应用清单表）、新增 `icons/apps/video-log.svg`。
- 依赖：`react`、`react-dom`、`dexie`、`dexie-react-hooks`、`vite`、`@vitejs/plugin-react`、`vite-plugin-pwa`、`typescript`；不新增后端、云存储或第三方网络服务。
- 数据：全部存于浏览器 IndexedDB（库名 `VideoLogDatabase`）。
