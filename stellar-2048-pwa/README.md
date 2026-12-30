# 星合 2048

深空玻璃星块风格的 2048 合成 PWA：以标准 4×4 数字合成为骨，配经典模式与每日星图、连合粒子、多步撤销、统计图鉴、12 个成就、本地备份与离线可玩。

- 入口：`https://dmqm.github.io/pwa-suite/stellar-2048-pwa/`（经应用中心进入）
- 本地预览：`npm run preview` → `http://localhost:8797/`
- 本地开发：`npm run dev` → `http://localhost:5173/`

## 玩法

- 方向键 / `W A S D`、在棋盘上滑动（≥24px 主轴位移）或点屏幕方向按钮，让全部星块朝同一方向紧贴移动。
- 两颗相邻且数值相同的星块相遇合成一颗，数值相加并计入分数；同一颗星块一步内只合成一次。
- 每次有效移动后在随机空格生成一颗新星块：90% 为 2，10% 为 4；无效移动不生成、不加分、不推进随机序列。
- 首次合成 **2048** 弹出「星合 2048」胜利弹层，可「继续挑战」4096 及更高；棋盘填满且无相邻等值时弹出「星轨暂歇」结束弹层。

### 双模式

| 模式 | 说明 |
|---|---|
| 经典模式 | 默认模式，每局随机种子，无固定终点；未完成对局自动保存并恢复 |
| 每日星图 | 以本地日期派生确定性种子，同一天所有玩家遇到相同的初始星块与生成顺序；最高星块达到 **256** 点亮「今日星标」并计入连续天数，可继续冲击 2048；跨零点自动开启新一天，历史记录保留；与经典对局独立存档、互不覆盖 |

### 快捷键

| 按键 | 作用 |
|---|---|
| `↑` `↓` `←` `→` / `W` `A` `S` `D` | 移动星块 |
| `Z` | 撤销上一步（最多 20 步） |
| `N` | 开始新局（当前步数 > 0 时先确认） |
| `M` | 切换音效 |
| `?` / `/` | 打开玩法与快捷键说明 |
| `Esc` | 关闭当前弹层 |

弹层打开、焦点位于输入控件、或按下 Ctrl / Meta / Alt 组合键时，全局快捷键不触发；移动动画进行中忽略新的移动输入。

### 视觉与反馈

- 双主题：`dark`「星夜」（深空靛蓝 + 玻璃星块）与 `light`「晨曦」（月白底 + 同一套星块），默认跟随系统并监听系统切换，可手动固定；首帧脚本避免主题闪烁。
- 星块 2 / 4 / 8 / 16 / 32 / 64 / 128 / 256 / 512 / 1024 / 2048 / 4096 各档独立配色与光效，8192 及以上使用超级样式；2048 有星环流光、4096 有极光边。
- 移动滑移、生成出现、合成回弹、星屑粒子与飘分、单步多次合成的「连合 ×N」、2048 星环脉冲与庆祝粒子、toast 与成就提示条。
- 音效由 Web Audio 实时合成（零外部音频）：移动、合成（随星块档位升调、连合叠加）、生成、撤销、胜利、结束、成就、每日点亮与界面轻触。
- 设置中可分别关闭「音效」「震动反馈」「星屑特效与动态背景」；`effects: 'lite'` 或系统 `prefers-reduced-motion: reduce` 关闭或缩短位移/粒子/背景动效，规则不受影响；不支持 AudioContext / 震动的环境静默降级。

## 撤销、统计与成就

- **撤销**：每局保留最近 20 步有效移动快照，逐步还原棋盘、分数、步数、最高星块、胜利/结束状态、随机生成进度与下一次星块编号；不回退历史最高分、历史最高星块、累计步数、累计合成次数、最高单步连合、每日已点亮记录与已解锁成就；撤销不回写每日最佳记录。使用过撤销后本局失去「无损登星」资格。
- **统计**：经典最高分、最高星块、开局数、达成 2048 次数、累计有效步数、累计合成次数、最高单步连合；每日最高分、最高星块、当前连续天数（今天未完成时从昨天起算）、历史最长连续天数、累计点亮天数、近 7 天星轨与「完成日期与每日最佳」记录列表（日期、星块、分数、步数，最多展示最近 8 条并提示更早记录数）。经典「达成 2048」每局只计一次，撤销后再次达到不重复累加。侧栏下一星阶进度与图鉴同口径，按历史最高星块计算（历史达到 4096 后新局仍显示已达最高星阶 100%），侧栏「最高星块」单独显示当前局最高星块。
- **星阶图鉴**：2 至 4096 共 12 档（星尘、微光、萤火、流光、星屑、星砂、星辉、星芒、星环、星冕、星合、超新星），以历史最高星块（含当前局与两种模式最佳）判定点亮。
- **成就（12 个，只解锁一次）**：

