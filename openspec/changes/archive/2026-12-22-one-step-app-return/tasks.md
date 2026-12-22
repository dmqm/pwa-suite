# Tasks

## 1. OpenSpec 变更

- [x] 1.1 建立 `one-step-app-return` 变更，写入提案、增量规格（新增 `portal-app-return`，修改 `life-log-app` 与 `personal-habit-tracker`）、设计与任务清单，运行 `openspec validate one-step-app-return --strict` 通过。

## 2. 共享返回运行时

- [x] 2.1 实现 `portal-return` 运行时（TS/JS 两种等价副本）：门户子目录判定、顶层窗口判定、历史哨兵与 `popstate` 拦截、历史条目序号标记区分 fragment push 与后退、`hashchange` 捕获抑制、Navigation API `traverseTo` 优先与 `location.replace` 兜底、bfcache 恢复重置、导出 `returnToPortal` / `hasPortalParent`。
- [x] 2.2 实现 Shadow DOM 悬浮入口：44×44 触点、36×36 胶囊外观、右上角安全区、z-index 30、可访问名称/焦点环/减少动态效果、点击返回。
- [x] 2.3 将运行时复制到 10 个子应用并接入各自入口，确保在任何业务代码之前执行。

## 3. 各应用样式、降级路径与缓存

- [x] 3.1 为 10 个应用补充右上角让位/安全区样式，确保 390×844 下不遮挡标题、顶栏按钮、HUD 与弹层关闭按钮。
- [x] 3.2 太空奥德赛两处硬编码 `window.location.href = '../'` 改为调用统一 `returnToPortal()`；主菜单层级降到胶囊之下、简报/失败/结算/降级页保持在入口之上。
- [x] 3.3 递增手写 SW 缓存版本（小日常 v19 并同步 `local-offline.js`、喵汪消消乐 v4、山河集章 v5、三体 v3）；修正小日常 SW 仅清理 `habit-tracker-cache-` 前缀缓存。

## 4. 文档与规格同步

- [x] 4.1 更新 `AGENTS.md`、`DEVELOPMENT.md`、根 `README.md` 与 9 个子应用 `README.md` 的返回/缓存说明（喵汪消消乐目录原本没有 README）。
- [x] 4.2 核对 `openspec/specs` 修改需求与实现一致，逐条完成验收场景。

## 5. 验证与归档

- [x] 5.1 逐个执行 10 个子应用构建与可用 lint / `verify:*`，全部通过。
- [x] 5.2 生成完整 `_site/` 并在本地静态服务器上用 390×844 与 1440×1200 验证：入口不遮挡、点击一次回门户、多级 hash 一次返回、直接打开返回、切换其他应用、弹层层级、离线返回门户、控制台无未捕获错误。
- [x] 5.3 校验 `portal-return` 副本一致性，检查 `git status` 无构建产物/临时文件。
- [x] 5.4 勾选任务，归档变更，运行 `openspec validate --all --strict` 与 `openspec list`，确认无遗留活跃变更。
