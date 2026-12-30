# 九章数独 · 设计说明

## 一句话概念

**「算经刻本的现代编辑设计」**：把一页精刻算纸压在现代书桌上——棋盘是唯一主角，界面像书页的版心、页边批注与朱砂印章，而不是一堆同质的白卡片。

- 明主题「晨笺」：冷调青瓷纸白（`#E9EFEA`），墨绿黑字，青黛主色，朱砂只做印章式点睛（选中角标、提示、完成印章、每日标记）。
- 暗主题「夜读」：深墨青底（`#0F1D1E`），浅青瓷字，低饱和青绿主色，朱砂柔化为 `#DF7A66`。
- 不做：紫色渐变、通用 SaaS 白卡堆叠、玻璃拟态、全大写英文 eyebrow、装饰性渐变。

## 色彩 Token（`src/styles.css`）

| Token | 晨笺 light | 夜读 dark | 用途 |
| --- | --- | --- | --- |
| `--bg` | `#E9EFEA` | `#0F1D1E` | 页面底色 / `theme-color` |
| `--surface` | `#F3F7F2` | `#152829` | 按钮、弹层卡面 |
| `--paper` | `#FAFCF9` | `#182D2E` | 棋盘纸面、格底 |
| `--paper-edge` | `#EDF2EC` | `#112122` | 棋盘托纸（board-frame） |
| `--ink` | `#152B28` | `#DDE9E4` | 正文、给定数字 |
| `--ink-2` / `--ink-3` | `#2F4B46` / `#4B655F` | `#B7CCC6` / `#95AEA8` | 次级 / 弱化文字 |
| `--primary` | `#1D5C64` | `#74BDB6` | 主色、用户数字、主按钮 |
| `--primary-strong` | `#123F47` | `#9BD8D1` | 主色加深/提亮，悬停与强调 |
| `--accent`（朱砂） | `#B23A2A` | `#DF7A66` | 选中角标、提示、完成印章、每日点 |
| `--danger` | `#A52F22` | `#F08A77` | 错误数字与错误描边 |
| `--line` / `--line-strong` | `#C3D3CC` / `#274A45` | `#2D4A49` / `#54827F` | 细格线 / 宫线与外框 |
| `--cell-peer` / `--cell-same` / `--cell-selected` | `#E3EDE7` / `#CCDFD9` / `#CCE0DC` | `#1C3536` / `#244547` / `#234A4B` | 同行列宫 / 同数字 / 选中 |
| `--focus` | `#0E5A68` | `#9ADCD5` | `:focus-visible` 焦点环 |

数字对比（WCAG AA）：晨笺给定 `#152B28` / 用户 `#1D5C64` 于 `#FAFCF9` 均 > 6:1；夜读给定 `#DDE9E4` / 用户 `#74BDB6` 于 `#182D2E` 均 > 6:1。

## 字体

| 用途 | 字体栈 |
| --- | --- |
| 棋盘数字、计时、大号统计数字 | `--font-num`: `"Palatino Linotype", "Book Antiqua", Palatino, "Iowan Old Style", Georgia, "Times New Roman", serif`（全部 `font-variant-numeric: tabular-nums lining-nums`） |
| 品牌中文标题、弹层标题、小节标题 | `--font-title`: `"STZhongsong", "Songti SC", "Noto Serif CJK SC", "SimSun", "Palatino Linotype", Georgia, serif` |
| 正文、按钮、标签 | `--font-sans`: `-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif` |

全部为本机字体，无外链，离线可用。字号层级：品牌 25px（移动 18px）、弹层标题 22px、小节 14–16px、正文 13–13.5px、微标签 11.5–12px。棋盘数字随棋盘宽度用容器查询缩放（`calc(100cqw / 9 * 0.56)`，clamp 20–34px；笔记 9–13px）。

## 布局

