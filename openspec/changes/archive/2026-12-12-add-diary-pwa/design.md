# Design

## Context

See proposal.md - Why. 现有三个子应用各自独立安装依赖，根目录无 workspaces；`my-things-pwa` 已用 React 19 + TS + Vite 8 + Dexie + `vite-plugin-pwa`，`habit-tracker-pwa` 提供通知与本地备份的参考实现。全仓没有测试套件，验证以构建通过 + 浏览器手工操作为准（见根 AGENTS.md）。门户通过 `js/config.js` 出卡片，门户 `sw.js` 用 `SUB_APPS` 排除子应用路径。

## Goals / Non-Goals

**Goals:**

- 新增 `diary-pwa/`，技术栈与 `my-things-pwa` 对齐，复用其 ESLint/TS/Vite 约定。
- 数据模型与导出格式稳定，后续可扩展字段而不破坏旧备份。
- 图片与正文分离存储，列表页不因大图变慢。
- 门户集成一次改全：卡片、SW 排除、构建脚本、根脚本、README。

**Non-Goals:**

- 不做账号、云同步、多端实时同步。
- 不做富文本编辑器与 Markdown 实时预览（第一版为纯文本正文）。
- 不做跨设备提醒推送；提醒只在应用运行/安装后被打开时触发。
- 不修改现有三个子应用的业务逻辑。

## Decisions

### 1. 脚手架与部署形态

直接以 `my-things-pwa` 的 `package.json`、`tsconfig`、`vite.config.ts`、ESLint 配置为模板复制到 `diary-pwa/`，保持 `base: './'` 与 `tsc -b && vite build`。PWA 使用 `vite-plugin-pwa` 的 `registerType: 'autoUpdate'`，manifest 名称「小日记」，图标使用单文件 `icon.svg`。

- 备选：沿用 `habit-tracker-pwa` 的原生 JS + `vite-plugin-singlefile`。放弃原因：日记需要列表/搜索/日历/表单等交互，React + TS 的类型检查与组件拆分收益更大，且与两个 React 子应用一致。
- 备选：改绝对路径 `base: '/'`。放弃原因：GitHub Pages 子目录部署会 404，且与现有应用约定冲突。

### 2. 数据模型（Dexie）

数据库名 `DiaryDatabase`，版本 1：

- `entries`: `id`（uuid 字符串主键）、`date`（`YYYY-MM-DD`）、`content`、`mood?`、`weather?`、`tags: string[]`、`createdAt`、`updatedAt`。索引：`id, date, *tags, updatedAt`。
- `photos`: `id`、`entryId`、`blob`（压缩后的 Blob）、`createdAt`。索引：`id, entryId`。
- `settings`: `key`（主键）、`value`，用于提醒开关、提醒时间等本机设置。

列表查询只读 `entries`，详情页再按 `entryId` 读 `photos`，避免列表加载大图。删除条目时在同一 Dexie 事务中删除其 `photos`。标签用 multiEntry 索引支持按标签过滤；关键词检索量小（个人日记），用 `entries.filter` 对正文与标签做 `includes` 即可，不引入全文索引。

- 备选：图片以 base64 直接存 `entries.photo`（`my-things-pwa` 的做法）。放弃原因：列表加载会连带解码大字符串。
- 备选：IndexedDB 全文检索库。放弃原因：增加依赖与迁移成本，个人数据量不需要。

### 3. 图片压缩

`src/lib/compressImage.ts`：读取 `File` → `createImageBitmap` → canvas 等比缩放到最长边 1600px → `canvas.toBlob('image/jpeg', 0.75)`。失败（超大图/解码失败）时提示并跳过该图，不阻塞条目保存。展示用 `URL.createObjectURL(blob)`，组件卸载时 `revokeObjectURL`。

- 备选：原图直存。放弃原因：IndexedDB 配额有限，手机照片动辄数 MB。

### 4. 检索与日历

检索在客户端完成：关键词对 `content` 与 `tags` 做不区分大小写匹配；标签用索引筛选；日期范围用 `date` 索引 `between`。日历为自绘月视图（不引入日期库），有日记的日期打点，点击跳转到该日列表。

### 5. 备份格式

JSON 导出：`{ format: 'diary-pwa-backup', version: 1, exportedAt, entries: [...], photos: [{ id, entryId, dataUrl }] }`。Markdown 导出：每个条目一个 `## YYYY-MM-DD` 标题，正文原样，标签与心情/天气写在条目头部。导入只接受 `format === 'diary-pwa-backup'` 的 JSON，先完整校验，再在一个事务里按 `id` 合并（同 id 覆盖），校验失败时不做任何写入并提示。

- 备选：导入即清空后恢复。放弃原因：误操作会丢数据；合并更安全。
- 备选：加密备份（`habit-tracker-pwa` 的 AES-GCM 方案）。第一版不引入密码流程，留作后续迭代；导出文件由用户自行保管。

### 6. 提醒

设置项存 `settings` 表（`reminderEnabled`、`reminderTime`）。应用启动时与运行期间每分钟检查一次：到达设定时间且当天未提醒过，则通过 `Notification` 显示提醒，并在 `settings` 记录当天已提醒日期。`Notification.requestPermission()` 只在用户主动开启时调用；拒绝后关闭开关并提示。

- 限制：纯前端无法在应用完全关闭时定时唤醒，提醒依赖应用被打开或安装后驻留；在 UI 中明确说明。备选 Notification Triggers API 兼容性不足，不采用。

### 7. 门户集成

按根 AGENTS.md 的「增删子应用要同步改的地方」逐项修改：

1. `js/config.js` 的 `APPS` 增加日记卡片（`url: './diary-pwa/'`）。
2. `sw.js` 的 `SUB_APPS` 增加 `'diary-pwa'`，并把 `CACHE_NAME` 从 `pwa-hub-v2` 升到 `pwa-hub-v3`。
3. `scripts/build-site.sh` 增加 `build_app "diary-pwa"`。
4. 根 `package.json` 增加 `dev:diary` / `build:diary`。
5. `README.md` 访问地址表增加一行。

## Risks / Trade-offs

- [IndexedDB 配额与图片膨胀] → 压缩到 1600px/JPEG 0.75；导出 JSON 时图片转 base64；后续可加单条图片数量上限提示。
- [浏览器清除站点数据导致日记丢失] → 提供显眼的导出入口与提醒；不做自动云备份。
- [通知无法在应用关闭时触发] → 在提醒设置处写明限制，避免用户误以为会后台推送。
- [门户 SW 缓存旧版] → 修改门户资源时递增 `CACHE_NAME`；日记子应用由自身 SW 管理，门户 SW 通过 `SUB_APPS` 放行。
- [无自动化测试] → 以 `npm --prefix diary-pwa run build`（含 `tsc -b`）为硬性验收，配合浏览器手工走查新增/编辑/删除/搜索/导出/导入/提醒。

## Migration Plan

- 全新子应用，无历史数据迁移。
- 先完成 `diary-pwa` 自身构建与手工验证，再改门户五处配置，最后跑一次 `bash scripts/build-site.sh` 验证 `_site/diary-pwa/` 产物（Windows 下用 Git Bash）。
- 回滚：删除 `diary-pwa/` 并还原上述五个门户文件即可；不影响既有应用数据。
