# Proposal

## Why

当前 `portal-return` 运行时把「返回应用中心」做成固定悬浮在视口右上角的圆形按钮，只能由各子应用在少量选择器上补右侧留白。实测 390×844 下仍有内容被压住：生活簿顶部品牌条的“本地记录 · 只存本机”被截断，小日常顶部日期与按钮重叠；各应用的二级视图、滚动区域和游戏 HUD 也无法逐页保证让位。用户希望改成微信小程序式的顶部胶囊：胶囊属于顶部导航区域，页面内容整体位于其下方，从结构上不再遮挡任何 UI。

## What Changes

- 将 `portal-return` 的返回入口从“右上角悬浮圆钮”改为“顶部小程序式胶囊栏”：
  - 在门户子目录部署时，在视口顶部渲染一条高度为 `env(safe-area-inset-top) + 44px` 的固定胶囊栏（隔离 Shadow DOM、半透明磨砂背景），右侧放置微信小程序风格的圆角胶囊（首页图标 + “应用中心”文字，视觉高度 32px、点击区不小于 44×44）。
  - 运行时给 `<html>` 增加 `pwa-portal-parent` 标记并注入 `--pwa-portal-bar-height` 变量；10 个子应用将各自应用壳/画布整体下移并收缩相应高度，内容从胶囊栏下方开始，不再依赖零散的右上角 `padding-right` 让位。
  - 入口保持可访问名称“返回应用中心”、焦点环、`prefers-reduced-motion` 降级，并适配顶部/右侧安全区；模态与全屏浮层仍可覆盖胶囊栏，且入口不会遮挡弹层关闭按钮。
- 历史守卫、一次返回逻辑、离线返回与缓存隔离策略保持不变。
- 移除 10 个子应用为旧悬浮圆钮添加的 `padding-right` 让位样式；更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md` 与各子应用 README。
- 手写 Service Worker 的单文件应用同步递增缓存版本：小日常 v19 → v20、喵汪消消乐 v4 → v5、山河集章 v5 → v6、三体 v3 → v4。

## Capabilities

### Modified Capabilities

- `portal-app-return`: 「子应用统一的返回应用中心入口」由右上角悬浮入口改为顶部胶囊栏 + 应用内容整体下移，明确胶囊外观、顶部安全区高度、各应用布局让位与不遮挡要求。

## Impact

- 修改：10 个子应用的 `portal-return` 运行时副本（`src/lib/portal-return.ts` / `src/js/portal-return.js`）与相关布局样式；`space-odyssey-pwa/index.html`、`travel-spots-pwa/index.html`（移除旧挂载点属性）；4 个手写 SW 的缓存版本；根 `README.md`、`DEVELOPMENT.md`、`AGENTS.md` 与 9 个子应用 `README.md`。
- 不变：门户 `portal/` 页面与缓存策略；返回历史守卫与一次返回行为；本地存储、IndexedDB、备份格式、子应用依赖与构建方式。
