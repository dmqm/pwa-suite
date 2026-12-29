# Design

## 命名与兼容边界

- 展示品牌：**动物消消乐**；目录与 URL 保持 `animal-match-pwa/`，避免旧书签、已安装 PWA 的 `start_url` 与门户 `SUB_APPS` 同时失效。
- 描述中的「猫狗主题」保留：当前两套主题仍是猫与狗，描述属实。
- 不动兼容面：`localStorage` 存档键与主题标识、`package.json` 名称、OpenSpec 能力名 `animal-match-game` 均不修改。

## 界面与 Manifest

- `animal-match-pwa/index.html`：`<title>` 改为「动物消消乐 · 猫狗主题三消」，`apple-mobile-web-app-title`、品牌栏 `aria-label` 与 `<strong>` 改为「动物消消乐」。
- `animal-match-pwa/public/manifest.json`：`name` / `short_name` 改为「动物消消乐」。
- `animal-match-pwa/public/icon.svg` 与 `portal/icons/apps/animal-match.svg` 的 `aria-label` 改为「动物消消乐」。
- `animal-match-pwa/src/assets/themes/index.js` 的警告前缀改为 `[动物消消乐]`。
- `animal-match-pwa/public/sw.js`：注释与离线兜底页 `<title>` 改为「动物消消乐」，`CACHE_NAME` 由 `animal-match-cache-v5` 递增到 `animal-match-cache-v6`。

## 门户与缓存

- `portal/js/config.js` 的 `name` 改为「动物消消乐」；`portal/index.html` 与 `portal/manifest.json` 描述同步改为「聚合岁时记、动物消消乐、山河集章等本地 PWA 应用的一站式入口」。
- 修改了门户 `index.html` / `config.js` / `manifest.json`，`portal/sw.js` 的 `CACHE_NAME` 由 `pwa-hub-v22` 递增到 `pwa-hub-v23`。

## 规格同步

- `animal-match-game`：在「门户集成与离线可用」需求中补充「动物消消乐」品牌、标题与安装名称要求，并新增安装与标题品牌场景；场景文字由「动物消除卡片」修正为「动物消消乐卡片」。
- `portal-app-return`：把「游戏与降级路径统一接入」需求中的「喵汪消消乐」改为「动物消消乐」。
- 历史归档变更保持原样，不回改历史记录。
