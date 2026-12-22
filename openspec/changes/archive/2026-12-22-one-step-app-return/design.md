# Design

## 调研结论（2026-12-21，10 个子应用逐一核对）

| 应用 | 路由/历史现状 | 返回键现状 | 顶栏/浮层特征 |
|---|---|---|---|
| 生活簿 `life-log-pwa` | 手写 hash 路由；初始 `replaceState` 到 `#/today`；内部导航均为 `<a href="#/...">`，每次新增历史条目 | 逐条回放模块/页面 hash，需多次返回才回门户 | 无全局顶栏；移动端底部 4 项导航、桌面侧栏；各页面/模块自带标题头；弹层 z-index 1000+ |
| 小日常 `habit-tracker-pwa` | 无路由、无 history | 从门户进入时一次回门户；直接打开则退出 | 3 个视图各有 `.header-bar`；模态框 z-index 200 |
| 收纳簿 `my-things-pwa` | 无路由、无 history，全部 `useState` | 同上 | 各 tab 有 `.page-title` 行（右侧可能有按钮）；弹层 z-index 1000 |
| 一页日记 `diary-pwa` | 无路由、无 history | 同上 | 全局 `.app-header`，右侧“写日记”按钮；表单/详情弹层 z-index 1000 |
| 喵汪消消乐 `animal-match-pwa` | 无路由、无 history | 同上；弹层打开时 `.app` 设 `inert` | `.topbar` 右侧 3 个设置 chip，空间紧张；`.overlay` z-index 40 |
| 山河集章 `travel-spots-pwa` | 无路由、无 history，浮层栈 `sheets[]` | 同上；不可关闭确认框不响应关闭 | `.hud` 顶部品牌 + 4 个菜单按钮；`.sheet-root` z-index 40 |
| 太空奥德赛 `space-odyssey-pwa` | 无路由、无 history，内存状态机 | 天然一次离开；降级页有硬编码 `location.href='../'` | `#app` 全屏 canvas；HUD 顶部左任务信息右时钟；无 Fullscreen/Pointer Lock |
| 三体 `three-body-pwa` | 手写 hash 路由 `#/`、`#/chapter/<id>`、`#/scene/<id>` 等；`location.hash=` 新增历史条目 | 逐条回放章节/场景路由 | `ui.js` 整体渲染各视图；过场覆盖层 z-index 90；无门户返回入口 |
| 光影簿 `video-log-pwa` | 无路由、无 history | 同 4 个单页应用 | 全局 `.app-header`（右侧无按钮）；表单/详情弹层 z-index 40 |
| 健康簿 `health-log-pwa` | 无路由、无 history | 同上 | 全局 `.app-header` 右侧设置按钮；Sheet 弹层 z-index 1000 |

所有子应用均无门户返回控件、无 standalone/来源检测；构建产物位于门户根下一级目录（`scripts/build-site.sh`），`../` 即门户根。门户本身为零依赖静态页，`portal/sw.js` 放行全部 `SUB_APPS` 路径；现有规格要求门户磁贴只显示图标与名称、点击直接导航，且未定义返回联动。

## 方案对比

1. **门户 iframe 壳（小程序容器）**：门户常驻外壳、子应用放 iframe，返回只需关闭 iframe。否定的原因：子应用 hash 导航会进入联合会话历史，顶层 `popstate` 无法稳定拦截；各子应用独立 Service Worker、安装提示、`beforeinstallprompt`、全屏 3D/Canvas、`env(safe-area-inset-*)` 与 `../` 硬编码返回会受影响；门户规格与部署 URL 语义大改，回归面远大于收益。
2. **每应用一份极简共享运行时（采用）**：保持 10 个子应用独立构建与现有 URL/存储/缓存结构，仅在入口引入一枚运行时模块，由它提供统一胶囊入口与历史守卫。仓库没有 workspace/共享包，既有 `stats.ts`/`date.ts` 等也是各应用自带副本，因此沿用“同一份小模块复制进各应用”的惯例；TS 应用用 `.ts`、JS 应用用 `.js`，行为逐行一致。

## 运行时设计（`portal-return`）

### 环境判定

