# Tasks

## 1. 规格与依赖

- [x] 1.1 建立 `merge-habit-into-life-log` 变更并写入 `proposal.md`、`specs/life-log-app/spec.md`、`design.md`、`tasks.md`，运行 `openspec validate merge-habit-into-life-log --strict` 通过。
- [x] 1.2 在 `life-log-pwa/package.json` 与 `package-lock.json` 增加 `@noble/ciphers`、`@noble/hashes`（与旧小日常同版本区间），`npm --prefix life-log-pwa ci` 通过。

## 2. 打卡数据层（数据组）

- [x] 2.1 在 `life-log-pwa/src/modules/habit/types.ts` 定义 `Habit`、`HabitState`、`HabitBackup`、统计与加密包类型；`lib/date.ts` 提供本地日期、周日期条与周几常量。
- [x] 2.2 实现 `lib/store.ts`：读写 `habit_tracker_data`、幂等 `init()`（缺省写入 3 条示例习惯）、`readHabitStorage()` 无副作用读取、习惯 CRUD、`toggleCheck`、主题/通知、订阅与跨标签 `storage` 同步。
- [x] 2.3 实现 `lib/stats.ts`：应打卡过滤、完成率、单习惯/整体连续打卡与累计天数、30/90 天热力图数据。
- [x] 2.4 实现 `lib/crypto.ts` 与 `lib/backup.ts`：@noble PBKDF2-SHA256(100k)+AES-256-GCM 加密包、普通/加密导出构造、备份严格校验与规范化、加密包识别与解密、整体还原。

## 3. 打卡界面层（界面组）

- [x] 3.1 实现 `HabitModule.tsx` 与 `components/`：胶囊导航「打卡 / 统计 / 偏好」、周日期条、按晨间/午后/晚间/全天分组的习惯卡与打卡圈、新建/编辑/删除习惯弹层（名称、寄语、6 配色、12 图标、时段、星期频率校验）、空状态。
- [x] 3.2 实现统计视图：今日完成率环、当前/最长连续、累计打卡、30/90 天热力图与全部/单习惯筛选（筛选习惯被删回退全部）。
- [x] 3.3 实现偏好视图：外观主题（深色/浅色/跟随系统，作用在模块根 `data-theme`）与通知开关（权限请求、测试通知、拒绝/不支持/权限不符降级说明）；备份提示指向「我的」页。
- [x] 3.4 迁移并适配模块样式到 `source.css`，把 `habit` 加入 `scripts/scope-css.mjs` 生成 `.module-habit` 作用域的 `index.css`，验证模块根布局流式滚动、弹层层级高于主导航、不影响外壳与其他模块。

## 4. 外壳集成（集成组）

- [x] 4.1 `lib/route.ts` 与 `GroupPages.tsx` 增加 `#/daily/habit` 与「打卡」分段；`App.tsx` 侧栏说明与分组文案同步；`app.css` 增加打卡浮层层级与今天页五卡适配。
- [x] 4.2 `lib/snapshot.ts` 增加打卡摘要（今日已打卡/应打卡、完成率、习惯数、累计天数）与最近打卡/习惯活动，无副作用读取且订阅打卡修订号；`TodayPage.tsx` 增加打卡摘要卡与「去打卡」快捷入口，`formatActivityTime` 支持纯日期。
- [x] 4.3 `MePage.tsx` 增加打卡数据卡、导出（可选密码加密）与导入自动识别（普通/加密备份，提示密码本地解密，校验确认后整体替换）；同步更新导入/隐私说明文案。

## 5. 验证与收尾

- [x] 5.1 `npm --prefix life-log-pwa run build`（含 `tsc -b`）与 `npm --prefix life-log-pwa run lint` 通过。
- [x] 5.2 生产构建预览下用 390×844 与 1440×1200 走查：新建/编辑/删除习惯、今天打卡与周内补打、频率过滤、统计与 30/90 天热力图、主题与通知降级、弹层层级与滚动，控制台无未捕获错误。
- [x] 5.3 数据与备份专项：`habit_tracker_data` 与旧应用字段一致且刷新持久化；普通/加密备份导出→导入往返一致；加密备份错密码/损坏 JSON 不改动现有习惯；今天页在无存档时不写入示例数据。
- [x] 5.4 更新 `life-log-pwa/README.md`、根 `README.md`、`AGENTS.md`、`DEVELOPMENT.md` 中生活簿模块数、路由、备份与冒烟说明；确认 `habit-tracker-pwa` 与山河集章未被改动。
- [x] 5.5 勾选任务，运行 `openspec archive merge-habit-into-life-log --yes`、`openspec validate --all --strict`、`openspec list`，确认 `git status` 无构建产物与临时文件后提交。
