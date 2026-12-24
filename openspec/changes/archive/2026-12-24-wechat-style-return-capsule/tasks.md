# Tasks

## 1. OpenSpec 变更

- [x] 1.1 建立 `wechat-style-return-capsule` 变更，写入提案、增量规格、设计与任务清单，运行 `openspec validate wechat-style-return-capsule --strict` 通过。

## 2. 返回运行时改为顶部胶囊栏

- [x] 2.1 重写 TS/JS 两份 `portal-return` 运行时的入口部分：给 `<html>` 添加 `pwa-portal-parent` 与 `--pwa-portal-bar-height`；在 `body` 挂载固定顶部胶囊栏（磨砂背景 + 微信小程序式胶囊：首页图标 + “应用中心”，44×44 点击区、安全区适配、焦点环、减少动态效果）；历史守卫与 `returnToPortal()` 保持不变。
- [x] 2.2 将运行时复制到 10 个子应用，核对 6 份 TS 与 4 份 JS 副本一致。

## 3. 各应用布局让位

- [x] 3.1 生活簿、小日常、收纳簿、一页日记、光影簿、健康簿：根容器下移并收缩高度，头部去掉重复的顶部安全区留白，移除旧的右侧 `padding-right` 让位。
- [x] 3.2 太空奥德赛、山河集章：固定定位根容器 `top` 下移；移除旧右侧让位与 `data-portal-home-mount`。
- [x] 3.3 三体、喵汪消消乐：内容顶部内边距增加胶囊栏高度；移除旧右侧让位。
- [x] 3.4 递增手写 SW 缓存版本：小日常 v20（两处同步）、喵汪消消乐 v5、山河集章 v6、三体 v4。

## 4. 文档与规格同步

- [x] 4.1 更新 `AGENTS.md`、`DEVELOPMENT.md`、根 `README.md` 与各子应用 `README.md` 的返回入口/缓存版本说明。
- [x] 4.2 核对规格与实现一致。

## 5. 验证与归档

- [x] 5.1 逐个执行 10 个子应用构建与可用 lint / `verify:*`。
- [x] 5.2 生成完整 `_site/`，在 390×844 与 1440×1200 下逐应用验证：胶囊栏可见且不遮挡任何 UI、一次回门户、hash 导航、直接打开返回、弹层层级、离线返回、控制台无未捕获错误。
- [x] 5.3 勾选任务，归档变更，运行 `openspec validate --all --strict` 与 `openspec list`，确认无遗留活跃变更且 `git status` 无构建产物。
