# Implementation Design

## 1. 统一设计令牌与模块强调色

以 `life-log-pwa/src/styles/app.css` 为唯一来源。把现有外壳的纸面/表面/墨色/边框/松绿/朱砂整理为明暗两套原始值，在 `:root` 与 `@media (prefers-color-scheme: dark)` 中映射到 `--ll-*`：

| 令牌 | 浅色 | 深色 |
| --- | --- | --- |
| `--ll-paper` / `--ll-paper-deep` | `#f2efe6` / `#e5dfd1` | `#101815` / `#0b110f` |
| `--ll-surface` / `--ll-surface-strong` | `#fbf9f3` / `#ffffff` | `#16211d` / `#1c2a25` |
| `--ll-ink` / `--ll-ink-soft` / `--ll-ink-faint` | `#1d2925` / `#58665f` / 提亮前 `#8a948d` → 调整到对比度 ≥4.5:1 | `#ece7d9` / `#a8b7ae` / 调整到对比度 ≥4.5:1 |
| `--ll-line` / `--ll-line-strong` | 现有半透明墨线 | 现有半透明米线 |
| `--ll-pine` / `--ll-seal` | `#2f5d50` / `#b4472f` | `#6da890` / `#d56b4e` |

模块强调色作为令牌，浅/深各一组（深色提亮保证对比）：

- 日记 `--ll-accent-diary`：`#b65133` / `#e58c6f`
- 健康 `--ll-accent-health`：`#26785a` / `#63c39a`
- 打卡 `--ll-accent-habit`：`#1f7a64` / `#5fbf98`
- 物品 `--ll-accent-things`：`#2f6fa8` / `#7aa8d8`
- 影音 `--ll-accent-video`：`#6d4bba` / `#a78bfa`

强调色按钮一律使用深一档的同一色板配白字（或直接使用模块强调色 token），保证白字对比度；正文字号与辅助文字不小于 0.72rem，辅助色对比度 ≥4.5:1。`--ll-focus` 跟随模块强调/松绿，并在模块根覆盖，避免焦点环在深底或强调色上不可见。

## 2. 模块令牌桥接与根卡片

保留五个模块已作用域化的 `index.css` 与现有业务组件结构，在 `app.css` 内以更高优先级选择器 `.ll-module-root.module-<name>` 重写各模块根变量，把旧变量桥接到 `--ll-*`，不逐条重写旧样式：

- 日记：`--bg`→`--ll-surface`，`--bg-elevated`→`--ll-surface-strong`，`--bg-muted`→`--ll-paper`，文字/边框/阴影→`--ll-*`，`--accent`→`--ll-accent-diary`，`--font-family`→`--ll-font-ui`。
- 健康：同上，强调色→`--ll-accent-health`；状态色映射到生活簿朱砂/松绿/暖黄。
- 影音：`--bg`/`--bg-deep`→`--ll-surface`，`--bg-elevated`→`--ll-surface-strong`，`--bg-muted`→`--ll-paper`，`--accent*`→`--ll-accent-video`；去除固定深紫底与紫色渐变，卡片/统计/徽章/进度条中硬编码紫色改为变量或覆盖规则。
- 物品：`--bg-primary`→`--ll-surface`，`--bg-secondary`→`--ll-surface-strong`，`--bg-tertiary`→`--ll-paper`，`--accent-color`→`--ll-accent-things`，`--accent-rgb` 给浅/深两组，iOS 阴影/玻璃变量→生活簿边框与阴影；组件内硬编码的 `#007aff`、`#34c759`、`#ff3b30`、`#ff9500` 与渐变提示卡改为令牌/统一状态色，去掉 `user-select:none` 与 `outline:none`。
- 打卡：`--bg-app`→`--ll-surface`，`--bg-card`/`--bg-card-solid`→`--ll-surface-strong`，`--bg-panel`→`--ll-surface`，玻璃边框→`--ll-line`，文字→`--ll-ink*`，成功色→`--ll-accent-habit`，`--glass-effect` 去模糊；降低习惯色饱和度并保留 id→颜色映射；`[data-theme='light'|'dark']` 显式重设生活簿明/暗 `--ll-*`；修复硬编码输入底色、遮罩、分段底、热力图色、阴影与开关滑块。

