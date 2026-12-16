# Tasks

## 1. 数据模型与图标资产

- [x] 1.1 更新 `js/config.js`：把原 `icon` 字段改名为 `emoji` 作为回退，为 7 个应用增加 `icon`（`./icons/apps/<id>.svg`）和 `dock` 布尔值，默认把 `habit-tracker`、`my-things`、`diary`、`image-hub` 标记为 `dock: true`。验证：把文件复制为临时 `.mjs` 后用 Node 导入，断言 `APPS.length === 7`、每条都有非空 `icon`/`emoji` 且 `dock` 为布尔值。
- [x] 1.2 新建 `icons/apps/` 下 7 个 `96×96` SVG 图标（habit-tracker、my-things、image-hub、diary、animal-match、travel-spots、space-odyssey），统一“应用色圆角底板 + 白色线性符号 + 顶部内高光”。验证：用 Node 检查每个文件含 `<svg` 与 `viewBox="0 0 96 96"`；用 Edge 打开临时 contact sheet，确认 7 个图标在 56/64/72px 下不裁切、风格一致。
- [x] 1.3 重绘门户图标 `icons/icon.svg`（2×2 四色块）并新建 `icons/icon-maskable.svg`（全出血背景、内容收在中心 80% 安全区）。验证：用 Edge 的临时预览页分别套用圆形和圆角遮罩截图，确认图形不被裁切；确认页头品牌 SVG 使用同一构图与四种颜色。

## 2. 启动器页面结构与视觉

- [x] 2.1 重写 `index.html`：页头包含 2×2 品牌标记、标题、关于按钮、主题切换按钮；主体包含应用网格容器与分页圆点容器；底部包含 Dock 导航；页面末尾放应用详情和关于两个 `<dialog>`；删除 hero、tips、footer；在 `<head>` 中加入防闪烁的内联主题初始化脚本。验证：`python -m http.server 8000` 后打开 `http://127.0.0.1:8000/`，确认 DOM 中存在 `#app-grid`、`#page-dots`、`#app-dock`、`#app-dialog`、`#about-dialog` 和主题切换按钮，且不再有 `.hero` / `.tips`。
- [x] 2.2 重写 `css/style.css` 的基础层：明暗主题 token、点阵背景 + 顶部极淡应用色晕染、页头排版、4 列网格、图标尺寸（56/64/72px）、应用名称单行省略、焦点环。验证：在 Edge 320/375/768/1280 宽度下截图，确认网格始终 4 列、名称不重叠、页头不遮挡内容；明暗主题切换后文字对比度正常。
- [x] 2.3 补齐 `css/style.css` 的组件层：底部固定 Dock、分页圆点、`<dialog>` 与遮罩、打开对话框时的滚动锁、`prefers-reduced-motion`、`(hover: none)` 下信息按钮常显。验证：在 375px 宽度下截图确认 Dock 不遮挡最后一排图标且避让底部安全区；开启系统“减少动态效果”后确认无位移动画；用键盘 Tab 确认焦点环可见。
- [x] 2.4 对第 2 组做一次跨宽度/主题的视觉验收：320、375、768、1280 四个宽度 × 明/暗两套主题，共 8 张截图，检查 4 列网格、Dock、页头、背景点阵和文字截断。验证：截图保存到 `C:\Users\admin\AppData\Local\Temp\opencode\pwa-suite-redesign\`，逐张检查无重叠、无横向滚动、无高饱和大面积色块。

## 3. 渲染、主题与交互

- [x] 3.1 改写 `js/app.js` 的渲染层：从 `APPS` 生成网格与 Dock，按每页 8 个分页，页数大于 1 时才渲染可点击圆点；Dock 只渲染 `dock: true` 的条目；SVG 加载失败时用 `emoji` 回退。验证：本地页面显示 7 个网格条目和 4 个 Dock 条目，控制台无报错；临时把 `APPS` 复制成 9 条后刷新，确认出现 2 页圆点且点击可切换，再还原。
- [x] 3.2 在 `js/app.js` 实现详情/关于浮层：信息按钮和长按（500ms）打开应用详情，关于按钮打开关于浮层；`showModal()`、遮罩点击关闭、Escape 关闭、关闭后焦点回到触发元素、打开时锁定背景滚动；长按后抑制随后的导航 click。验证：用 Edge 手动点击信息按钮、长按图标、按 Escape、点击遮罩，确认浮层开合与焦点返回正确；长按后页面没有跳转到子应用。
- [x] 3.3 在 `js/app.js` 完成主题逻辑：保留 `pwa_hub_theme` 键，切换时更新 `data-theme` 和 `localStorage`，系统主题变化仅在用户未手动选择时跟随；删除旧的主题初始化重复逻辑，避免与 `<head>` 内联脚本冲突。验证：首次访问（清空 localStorage）在暗色系统下直接显示暗色；手动切到亮色后刷新仍为亮色；清除选择后随系统变化。
- [x] 3.4 用 Playwright（`C:\Users\admin\code\.tools\browser-bridge\node_modules\playwright-core`，Edge 通道）跑交互脚本：点击图标导航、信息按钮打开详情、Escape 关闭并焦点返回、Tab 顺序覆盖主题/关于/图标/信息按钮/Dock、触摸长按打开详情、`prefers-reduced-motion` 下无位移。验证：脚本退出码 0，截图和日志保存到 `C:\Users\admin\AppData\Local\Temp\opencode\pwa-suite-redesign\`。

## 4. PWA 图标、清单与缓存

- [x] 4.1 更新 `manifest.json`：`icons` 拆成 `icons/icon.svg`（`any`）和 `icons/icon-maskable.svg`（`maskable`），同步 `background_color` / `theme_color` 为新配色；保留 `start_url`、`scope`、`display`。验证：用 Node 解析 JSON 成功，断言两个图标条目和 `purpose` 正确；用 Edge DevTools Application → Manifest 检查无图标错误。
- [x] 4.2 更新 `sw.js`：`CACHE_NAME` 升到 `pwa-hub-v7`，`PRECACHE` 增加全部 `icons/apps/*.svg` 和 `icons/icon-maskable.svg`；`SUB_APPS` 保持不变。验证：用 Node 脚本提取 `PRECACHE` 并逐一检查文件存在；本地服务器下对每个路径请求确认 HTTP 200；DevTools 离线刷新后网格仍渲染。
- [x] 4.3 同步 `README.md`：仓库结构补 `icons/apps/`，门户说明改为“4 列图标网格 + 常用 Dock”，如安装图标仍为 SVG 则注明不生成 PNG。验证：按 README 的门户预览命令 `python -m http.server 8000` 能打开新首页；文中路径与实际文件一致。

## 5. 集成验收

- [x] 5.1 全量手工/脚本验收：320/375/768/1280 × 明暗主题、键盘焦点、长按、详情/关于、离线刷新、`/habit-tracker-pwa/` 不被门户 SW 接管、Manifest 图标。验证：所有检查通过，证据（截图、日志、命令输出）落盘到 `C:\Users\admin\AppData\Local\Temp\opencode\pwa-suite-redesign\`，并在交付说明中列出。
- [x] 5.2 运行 `openspec validate redesign-app-center-home-screen --strict`，修复所有 warning/error。验证：命令退出码 0。
- [x] 5.3 检查改动范围：`git status --short` 与 `git diff --stat` 只包含门户文件（`index.html`、`css/`、`js/`、`icons/`、`manifest.json`、`sw.js`、`README.md`），不包含子应用源码、`dist/`、`_site/` 或新增依赖。验证：`git status --short` 输出与预期一致，无子应用目录改动。
