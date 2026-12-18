# 生活簿（life-log-pwa）

把日记、物品、影音与健康收进一册的本地优先 PWA。所有数据只保存在当前设备的浏览器中，无账号、无后端、运行期不依赖外部接口。

## 功能

- **今天**：展示当天日期、四个模块的实时摘要、快捷记录入口（写日记 / 添物品 / 加影音 / 记健康）和最近记录混合流。
- **日常**：分段切换「日记 / 健康」。
  - 日记：沿用一页日记的列表、日历、心情天气、标签检索、图片压缩、每日提醒、JSON/Markdown 备份与设置。
  - 健康：沿用健康簿的指标管理、测量记录、趋势、健康日志、规则汇总、AI 配置与备份。
- **收藏**：分段切换「物品 / 影音」。
  - 物品：沿用收纳簿的概览统计、物品清单、层级空间、分类管理、保质期预警、照片压缩、设置与备份重置。
  - 影音：沿用光影簿的片库筛选、电影/剧集表单、季集进度、详情与年度统计。
- **我的**：本地数据总览、按模块导出备份、自动识别并导入旧版日记/收纳/健康备份与光影簿备份、数据与隐私说明。

## 数据与并行兼容

生活簿不另建新库，直接沿用四个旧应用的 IndexedDB 数据库、表结构与 `localStorage` 偏好键：

| 模块 | 数据库 | 说明 |
|------|--------|------|
| 日记 | `DiaryDatabase` | `entries` / `photos` / `settings` |
| 物品 | `MyThingsDatabase` | `items` / `categories` / `locations` |
| 影音 | `VideoLogDatabase` | `videos` / `posters` / `settings` |
| 健康 | `HealthLogDatabase` | `metricDefs` / `measurements` / `journals` / `digests` / `settings` |

同源部署下，生活簿与旧应用读写同一份本地数据，首次打开即可看到已有记录，无需手工搬库。旧应用在并行验证期继续保留在门户；之后从门户与构建中移除旧入口不会删除浏览器里的数据库。

## 备份格式

- 日记：沿用 `diary-pwa-backup` v1，导出 JSON 与 Markdown；导入按 ID 合并。
- 收纳：`{ version, timestamp, items, categories, locations }`，导入校验后单事务整体替换。
- 健康：沿用 `health-log-pwa-backup` v1；导出剔除 AI API Key，导入校验后单事务整体替换。
- 影音：`video-log-pwa-backup` v1（`videos` + 海报 data URL），导入校验后单事务整体替换。

## 开发与构建

```bash
# 在仓库根目录
npm --prefix life-log-pwa ci
npm run dev:life                 # http://localhost:5173
npm --prefix life-log-pwa run build
npm --prefix life-log-pwa run lint
npm --prefix life-log-pwa run preview   # 默认 4173
```

技术栈：React 19 + TypeScript + Vite 8 + Dexie 4（`dexie-react-hooks`）+ `lucide-react` + `vite-plugin-pwa`。

构建使用 `base: './'`，由根仓库 `scripts/build-site.sh` 复制到 `_site/life-log-pwa/`；门户 `portal/sw.js` 的 `SUB_APPS` 已放行该路径，由生活簿自身 Service Worker 负责离线缓存。

## 样式隔离

四个模块的样式由各自原 `index.css` 作用域化到 `.module-diary`、`.module-things`、`.module-video`、`.module-health`，避免变量和选择器泄漏到外壳或其他模块。`scripts/scope-css.mjs` 保留作用域转换逻辑，便于后续维护；生成后的模块样式直接提交在 `src/modules/<module>/index.css`。

## 已下线应用

图像工坊（`image-hub-pwa`）已从门户、构建与文档中移除并退役相关 OpenSpec 能力；源码可通过 Git 历史找回。
