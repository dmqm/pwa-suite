# Proposal

## Why

用户确认山河集章（`travel-spots-pwa`）不合入生活簿；小日常（`habit-tracker-pwa`）作为习惯打卡应用，与生活簿的日记、健康同属日常记录，分散在门户两个入口里造成重复的外壳与备份流程。本批次把「打卡」合入生活簿，成为第五个模块，让日常记录在「日常」分组一次进齐。

## What Changes

- **新增打卡模块**：在 `life-log-pwa/src/modules/habit/` 新建 React + TypeScript 打卡模块，复用旧小日常 `localStorage` 键 `habit_tracker_data` 的数据结构与统计规则，保留习惯增删改、周日期条打卡与补打、连续打卡、30/90 天热力图、模块内主题切换与通知开关。
- **日常分组扩展**：`#/daily` 的胶囊分段从「日记 / 健康」扩展为「日记 / 健康 / 打卡」，新增路由 `#/daily/habit`；打卡模块内二级视图用胶囊导航切换「打卡 / 统计 / 偏好」，不保留旧应用的底部 Tab 栏、启动加载圈与独立安装入口。
- **今天页聚合五个模块**：新增打卡摘要卡（今日已打卡数/应打卡数、习惯数与完成率），快捷入口增加「去打卡」，最近记录混合流纳入打卡记录。
- **我的页备份中心扩展**：新增打卡数据总览、打卡 JSON 导出（可选密码本地加密，与旧小日常加密包格式兼容）与导入自动识别（普通小日常备份与加密包，加密包提示输入密码本地解密）。
- **数据并行兼容**：不新建 IndexedDB，不改 `habit_tracker_data` 键名与字段结构；旧 `habit-tracker-pwa` 继续保留在门户，与生活簿读写同一份 `localStorage`，互相同步；首次进入打卡模块且无存档时按旧行为写入 3 条示例习惯，今天页只读不写入示例数据。
- **样式隔离**：打卡模块 CSS 作用域到 `.module-habit`，模块主题（深色/浅色/跟随系统）只作用于模块根 `data-theme`，弹层层级高于生活簿底部导航。

## Out of Scope

- 不合入山河集章（`travel-spots-pwa`），不改动其门户卡片、数据与规格。
- 不删除、不改名旧 `habit-tracker-pwa/` 目录与门户入口（与四个已并入旧应用一样，等验证稳定后另行处理）。
- 不把打卡数据迁移到 IndexedDB，不新增定时/周期通知，不改动生活簿四项主导航结构。

## Capabilities

### New Capabilities

无（新增能力归入既有 `life-log-app`）。

### Modified Capabilities

- `life-log-app`：生活簿从四模块扩展为五模块（新增打卡承载小日常），更新今天页、日常分组、数据兼容、我的页备份中心、样式隔离与离线场景。

## Impact

- 代码：`life-log-pwa/src/modules/habit/**`（新增）、`life-log-pwa/src/lib/route.ts`、`life-log-pwa/src/lib/snapshot.ts`、`life-log-pwa/src/components/GroupPages.tsx`、`life-log-pwa/src/components/TodayPage.tsx`、`life-log-pwa/src/components/MePage.tsx`、`life-log-pwa/src/App.tsx`、`life-log-pwa/src/styles/app.css`、`life-log-pwa/scripts/scope-css.mjs`、`life-log-pwa/package.json` 与 `package-lock.json`（新增 `@noble/ciphers`、`@noble/hashes`，用于兼容旧小日常本地加密备份）。
- 文档：`life-log-pwa/README.md`、根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md`。
- 数据：继续使用 `habit_tracker_data`；旧 `habit-tracker-pwa` 不改动、不删除。
- 门户与构建：门户卡片、`portal/sw.js`、`scripts/build-site.sh`、根 `package.json` 均无需改动（生活簿与小日常入口都保留）。
