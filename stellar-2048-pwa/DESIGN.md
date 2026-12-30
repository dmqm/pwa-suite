# 星合 2048 · 视觉与体验设计

## 概念

**深空玻璃星图**：把 2048 的数字方块重新想象成漂浮在深空中的玻璃星块。玩家每一次有效移动都在「拨动星盘」，两颗等值星块相遇时迸发星屑、迸出连合徽标，逐步从星尘（2）合到星合（2048）乃至超新星（4096）与星穹（8192+）。

品牌关键词：克制、通透、有光泽、像一款 Apple Arcade 质感的小品游戏；避免廉价霓虹、过多描边与白框堆砌。

## 主题与设计令牌

全部令牌定义在 `src/styles.css` 顶部，`html[data-theme="dark"]`（默认）与 `html[data-theme="light"]` 两套：

| 令牌 | 星夜（dark） | 晨曦（light） | 用途 |
|---|---|---|---|
| `--bg-0` / `--bg-1` | `#070a1e` / `#090d24` | `#e7ebf9`（浅蓝紫） | 页面基底 |
| `--ink` / `--ink-2` / `--ink-3` | `#eef1ff` / `#c5cdf0` / `#95a1cf` | `#171c40` 等深靛 | 主文字 / 次文字 / 辅助文字 |
| `--brand` / `--accent` | `#5b4be8` / `#7b6cff` | `#5b4be8` | 品牌紫、主按钮、焦点强调 |
| `--accent-2` / `--accent-3` | `#22d3ee` / `#fb7185` | 同色系柔化 | 极光青、玫瑰强调 |
| `--gold` | `#ffd36b` | 同色系 | 2048 星环、成就、每日星标 |
| `--glass` | `rgba(20, 27, 69, 0.56)` | `rgba(255, 255, 255, 0.62)` | 侧栏卡片与弹层玻璃底 |

- 背景 `.sky` 为纯 CSS 多层星点（`.sky-stars-a/b` 用 radial-gradient + 缓慢漂移与闪烁）和三团极光光晕（`.sky-glow-a/b/c`，紫 / 青 / 玫瑰），不依赖图片或 Canvas。
- 字体只用系统字体栈：`--font-sans` / `--font-title` / `--font-num`（`SF Pro Display` → `Segoe UI` → `PingFang SC` / `Microsoft YaHei`，数字启用 `tabular-nums`）。星块数字启用容器查询单位 `cqw` 自适应字号，五位数字也不溢出。
- 首帧防闪烁：`index.html` 内联脚本在样式加载前读取 `localStorage` 设置并写 `data-theme` / `data-effects` / `theme-color`。

## 布局

- 桌面 ≥1024px：`.workspace` 双栏，整体居中 `max-width: 1120px`。主列棋盘最大 520px；右侧 320px 侧栏依次为「本局星图」「每日星图」「星阶图鉴」「操作」四张玻璃卡片。顶栏左侧品牌、右侧「每日 / 统计 / 设置」三胶囊按钮。
- 移动 <1024px：单栏，侧栏隐藏；顶栏、HUD（分数 / 最高 / 模式 / 最高星块）、完整棋盘、操作区（撤销 / 新局 / 音效 + 十字方向键）均在 390×844 首屏内；棋盘宽度自适应（390px 视口下约 366px），无横向滚动。
- 触控目标：顶栏按钮、工具按钮、方向键、弹层关闭与操作按钮高度均 ≥44px（方向键 48px 视觉，见 `styles.css` 响应式段）。
- 门户胶囊栏：`:root.pwa-portal-parent .app-shell` 顶部 `padding-top: calc(var(--pwa-portal-bar-height, 44px) + 14px)`，移动端收紧，保证品牌栏 / HUD / 棋盘位于胶囊栏下方；原生 `<dialog>` 位于 top layer，天然覆盖胶囊栏。

## 棋盘与星块

