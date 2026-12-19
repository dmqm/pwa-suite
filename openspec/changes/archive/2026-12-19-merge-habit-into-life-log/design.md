# Design

## 总体方案

沿用 `life-log-app` 既有「统一外壳 + 模块复用」模式，把旧小日常（`habit-tracker-pwa`）的打卡能力移植为生活簿的第五个模块 `src/modules/habit/`：React 19 + TypeScript 组件承载界面，业务与存储逻辑放在 `lib/`，样式作用域到 `.module-habit`。数据层不建 IndexedDB，继续读写 `localStorage` 的 `habit_tracker_data`，字段与旧应用完全一致：

```ts
interface HabitState {
  habits: Habit[];
  selectedDate: string; // 仅运行时，不持久化
  theme: 'dark' | 'light' | 'auto';
  notifications: boolean;
}
interface Habit {
  id: string;
  name: string;
  quote: string;
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'all';
  color: 'green' | 'orange' | 'purple' | 'blue' | 'pink' | 'lime';
  icon: string; // HABIT_ICONS 之一
  frequency: number[]; // 0=周日 … 6=周六
  createdAt: string; // ISO
  history: Record<string, boolean>; // YYYY-MM-DD → true
}
```

持久化 JSON 仅含 `{ habits, theme, notifications }`，与旧 `store.save()` 一致；`selectedDate` 每次打开默认为当天（旧应用同样不持久化选中日期）。

## 模块结构

```text
life-log-pwa/src/modules/habit/
├── types.ts                 # Habit / HabitState / HabitBackup / 统计类型
├── lib/
│   ├── store.ts             # 读写 habit_tracker_data、示例初始化、CRUD、打卡、订阅
│   ├── stats.ts             # 频率过滤、完成率、连续打卡、热力图数据
│   ├── date.ts              # 本地日期 YYYY-MM-DD、周日期条、周几常量
│   ├── crypto.ts            # @noble PBKDF2-SHA256(100k)+AES-256-GCM，兼容旧加密包
│   └── backup.ts            # 普通/加密备份构造、校验、还原与识别
├── components/              # 打卡视图、统计视图、偏好视图、习惯表单弹层等
├── HabitModule.tsx          # 模块入口（ll-module-root module-habit）
├── source.css               # 由旧 variables/style/components 适配后的未作用域样式源
└── index.css                # scope-css 生成并提交的 .module-habit 作用域样式
```

`scripts/scope-css.mjs` 的作用域列表加入 `habit`（`source.css` → `index.css`，生成后删除 `source.css`，与其余四模块一致）。根节点 `<div className="ll-module-root module-habit" data-theme={resolvedTheme}>`；主题 `dark`/`light`/`auto` 只写在该节点的 `data-theme` 上，`auto` 时监听 `matchMedia('(prefers-color-scheme: dark)')` 变化。模块自带变量（`--bg-app`、`--text-primary` 等）全部收进 `.module-habit`，不再使用 `:root`。旧 `html/body/#app` 的 `height: 100dvh / overflow: hidden` 规则改为模块内 `.habit-app` 的普通文档流布局，由 `.ll-main` 统一滚动；去掉加载圈、底部 Tab 栏与独立安装/更新提示，二级视图改用胶囊分段（打卡 / 统计 / 偏好），打卡视图头部提供「新建习惯」按钮（替代原悬浮 FAB，避免与生活簿底部导航叠压）。

## 状态与订阅

