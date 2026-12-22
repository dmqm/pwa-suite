# Proposal

## Why

子应用返回应用中心目前完全依赖浏览器/系统左滑返回，且没有任何可见的返回入口：生活簿与三体每次内部导航都会累积 hash 历史，用户需要连续返回多次才能回到门户；其余应用虽然多数一次返回即可离开，但从主屏独立启动或直接打开时只能退出应用，且用户不容易发现这一操作。需要实现类似小程序的「一次回退到主页」体验：在任一子应用的任意页面，通过一个明确入口或一次返回动作直接回到应用中心首页，再切换其他应用。

## What Changes

- 为 10 个子应用内置同一份零依赖的「返回应用中心」运行时：在门户子目录部署时于视口右上角显示统一的胶囊入口（Shadow DOM 隔离样式、≥44×44 触点、可访问名称、安全区适配、位于应用模态/浮层之下），各应用为它预留右上角空间。
- 安装历史守卫：子应用加载时压入一条同 URL 历史哨兵并监听 `popstate`；浏览器后退、Android 系统返回手势与胶囊点击都一次回到门户首页——历史栈中存在门户记录时直接跳转到该记录，否则替换当前记录导航到 `../`；不再逐条回放子应用内部 hash/路由历史。
- 统一太空奥德赛 WebGL 降级页的硬编码 `'../'` 返回入口到同一能力。
- 小日常 Service Worker 仅清理本应用前缀缓存，避免激活新版本时删除门户与其他子应用缓存；受影响应用同步递增缓存版本（小日常 v19、喵汪消消乐 v4、山河集章 v5、三体 v3，`vite-plugin-pwa` 应用由构建自动更新）。
- 更新 `AGENTS.md`、`DEVELOPMENT.md`、根 `README.md` 与各子应用 README 的相关说明。
- **BREAKING**：生活簿与三体的浏览器后退不再逐条回放页面/模块 hash 历史，而是一次返回应用中心；应用内导航继续通过底部/侧栏导航、模块胶囊、面包屑与锚点完成。

## Capabilities

### New Capabilities

- `portal-app-return`: 子应用统一的「返回应用中心」悬浮入口、浏览器/系统返回一键回退、无门户历史的直接打开兜底、离线返回与缓存清理隔离，以及游戏与降级页的统一接入。

### Modified Capabilities

- `life-log-app`: 「统一应用壳与四项主导航」中将“浏览器前进后退”语义改为：hash 路由仍支持刷新恢复与非法路由回退，但浏览器后退遵循 `portal-app-return` 一次返回应用中心，不再逐条回放内部 hash 历史。
- `personal-habit-tracker`: 「PWA 安装与离线可用」补充 Service Worker 只清理本应用 `habit-tracker-cache-` 前缀缓存，不删除门户与其他子应用缓存，保证返回门户后门户离线缓存可用。

## Impact

- 修改：10 个子应用的入口文件、各自新增一份 `portal-return` 运行时模块与少量顶栏/安全区样式；`habit-tracker-pwa/public/sw.js` 与 `src/js/local-offline.js`、`animal-match-pwa/public/sw.js`、`travel-spots-pwa/public/sw.js`、`three-body-pwa/public/sw.js` 的缓存版本；`space-odyssey-pwa/src/main.ts` 的降级返回路径；`AGENTS.md`、`DEVELOPMENT.md`、`README.md`、各子应用 `README.md`。
- 不变：门户 `portal/` 的页面、清单、URL 与 Service Worker 缓存策略；子应用 manifest/scope/启动方式；本地存储键、IndexedDB 结构与备份格式；构建脚本与依赖。
