# Proposal

## Why

生活簿（`life-log-pwa`）已经完整承载日记、物品、影音、健康与打卡五个模块，并直接沿用原有 IndexedDB 数据库与 `habit_tracker_data` 存档，经过合入与界面打磨后已可日常使用。原先为了并行验证而保留的五个旧应用（`habit-tracker-pwa`、`my-things-pwa`、`diary-pwa`、`video-log-pwa`、`health-log-pwa`）与生活簿功能重复，继续留在门户和构建中只会造成入口冗余、重复维护与缓存/预缓存负担，因此本变更把它们正式退役。

## What Changes

- **移除五个旧应用**：删除 `habit-tracker-pwa/`、`my-things-pwa/`、`diary-pwa/`、`video-log-pwa/`、`health-log-pwa/` 目录及对应的门户图标；源码保留在 Git 历史中，不保留旧路径页面。
- **门户与构建同步清理**：从 `portal/js/config.js`、`portal/sw.js`（`SUB_APPS`、`PRECACHE` 并递增 `CACHE_NAME`）、`scripts/build-site.sh`、根 `package.json` 的 `dev:*` / `build:*` 中移除五个旧应用；门户描述文案不再列举已下线应用。
- **文档与文案同步**：更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md`、`life-log-pwa/README.md`，并修改生活簿「我的」页数据与隐私说明中“旧应用仍保留在门户”的过时表述。
- **规格收尾**：退役 `personal-diary`、`personal-habit-tracker`、`personal-health-digest`、`personal-health-records`、`personal-things-inventory`、`personal-video-log` 六个旧能力；把 `life-log-app` 中“与旧应用并行共存”的需求改为“保留原数据库并兼容旧数据”，并移除门户必须继续提供小日常入口的要求；更新 `app-center-portal` 中子应用放行示例路径。
- **数据不受影响**：不改变任何数据库名、表结构、`localStorage` 键与备份格式；旧入口下线不会删除浏览器里已有的本地数据，生活簿继续直接读取并支持导入旧版备份。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `life-log-app`：旧应用退役后，明确生活簿独立承载五个模块、继续兼容旧数据与旧版备份，门户不再保留旧入口。
- `app-center-portal`：子应用缓存放行示例改为仍在维护的应用路径。

### Retired Capabilities

- `personal-diary`
- `personal-habit-tracker`
- `personal-health-digest`
- `personal-health-records`
- `personal-things-inventory`
- `personal-video-log`

## Impact

- 删除：五个旧应用目录、`portal/icons/apps/` 下对应 5 个 SVG。
- 修改：`portal/js/config.js`、`portal/sw.js`、`portal/index.html`、`portal/manifest.json`、`scripts/build-site.sh`、根 `package.json`、`README.md`、`AGENTS.md`、`DEVELOPMENT.md`、`life-log-pwa/README.md`、`life-log-pwa/src/components/MePage.tsx`、`openspec/specs/**`。
- 数据：不迁移、不清空；已安装的旧应用主屏幕图标与旧书签在部署后不再提供页面（可能命中旧 Service Worker 缓存），用户改从门户进入生活簿即可看到同一份本地数据。
- 不在本次范围：生活簿自身更名与品牌调整（另立变更处理）。
