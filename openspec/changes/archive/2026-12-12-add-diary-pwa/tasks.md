# Tasks

## 1. 脚手架与 PWA 基础

- [x] 1.1 以 `my-things-pwa` 为模板创建 `diary-pwa/`（`package.json`、`vite.config.ts`、`tsconfig*.json`、ESLint 配置、`index.html`、`src/main.tsx`、`src/App.tsx`、`icon.svg`），应用名改为「小日记」；验证：`npm --prefix diary-pwa install` 后 `npm --prefix diary-pwa run build` 通过（含 `tsc -b`）
- [x] 1.2 配置 `vite-plugin-pwa`（`registerType: 'autoUpdate'`、中文 manifest、`base: './'`）；验证：构建后 `diary-pwa/dist/` 存在 `manifest.webmanifest` 与 `sw.js`，且入口资源引用为相对路径
- [x] 1.3 建立基础布局与导航（列表 / 日历 / 设置）、全局样式与中文文案；验证：`npm --prefix diary-pwa run lint` 与 `run build` 通过，浏览器打开可切换三个视图
- [x] 1.4 编写 `diary-pwa/README.md`（功能、开发/构建命令、数据仅本地说明）；验证：README 中每条命令按原文执行可通过

## 2. 数据层

- [x] 2.1 实现 Dexie 数据库 `DiaryDatabase`：`entries`（`id, date, *tags, updatedAt`）、`photos`（`id, entryId`）、`settings`（`key`）；验证：`run build` 通过，浏览器新建一条记录后刷新仍存在
- [x] 2.2 实现条目 CRUD 与删除条目时在同一事务中级联删除 `photos`；验证：删除含图条目后 DevTools → IndexedDB 中该 `entryId` 的 photos 记录为 0
- [x] 2.3 实现设置项读写（提醒开关、提醒时间、当天已提醒日期）；验证：修改设置后刷新页面仍保留

## 3. 日记编辑与浏览

- [x] 3.1 实现新建/编辑/删除日记表单（按日期、正文、保存与确认删除）；验证：手工新增→刷新→编辑→删除，列表同步变化
- [x] 3.2 实现默认倒序列表与同日多篇展示；验证：创建同日两条不同时间条目，列表按时间从新到旧排列
- [x] 3.3 实现心情与天气选择及列表/详情展示；验证：选择后保存，重新打开条目标记仍在
- [x] 3.4 实现自绘月历视图，有日记的日期打点，点击定位当天条目；验证：在跨月日期各建一条，日历切月后打点与跳转正确

## 4. 标签与检索

- [x] 4.1 实现标签输入、保存与按标签过滤；验证：给两条日记打不同标签，按标签筛选只显示对应条目
- [x] 4.2 实现关键词（正文/标签，不区分大小写）与日期范围检索，含组合条件与空状态；验证：关键词 + 标签 + 日期范围组合筛选结果正确，无匹配显示空状态
- [x] 4.3 在检索区域补充中文空状态与清除筛选交互；验证：`run build` 通过，手工清空条件后恢复完整列表

## 5. 图片附件

- [x] 5.1 实现 `compressImage`（最长边 1600px、JPEG 0.75、失败降级提示）；验证：上传 4MB 以上照片后 IndexedDB 中 Blob 明显变小且可正常显示
- [x] 5.2 实现条目添加/预览/移除图片，展示时创建并在卸载时释放 object URL；验证：添加两张图后切换页面无报错，移除后详情不再显示
- [x] 5.3 确认图片链路无网络上传；验证：DevTools Network 过滤 `Img`/`Fetch`，添加与查看图片期间无外部请求

## 6. 备份导出与导入

- [x] 6.1 实现 JSON 导出（`format: 'diary-pwa-backup'`, `version: 1`，图片转 dataUrl）与 Markdown 导出；验证：下载文件可解析，JSON 中条目数与界面一致
- [x] 6.2 实现 JSON 导入：先完整校验 `format`/`version`/结构，再单事务按 `id` 合并；验证：合法备份导入后条目与图片恢复；构造非法 JSON 导入后现有数据不变且有错误提示

## 7. 每日提醒

- [x] 7.1 实现提醒开关、时间设置与通知权限申请；验证：授权后到点出现通知，拒绝后开关自动关闭且日记功能正常
- [x] 7.2 实现启动时与运行中每分钟的到点检查，并记录当天已提醒避免重复；验证：把提醒时间设为 1 分钟后，仅收到一次通知；刷新后当天不再重复提醒
- [x] 7.3 在设置页写明「应用关闭时无法后台提醒」的限制；验证：文案在设置页可见

## 8. 门户集成

- [x] 8.1 修改 `js/config.js` 增加日记卡片（`url: './diary-pwa/'`）、`sw.js` 的 `SUB_APPS` 增加 `'diary-pwa'` 且 `CACHE_NAME` 升为 `pwa-hub-v3`；验证：`grep` 确认两处修改，门户页面出现新卡片
- [x] 8.2 修改 `scripts/build-site.sh` 增加 `build_app "diary-pwa"`、根 `package.json` 增加 `dev:diary` / `build:diary`、`README.md` 访问地址表；验证：`npm run build:diary` 通过，README 新增行与实际 URL 一致
- [x] 8.3 全量构建与门户联调；验证：用 Git Bash 执行 `bash scripts/build-site.sh`，产物含 `_site/diary-pwa/`；本地起门户后点击卡片可进入且不被门户 SW 拦截

## 9. 集成验收

- [x] 9.1 按规格逐项手工走查（新建/编辑/删除、日历、心情天气、标签检索、图片、导出导入、提醒、离线打开）；验证：每项结果与 `specs/personal-diary/spec.md` 场景一致，记录走查结果到 `diary-pwa/README.md` 或变更说明
- [x] 9.2 运行 `npm --prefix diary-pwa run lint` 与 `npm --prefix diary-pwa run build`；验证：两条命令退出码均为 0