- `store.ts` 暴露单例 `habitStore`：`init()`、`getState()`、`subscribe(listener)`、`setSelectedDate()`、`addHabit()`、`updateHabit()`、`deleteHabit()`、`toggleCheck()`、`setTheme()`、`setNotifications()`、`replaceFromBackup()`、`exportData()`。
- `init()` 在 `habit_tracker_data` 缺失时写入 3 条示例习惯（与旧应用一致）；解析失败时以空习惯列表启动并记录错误，不崩溃、不在初始化时覆盖原始字符串。`init()` 幂等（React StrictMode 双执行不会重复写入示例）。
- 读取侧区分「无副作用读取」与「初始化」：`readHabitStorage()` 只返回解析结果（含 `missing` 标记），供今天页/我的页快照使用，不写示例数据；`habitStore.init()` 供打卡模块挂载时调用。
- 同标签页通过 `store.subscribe` 通知 React（`useSyncExternalStore`）；跨标签页监听 `window.storage` 事件（`key === 'habit_tracker_data'`）同步重读，保证与旧小日常同源并行时双向可见。今天页快照订阅同一修订号，打卡后立即刷新摘要与最近记录。

## 统计规则（与旧实现一致）

- 应打卡习惯：`createdAt` 的本地日期 ≤ 所选日期，且 `frequency` 为空或包含该日期星期几（旧数据缺 `frequency` 按每天处理）。
- 完成率：应打卡习惯中 `history[date]` 为真的占比，四舍五入百分比；无应打卡习惯为 0。
- 单习惯连续打卡：打卡日期升序去重，相邻相差 1 天连续；当前连续仅在最后打卡日为今天或昨天时有效；最长取历史最大。
- 整体连续：所有习惯打卡日期并集去重后同规则计算，并返回累计打卡天数（去重日期数）。
- 热力图：默认 90 天，支持 30/90；全部习惯模式按完成率映射 0–4 级（>0 且 ≤25 → 1，≤50 → 2，≤75 → 3，其余 → 4），单习惯模式已完成 4 级、未完成 0 级；累计次数：全部模式为去重打卡日期数，单习惯模式为该习惯打卡日期数。

## 路由与外壳集成

- `lib/route.ts`：`DailyModuleId = 'diary' | 'health' | 'habit'`；`#/daily/habit` 解析为 `habit`，其余保持既有回退规则（`#/daily` 默认日记）。
- `GroupPages.tsx`：日常分段增加「打卡」（`#/daily/habit`，`ListChecks` 图标），懒加载 `HabitModule`；分组描述文案同步为日记、健康与打卡。
- `App.tsx`：侧栏底部说明改为「日记 · 健康 · 打卡 · 物品 · 影音」；顶部主导航仍为四项（今天 / 日常 / 收藏 / 我的）。
- `TodayPage.tsx`：摘要网格变为五张卡（新增打卡：今日已打卡数 / 应打卡数与完成率、习惯总数），末张在双列网格中跨整行；`QUICK_ACTIONS` 增加「去打卡」→ `#/daily/habit`。
- `snapshot.ts`：`ModuleKey` 增加 `'habit'`，`LifeSnapshot.habit = { total, todayTotal, todayChecked, rate, totalChecks, latest? }`，无副作用读取 `habit_tracker_data`；最近记录流加入打卡活动：最近一次打卡（按 `history` 中最大日期，`detail` 为 `习惯名 · 累计打卡 N 天`，`stamp` 为 `YYYY-MM-DD`），没有打卡但有习惯时取最近创建的习惯（`kind: '习惯'`）。`formatActivityTime` 对纯日期显示 `M月D日`。`useLifeSnapshot` 结合 Dexie `useLiveQuery` 与打卡修订号（`useHabitRevision`）重算。

## 我的页与备份

