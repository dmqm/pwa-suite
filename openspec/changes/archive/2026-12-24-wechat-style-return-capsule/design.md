# Design

## 现状与问题

- 运行时把 `#pwa-portal-home` 以 `position: fixed; top: safe-top + 8px; right: safe-right + 8px` 悬浮在右上角，按钮为 36px 深色圆钮。
- 10 个子应用仅在少量选择器上补了右侧 `padding-right`（`.ll-page-head`、`.header-bar`、`.topbar`、`.hud` 等）。实测 390×844：
  - 生活簿 `.ll-mobile-bar` 的“本地记录 · 只存本机”被圆钮压住；
  - 小日常 `.header-bar` 的日期与圆钮间距不足；
  - 各应用二级视图、滚动内容、全屏画布/地图/HUD 无法逐页保证让位；
  - 1440×1200 下圆钮也会压在各应用主容器上。
- 根因是“固定悬浮在内容之上 + 局部留白”，而不是小程序式“胶囊位于独立顶部导航区、内容整体在其下方”。

## 方案

### 顶部胶囊栏

`portal-return` 在门户子目录部署且处于顶层窗口时：

1. 立即给 `document.documentElement` 添加 `pwa-portal-parent` 类，并设置 `--pwa-portal-bar-height: calc(env(safe-area-inset-top, 0px) + 44px)`。
2. 将 `#pwa-portal-home` 固定挂载到 `document.body`（不再使用各应用的 `[data-portal-home-mount]`，避免随应用容器偏移或被容器裁剪）：
   - 宿主 `position: fixed; left: 0; right: 0; top: 0; height: var(--pwa-portal-bar-height)`（栏内计算同值），`z-index: 30; pointer-events: none;`；
   - 栏背景 `.bar`：中性半透明磨砂（低透明度灰 + `backdrop-filter: blur(18px)`），在内容整体下移的应用里只透出页面底色，在文档滚动的应用里滚动内容经过胶囊栏时被模糊覆盖，类似原生导航栏；
   - 胶囊按钮位于栏内右侧：点击区高 44px、右侧距视口安全区 4px（视觉胶囊距安全区 8px）；视觉胶囊高 32px、全圆角、水平内边距 12px，浅色半透明背景 + 1px 细边框 + 轻微阴影，内含 16px 首页线性图标与“应用中心”文字（约 90×32，接近微信小程序胶囊比例）；`prefers-color-scheme: dark` 下切换为深色半透明胶囊与白色文字图标；
   - 保留 `aria-label="返回应用中心"`、`title="返回应用中心"`、`:focus-visible` 2px 焦点环、`:active` 轻微缩放、`prefers-reduced-motion` 禁用过渡与缩放。
3. 点击胶囊仍调用 `returnToPortal()`；历史守卫、`popstate`/`hashchange` 处理、Navigation API 与 `location.replace` 兜底保持不变。
4. 胶囊栏 `z-index: 30`：高于应用普通内容与 HUD，低于各应用模态/浮层（最小 40、habit 200、life-log 等 1000），因此固定定位的全屏弹层会盖住胶囊栏；不会遮挡弹层关闭按钮。关闭弹层后胶囊栏恢复可见。

### 各应用整体下移

利用运行时注入的 `--pwa-portal-bar-height`（仅 `pwa-portal-parent` 生效），各应用把自身根容器移到胶囊栏下方，同时去掉内部头部的 `env(safe-area-inset-top)` 以避免安全区重复叠加。类名限定保证本地 Vite dev/preview 根路径完全不受影响。