| 成就 | 条件 |
|---|---|
| 初合星光 | 首次实际发生星块合成（本步合并次数 > 0；初始星块随机为 4 而首步只滑动不会误解锁） |
| 星辉初绽 | 历史最高星块达到 128 |
| 星环成形 | 历史最高星块达到 512 |
| 星冕加身 | 历史最高星块达到 1024 |
| 星合 2048 | 历史最高星块达到 2048 |
| 超新星 | 历史最高星块达到 4096 |
| 连锁星轨 | 单步合成 3 次及以上 |
| 步步生星 | 单局有效步数达到 200 |
| 万分星图 | 单局分数达到 10000 |
| 每日星标 | 首次点亮每日星图（达到 256） |
| 七日星轨 | 每日星图连续点亮 7 天 |
| 无损登星 | 本局未使用撤销合成 2048 |

## 命令

```bash
npm ci                 # 安装开发依赖（仅 vite 与 vite-plugin-singlefile）
npm run dev            # 开发服务器 :5173
npm run build          # 单文件构建到 dist/，生成 dist/sw-precache.js
npm run preview        # 预览构建产物 :8797（strictPort）
npm test               # node --test tests/core.test.mjs tests/data.test.mjs（96 项：引擎 51 + 数据 45）
```

根仓库等价命令：`npm run dev:stellar`、`npm run build:stellar`。

## 目录

```text
stellar-2048-pwa/
├── index.html                 # 页面骨架、原生 <dialog> 弹层、首帧主题脚本
├── package.json / package-lock.json
├── vite.config.js             # base './'、singlefile、预缓存插件、dev 5173 / preview 8797
├── public/
│   ├── manifest.json          # 名称「星合 2048」、id 'stellar-2048-local'、standalone
│   ├── sw.js                  # 手写 Service Worker（stellar-2048-cache-v1）
│   ├── sw-precache.js         # 源码占位；dist 版由构建生成
│   ├── icon.svg / apple-touch-icon.png
├── src/
│   ├── main.js                # 主状态机、星块渲染与动画、输入、弹层、存档编排
│   ├── audio.js               # Web Audio 合成音效 + vibrate
│   ├── effects.js             # 棋盘 canvas 星屑粒子与庆祝光环
│   ├── styles.css             # 设计令牌、双主题、布局、星块、动效、响应式
│   ├── js/portal-return.js    # 返回应用中心运行时（与其他 JS 子应用 md5 一致）
│   ├── core/
│   │   ├── rng.js             # hashStringToSeed、createRng、shuffle
│   │   ├── ranks.js           # 12 档星阶、样式类、对数进度与中文名
│   │   └── engine.js          # 纯逻辑：初始状态、确定性生成、move、胜负、恢复校验
│   └── data/
│       ├── storage.js         # 单键存档、清洗、备份导出/校验/恢复
│       ├── daily.js           # 日期键、每日种子/元信息、连胜、近 7 天、每日进度
│       ├── stats.js           # 统计默认值、清洗、经典进度累计
│       └── achievements.js    # 12 个成就定义与判定
├── tests/
│   ├── core.test.mjs          # 引擎 / rng / ranks 单测
│   └── data.test.mjs          # 存储 / 每日 / 统计 / 成就单测
├── README.md
└── DESIGN.md                  # 视觉概念、设计令牌、动效与无障碍说明
```

依赖方向：`main.js` → `data` → `core`；`core` 不感知 DOM/存储，`data` 仅通过注入的 storage 访问本地存储。

## 本地数据与备份

全部数据保存在浏览器 `localStorage` 的单一键 `stellar-2048.v1`（UTF-8 JSON，`version: 1`）：