- `MePage.tsx`：数据总览新增「打卡」卡（习惯数、今日打卡/应打卡、累计打卡天数）；导出区新增「打卡」卡，点击 `window.prompt('可选：输入密码加密备份…')`，留空或取消导出未加密 JSON，输入密码时用 `crypto.ts` 生成加密包；文件名为 `生活簿_打卡备份_${YYYY-MM-DD}.json`（加密加 `_encrypted` 后缀，沿用旧小日常命名习惯）。普通备份结构保持 `{ habits, theme, notifications, version: '1.0' }`，可被旧小日常导入；加密包保持 `{ encrypted: true, localOnly: true, cipher: 'AES-GCM-256-PBKDF2-SHA256', version: 1, data: base64 }`，可被旧小日常解密导入。
- 导入识别顺序：`diary-pwa-backup` → `health-log-pwa-backup` → `video-log-pwa-backup` → 收纳（含 `items`/`categories`/`locations`）→ 打卡加密包（`encrypted === true && localOnly === true && typeof data === 'string'`）→ 打卡普通备份（对象且 `Array.isArray(habits)`）。加密包用 `window.prompt` 要密码（取消则中止不改动数据），本地解密后若内容不是打卡备份则报错且不改动；校验通过后 `window.confirm` 二次确认，再整体替换习惯并恢复备份中存在的主题与通知开关（与旧 `importData` 一致），写入 `habit_tracker_data` 并通知订阅者。校验规则：`habits` 必须是数组，每项为对象且 `id`、`name` 为非空字符串；缺失的可选字段用默认值规范化（`quote=''`、`timeOfDay='morning'`、`color='green'`、`icon='droplet'`、`frequency=[0..6]`、`history={}`、`createdAt=now`）；`theme` 仅接受 `dark/light/auto`，`notifications` 仅接受布尔值；结构不符直接抛错。
- 加密依赖：生活簿 `package.json` 增加 `@noble/ciphers`、`@noble/hashes`（与旧小日常相同版本区间），`crypto.ts` 保持 `@noble` 纯 JS 实现以兼容 HTTP 局域网与 HTTPS 环境，不依赖 `crypto.subtle`。

## 样式适配要点

- 以旧 `variables.css`、`style.css`、`components.css` 为源，合并进 `source.css`：去掉 `:root`/`html`/`body`/`#app` 的整页尺寸与 `overflow: hidden`，改为 `.habit-app` 正常流；去掉加载圈、Tab 栏、FAB、安装/关于卡片相关规则；保留玻璃卡片、周日期条、习惯卡、完成圈动画、统计环、热力图网格、表单、弹层、通知开关、主题变量。
- 作用域脚本把 `:root` → `.module-habit`、`[data-theme=...]` → `.module-habit[data-theme=...]`，其余选择器加 `.module-habit` 前缀，动画名加 `habit-` 前缀；弹层 `.habit-overlay` 固定定位 `z-index: 300`，由 `app.css` 的模块浮层规则覆盖主导航。
- 打卡模块保留原有浅色/深色两套变量；在生活簿暖纸外壳中作为「玻璃打卡册」呈现，不引入外链字体或图片资源；旧应用图标资源不复制进生活簿（偏好页不再展示应用 logo）。

## 通知

偏好视图保留通知开关：仅当浏览器存在 `Notification` 时可用；开启时请求权限，授权成功后持久化并发送一条测试通知（标题「小日常通知开启成功！」），拒绝时保持关闭并提示；不支持或已保存开启但实际权限不是 `granted` 时重置为关闭并给出降级说明；不提供定时/周期提醒。测试通知的图标可由生活簿自身图标或省略，不引用旧应用 `assets/icons` 路径。

## 兼容、边界与风险

- 旧 `habit-tracker-pwa/` 目录、构建脚本、门户卡片与小日常规格不变；两个应用同源读写 `habit_tracker_data`，字段结构不增不减。
- 旧应用导出的普通/加密备份均可导入生活簿，生活簿导出的普通/加密备份也可被旧应用导入（结构、算法、字段完全一致）。
- 旧应用的 Service Worker 与离线壳只服务 `./habit-tracker-pwa/`；生活簿打卡模块不注册任何 Service Worker，离线由生活簿 `vite-plugin-pwa` 负责。
- React StrictMode 下模块挂载两次：`init()` 幂等，订阅在卸载时清理，`storage` 监听卸载时移除；不产生重复示例习惯或泄漏监听。
- 打卡模块内弹层使用 `position: fixed`，模块根不使用 `transform`，避免 fixed 定位参照错位；遮罩 `z-index: 300` 高于外壳底部导航（80）。
- 今天页与我的页对 `habit_tracker_data` 的读取全部 try/catch，损坏数据按空处理并置 `degraded` 提示，不覆盖可读数据。