- 棋盘 `#board` 为 1:1 容器，`--gap` 桌面 12px / 移动 9px（以 CSS 实际值为准），`--board-pad = --gap`。`#board-bg` 用 4×4 CSS Grid 画 16 个空格 `.cell`；`#tile-layer` 与内容区完全对齐。
- 星块 `.tile` 宽高 `calc((100% - 3 * var(--gap)) / 4)`，通过 `--row` / `--col` 与 `transform: translate(calc(var(--col) * (100% + var(--gap))), calc(var(--row) * (100% + var(--gap))))` 定位；`transition: transform 150ms cubic-bezier(.2,.8,.2,1)`。`#fx-canvas` 覆盖整个棋盘用于粒子。
- **12 档星阶**（`src/core/ranks.js` 与 `styles.css` 同步）：

| 数值 | 中文星阶 | 主色系 | 备注 |
|---|---|---|---|
| 2 | 星尘 | 冰蓝 | 玻璃高光 |
| 4 | 微光 | 青蓝 | |
| 8 | 萤火 | 青绿 | |
| 16 | 流光 | 薄荷青 | |
| 32 | 星屑 | 青金 | |
| 64 | 星砂 | 琥珀 | |
| 128 | 星辉 | 珊瑚 | |
| 256 | 星芒 | 玫红 | 每日目标档 |
| 512 | 星环 | 紫罗兰 | |
| 1024 | 星冕 | 靛蓝紫 | |
| 2048 | 星合 | 金 | 额外星环 / 流光扫过（`::after` 与 `gold-sheen`） |
| 4096 | 超新星 | 极光彩虹边 | `aurora-hue` 流光 |
| ≥8192 | 星穹 | 超级发光 | 共用 `.tile-v8192` |

- 每档仅在 `.tile-vN` 上定义 `--tile-bg / --tile-ink / --tile-glow / --tile-edge / --tile-ink-shadow / --tile-sheen`，`.tile` 与图鉴小卡 `.dex-tile` 共用同一套变量，保证棋盘与图鉴配色一致。亮色主题对 2048 / 4096 / 8192 做了单独的对比度修正。
- 星块状态类（与 `src/main.js` 协同）：`.tile-new`（生成出现，180ms）、`.tile-merged`（回弹到 1.14 再回落 + 光晕，240ms）、`.tile-ghost`（被合并旧块的滑移层）、`.tile-restored`（撤销 / 恢复 / 开局淡入）。所有动画不改写最终 `transform`。

## 动效与反馈

| 时机 | 视觉 | 声音 / 震动 |
|---|---|---|
| 有效移动 | 星块滑移（150ms）；无效时棋盘 `.is-bump-left/right/up/down` 轻推 2–4px | 移动轻点（move） |
| 生成新星块 | `.tile-new` 缩放淡入 | 极短轻点（spawn） |
| 合成 | 旧块滑到目标 → 新块 `.tile-merged` 回弹 + 光环；`fx.emit` 在目标格迸发星屑（按档位 10–24 颗，≤28） | `merge` 随档位升调；`combo ≥ 2` 叠加装饰音；短震动 |
| 单步多次合成 | `#combo-badge`「连合 ×N」自棋盘上方弹出约 0.9s；`#score-gain` 向上飘分约 0.75s | 每个合成独立发声且叠加 |
| 每日点亮 256 | toast「今日星标已点亮」+ 全盘 `fx.celebrate()`（≤90 粒子，≤2s） | `daily` 上行三音 + 节奏震动 |
| 解锁成就 | `#achievement-toast` 右上滑入（glyph + 名称，逐条排队 2.6s） | `achievement` 铃音双音 |
| 达成 2048 | 胜利弹层（`.star-seal` 星印、分数 / 最高星块 / 步数、新纪录标记、本次解锁成就胶囊） | `win` 上行琶音 |
| 无路可走 | 结束弹层「星轨暂歇」 | `over` 柔和下行三音 |
| 撤销 | 棋盘全量重建带 `.tile-restored` 淡入 | `undo` 下行短音 |

