# Design

## 总体方案

生活簿与五个旧应用同源部署，数据层完全共用：四个 Dexie IndexedDB 数据库（`DiaryDatabase`、`MyThingsDatabase`、`VideoLogDatabase`、`HealthLogDatabase`）与打卡 `localStorage` 键 `habit_tracker_data` 都不带应用路径前缀，删除旧应用的源码与构建产物不会触及这些数据。因此退役旧应用只需做“入口与构建清理”，不需要数据迁移或浏览器存储清理脚本。

## 门户与构建清理

- `portal/js/config.js`：`APPS` 只保留 `life-log`、`animal-match`、`travel-spots`、`space-odyssey`、`three-body` 五项；生活簿描述补上「打卡」。
- `portal/sw.js`：`SUB_APPS` 与 `PRECACHE` 移除五个旧应用及其图标；`CACHE_NAME` 递增，使旧门户缓存与新清单一起更新。
- `portal/index.html` 与 `portal/manifest.json`：描述改为覆盖当前仍在门户的应用，不再写出已下线的「小日常」「收纳簿」。
- `scripts/build-site.sh` 与根 `package.json`：移除五个旧应用的 `build_app` 调用与 `dev:*` / `build:*` 脚本。
- 图标：删除 `portal/icons/apps/` 下 `habit-tracker.svg`、`my-things.svg`、`diary.svg`、`video-log.svg`、`health-log.svg`。

## 生活簿文案与兼容

- `life-log-pwa/src/components/MePage.tsx` 的导入说明改为描述“旧版备份类型”，不暗示旧应用仍在门户；数据与隐私说明改为说明旧应用下线后同一份本地数据仍由生活簿直接读取。
- 备份格式标识（`diary-pwa-backup`、`health-log-pwa-backup`、`video-log-pwa-backup`、小日常加密包字段）与数据库名保持不变，确保历史备份与既有浏览器数据继续可用。
- 模块内导出文件名、旧品牌称谓的统一更名留给生活簿更名变更，不在本次改动中扩散。

## 旧 Service Worker 与旧链接

- 用户设备上旧应用此前注册的 Service Worker 仍可能拦截旧路径并返回旧缓存壳；本次不发布旧路径跳转页，也不写入清理脚本。生活簿自身的 `vite-plugin-pwa` 缓存与门户缓存互不干扰。
- 门户不再预缓存旧应用图标；旧图标路径不再被门户请求。

## 规格处理

- 六个旧能力规格全部需求以 `REMOVED Requirements` 退役，归档时从 `openspec/specs/` 移除对应目录。
- `life-log-app` 修改「保留原数据库并与旧应用并行共存」为「保留原数据库并兼容旧数据」，修改「离线优先与门户集成」，并将「打卡模块承载小日常」重命名为「打卡模块承载习惯打卡」且移除与旧应用双向并行的场景。
- `app-center-portal` 修改「门户离线可用与缓存更新」，放行示例路径改为仍在维护的 `life-log-pwa`。

## 风险

- 已安装的旧应用主屏幕图标点击后可能显示旧缓存或 404；这是本次明确接受的取舍，Git 历史可恢复源码。
- 删除目录后需确认剩余五个子应用的 `portal-return` 副本与构建脚本完整，门户清单、图标文件与 `PRECACHE` 一致。