- `portalUrl = new URL('../', document.baseURI)`；`portalRoot = normalizePath(portalUrl.pathname)`（去掉末尾 `index.html` 并统一尾斜杠），`appRoot = normalizePath(new URL('./', document.baseURI).pathname)`。
- 仅当 `location.origin` 与 portal 同源、且 `portalRoot !== appRoot` 时启用（生产 `_site/life-log-pwa/`、GitHub Pages 子目录、主屏独立启动均满足；Vite dev/preview 根路径 `/` 不满足，直接跳过，不插入任何 DOM/监听）。
- 仅在顶层窗口（`window.top === window.self`）启用。

### 历史守卫

- 启用后立即用原生 `history.pushState` 压入一条同 URL 哨兵（`state` 带 `__pwaPortalGuard` 标记，不修改 URL，不触发路由事件），保证任意加载方式下第一次系统返回都是同文档 `popstate` 而非直接退出。
- 监听 `popstate`；实机验证发现 Chromium 在锚点/`location.hash` **新增** fragment 条目时也会触发 `popstate`，因此必须区分“新建 hash 条目”与真正的后退遍历：
  - 在当前条目、哨兵条目以及包装后的 `pushState`/`replaceState` 写入的条目上附带 `__pwaPortalSeq` 递增序号标记；初始条目序号 0，哨兵序号 1；
  - `popstate` 仅在目标条目序号**小于**当前序号时判定为后退并调用 `returnToPortal()`；无标记的新 fragment 条目与序号增大的前进条目放行；
  - 捕获阶段 `hashchange` 在新 fragment 条目尚未打标时递增并补写序号；若已进入离页流程（`exiting`），用 `stopImmediatePropagation()` 阻止三体/生活簿的路由监听在离页前再渲染一次。
- 生活簿初始化时的 `history.replaceState(null, '', '#/today')` 会被包装为保留当前序号并写入标记，不改变其路由语义；其余单页应用不写历史，只依赖哨兵与初始条目标记。
- `returnToPortal()`：
  1. 若 `window.navigation` 可用（Chromium/Edge 102+ 等），在 `navigation.entries()` 中查找位于当前项之前、同源且归一化路径等于 `portalRoot` 的最近一条记录；找到则 `navigation.traverseTo(entry.key)`，直接跳回门户原记录（保留门户滚动/搜索/bfcache 状态，且不残留重复应用历史）。
  2. 否则 `location.replace(portalUrl.href)`：替换当前记录进入门户，直接打开时栈中只留门户；功能在旧浏览器同样成立，代价是可能多保留应用侧历史条目。
- 序号标记只新增一个内部字段，应用自带的 `replaceState` 状态键仍被保留；仓库内子应用除生活簿传 `null` 外不读取 `history.state`。
- 返回立即生效，不拦截未保存表单、不暂停游戏。游戏任务中途返回沿用现有“不写未完成存档”的行为；`space-odyssey` 现有 `beforeunload` 清理 GPU 资源保持不变。
- 模块同时导出 `returnToPortal()` 与 `hasPortalParent()`，`space-odyssey-pwa/src/main.ts` 的两处 `window.location.href = '../'` 改为调用 `returnToPortal()`。

### 悬浮入口（胶囊）

- `installPortalHome()` 在 `document.body` 末尾挂载 `#pwa-portal-home` 宿主，`attachShadow({ mode: 'open' })` 内渲染样式与按钮，避免与各应用 CSS 变量/重置冲突。
- 宿主：`position: fixed; top: calc(env(safe-area-inset-top, 0px) + 8px); right: calc(env(safe-area-inset-right, 0px) + 8px); z-index: 30;`。
- 按钮：44×44 透明点击区，内部 36×36 圆角胶囊（深色半透明 `rgba(17, 24, 39, 0.72)`、白色 house 线性图标、1px 浅色描边、`backdrop-filter: blur(12px)`、阴影）；`:active` 轻微缩放；`:focus-visible` 显示 2px 焦点环；`aria-label` / `title` 为“返回应用中心”；`prefers-reduced-motion: reduce` 时禁用过渡与缩放；`touch-action: manipulation`。
- 层级选择 30 的依据：高于各应用普通头部/HUD（z-index 1–20），低于全部模态与浮层（最小为 40：animal/travel/video 的 overlay/sheet、habit 200、life-log/health/diary/my-things 1000、three-body 过场 80/90），因此弹层打开时不会盖住关闭按钮，也不会穿透 `inert` 的模态区域误触。
- 点击事件阻止默认并调用 `returnToPortal()`。

### 各应用接入与右上角让位