```json
{
  "version": 1,
  "settings": { "theme": "system", "sound": true, "haptics": true, "effects": "full" },
  "stats": {
    "classic": { "bestScore": 0, "bestTile": 0, "gamesPlayed": 0, "wins": 0, "totalMoves": 0, "totalMerges": 0, "highestCombo": 0 },
    "daily": { "bestScore": 0, "bestTile": 0, "highestCombo": 0, "bestStreak": 0, "completedDates": [], "records": {} },
    "updatedAt": 0
  },
  "achievements": {},
  "classic": { "state": {}, "history": [], "usedUndo": false, "winCredited": false, "savedAt": 0 },
  "daily": { "dateKey": "YYYY-MM-DD", "state": {}, "history": [], "usedUndo": false, "winCredited": false, "savedAt": 0 }
}
```

- 每次有效移动、撤销、新局、每日进度变化、设置变更与成就解锁后自动保存；刷新后恢复两种模式的未完成对局（当前模式用 `sessionStorage` 的 `stellar-2048.mode` 在标签页内记忆）。
- 损坏 JSON 或非法结构回退到安全默认数据，不白屏、不抛错；仅某个对局字段损坏时丢弃该对局并保留其余可读数据；本地存储不可用或写满时静默降级为内存状态。
- **导出备份**：设置 → 数据 → 导出备份，下载 `stellar-2048-backup-YYYY-MM-DD.json`，格式为 `{ app: 'stellar-2048', version: 1, exportedAt, data }`。
- **导入备份**：严格校验 `app`、`version`、`data`、对局状态与撤销历史；非法 JSON、缺字段、错误应用/版本或损坏对局都会被拒绝并显示中文提示，现有数据保持不变。合法备份整体替换本地数据并立即刷新界面。
- **清空所有数据**：需确认；删除本地键，设置、统计与成就恢复默认，并以全新经典对局开始。

## 离线、PWA 与门户

- 单文件构建：`base: './'`，`dist/index.html` 内联全部脚本与样式，无外部字体/图片/音频/脚本请求；`vite.config.js` 在构建时把真实存在的静态外壳与资源写入 `dist/sw-precache.js`，并修正 manifest 的相对路径与 `id`。
- 独立 Service Worker：缓存前缀 `stellar-2048-cache-`、`CACHE_NAME = 'stellar-2048-cache-v1'`；入口导航 network-first（3 秒超时覆盖响应体，校验 `text/html` + `id="board"` + 长度 > 4000 的可用壳，写入请求键及 `./`、`./index.html` 别名），静态资源与非入口导航 cache-first；坏壳就地丢弃并自愈，预缓存缺失项在激活/导航时补齐；激活时只清理自身前缀的旧缓存，不动门户 `pwa-hub-*` 与其他子应用缓存。仅在生产构建注册 SW。
- 门户接入：`portal/js/config.js` 卡片（`id: 'stellar-2048'`、主题色 `#5B4BE8`、图标 `portal/icons/apps/stellar-2048.svg`）、`portal/sw.js` 的 `SUB_APPS` / `PRECACHE` / `CACHE_NAME = 'pwa-hub-v26'`、`scripts/build-site.sh` 与根 `package.json` 的 `dev:stellar` / `build:stellar`。
- 返回应用中心：入口第一行导入 `src/js/portal-return.js`（与动物消消乐、九章数独、山河集章、三体副本 md5 完全一致）；门户子目录部署时显示 44px 小程序式胶囊栏，应用内容整体位于其下；点击胶囊或一次浏览器/系统返回直接回到门户首页，直接打开时替换当前记录返回；本地 dev/preview 根路径不显示胶囊栏、不偏移布局。

## 验证

```bash
npm test                          # 96 项通过（引擎 51 + 数据 45）
npm run build                     # 单文件构建 + 预缓存清单
```

浏览器手工冒烟（390×844 与 1440×1200，Edge）：首屏布局与无横向滚动、双主题、键盘/滑动/方向按钮、撤销与新局确认、胜利/结束弹层、每日星图点亮 256 与连胜、统计图鉴与成就、设置持久化、备份往返与非法导入、清空确认、刷新恢复、离线刷新与核心操作、门户进入与一次返回。