模块根 `.ll-module-root` 统一为纸面卡片：`background: var(--ll-surface)`、`border: 1px solid var(--ll-line)`、`border-radius: 24px`、生活簿阴影、`color: var(--ll-ink)`、`font-family: var(--ll-font-ui)`；模块旧根背景被覆盖。模块根加上主题属性时只覆盖自身 `--ll-*`，不影响外壳与兄弟模块。

## 3. 统一模块页头、二级标签与图标

- 统一页头结构：`.ll-module-head` 左侧 `.ll-module-title` 仅显示模块名（日记 / 健康 / 打卡 / 物品 / 影音），下方 `.ll-module-sub` 展示本地摘要或本地日期；右侧 `.ll-head-action` 主操作（带 lucide 图标）或 `.ll-icon-btn` 设置。
  - 日记：标题「日记」，副标题本地日期，操作「写日记」。
  - 健康：标题「健康」，副标题本地日期，右上齿轮换 lucide `Settings`。
  - 打卡：标题「打卡」，副标题「已记录 N 个习惯 · 今日已打卡 x/y」，操作「新建习惯」（`Plus`）。
  - 物品：新增统一页头「物品」+「添加物品」（`Plus`），从任意视图可打开表单；移除概览内重复标题与圆形加号。
  - 影音：标题「影音」+「添加影音」（`Plus`），移除 `LibraryView` 右下角 FAB 及其 CSS。
- `.ll-segment` 改为页内下划线标签条：透明底、底部分隔线、态文字用模块强调色 + 2px 底部指示条，最小高度 44px；与外壳外层胶囊切换形成层级对比。日记/健康/打卡/影音标签统一带 lucide 图标：日记 `List / CalendarDays / Settings`，健康 `House / Gauge / TrendingUp / NotebookPen / FolderOpen`，打卡 `ListChecks / ChartNoAxesColumn / SlidersHorizontal`，影音 `Library / ChartNoAxesColumn`；物品沿用现有 `LayoutDashboard / Package / Folder / Settings`。
- 空状态、搜索、关闭等装饰性 emoji/字符图标统一替换为 lucide（`Search`、`X`、`BookOpen`、`Inbox`、`Clapperboard`、`ChartNoAxesColumn` 等），并保留可读文案；打卡习惯自选图标仍按存储 id 映射为 SVG/lucide（`constants.ts` 中 id 不变）。
- 移除重复说明：模块副标题不再重复“数据只存本机”，影音删除重复页脚；保留“我的”页与页面级说明。
- 影音片库无任何记录时隐藏搜索/筛选栏，只显示空状态与 CTA；有记录或存在筛选时显示完整筛选。物品概览按钮/详情保持原功能，清除筛选按钮与触控热区提升到 44px。

## 4. 外壳、今天页与“我的”页打磨

- 外壳：`<900px` 显示紧凑移动品牌条（朱砂印「生」+ 衬线「生活簿」+ 「只存本机」），高度约 46px，主内容顶部间距相应收紧；桌面端保持左侧栏。所有页头 `.ll-page-head` 与分组切换 `.ll-switch` 在移动端收紧间距、标题 `clamp(1.45rem, 6vw, 2.1rem)`、说明行高压缩；切换项 / 主按钮 / 图标按钮 / 输入框最小高度 44px（输入字号 ≥16px 防 iOS 自动放大）。
- 颜色对比：调整 `--ll-ink-faint` / 次要文字与暗色值，摘要 meta、活动时间、分区提示不小于 0.72rem 且对比度 ≥4.5:1；焦点样式使用模块内 `--ll-focus`，不被模块 `outline:none` 吞掉。
- 今天页：五个快捷入口在移动端 2 列排布且最后一项跨满整行；空状态改为可点击的「写日记 / 添物品 / 加影音」快捷按钮；摘要文案与单位更清晰（打卡显示 `已打卡/应打卡` 等）；跨本地午夜用定时器刷新日期与快照。`useLifeSnapshot` 接受可选刷新键。
- “我的”页：页头下方固定提示区（导出/导入成功或失败、降级提示都可见，`role=status/alert`）；把「导出备份 / 导入备份」做成同屏分段视图，切换无需滚过五张导出卡；隐藏 `<input type=file>` 加 `tabIndex={-1}`、`aria-hidden`，由可见按钮触发；导入/导出逻辑、校验与清空 input 保持不变。备份卡标题统一使用模块名（物品而非收纳），文案去掉与统计卡重复的数字。
- 路由与滚动：`parseHash` 增加 try/catch 与严格路径校验（`#/daily/<module>`、`#/collection/<module>`、`#/me`、`#/today`），未知路径/未知模块/多余段统一回退 `#/today` 并规范化 URL；`App` 负责无效 hash 的修正与 `document.title` 更新；移除 `.ll-main` 平滑滚动，hashchange 瞬时回顶；`initialCreate` 在已挂载模块上再次进入时也要能打开新建表单（日记/物品/影音通过 effect 消费并清除 `?new=1`）。
- 弹层基础：为 `HabitModal`、健康 `Sheet`、物品/日记/影音抽屉保留固定定位与高于底栏的 `z-index`；桌面端抽屉/弹层在 `≥900px` 时按侧栏宽度偏移居中，使遮罩下的弹层与主内容列对齐；统一样式令牌。补充背景滚动锁定与 Escape/焦点基础行为（在可复用 hook 或各弹层实现），不改变数据与业务交互。