- 粒子画布 `src/effects.js`：DPR 缩放、单 rAF 循环、无粒子即停；粒子配色按档位（冰蓝 → 青绿 → 青金 → 琥珀 → 珊瑚 → 玫红 → 紫罗兰 → 金 → 极光）。
- 降级：`html[data-effects="lite"]` 关闭背景星点闪烁 / 极光漂浮 / 飘分重动效并减弱弹层模糊；`@media (prefers-reduced-motion: reduce)` 将全部动画与过渡压到 0.01ms，`main.js` 同步把滑移等待设为 0 并禁用粒子；`effects.js` / `audio.js` 的缺失 API 全部静默降级。
- 音效由 `src/audio.js` 用 Web Audio 实时合成：9 种事件（move / merge / spawn / undo / win / over / achievement / daily / tap），主增益 0.8、最坏叠加峰值 ≤0.15，不加载外部音频。

## 弹层与信息层级

- 全部使用原生 `<dialog>`：每日星图、统计与成就、设置、玩法与快捷键、胜利、结束、确认七类；`::backdrop` 模糊压暗。移动端弹层卡片宽 366px、圆角 24px、内部可滚动（`max-height: calc(100dvh - 32px)`），长内容不挤压关闭按钮。
- 侧栏四卡：本局星图（模式 / 最高星块 / 步数 / 下一星阶对数进度条）、每日星图（日期、状态、7 天轨迹、入口）、星阶图鉴（12 个小色卡 + 已点亮计数）、操作速查（`kbd` 胶囊）。
- 周轨迹 `.week-track`：7 列，每列星期首字 + 圆点 + 日期数字；已点亮 `.is-done` 金色圆点并在右上角加「✦」星标角标（不只靠颜色区分），今天 `.is-today` 强调边框。
- 统计弹层：顶部 8 项摘要（最高分、最高星块、经典开局、达成 2048、累计步数、累计合成、最高单步连合、每日最高分），每日区 4 项（每日最高星块、当前连续、最长连续、累计点亮）+ 7 天轨迹 +「完成日期与每日最佳」倒序列表（最多 8 条并提示更早记录）。
- 反馈层级：玻璃卡片 / 按钮 / 胶囊标签 / 星块；重点状态（星阶进度、当前模式、已点亮）用金色与强调色，普通信息用 `--ink-2/3`。

## 可访问性

- 语义：`role="grid"` 棋盘、`role="gridcell"` 星块（`aria-label="第 N 行第 M 列，星块 V"`）；`#sr-status`、`#toast`、`#achievement-toast` 均为 `aria-live="polite"`；每个弹层有 `aria-labelledby`，确认弹层另有 `aria-describedby`。
- 键盘：全部交互为原生 `button` / `input` / `dialog`；`:focus-visible` 2px 高对比焦点环（5 处样式覆盖按钮、星块按钮、radio、switch、dialog 等）；`Esc` 关闭弹层并恢复焦点；弹层打开时全局快捷键停用。
- 颜色之外的信息线索：连合有文字「连合 ×N」；成就与图鉴同时有文字状态（已解锁 / 未解锁）；已点亮日期有日期数字 + 圆点 + 文字状态；棋盘无效移动有轻推动效，不依赖颜色。
- 对比度：深色与浅色两套正文 / 辅助 / 星块数字对比度均按 WCAG AA 设计；12 档星块在亮色主题对深色数字有单独覆盖。
- 减少动态：`prefers-reduced-motion: reduce` 全量降级，游戏规则、计时与状态更新不受影响。

## 资源与性能

- 零外部字体、图片、音频、脚本；全部 CSS / JS 内联进单文件 `dist/index.html`（约 154 KB，gzip ≈ 43 KB）。
- 星块 DOM 最多 16 个；未合并星块复用节点，仅移除被合并旧块并补建新块；粒子使用单一 canvas 循环且无粒子即停；背景星点纯 CSS（静态渐变），`lite` 下停止动画。
- 图标：`public/icon.svg`（品牌渐变底 + 2×2 星块 + 金色四角星）、`apple-touch-icon.png`（180×180 全出血）、`portal/icons/apps/stellar-2048.svg`（96×96，门户统一同构）。
