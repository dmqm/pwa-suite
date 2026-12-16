# Design

## Context

- 目标仓库是 `pwa-suite`：一个「静态门户 + 多个独立 Vite 子应用」的假 monorepo，无 workspace、无测试套件，验证方式为构建通过 + 浏览器手测。
- 现有子应用两种技术形态：`habit-tracker-pwa` 是原生 JS + Vite + `vite-plugin-singlefile`（单 HTML 产物、自带 `closeBundle` 生成 `sw-precache.js`）；`my-things-pwa` / `image-hub-pwa` 是 React + TS + Vite。
- 门户接入点已确认：根 `package.json` 的 `dev:*`/`build:*`、`js/config.js` 的 `APPS`、`sw.js` 的 `SUB_APPS`（当前 `CACHE_NAME = 'pwa-hub-v3'`）、`scripts/build-site.sh` 的 `build_app`、`README.md` 访问地址表。
- 在途变更 `add-animal-match-pwa` 也计划新增子应用并把 `CACHE_NAME` 提升到 v4；两个变更的合并顺序未定。
- 约束沿用仓库规则：全部简体中文、`base: './'`（GitHub Pages 子目录部署的承重配置）、UTF-8 无 BOM、子应用各自 `npm ci`。

## Goals / Non-Goals

**Goals:**

- 一个可离线运行、构建为单 HTML 的原生子应用，功能覆盖 proposal 与 spec 定义的行为。
- 5A 目录数据与展示逻辑分离，目录可独立更新而不改游戏逻辑。
- 打卡记录以稳定 ID 关联景点，目录更新后旧记录不丢。
- 成就判定为纯函数，可重复计算且解锁后不回退。
- 门户接入五处同步，构建与部署路径与现有子应用一致。

**Non-Goals:**

- 不做真实地图/坐标打点，省份进度用网格呈现（避免为 360 条景点采集与校验经纬度）。
- 不做账号、云同步、后端接口，不做社交分享。
- 不做照片附件与地理定位（保持单文件体积与实现简单）。
- 不改动既有子应用或 `openspec/specs/` 下已有能力。

## Decisions

### 技术栈：原生 JS + Vite + `vite-plugin-singlefile`

与 `habit-tracker-pwa` 对齐，构建产物为单个 `index.html`，`base: './'`。备选 React + TS：依赖与构建成本更高，本应用只有列表/筛选/详情/统计四类视图，原生 JS 足够；备选零构建：需要手写 SW 预缓存清单，且 360 条数据与界面难以维护，故不采用。

### 目录数据：静态模块 + 稳定 ID + 数据版本

`src/data/spots.js` 导出 `{ dataVersion, source, spots: [...] }`，每条含 `id`、`name`、`province`（省级行政区 code 与名称）、`city`、`year`。ID 采用「省份代码 + 三位序号」（如 `BJ-001`），作为记录关联键：重命名不改 ID，撤销的景区保留旧记录但不再参与统计。`dataVersion` 形如 `2025-12`，设置页展示版本与来源说明。

- 备选：运行时 `fetch` 外部 JSON —— 违反离线可用，排除。
- 备选：以名称作主键 —— 改名/重名会丢记录，排除。

数据来源以文化和旅游部公开发布的 5A 评定名单为准，按省级行政区整理；实现阶段需逐省校对数量并把来源写进数据文件头部注释。

### 省级行政区与大区模型

34 个省级行政区（23 省、5 自治区、4 直辖市、2 特别行政区）各带稳定 code；5A 评定只覆盖内地 31 个，港澳台保留条目但不含景点。另定义 7 个大区映射（华北、东北、华东、中南、西南、西北、港澳台），供「集齐大区」成就与统计分组使用。大区映射为静态表，与目录数据同文件维护。

### 存储：单个 `localStorage` 键

`travelSpots.state.v1` 存 `{ schemaVersion, records: { [spotId]: { status, visitDate, rating, note } }, achievements: { [achievementId]: unlockedAt }, dataVersion }`。写入做防抖；解析失败时清空为默认状态并提示。备选 IndexedDB：本数据量（≤360 条 × 200 字笔记）远低于 localStorage 上限，IndexedDB 属过度设计。

### 成就：纯函数推导 + 解锁并集

成就判定函数输入「当前目录 + 记录」，输出本轮满足的成就集合；持久化时取「已存解锁集合 ∪ 本轮满足集合」，从而满足「解锁后不回退」。首次新增的 ID 触发一次即时提示。成就定义与阈值集中在一张静态表，新增成就只需加表项。

### 视图与交互：单页三视图

- 目录视图：省份筛选 + 状态筛选 + 关键词搜索，列表按省份分组。
- 进度视图：全国总览数字、省份进度网格、成就墙。
- 详情视图：景点信息、状态切换、日期/评分/笔记编辑。
  用应用内视图状态切换（不引入路由库），返回时保留筛选条件（内存态）。

### 备份格式与导入

导出 JSON：`{ app: "travel-spots", schemaVersion, dataVersion, exportedAt, records, achievements }`。导入先做结构校验（顶层字段与 records 值形状），再弹确认；确认后整体覆盖记录与成就。非法文件拒绝且不改动现有状态。

### 门户接入

- `js/config.js` 新增卡片（`url: './travel-spots-pwa/'`）。
- `sw.js` 的 `SUB_APPS` 增加 `travel-spots-pwa`，`CACHE_NAME` 递增（实施时以仓库实际当前版本为准，避免与 `add-animal-match-pwa` 冲突）。
- `scripts/build-site.sh` 增加 `build_app "travel-spots-pwa"`。
- 根 `package.json` 增加 `dev:spots` / `build:spots`。
- `README.md` 增加访问地址。
- 子应用自带 SW（沿用 habit 的 `closeBundle` 生成 `sw-precache.js` 模式），并在构建时把注册语句改为相对 URL。

## Risks / Trade-offs

- [5A 名单准确性与时效性] 官方名单分散于多次公告，人工整理易漏 → 实现阶段逐省核对并在数据文件标注来源；以数据版本号隔离更新影响，后续新增景区只改数据文件。
- [单文件体积] 360 条目录内联进 HTML → 预估增加约 30–60 KB，总量仍远低于常规阈值；构建后检查产物体积，必要时对数据做字段压缩（短键名）。
- [与在途变更的 SW 版本冲突] `add-animal-match-pwa` 也计划升 `CACHE_NAME` → 实施时读取当前值再递增，验收清单包含「门户缓存版本已递增」。
- [成就判定与目录变更] 景区被撤销后成就可能因目录缩小而「应锁未锁」→ 采用解锁并集，不回收已解锁；统计以当前目录为准，旧记录仅展示不计分。
- [localStorage 清缓存丢数据] → 提供 JSON 导出/导入，设置页提示定期备份。

## Migration Plan

纯新增，无既有数据迁移：

1. 新建 `travel-spots-pwa/` 并本地构建、浏览器手测。
2. 同步门户五处接入，递增门户 `CACHE_NAME`。
3. 构建根站点（`bash scripts/build-site.sh` 或逐子应用构建）确认产物路径正确。
4. 回滚：移除子应用目录并还原五处门户改动即可，不影响其他子应用。

## Open Questions

- 无（地图可视化与照片附件已明确列为 Non-Goals；数据版本的具体日期在实现时以整理当日为准）。
