# 一页日记（diary-pwa）

本地优先的个人日记 PWA：按日期写日记，记录心情与天气，加标签检索，附图片，导出/导入备份，可选每日提醒。**所有数据只保存在本机浏览器，没有账号，也不向任何服务器上传内容或图片。**

技术栈与 `my-things-pwa` 一致：React 19 + TypeScript + Vite + Dexie（IndexedDB）+ `vite-plugin-pwa`（`registerType: 'autoUpdate'`）。

## 功能

- **写作**：按日期创建、编辑、删除日记；同一天可以有多篇，列表按日期与时间倒序。
- **浏览**：自绘月历视图，有日记的日期打点，点击进入当天列表。
- **标记**：每条日记可选心情（开心/平静/兴奋/疲惫/难过/生气）与天气（晴/多云/阴/雨/雪/风）。
- **标签与检索**：自定义标签；按关键词（正文与标签，不区分大小写）、标签、日期范围组合筛选，无结果显示空状态。
- **图片**：每条日记可附图片，写入 IndexedDB 前在本机用 canvas 压缩到最长边 1600px、JPEG 0.75；查看时用 object URL，卸载即释放。
- **备份**：导出 JSON（`format: 'diary-pwa-backup'`、`version: 1`，图片转 dataUrl）与 Markdown；导入 JSON 先完整校验，再单事务按 `id` 合并（同 id 覆盖）。
- **提醒**：可选每日提醒，需要通知权限；拒绝权限时提醒保持关闭，其余功能不受影响。

## 开发与构建

在仓库根目录执行：

```bash
# 安装依赖（各子应用独立安装，根目录没有 node_modules）
npm --prefix diary-pwa install

# 本地开发（默认 http://localhost:5173）
npm run dev:diary

# 代码检查
npm --prefix diary-pwa run lint

# 生产构建（含 tsc -b 类型检查，产物在 diary-pwa/dist/）
npm --prefix diary-pwa run build

# 预览构建产物
npm --prefix diary-pwa run preview
```

构建时生成 `manifest.webmanifest` 与 `sw.js`。`vite.config.ts` 使用 `base: './'`，以适配 GitHub Pages 的 `/pwa-suite/diary-pwa/` 子目录部署。

## 数据存储

- IndexedDB 数据库 `DiaryDatabase`，三张表：
  - `entries`：`id, date, *tags, updatedAt`（正文、心情、天气、标签、创建/更新时间）
  - `photos`：`id, entryId`（压缩后的图片 Blob）
  - `settings`：`key`（提醒开关、提醒时间、当天已提醒日期）
- 删除日记时在同一 Dexie 事务里级联删除它的图片，不留孤立记录。
- 列表只读 `entries`，详情才按 `entryId` 读图片，避免大图拖慢列表。
- 图片压缩与显示全程在本机完成，不产生网络请求。
- **没有云同步**：清除站点数据、换浏览器或换设备都会丢失数据，请定期在「设置 → 数据备份」导出 JSON。

## 每日提醒的限制

纯前端应用无法在应用完全关闭时定时唤醒。提醒只会在「一页日记」被打开（浏览器标签页或安装到桌面后打开）时检查一次，并在运行期间每分钟检查；到达设定时间且当天未提醒过时弹出通知，同时记录当天已提醒，避免重复。设置页已写明这一点。

## 手工走查记录

2026-12-12 对生产构建（`diary-pwa/dist`）用 Playwright 逐项走查，全部通过：

| 项目 | 结果 |
| --- | --- |
| 新建 → 刷新 → 编辑 → 删除，列表同步 | 通过 |
| 同日多篇按时间倒序、列表展示心情/天气 | 通过 |
| 跨月条目在日历打点，点击日期定位当天列表 | 通过 |
| 标签过滤、关键词 + 标签 + 日期范围组合、空状态与清除筛选 | 通过 |
| 图片：9.3MB 原图 → 853KB JPEG（最长边 1600px），刷新后可查看，全程无外部请求 | 通过 |
| JSON 导出（条目数一致、图片 dataUrl）；Markdown 导出（日期/标记/标签/正文） | 通过 |
| JSON 导入：非法文件被拒绝且不改动数据；合法备份按 id 合并（覆盖同 id、新增条目） | 通过 |
| 提醒：授权后到点通知一次并记录当天，刷新不重复；拒绝权限后开关关闭、日记功能正常 | 通过 |
| 删除含图条目后该 `entryId` 的 photos 记录为 0 | 通过 |
| 断网后重新打开，应用外壳与已存数据仍可加载 | 通过 |

说明：headless 浏览器的 Notifications 权限恒为 denied，提醒的「授权成功」路径改用本机 Edge headless（`channel=msedge`）验证，「拒绝」路径用默认 denied 行为验证；通知本身用 `ServiceWorkerRegistration.showNotification` 打桩计数。

## 返回应用中心

作为 pwa-suite 子应用部署在门户子目录时，顶部显示统一的小程序式胶囊栏与右侧「返回应用中心」胶囊（`src/lib/portal-return.ts`），应用骨架整体位于胶囊栏下方；浏览器/Android 系统返回或点击胶囊一次回到门户首页，直接打开时替换到 `../`。本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。