所有应用在入口文件首行导入运行时（位于业务代码之前，保证守卫先于应用监听建立）；再按需加少量 CSS 给悬浮入口留出空间（仅移动端或全屏游戏）：

| 应用 | 入口文件 | 运行时文件 | 样式调整 |
|---|---|---|---|
| 生活簿 | `src/main.tsx` | `src/lib/portal-return.ts` | 页面头/模块头/今天页 hero 预留右侧空间，避免与日期/标题重叠 |
| 小日常 | `src/main.js` | `src/js/portal-return.js` | `.header-bar` 移动端右侧留白，避免日期/问候语与入口重叠 |
| 收纳簿 | `src/main.tsx` | `src/lib/portal-return.ts` | 各 `.page-title` 行（含右上角加号/视图按钮）预留空间 |
| 一页日记 | `src/main.tsx` | `src/lib/portal-return.ts` | 窄屏 `.app-header` 右侧留白，让“写日记”按钮左移 |
| 喵汪消消乐 | `src/main.js` | `src/js/portal-return.js` | `.topbar` 右侧留白，保持品牌与 3 个设置 chip 不溢出 |
| 山河集章 | `src/main.js` | `src/js/portal-return.js` | `.hud` 右侧留白，按钮组可换行不压入口 |
| 太空奥德赛 | `src/main.ts` | `src/lib/portal-return.ts` | `.hud-top` 右侧留白，时钟左移；降级返回改调统一函数 |
| 三体 | `src/main.js` | `src/js/portal-return.js` | 视图顶部/面包屑预留右上空间 |
| 光影簿 | `src/main.tsx` | `src/lib/portal-return.ts` | 头部右侧为空，无需让位（仅确认窄屏） |
| 健康簿 | `src/main.tsx` | `src/lib/portal-return.ts` | 窄屏 `.app-header` 右侧留白，设置按钮左移 |

### 缓存版本

- `vite-plugin-pwa` 应用（生活簿、收纳簿、日记、光影簿、健康簿、太空奥德赛）：Workbox 依据产物哈希自动生成新 SW 与预缓存清单，无需手改版本号。
- 手写 SW 的单文件应用：小日常 `habit-tracker-cache-v18 → v19`（`public/sw.js` 与 `src/js/local-offline.js` 两处同步），喵汪消消乐 `v3 → v4`，山河集章 `v4 → v5`，三体 `v2 → v3`。
- 小日常 `public/sw.js` 的 `activate` 清理条件从“除当前缓存外的全部缓存”改为仅 `habit-tracker-cache-` 前缀，防止删除门户 `pwa-hub-*` 与其他子应用缓存；同时更新对应规格与 README。

## 风险与取舍

- **生活簿/三体内部后退语义改变**：这是“一次回退到主页”的直接结果，已作为 BREAKING 写入提案并修改 `life-log-app` 规格；两应用内部导航入口（底部/侧栏/模块胶囊/面包屑/关闭按钮）完整保留，三体规格原本未定义 hash 前进后退。
- **未保存草稿**：返回不新增确认，与当前刷新/浏览器离开行为一致；模态打开时入口被浮层覆盖，用户仍可先用应用自身的关闭/取消操作。
- **离线**：运行时打入各应用 bundle 或被单文件内联；门户已由 `pwa-hub-*` 预缓存，Navigation API 跳回原记录或 `location.replace` 均命中缓存。小日常缓存清理修正后，门户离线缓存不再被误删。
- **Navigation API 兼容**：不支持的浏览器走 `location.replace`，功能一致；Chromium 走 `traverseTo` 获得干净历史栈，两种情况都需验证。

## 验证方式

1. 10 个子应用逐个执行构建；有 lint / `verify:*` 的应用执行对应脚本。
2. 用 Git Bash 执行 `scripts/build-site.sh`（或等价逐应用构建后复制到 `_site/`）产出完整站点，用本地静态服务器打开 `_site/`。
3. Playwright/浏览器在 390×844 与 1440×1200 下逐应用验证：入口可见且不遮挡、点击一次回门户、从门户进入后系统返回（`page.goBack` 模拟）一次回门户、生活簿/三体多级 hash 后一次返回、直接打开子应用后返回、从门户换另一个应用再返回、弹层打开时入口位于其下且关闭按钮可用、离线返回门户、控制台无未捕获错误。
4. 用 `openspec validate --all --strict` 与 `openspec list` 校验并归档。
