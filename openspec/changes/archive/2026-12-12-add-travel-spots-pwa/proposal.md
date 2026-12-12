# Proposal

## Why

pwa-suite 现有子应用偏工具型（打卡、物品、图像、日记，另有消除小游戏在途），缺一个把「旅行足迹」当作长期收集来玩的记录入口。用户希望以轻量小游戏的形式记录全国景点去过情况：起点低（打开就能打卡）、目标清晰（省份与全国收集进度）、有正反馈（徽章成就），并且离线可用、纯本地、无账号，继续由门户统一收纳。

## What Changes

- 新增独立子应用 `travel-spots-pwa/`，技术栈与 `habit-tracker-pwa` 一致（原生 JS + Vite + `vite-plugin-singlefile`，构建为单个 HTML，无运行时依赖）。
- 内置**全国 5A 级旅游景区全集**作为景点目录（截至 2024-12，本目录收录 360 条），每条包含名称、所属省级行政区、城市与获评年份；以静态数据模块随应用打包，离线可用、运行期不联网。
- 打卡记录：每个景点三种状态（未去 / 想去 / 去过）；「去过」可记录到访日期、1–5 星评分与短笔记；「想去」可随时改回未去。
- 收集进度：按 34 个省级行政区展示「已收集 / 总数」（5A 评定只覆盖内地 31 个，港澳台显示暂无），另给全国总进度与已完成省份数；提供省份进度网格与全国总览视图。
- 游戏化成就：首站打卡、累计 N 站、首次走遍某省、走遍全部 31 个有 5A 的省级行政区、集齐某大区（如华东/华北）等徽章；解锁时即时提示，成就墙可回看。
- 浏览与筛选：按省份、状态、关键词（景点名/城市）检索；景点详情可打卡、改状态、编辑日期评分笔记。
- 本地存档与备份：打卡记录、成就解锁状态、数据版本写入 `localStorage`；提供 JSON 导出/导入，换机或清缓存可恢复。
- 数据维护口径：5A 名单以文化和旅游部公开发布的评定名单为准，在数据文件与设置页标注数据版本与来源；后续新增/撤销景区通过更新静态数据完成。
- 门户接入五处同步：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` 与 `CACHE_NAME` 递增、`scripts/build-site.sh`、根 `package.json` 的 `dev:*` / `build:*`、`README.md` 访问地址表。

## Capabilities

### New Capabilities

- `travel-spot-collection`: 定义全国景点收集记录的行为——内置 5A 景区目录与数据版本、景点状态流转与「去过」记录（日期/评分/笔记）、按省份与全国的收集统计、成就解锁规则、浏览筛选与详情编辑、本地持久化与 JSON 备份，以及门户集成与离线可用约束。

### Modified Capabilities

<!-- 无。现有 image-search、personal-diary 能力不涉及景点记录。 -->

## Impact

- 新增目录：`travel-spots-pwa/`（`package.json`、`vite.config.js`、`index.html`、`src/` 源码、`data/` 景区清单、`manifest` 与图标）。
- 修改根文件：`package.json`（新增 `dev:spots` / `build:spots`）、`js/config.js`（新增卡片）、`sw.js`（`SUB_APPS` 加 `travel-spots-pwa`，`CACHE_NAME` 递增；与在途的 `add-animal-match-pwa` 合并顺序以实际当前版本为准）、`scripts/build-site.sh`（新增 `build_app "travel-spots-pwa"`）、`README.md`（访问地址表）。
- 新增静态数据：全国 5A 景区清单（360 条，覆盖内地 31 个省级行政区），含省级行政区、城市、获评年份、数据版本与来源说明。
- 依赖：仅开发依赖 `vite`、`vite-plugin-singlefile`；不新增后端、云存储或第三方网络服务。
- 存储：仅 `localStorage`（记录键 + 成就键 + 数据版本），另提供 JSON 导入导出；无上传。
