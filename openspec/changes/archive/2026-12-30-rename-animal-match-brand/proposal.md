# Proposal

## Why

用户决定把三消小游戏 `animal-match-pwa` 的展示名称由「喵汪消消乐」改为「动物消消乐」：新名字更中性、也能覆盖未来扩展的动物主题。本次变更只更换应用展示品牌，不改变目录、部署路径与本地数据。原议的另一项「三体 · 纪元回响」更名已由用户取消，保持原名不动。

## What Changes

- **应用品牌更名**：页面标题、移动端标题、界面品牌栏与 `aria-label`、Web App Manifest 的 `name` / `short_name`、页面图标 `aria-label` 与主题校验警告统一由「喵汪消消乐」改为「动物消消乐」。
- **门户与缓存**：`portal/js/config.js` 卡片名称改为「动物消消乐」，门户页面描述与 manifest 描述同步更新，`portal/sw.js` 递增 `CACHE_NAME`。
- **子应用缓存**：`animal-match-pwa/public/sw.js` 递增 `CACHE_NAME`（含离线兜底页标题与注释），使老用户刷新后拿到新名称资源。
- **文档与规格同步**：更新根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md` 及 OpenSpec 当前规格中的旧称谓。
- **保持不变的兼容面**：目录与部署路径 `animal-match-pwa/`、门户 `url` 与 `SUB_APPS`、`localStorage` 存档键与主题标识、包名、能力名 `animal-match-game` 均不修改；猫/狗两套主题与玩法不变。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `animal-match-game`：补充「动物消消乐」品牌与安装名称要求，门户集成场景更新为「动物消消乐」卡片。
- `portal-app-return`：接入返回能力的子应用举例中「喵汪消消乐」改为「动物消消乐」。

## Impact

- 修改：`animal-match-pwa/index.html`、`animal-match-pwa/public/**`、`animal-match-pwa/src/assets/themes/index.js`、`portal/js/config.js`、`portal/index.html`、`portal/manifest.json`、`portal/sw.js`、`portal/icons/apps/animal-match.svg`、根文档与 OpenSpec 规格。
- 不修改：部署目录/URL、存档格式与存储键、猫/狗主题数据、三体应用任何内容。
- 风险：已安装用户的主屏幕图标名称会在浏览器刷新 manifest 后更新为「动物消消乐」；应用地址不变，既有本地存档与书签继续可用。