## 5. 打卡模块专项修复与默认主题

- `habit/lib/store.ts`：`createEmptyState()`、`createDemoState()`、损坏/缺省主题回退由 `'dark'` 改为 `'auto'`；已有合法 `theme` 的存档保持原值；`habit_tracker_data` 键与字段不变。旧小日常本就接受 `'auto'`（`habit-tracker-pwa/src/js/ui.js`）。
- `HabitModule.tsx`：读取 `readHabitStorage().corrupt` 并在模块内显示可读错误提示（不覆盖原存档）；模块头改「打卡」+「新建习惯」；移除旧四叶草标题；模块标签加 lucide 图标；避免重复 `habits.length` 统计与 Dashboard 标题。
- `DashboardView.tsx` / `HabitCard.tsx` / `date.ts`：去掉重复“今日日常”H3，保留紧凑日期/问候行；周日期条文案和空状态按所选日期显示（不固定写“今天”），空状态 CTA 带说明“从今天开始”；长按编辑排除按钮区域并避免按住打卡圈松手同时触发打卡；打卡圈、编辑按钮、删除确认/关闭等触控热区达到 44px（视觉可保持精巧，用 padding/伪元素扩大热区）；可加“回到今天”快捷项。
- `lib/stats.ts`：`getHabitsForDate` 改为本地日期比较，避免负 UTC 偏移时区创建当天习惯被过滤；`history`/`frequency` 做读取兜底。
- `SettingsView.tsx`：通知权限失效/不支持重置开关时给出 `notice` 降级说明；测试通知文案改为“测试通知已发送，本应用暂不提供定时提醒”；主题选项名称与生活簿一致（深色 / 浅色 / 跟随系统）。
- `StatsView.tsx` / `index.css`：热力图与统计环使用模块强调色与生活簿表面，不显式使用旧绿色硬编码；保留 30/90 切换、全部/单习惯筛选与删除后回退逻辑；补充格子可访问文本；避免筛选条裁掉提示。
- 弹层：`HabitModal` 与日记/健康/物品/影音的抽屉/弹层统一纸面视觉、圆角与遮罩，保留层级高于底部导航；打开时锁定 `.ll-main` 滚动，关闭恢复；Escape 关闭与关闭后归还焦点；表单校验错误在相关修改后清除。
- 现有功能与字段保持：习惯增删改（编辑保留历史）、周内打卡/补打/取消、连续打卡与完成率、30/90 热力图、加密备份互通与旧存档降级全部回归。

## 6. 兼容与风险

- 不触碰 `dist/`、`_site/`、旧应用目录、门户、数据库与备份格式；`my-things-theme` 与 `habit_tracker_data` 键不变。
- 不逐条重写 600+ 行模块 CSS，使用根变量桥接与少量高优先级覆盖；每次覆盖都限定在 `.ll-module-root.module-*` 或 `.module-*` 作用域内。
- 隐藏文件输入、菜单/弹层焦点、路由 fallback 修复必须在浏览器手工冒烟验证；对比度用计算值核对。
- 验证：lint、生产构建、390×844 与 1440×1200 截图及核心流程（新建/编辑/打卡/统计/导入导出）、系统明暗、模块主题隔离、离线/缓存（未改构建与 SW，可做一次生产构建加载与离线冒烟）。