- **桌面 ≥ 1024px**：`.workspace` 居中 `max-width: 1120px`，左棋盘列 + 右 318px 页边批注式侧栏（左侧竖线 + 横线分隔，不是浮动卡片）。棋盘 `--board-max: min(64vh, 560px)`；短屏（高度 ≤ 860px）降到 `min(58vh, 540px)` 并压缩纵向间距，1440×1200 首屏无滚动。
- **移动 < 1024px**：单栏，侧栏 `display:none`；`≤640px` 棋盘 `min(94vw, 460px)`（390 宽时单格约 39.4px），工具行 4 键 + 5×2 数字键盘；`≤640px & max-height:720px` 再压一档以照顾 375×667；`≤360px` 进一步收紧顶栏，320 宽无横向溢出。
- **门户子目录**：`:root.pwa-portal-parent .app-shell { padding-top: calc(var(--pwa-portal-bar-height, 44px) + 14px) }`（移动 +8px），本地根路径只用 `env(safe-area-inset-top)`；原生 `<dialog>` 属 top layer，天然盖住胶囊栏。
- 安全区：`.app-shell` 四边使用 `env(safe-area-inset-*)`；toast 底部同样避开。

## 棋盘状态（`#board` / `.cell`）

| 状态 | 视觉 |
| --- | --- |
| 给定 / 用户 | 墨色 700 / 青黛色 600（Palatino） |
| `.is-peer` | `--cell-peer` 底色 |
| `.is-same` | `--cell-same` 底色 + 主色数字 |
| `.is-selected` | 选底色 + 2px 青黛内描边 + 左上角朱砂三角角标（`.cell::before`） |
| `.is-error` | 淡朱砂底 + 1.5px 朱砂内描边 + 朱砂数字 + 右下角圆点 + 一次 0.32s 横向抖动 |
| `.is-hint` | 2px 朱砂虚线内描边呼吸脉冲 + 淡朱砂底 |
| `.is-flash` | 一次轻扫光（支持 `--flash-delay` 做行列错峰） |
| `.is-pop` | `.cell-value` 0.22s 弹入 |
| `#board.is-complete` | 主色边框 + 柔光；结算弹层朱砂「解」字印章盖下（scale + rotate） |

笔记 `.cell-notes` 是格内 3×3 网格，`.note` 默认不可见，`.note.is-on` 显示。宫线由 `.cell[data-col="2"|"5"]` 右边框、`[data-row="2"|"5"]` 下边框加粗 2px，外框由 `.board` 2px 边框承担。

## 动效原则

克制、只服务反馈：落子弹入、错误轻抖、提示脉冲、完成轻扫、印章盖下、弹层淡入上移（0.24s）。无满屏漂浮、无撒纸屑。`prefers-reduced-motion: reduce` 时关闭抖动、脉冲、弹入、位移/缩放，仅保留即时状态变化；印章保持静态 `-6deg`。

## 无障碍

- 弹层为原生 `<dialog class="modal">` + `::backdrop`；`.modal-card` `max-height: min(88dvh, 780px)` 内部滚动；打开时 `dialog.modal[open] { display: flex }`。
- 所有控件为原生 `<button type="button">`；主题为原生 radio，开关为原生 checkbox（label 包裹）；`.sr-only` 可隐藏语义文本；`[hidden]{display:none!important}`。
- 焦点环 `:focus-visible` 2px `--focus`；棋盘格内缩焦点环。
- 主要触控目标 ≥ 44px（数字键 48px 高、工具键 46px、按钮 44px、弹层关闭 44px）；390 宽棋盘格约 39.4px 为几何上限，整格可点。
- 主题由 `<head>` 内联脚本在首帧前写入 `html[data-theme]`，CSS 只认 `[data-theme="dark"]` 与 `:root` 默认 light。

## 给 `src/main.js` 的可选钩子（非契约）

- 难度色标：给 `#btn-difficulty` 加 `data-level="easy|medium|hard|expert"` 可切换 `.level-swatch` 颜色；`#mistake-metric` 加 `.has-mistakes` 让失误数变朱砂。
- 完成扫光：给 `.cell.is-flash` 设 `style="--flash-delay:60ms"` 可做行列错峰。
- 周轨迹（`#daily-week`、`#stats-daily-week`）：子元素 `.is-done` / `.is-today` / `.is-missed` / `.is-future` 有对应样式（也兼容 `.week-day` 前缀）。
- 成就（`#achievements-list`）：子元素 `.achievement.is-unlocked` 或直接 `.is-unlocked` 为点亮态；内部可用 `<strong>`（名称）+ `<small>`（说明）。
- 结算弹层：`#win-achievements` 内任意子元素渲染为胶囊标签；`#win-record`、`#win-daily-note` 维持 `hidden` 切换即可；`#win-kicker` 为空时自动不占位。
- 空容器状态：`#stats-best-list:empty`、`#achievements-list:empty`、`#daily-week:empty`、`#stats-daily-week:empty` 自带占位文案。