| 应用 | 根容器调整 | 头部安全区/旧让位清理 |
|---|---|---|
| 生活簿 | `.ll-app` `margin-top: var(--pwa-portal-bar-height)`，`height: calc(100dvh - var(--pwa-portal-bar-height))`；桌面 `.ll-column { height: 100% }` | `.ll-mobile-bar { padding-top: 8px }`；删除 `.ll-page-head` / `.ll-module-head` 的 `padding-right` |
| 小日常 | `#app` `margin-top` + 高度 `calc(100dvh - var)`；standalone 下 `height: calc(100% - var) !important` | `.view { padding-top: 12px }`；删除 `.header-bar` 窄屏 `padding-right` |
| 收纳簿 | `.app-container` `margin-top` + `height: calc(100vh/100dvh - var)` | `.main-content { padding-top: 20px }`；删除 `.page-title` 的 `padding-right` |
| 一页日记 | `.app-shell` `margin-top` + `height: calc(100vh/100dvh - var)` | `.app-header { padding-top: 18px }`；删除窄屏 `.app-header` `padding-right` |
| 光影簿 | `.app-shell` `margin-top` + `height: calc(100vh/100dvh - var)` | `.app-header { padding-top: 18px }` |
| 健康簿 | `.app-shell` `margin-top` + `height: calc(100vh/100dvh - var)` | `.app-header { padding-top: 18px }`；删除窄屏 `.app-header` `padding-right` |
| 太空奥德赛 | `#app`（`position: fixed; inset: 0`）增加 `top: var(--pwa-portal-bar-height)`，画布、HUD、overlay、降级页随容器一起缩到胶囊栏下方 | `#hud { padding-top: 10px }`、`#overlay { padding-top: 12px }`；删除 `.hud-top` 的 `padding-right` |
| 山河集章 | `.atlas`（`position: fixed; inset: 0`）增加 `top: var(--pwa-portal-bar-height)`，地图、HUD、缩放与底部条整体位于胶囊栏下方 | `.hud { padding-top: 10px }`；删除 `.hud` 的右侧让位 |
| 三体 | `.app` 顶部内边距增加胶囊栏高度（桌面 `28px + var`，≤560px `18px + var`） | 删除 `.crumbs` 的 `padding-right` |
| 喵汪消消乐 | `.app` 顶部内边距 `calc(10px + var(--pwa-portal-bar-height))`，内容从胶囊栏下方开始 | 删除窄屏 `.topbar` 的 `padding-right` |

说明：

- 对全屏应用（太空奥德赛、山河集章）直接下移固定定位根容器，内部 `inset: 0` 的子层自动收缩，游戏/地图区域不会伸入胶囊栏。
- 文档滚动的应用（三体、喵汪消消乐）顶部由内边距让位；向下滚动时内容从磨砂胶囊栏下方经过，与原生导航栏一致。
- 弹层/过场多为 `position: fixed; inset: 0` 且 `z-index ≥ 40`，会覆盖胶囊栏，保持“弹层打开时入口位于浮层之下、不挡关闭按钮”的既有保证。

### 缓存版本

- 手写 SW 的单文件应用同步递增：小日常 `v19 → v20`（`public/sw.js` 与 `src/js/local-offline.js` 同步）、喵汪消消乐 `v4 → v5`、山河集章 `v5 → v6`、三体 `v3 → v4`。
- `vite-plugin-pwa` 应用由构建自动更新预缓存清单；门户资源未改，`portal/sw.js` 无需递增。

## 风险与取舍

- 桌面视口也会出现 44px 顶部胶囊栏，占用少量垂直空间；这是“像小程序一样有独立顶部导航区”的直接结果，换来任意页面都不再被悬浮按钮遮挡。
- 深色固定主题应用在浅色系统下会显示浅色胶囊；胶囊自带浅色背景、边框与阴影，在深浅底色上均可读。
- 运行时由各应用自带的副本提供，需保证 6 份 TS 与 4 份 JS 内容一致，并核对 10 个应用的构建。
- 未修改历史守卫逻辑，一次返回与内部 hash 导航行为不变。

## 验证方式

1. 逐个执行 10 个子应用构建与可用 lint / `verify:*`。
2. 生成完整 `_site/`，在 390×844 与 1440×1200 下用 Playwright/浏览器逐应用检查：胶囊栏可见、应用内容位于其下、入口/栏与页面元素无重叠、点击一次回门户、浏览器后退一次回门户、生活簿与三体 hash 导航正常、直接打开可返回、弹层打开时入口在浮层之下且关闭按钮可用、离线返回门户、控制台无未捕获错误。
3. 核对 `portal-return` 副本一致性，运行 `openspec validate --all --strict`、`openspec list` 并归档。
