# Proposal

## Why

用户在连续使用后确认：图像工坊（`image-hub-pwa`）价值有限，可以直接下线；同时收纳簿、一页日记、光影簿、健康簿四个应用技术栈一致、能力高度重叠，分散维护造成入口过多、体验割裂与重复投入。

本次变更先完成第一批：删除图像工坊，新增统一应用「生活簿」（`life-log-pwa`），用一个外壳承载已有的日记、收纳、影音、健康四个模块，旧应用并行保留直到迁移验证完成。阅读簿与心愿单按已讨论方案放到后续批次，不在本次强塞进第一批。

## What Changes

- **移除图像工坊**：删除 `image-hub-pwa/` 目录、门户卡片与图标、构建与开发脚本、门户 Service Worker 放行与预缓存条目、文档说明，并退役 7 个图像工坊相关能力规格；Git 历史保留源码，不做旧路径跳转页。
- **新增生活簿外壳**：新建 `life-log-pwa/`，提供统一应用壳、hash 路由与响应式导航。移动端底部入口为「今天 / 日常 / 收藏 / 我的」，桌面端为左侧导航并居中内容；不出现横向溢出。
- **今天首页**：展示当天日期、四个模块的本地摘要、快捷记录入口与最近记录流；无数据时给出可行动的入口。
- **日常分组**：在「日常」页切换「日记 / 健康」，复用原模块的日历、标签检索、图片、提醒、指标趋势、健康日志、汇总与设置能力。
- **收藏分组**：在「收藏」页切换「物品 / 影音」，复用原模块的概览、清单、空间、分类、保质期预警、片库筛选、追剧进度与年度统计能力。
- **旧数据直接可用与并行共存**：继续使用原 IndexedDB 库名与表结构（`DiaryDatabase`、`MyThingsDatabase`、`VideoLogDatabase`、`HealthLogDatabase`）及原 `localStorage` 键，不搬库、不双写；同源下旧应用与生活簿共享同一份数据，四个旧应用在门户继续可用。
- **统一“我的”与备份中心**：集中展示各模块记录数量；支持按模块导出备份、导入旧版日记/健康/收纳备份以及光影簿新备份；导入前先完整校验并确认，非法文件不触碰现有数据；不导出 AI API Key。
- **离线与门户集成**：生活簿使用 `vite-plugin-pwa` 并在 `base: './'` 下生成离线外壳；门户加入生活簿卡片、图标与 `SUB_APPS` 放行，移除图像工坊条目并递增门户缓存版本。

## Capabilities

### New Capabilities

- `life-log-app`: 生活簿统一外壳、今天首页、日常/收藏分组、模块样式隔离、旧应用并行数据兼容、备份中心、离线与门户集成契约。

### Modified Capabilities

- 无。四个旧应用与各自主规格保持不变，继续按原路径独立可用；本次不改变其行为。

### Retired Capabilities

- `image-hub-ai-generation`
- `image-hub-app-shell`
- `image-hub-creator-space`
- `image-hub-gallery`
- `image-hub-meme-maker`
- `image-hub-studio`
- `image-search`

## Impact

- 新增：`life-log-pwa/`（React 19 + TypeScript + Vite 8 + Dexie 4 + `vite-plugin-pwa`）、`portal/icons/apps/life-log.svg`。
- 删除：`image-hub-pwa/`、`portal/icons/apps/image-hub.svg` 及图像工坊 7 份主规格。
- 修改：`portal/js/config.js`、`portal/sw.js`、`scripts/build-site.sh`、根 `package.json`、`README.md`、`AGENTS.md`、`DEVELOPMENT.md`。
- 不在本批次：删除四个旧应用（待生活簿验证后另行处理）、并入小日常/山河集章、阅读簿与心愿单。
- 数据：不改变既有数据库名、表结构与旧备份格式；生活簿读取同一份本地数据，不执行破坏性迁移。
