# 九章数独

九章数独是 pwa-suite 中的本地优先数独 PWA：单文件构建、零运行时依赖、离线可玩。视觉取意「算经刻本的现代编辑设计」，提供晨笺（浅色）与夜读（深色）两套主题。

## 功能

- **经典模式**：入门 / 进阶 / 挑战 / 大师四档，程序生成并校验唯一解；难度结合线索量与人类技巧评级（唯一候选、唯一位置、区块排除、数对等）。
- **每日一题**：本地日期确定性地生成进阶题，每天零点更新；记录当天最佳与连续自然日连胜，重玩仅在更优（用时 → 失误 → 提示）时刷新最佳。
- **推演辅助**：笔记模式（3×3 候选区）、自动清理同区候选笔记（可关）、多步撤销/重做、擦除、同行同列同宫与同数字高亮、即时判错（可关）、提示（先修正已填错误格 → 唯一候选 / 唯一位置 → 逐格揭示，附中文解释并填入正确数字）。
- **计时与结算**：手动暂停、页面隐藏自动暂停、暂停遮罩；结算展示用时、失误、提示、难度、新纪录、新解锁成就与每日连胜提示。
- **统计与成就**：开始/完成局数、完成率、累计用时、各难度最佳用时，以及 7 个成就。
- **本地数据**：当前对局自动保存与恢复；设置持久化；JSON 备份导出/导入；清空全部数据；损坏数据安全降级。
- **快捷键**：`1–9` 填数；方向键移动选格；`Backspace` / `Delete` / `0` 擦除；`N` 笔记；`Z` 撤销；`Shift+Z` / `Y` 重做；`H` 提示；`Space` / `P` 暂停或继续；`Esc` 关闭提示或弹层；`?` 打开玩法说明。

## 命令

```bash
npm ci                # 安装开发依赖（仅 vite 与 vite-plugin-singlefile）
npm run dev           # 本地开发，5173
npm run build         # 单文件构建到 dist/
npm run preview       # 预览构建产物，8795
npm test              # node --test：core 38 + data 31，共 69 项
```

完整站点构建在仓库根目录执行 `npm run build`（`scripts/build-site.sh`），产物位于 `_site/sudoku-pwa/`。

## 目录

```text
sudoku-pwa/
├── index.html              # 页面骨架、原生 dialog 弹层、主题防闪烁脚本
├── public/                 # manifest / sw.js / sw-precache.js 占位 / 图标
├── src/
│   ├── main.js             # 主状态机、渲染、计时、弹层与本地持久化
│   ├── audio.js            # Web Audio 合成短音效 + 震动封装
│   ├── styles.css          # 设计系统、明暗主题、响应式与动效
│   ├── extras.css          # 动态列表、吸底操作条、提示角标等补充样式
│   ├── js/portal-return.js # 统一的返回应用中心运行时（与其它子应用一致）
│   ├── core/               # rng / difficulty / sudoku / generator / hints / game
│   └── data/               # storage / daily / stats / achievements
├── tests/                  # core.test.mjs + data.test.mjs
└── DESIGN.md               # 视觉概念、设计 token 与交互原则
```

## 本地数据

只写入当前设备浏览器，不发起任何上传或外部请求。

| 键 | 内容 |
|---|---|
| `jiuzhang-sudoku.current.v1` | 进行中/已完成待复盘的对局：`puzzle` / `solution` / `board`（81 格数字）、`notes`（每格 0–511 位掩码）、`difficulty`、`mode`（`classic` / `daily`）、`date`、`selected`、`notesMode`、`mistakes`、`hintsUsed`、`elapsedMs`、`status`（`playing` / `won`）、`startedAt`、`completedAt`、`history` / `future`（撤销/重做快照，各上限 200 条） |
| `jiuzhang-sudoku.settings.v1` | `{ theme: 'system' \| 'light' \| 'dark', autoCheck, autoCleanNotes, sound, haptics }`，默认跟随系统且四项均为 `true` |
| `jiuzhang-sudoku.stats.v1` | `{ version: 1, games: { played, won, totalMs, byDifficulty }, daily: { completed }, achievements, updatedAt }` |

- 恢复对局时，`restoreGame` 会校验题面、解答与盘面；损坏的撤销栈逐条丢弃，整局无法修复才回退为新开一局。
- 任何键解析失败时只是回退到安全默认值，不抛错、不白屏；`current` 恢复后处于可继续游玩状态（不会卡在暂停遮罩）。
- 清空全部数据只删除上述三个键，不碰门户或其它子应用的缓存与存储。

## 备份格式

设置 → 数据 → 导出备份会下载 `jiuzhang-sudoku-backup-YYYY-MM-DD.json`：

```json
{
  "app": "jiuzhang-sudoku",
  "version": 1,
  "exportedAt": "2026-12-30T00:00:00.000Z",
  "data": {
    "settings": {},
    "stats": {},
    "current": {}
  }
}
```

导入时先完整校验 `app` / `version` / 数据结构并清洗 `current`（可为 `null`）；校验通过才替换三个键，失败时给出中文错误且不改动现有数据。

## 离线与门户集成

- 单文件构建：`base: './'`，JS/CSS 内联进 `dist/index.html`；`vite.config.js` 在构建时生成 `dist/sw-precache.js`。
- `public/sw.js`：`CACHE_NAME = 'sudoku-cache-v1'`，仅清理 `sudoku-cache-` 前缀的旧缓存；入口导航 network-first（3 秒超时覆盖响应体，仅可用 HTML 壳写入 `./` 与 `./index.html` 别名），静态资源 cache-first；坏壳就地丢弃，非入口导航（如 `manifest.json`）不会污染离线壳。
- 入口第一行导入 `portal-return`：部署在门户子目录时顶部显示 44px 胶囊栏并整体下移内容，点击「应用中心」、浏览器后退或系统返回一次回到门户；本地 dev/preview 根路径不显示。
- 门户接入点：`portal/js/config.js`（卡片）、`portal/icons/apps/sudoku.svg`、`portal/sw.js`（`SUB_APPS` / `PRECACHE` / `CACHE_NAME`）、`scripts/build-site.sh`、根 `package.json`。
