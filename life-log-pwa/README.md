# 岁时记（life-log-pwa）

把日记、物品、影音、健康与习惯打卡收进一册的本地优先 PWA。所有数据只保存在当前设备的浏览器中，无账号、无后端、运行期不依赖外部接口。

应用展示品牌为「岁时记」，目录与部署地址仍保留 `life-log-pwa/`，既有的本地数据与书签不受更名影响。

## 功能

- **今天**：展示当天日期（跨本地午夜自动刷新）、五个模块的实时摘要、快捷记录入口（写日记 / 添物品 / 加影音 / 记健康 / 去打卡，移动端铺满网格）和最近记录混合流；空状态提供可直接点击的新建入口，移动端顶部显示岁时记品牌条。
- **日常**：分段切换「日记 / 健康 / 打卡」；每个模块使用统一页头（模块名 + 本地摘要 + 主操作）与带图标的页内标签条。
  - 日记：列表、日历、心情天气、标签检索、图片压缩、每日提醒、JSON/Markdown 备份与设置；无记录时收起筛选控件并给出空状态引导。
  - 健康：指标管理、测量记录、趋势、健康日志、规则汇总、AI 配置与备份。
  - 打卡：习惯增删改、周日期条打卡与补打、连续打卡与完成率、30/90 天热力图（精确天数并按周日对齐周列）、模块内主题切换与通知开关；新存档默认主题为跟随系统（`auto`），旧小日常默认写入的深色存档在岁时记中按跟随系统对齐（显式选择主题后保持），备份统一在「我的」页。
- **收藏**：分段切换「物品 / 影音」；模块页头提供唯一的「添加物品」/「添加影音」主操作。
  - 物品：概览统计、物品清单、层级空间、分类管理、保质期预警、照片压缩、设置与备份重置。
  - 影音：片库筛选、电影/剧集表单、季集进度、详情与年度统计；无记录时收起搜索与筛选。
- **我的**：本地数据总览、备份中心（同屏分段切换「导出备份 / 导入备份」，结果提示固定显示在页头下方）、单份完整备份导出（可选密码本地加密）、自动识别并导入完整备份与旧版日记/收纳/健康/影音/小日常普通或加密打卡备份、数据与隐私说明。

## 数据与兼容

岁时记不另建新库，直接沿用原应用的 IndexedDB 数据库、表结构与偏好键，并继续读写原小日常的 `localStorage` 数据：

| 模块 | 存储 | 说明 |
|------|------|------|
| 日记 | `DiaryDatabase`（IndexedDB） | `entries` / `photos` / `settings` |
| 物品 | `MyThingsDatabase`（IndexedDB） | `items` / `categories` / `locations` |
| 影音 | `VideoLogDatabase`（IndexedDB） | `videos` / `posters` / `settings` |
| 健康 | `HealthLogDatabase`（IndexedDB） | `metricDefs` / `measurements` / `journals` / `digests` / `settings` |
| 打卡 | `habit_tracker_data`（localStorage） | `habits`（含 `history`）/ `theme` / `notifications` |

岁时记直接读写浏览器中已有的本地数据，首次打开即可看到原有记录，无需手工搬库；五个旧独立应用已从门户与构建中下线，下线入口不会删除浏览器里的数据。

## 备份格式

「我的」页的备份中心只提供一个「导出完整备份」入口，生成 `life-log-pwa-backup` v1 JSON，`modules` 下包含五个模块的既有备份结构：

- 日记：`diary` 沿用 `diary-pwa-backup` v1（entries + 图片 data URL），导入按 ID 合并；日记模块设置中仍保留单独的 JSON / Markdown 导出。
- 物品：`things` 为 `{ version, timestamp, items, categories, locations }`，导入校验后单事务整体替换。
- 影音：`video` 沿用 `video-log-pwa-backup` v1（videos + 海报 data URL），导入校验后单事务整体替换。
- 健康：`health` 沿用 `health-log-pwa-backup` v1；导出剔除 AI API Key，导入校验后单事务整体替换。
- 打卡：`habit` 沿用旧小日常的 `{ habits, theme, notifications, version: '1.0' }`，导入校验后整体替换习惯并恢复备份中存在的主题与通知开关。

完整备份可选密码本地加密整份文件（PBKDF2-SHA256 100k + AES-256-GCM，`@noble/ciphers`/`@noble/hashes`，与旧小日常加密外壳结构兼容）。导入会自动识别完整备份（普通或加密）与旧版按模块备份（日记、收纳、健康、影音、打卡普通/加密）；完整备份在确认前先完整校验五个模块，取消、非法文件、密码错误或任一模块校验失败都不会改动现有数据。

## 开发与构建

```bash
# 在仓库根目录
npm --prefix life-log-pwa ci
npm run dev:life                 # http://localhost:5173
npm --prefix life-log-pwa run build
npm --prefix life-log-pwa run lint
npm --prefix life-log-pwa run preview   # 默认 4173
```

技术栈：React 19 + TypeScript + Vite 8 + Dexie 4（`dexie-react-hooks`）+ `lucide-react` + `vite-plugin-pwa` + `@noble/ciphers` / `@noble/hashes`。

构建使用 `base: './'`，由根仓库 `scripts/build-site.sh` 复制到 `_site/life-log-pwa/`；门户 `portal/sw.js` 的 `SUB_APPS` 已放行该路径，由岁时记自身 Service Worker 负责离线缓存。

## 样式隔离

五个模块的样式由各自原 `index.css` 作用域化到 `.module-diary`、`.module-things`、`.module-video`、`.module-health`、`.module-habit`，避免变量和选择器泄漏到外壳或其他模块。`src/styles/app.css` 把岁时记的米纸/表面/墨色/边框/松绿明暗令牌桥接到各模块旧变量，五个模块共享统一的表面、字体、圆角、页头、页内标签条与弹层；模块强调色只用作品牌强调（日记陶土橙、健康松绿、打卡青绿、物品湖蓝、影音藕紫）。打卡与物品模块的深色/浅色/跟随系统偏好只作用于各自模块根 `data-theme`，并使用岁时记的明暗表面而非纯黑；打卡模块根不覆盖 `--ll-surface`，与其余模块使用同一岁时记表面令牌。其余三个模块跟随系统明暗。`scripts/scope-css.mjs` 保留作用域转换逻辑，便于后续维护；生成后的模块样式直接提交在 `src/modules/<module>/index.css`。

## 已下线应用

图像工坊（`image-hub-pwa`）与已并入岁时记的五个旧独立应用——一页日记（`diary-pwa`）、收纳簿（`my-things-pwa`）、光影簿（`video-log-pwa`）、健康簿（`health-log-pwa`）、小日常（`habit-tracker-pwa`）——均已从门户、构建与文档中移除并退役相关 OpenSpec 能力；源码可通过 Git 历史找回。

## 返回应用中心

作为 pwa-suite 子应用部署在门户子目录时，顶部显示统一的小程序式胶囊栏与右侧「返回应用中心」胶囊（`src/lib/portal-return.ts`），应用壳整体位于胶囊栏下方；浏览器/Android 系统返回或点击胶囊一次回到门户首页，直接打开时替换到 `../`。本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。内部 hash 模块导航继续正常工作，浏览器后退不再逐条回放 hash 历史而是一次返回门户；缓存由 vite-plugin-pwa 自动更新。
