# Proposal

## Why

pwa-suite 已有日记、习惯、收纳、影视等记录类应用，但没有任何一处能同时回答「最近体重/血压/睡眠怎么样」和「这周身体有哪些不舒服、吃了什么药」。健康数据目前散落在纸笔、聊天记录和手机备忘录里，既无法看趋势，也不会被自动整理成可回看的阶段性文档。现在新增一个完全本地优先的个人健康应用：既能按指标记录数值并查看趋势，也能用手机输入法的语音快速写下健康日志，并把一段时间的数据自动梳理成健康小结文档。

## What Changes

- 新增独立子应用 `health-log-pwa/`（门户名「健康簿」），技术栈与 `diary-pwa` 一致：React 19 + TypeScript + Vite 8 + Dexie，构建含 `tsc -b` 类型检查与 `vite-plugin-pwa`（`registerType: 'autoUpdate'`、`base: './'`）。
- **结构化健康指标**：内置常用指标（体重、血压、心率、血糖、体温、睡眠时长、运动时长、饮水量），支持新增自定义单值指标（名称、单位、参考范围）；每条记录包含数值（血压为收缩/舒张双值）、测量时间、备注与标签。
- **自由健康日志**：多行文本记录（症状、用药、饮食、心情、就诊等，配预设与自定义标签）；输入框为普通文本框，语音转文字完全依赖手机输入法的麦克风，应用不申请麦克风权限、不调用浏览器语音 API。
- **趋势与回顾**：按指标查看最近 7/30/90 天折线趋势、平均值/极值/最新值；按关键词、标签、指标、日期范围检索记录与日志。
- **自动梳理成文档（规则驱动，离线）**：按日/周/月或自定义区间，从本地数据自动汇总各指标统计（次数、均值、极值、区间变化、超出参考范围次数）与日志摘要（条数、标签分布、状态分布、要点摘录），生成结构化健康小结；可保存为文档快照并导出 Markdown。
- **可选 AI 摘要**：用户可自行配置 OpenAI 兼容接口（Base URL、模型、API Key，均只存本机），在规则汇总基础上生成一段可编辑的 AI 小结；未配置或离线时不影响其他功能，API Key 不写入备份、不在界面回显。
- **本地优先与备份**：全部数据存于 IndexedDB（库名 `HealthLogDatabase`），支持 JSON 导入导出；除显式触发的 AI 摘要外不向任何服务器发送数据。
- 接入门户 5 处：`js/config.js` 卡片、`sw.js`（`SUB_APPS` + 预缓存图标 + `CACHE_NAME` 递增）、`scripts/build-site.sh`、根 `package.json` 的 `dev:health` / `build:health`、`README.md` 访问表；新增 `icons/apps/health-log.svg`。
- 明确不做：医疗诊断或用药建议、云同步与账号、可穿戴设备/健康平台数据导入、推送提醒、图片附件。

## Capabilities

### New Capabilities

- `personal-health-records`: 定义本地优先的健康数据记录与回顾——内置与自定义指标的创建/取值/修改/删除、健康日志与标签、趋势统计、检索筛选、JSON 备份、数据只落本机，以及门户集成与离线可用。
- `personal-health-digest`: 定义「记忆的自动梳理」——按日/周/月/自定义区间由规则自动生成健康小结文档、保存快照与导出 Markdown，以及可选的 OpenAI 兼容 AI 摘要（配置、失败降级与密钥不外泄）。

### Modified Capabilities

<!-- 无。app-center-portal 只要求卡片来自 js/config.js，新增一张卡片不改变其需求 -->

## Impact

- 新增目录：`health-log-pwa/`（源码、`package.json`、`vite.config.ts`、`tsconfig*.json`、`index.html`、`public/icon.svg`、README）。
- 修改根文件：`package.json`（`dev:health` / `build:health`）、`js/config.js`（新增卡片，建议 `dock: false`）、`sw.js`（`SUB_APPS` 追加 `health-log-pwa`、`PRECACHE` 追加图标、`CACHE_NAME` 从 `pwa-hub-v9` 递增到 `pwa-hub-v10`）、`scripts/build-site.sh`（追加 `build_app "health-log-pwa"`）、`README.md`（访问地址表与包含的应用表）、新增 `icons/apps/health-log.svg`。
- 协调：仓库中 `add-video-log-app` 变更尚未归档，其门户集成改动（含 `CACHE_NAME` 已到 v9）已在工作区；两项变更都改上述 5 个根文件，谁后合入谁负责把 `CACHE_NAME` 再递增并保留对方的条目。
- 依赖：`react`、`react-dom`、`dexie`、`dexie-react-hooks`、`vite`、`@vitejs/plugin-react`、`vite-plugin-pwa`、`typescript` 及 eslint 工具链；图表用自绘 SVG，不引入图表库；不新增后端、云存储或第三方网络服务（AI 摘要为可选、用户自带端点）。
- 数据：全部存于浏览器 IndexedDB（`HealthLogDatabase`），API Key 仅存本机 settings，且不进入备份导出。
