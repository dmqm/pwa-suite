# Tasks

## 1. 规格

- [x] 1.1 新建 OpenSpec 变更 `refine-portal-app-drawer-tiles`，写入提案、设计与规格增量，并通过 `openspec validate refine-portal-app-drawer-tiles --strict`。

## 2. 样式与逻辑

- [x] 2.1 `portal/css/style.css`：缩小图标尺寸（手机 48px、中等屏 52px、宽屏 56px）、收紧磁贴内边距/间距/名称字号与图标投影。
- [x] 2.2 `portal/css/style.css`：网格调整为手机 4 列、≥ 480px 起 5 列，内容区最大宽度收窄为 600px，保留无横向滚动与触摸目标 ≥ 44×44。
- [x] 2.3 `portal/js/app.js`：磁贴的 `aria-label` 与 `title` 只使用应用名称；搜索仍匹配名称、副标题、描述与标签。
- [x] 2.4 `portal/sw.js`：`CACHE_NAME` 递增到 `pwa-hub-v18`。

## 3. 文档

- [x] 3.1 `README.md`：门户说明更新为紧凑抽屉式网格（图标 + 名称、手机 4 列、宽屏 5 列、居中 600px 内容区）。
- [x] 3.2 `portal/js/config.js` 字段注释同步：`tags`/`description`/`subtitle` 用于搜索，不再显示在磁贴上。

## 4. 验收

- [x] 4.1 320×700、390×844、1440×1200 视口检查：全部 10 个应用一页展示、无横向滚动、图标尺寸与列数符合设计、控制台无报错。
- [x] 4.2 搜索按名称/用途/标签筛选、空状态清除、关于浮层与明暗主题、键盘焦点走查正常。
- [x] 4.3 离线验证：生产/静态预览下等待 Service Worker 就绪后断网刷新，门户仍渲染图标网格且使用新缓存版本。
- [x] 4.4 归档变更并运行 `openspec validate --all --strict`、`openspec list`，确认无遗留活跃变更。
