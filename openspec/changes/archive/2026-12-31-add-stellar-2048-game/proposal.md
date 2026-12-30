# Proposal

## Why

pwa-suite 的 6 个子应用里，轻度游戏有动物消消乐、九章数独、山河集章、太空奥德赛与三体，但缺少一款「打开即玩、单手可操作、几分钟一局」的经典数字合成游戏。2048 类玩法规整、门槛低、耐玩，但常见实现止步于能玩：缺原创品牌、动效粗糙、没有每日目标与长期记录。本次新增原创子应用「星合 2048」：以标准 4×4 数字合成为骨，以深空玻璃星块与星屑合成反馈为形，配经典与每日星图双模式、多步撤销、统计成就、本地备份和离线 PWA，把 pwa-suite 的轻量游戏体验补完整。

## What Changes

- **新增子应用 `stellar-2048-pwa/`**：品牌「星合 2048」，原生 JS + Vite 5 + `vite-plugin-singlefile` 单文件构建，`base: './'`，开发端口 5173、预览端口 8797，零运行时依赖、零外部网络资源；入口第一行导入与其他 JS 子应用一致的 `portal-return` 运行时。
- **标准 4×4 合成玩法**：方向键 / WASD / 触摸滑动 / 屏幕方向按钮驱动，同向紧贴的等值星块一次移动只合成一次，每次有效移动后随机空格生成 2（90%）或 4（10%）；合并得分累加，达到 2048 触发「星合」并允许继续挑战 4096 及更高。无可移动时进入「星轨暂歇」结算。
- **双模式**：经典模式随机种子、无固定终点；每日星图按本地日期派生确定性种子，同一天所有玩家遇到相同初始星块与生成序列，合成 256 即点亮今日星标并记录连续天数（今天未完成时从昨天起算），可继续冲击 2048，跨零点自动切换到新一天，历史记录保留。
- **完整对局操作**：最多 20 步撤销（还原棋盘、分数、步数、胜利 / 结束状态与随机进度，不回退历史最高分与已解锁成就）、新局确认、每日重开；合并、生成、移动、撤销、胜负均有音效与视觉反馈；单步多次合成有「连合」提示与粒子爆发。
- **统计与成就**：经典最佳分 / 最高方块 / 开局数 / 达成 2048 次数 / 总步数 / 总合成次数 / 最高单步连合，每日最佳、连续天数、近 7 天星轨；星阶图鉴展示 2→2048（含 4096 隐藏进阶档）；12 个成就只解锁一次。
- **本地存档与备份**：单一 `localStorage` 键 `stellar-2048.v1` 保存设置、统计、成就、经典与每日当前对局（含撤销栈）；每次有效操作自动保存；JSON 备份 `{ app:'stellar-2048', version:1, exportedAt, data }` 导出 / 导入，严格校验、失败不破坏现有数据；损坏存档回退安全默认值不白屏；清空全部数据需确认。
- **品牌视觉与动效**：深空星夜与月白晨曦两套主题（跟随系统并可手动切换、首帧防闪烁）；玻璃质感星块、按星阶递进的色彩与光效、漂浮星点背景、移动 / 合成 / 生成动画、粒子与飘分、连合徽标、胜利 / 结束遮罩；`effects: 'lite'` 与 `prefers-reduced-motion` 降级为轻动效或静态；音效由 Web Audio 实时合成，可关；震动可关。
- **可访问性与响应式**：390×844 移动视口与 1440×1200 桌面视口首屏可玩，桌面双栏、移动单栏无横向滚动；原生 `<dialog>` 弹层、焦点环、读屏标签、棋盘状态播报、不小于 44px 的触控目标；弹层打开时禁用全局快捷键。
- **门户与离线接入**：门户 `portal/js/config.js` 新增「星合 2048」卡片与独立图标；`portal/sw.js` 放行 `stellar-2048-pwa`、预缓存新图标并递增 `CACHE_NAME`；`scripts/build-site.sh` 与根 `package.json` 增加构建 / 开发入口；同步 `README.md`、`AGENTS.md`、`DEVELOPMENT.md`；独立 Service Worker `stellar-2048-cache-` 前缀、`CACHE_NAME = 'stellar-2048-cache-v1'`，入口导航 network-first（3 秒超时、可用 HTML 壳校验、坏壳自愈）、静态资源 cache-first、只清理自身旧缓存。
- **规格同步**：新增能力 `stellar-2048-game`；更新 `portal-app-return` 从「全部 6 个」扩展为「全部 7 个」子应用并补充星合 2048 返回场景。

## Capabilities

### New Capabilities

- `stellar-2048-game`: 定义星合 2048 的完整用户可观察行为——4×4 合成规则、经典与每日星图双模式、键盘 / 滑动 / 方向按钮输入、撤销与新局、胜利与结束结算、视觉主题与动效音效、统计星阶图鉴与 12 个成就、本地存档备份与重置、可访问性，以及门户集成与离线 PWA 缓存策略。

### Modified Capabilities

- `portal-app-return`: 接入返回应用中心能力的子应用由全部 6 个更新为全部 7 个（加入星合 2048），保留原有全部场景并新增星合 2048 一次返回场景。

## Impact

- 新增目录：`stellar-2048-pwa/`（`package.json`、`package-lock.json`、`vite.config.js`、`index.html`、`src/main.js`、`src/audio.js`、`src/effects.js`、`src/styles.css`、`src/core/`、`src/data/`、`src/js/portal-return.js`、`public/manifest.json`、`public/sw.js`、`public/sw-precache.js`、`public/icon.svg`、`public/apple-touch-icon.png`、`tests/`、`README.md`、`DESIGN.md`）。
- 新增门户图标：`portal/icons/apps/stellar-2048.svg`。
- 修改根文件：`portal/js/config.js`、`portal/sw.js`、`scripts/build-site.sh`、`package.json`、`README.md`、`AGENTS.md`、`DEVELOPMENT.md`，以及 `openspec/specs/portal-app-return/spec.md`（归档时同步）。
- 依赖：仅开发依赖 `vite` 与 `vite-plugin-singlefile`；无后端、无云存储、无外部字体 / 图片 / 音频、无运行时网络请求。
- 数据：仅浏览器本地 `localStorage` 键 `stellar-2048.v1`，支持 JSON 备份导入导出，不上传任何数据。
- 测试：`stellar-2048-pwa` 自带 `npm test`（`tests/core.test.mjs` + `tests/data.test.mjs`，Node 纯逻辑 / 数据测试，不覆盖浏览器 UI）。
- 不在本次范围：5×5 或其他棋盘尺寸、多人对战、在线排行榜、账号云同步、主题商店、AI 自动演示、原生 App 打包。
