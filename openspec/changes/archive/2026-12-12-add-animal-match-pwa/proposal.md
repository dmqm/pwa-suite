# Proposal

## Why

pwa-suite 目前四个子应用都是工具型（打卡、物品、图像、日记），缺一个随手可玩的娱乐入口。用户希望加一个动物主题的消除小游戏，首版提供「猫 / 狗」两套主题二选一，纯前端、离线可用、无账号无后端，并继续由门户统一收纳。

## What Changes

- 新增第五个独立子应用 `animal-match-pwa/`（原生 JS + Vite + `vite-plugin-singlefile`），与 `habit-tracker-pwa` 技术栈一致，构建产物为单个 HTML 文件，无运行时依赖。
- 交换式三消：8×8 棋盘，6 种动物品种作为棋子；交换相邻两枚棋子，横或竖连成 3 枚及以上即消除，消除后上方棋子下落、顶部补新棋子。
- 动物主题二选一：首次进入选择「猫」或「狗」，整套 6 个品种一起替换；主题选择持久化，可随时在设置里切换，切换只重绘棋子外观、不改变棋盘数值与进度。
- 主题可扩展：棋子外观由「主题注册表」提供，新增一种动物 = 往注册表加一套 6 个品种的数据，不动游戏逻辑。
- 连击计分：一次交换引发的连续消除按连锁层数递增倍率。
- 无尽关卡、程序化生成：每关的目标分、步数上限、品种数（5→6）由关卡号作种子推导，同一关可复现；棋盘布局每次重开随机。
- 关卡目标与结束态：1–3 分钟内完成一关（首关约 20 步、目标 1000 分，后续目标分约每关递增 10%）；达成目标进入下一关，步数用尽未达标则失败并可重试。
- 可玩性保障：初始棋盘不含自动三连且至少存在一步可行交换；棋盘无可消除步时自动洗牌，不扣步数。
- 本地存档：当前关卡、最高分、已通关数与所选主题写入 `localStorage`，只存本机，不联网。
- 输入支持鼠标点击/拖拽与触屏滑动，桌面与手机竖屏均可玩。
- 素材自产：每个品种用内联 SVG 各画一只动物头像，靠底色、花纹位置与眼睛/耳形三重区分；应用图标复用同一套 SVG，不下载任何外部图片或字体，音效用 WebAudio 合成。
- 门户接入五处同步：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` 与 `CACHE_NAME` 递增（v3 → v4）、`scripts/build-site.sh`、根 `package.json` 的 `dev:*` / `build:*`、`README.md` 访问地址表。

## Capabilities

### New Capabilities

- `animal-match-game`: 定义动物主题消除游戏的玩法行为——棋盘与合法交换、匹配消除与下落补充、连击计分、无尽关卡的参数生成与胜负判定、棋盘可解性保障与洗牌、动物主题的切换与扩展、本地成绩存档，以及门户集成与离线可用的约束。

### Modified Capabilities

<!-- 无。现有 image-search、personal-diary 能力不涉及消除游戏。 -->

## Impact

- 新增目录：`animal-match-pwa/`（`package.json`、`vite.config.js`、`index.html`、`src/` 源码、`manifest` 与图标）。
- 修改根文件：`package.json`（新增 `dev:animal` / `build:animal`）、`js/config.js`（新增卡片）、`sw.js`（`SUB_APPS` 增加 `animal-match-pwa`，`CACHE_NAME` 升到 `pwa-hub-v4`）、`scripts/build-site.sh`（新增 `build_app "animal-match-pwa"`）、`README.md`（访问地址表）。
- 依赖：仅开发依赖 `vite`、`vite-plugin-singlefile`；不新增后端、云存储或第三方网络服务。
- 数据：仅 `localStorage` 中的存档键（如 `animalMatch.progress.v1`），无上传。
