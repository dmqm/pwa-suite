# Design

## Context

门户是纯静态的 `index.html` + `css/style.css` + 原生 ES module，没有构建步骤，也没有根级依赖；`js/app.js` 目前把 `js/config.js` 的 `APPS` 渲染成一列玻璃卡片。主题由 `data-theme`、`localStorage` 和 `prefers-color-scheme` 控制；`sw.js` 以 `pwa-hub-v6` 预缓存门户资源，并通过 `SUB_APPS` 放行 7 个子应用路径。部署在 GitHub Pages 的 `/pwa-suite/` 子目录，所有相对路径依赖 `base: './'`。子应用互不依赖，也没有测试套件。

本次只动门户。动机与范围见 `proposal.md`，行为契约见 `specs/app-center-portal/spec.md`。

## Goals / Non-Goals

**Goals:**

- 用零依赖的原生 HTML/CSS/JS 做出手机桌面式启动器：4 列网格、底部 Dock、按需详情。
- 建立一套可维护的 SVG 应用图标体系，并让门户安装图标与页头品牌标记使用同一构图。
- 把原先卡片里的副标题、描述、标签迁到可访问的模态浮层，首页只保留图标 + 名称。
- 保持离线可用、明暗主题、相对路径和现有应用 URL 不变。

**Non-Goals:**

- 不做子应用内部、子应用 manifest/图标或应用功能改动。
- 不引入框架、构建步骤、Web 字体、图标字体或运行时依赖。
- 不做 PNG 安装图标栅格化、应用排序/拖拽、文件夹、搜索、最近使用记录或云同步。
- 不做复杂的页面切换动画；只保留按压/悬停反馈和一次轻量的网格入场。

## Decisions

### 1. 网格与分页：CSS Grid + 每页 8 个

应用网格使用 `grid-template-columns: repeat(4, minmax(0, 1fr))`，每页最多 8 个（2 行 × 4 列）。`js/app.js` 把 `APPS` 按 8 个一组切页，只渲染当前页；页数大于 1 时才渲染圆点，圆点是带 `aria-label="第 N 页"` 的按钮。当前 7 个应用只有一页，因此不出现圆点。

- 备选：把所有应用放在一页，靠纵向滚动。放弃，因为应用增加后桌面感会消失，且用户明确要“抽屉/桌面”形态。
- 备选：CSS 横向 scroll-snap 分页。放弃，因为圆点与键盘/触摸的同步更复杂，首版用 JS 切页更可控。

### 2. 数据模型：`icon` + `emoji` + `dock`

`js/config.js` 的每个条目增加：

- `icon`: `./icons/apps/<id>.svg`，网格与 Dock 使用的主图标。
- `emoji`: 原 `icon` 字段改名为 `emoji`，作为 SVG 加载失败时的回退，不参与正常渲染。
- `dock`: 布尔值，标记是否进入底部 Dock。

Dock 默认放 4 个日常/创作工具：小日常打卡、我的物品、小日记、ImageHub；动物消除、全国景点收集、太空奥德赛留在网格。Dock 中的应用仍然出现在网格里，形成“任务栏固定项 + 全部应用列表”的关系，避免用户以为应用被隐藏。

- 备选：Dock 应用从网格中移除。放弃，因为 7 个应用去掉 4 个后网格只剩 3 个，页面显得残缺，且不符合“全部应用可发现”的目标。
- 备选：把 Dock 选择写死在 HTML。放弃，因为增删应用时要改两处，违背 `js/config.js` 作为唯一数据源的现有约定。

### 3. 图标：独立 SVG 文件，彩色底板 + 白色线性符号

每个应用一个 `96×96` viewBox 的 SVG：圆角底板使用该应用的 `color` 生成的深浅渐变，符号用白色、约 `2.4px` 圆头描边，加一层顶部内高光。图标通过 `<img>` 引入，避免内联 SVG 的 `id` 冲突；`img` 加载失败时由 `onerror` 替换为 `emoji` 回退。

- 备选：保留 emoji，装进彩色底板。放弃，因为 emoji 在不同平台字形差异大，无法形成统一品牌。
- 备选：图标字体。放弃，因为增加资源与无障碍负担，且 7 个图标不值得。

门户图标 `icons/icon.svg` 改为深色底上的 2×2 四色块（绿、蓝、陶土、琥珀），对应四类应用；`icons/icon-maskable.svg` 使用全出血背景，内容收在中心 80% 安全区内。页头品牌标记用同样的 2×2 构图内联 SVG，保证与安装图标一致。

### 4. 详情与关于：原生 `<dialog>` + 单一可复用浮层

页面放两个 `<dialog>`：`#app-dialog` 和 `#about-dialog`。应用详情由 `js/app.js` 从 `APPS` 填充标题、副标题、描述、标签和“打开应用”链接；`showModal()` 负责模态、焦点约束和背景 inert。关闭时把焦点还给触发元素。点击遮罩关闭通过监听 `dialog` 的点击坐标判断；打开时给 `<html>` 加 `dialog-open` 类锁滚动。

每个网格条目是一个 `.app-tile` 容器，里面是 `<a class="app-link">`（图标 + 名称）和 `<button class="app-info">`（图标角上的信息按钮），避免按钮嵌套在链接里。信息按钮在鼠标悬停/键盘聚焦时出现，在 `(hover: none)` 的触摸设备上常显；长按图标 500ms 也打开详情，长按后抑制随后的 click 导航。

- 备选：CSS tooltip / popover。放弃，因为移动端、键盘和长描述都不好处理。
- 备选：详情用独立页面。放弃，因为会破坏“桌面启动器”的单页心智，也增加路由。

### 5. 视觉系统：中性桌面 + 唯一高饱和的图标

- 颜色（light）：canvas `#EDF0F3`，surface `rgba(255,255,255,0.72)`，ink `#14181D`，secondary `#5D6672`，hairline `rgba(20,24,29,0.08)`，focus `#2F6BFF`。
- 颜色（dark）：canvas `#0D1116`，surface `rgba(26,32,40,0.72)`，ink `#F2F5F8`，secondary `#9AA6B2`，hairline `rgba(255,255,255,0.10)`，focus `#6E9BFF`。
- 背景：24px 间距的细点阵 + 顶部一层极淡的多色径向晕染（应用色，透明度 6%–8%），不再使用大面积渐变 blob。
- 字体：正文用系统无衬线；品牌标题和分区标签用 `ui-rounded, "SF Pro Rounded", "PingFang SC", ...`，给启动器一点圆润感。应用名称单行省略，`title` 保留全名。
- 布局：内容最大宽度 560px 居中；页头非粘性；网格 `gap: 22px 8px`；图标 56px（<360px）/64px（≥360px）/72px（≥600px）；Dock 固定在底部，`padding-bottom: calc(12px + safe-area-inset-bottom)`，主体预留 120px 底部空间。
- 动效：网格整体一次 200ms 淡入上移；图标悬停 `translateY(-2px)`、按压 `scale(0.96)`；`prefers-reduced-motion` 下全部关闭。没有逐卡片入场、没有无限动画。

- 备选：保留现有玻璃卡片，只把列数改成 4。放弃，因为卡片阴影和描述会把桌面感拉回“文档目录”。
- 备选：做 iOS 像素级克隆（状态栏、页码点、Dock 反光）。放弃，因为 7 个应用不需要伪状态栏，且像素级克隆缺少自己的识别度。

### 6. 主题初始化：`<head>` 内联脚本防闪烁

在 `<head>` 里放一段极小的内联脚本，读取 `localStorage.pwa_hub_theme` 或 `prefers-color-scheme`，在样式表绘制前设置 `document.documentElement.dataset.theme`。`js/app.js` 只负责切换、持久化和监听系统变化，避免现有的暗色首屏白闪。

### 7. 缓存与清单

`sw.js` 的 `CACHE_NAME` 升到 `pwa-hub-v7`，`PRECACHE` 增加 `icons/apps/*.svg` 和 `icons/icon-maskable.svg`。`manifest.json` 的 `icons` 拆成 `any` + `maskable` 两项，`background_color`/`theme_color` 更新为新配色。`SUB_APPS` 不变。

- 风险点：`cache.addAll` 是原子的，任何一个图标路径写错都会让 SW 安装失败。实施后用脚本逐一检查 `PRECACHE` 的文件是否存在、HTTP 200。
- 备选：在 SW 里动态枚举图标。放弃，因为静态 SW 无法读目录；手动列表加注释更简单。

### 8. 验证方式

没有测试套件，验证分三层：

1. 静态检查：`node --check js/app.js`、`node --check js/config.js`，用 Node 解析 `manifest.json`，检查 `PRECACHE` 中每个相对路径对应文件存在。
2. 浏览器检查：`python -m http.server 8000` 起门户，用本机 Edge（Playwright `channel: 'msedge'`）在 320/375/768/1280 宽度截图；检查明暗主题、Dock 固定、详情/关于浮层、键盘 Tab 顺序、长按、`prefers-reduced-motion`。
3. 离线检查：首次加载后切 DevTools offline 刷新，确认网格仍渲染；确认 `/habit-tracker-pwa/` 请求不被门户 SW 接管。

截图与检查脚本放 `C:\Users\admin\AppData\Local\Temp\opencode\` 下，不提交进仓库。

## Risks / Trade-offs

- [320px 下 4 列过挤] → 图标在 <360px 降到 56px，名称单行省略，网格 gap 收窄；用 320px 截图验收。
- [长按与浏览器上下文菜单/文本选择冲突] → 图标区域 `user-select: none`、`-webkit-touch-callout: none`；只在 `pointerdown` 计时 500ms，`pointermove`/`pointerup` 取消；长按后抑制 click。
- [SVG 渐变 `id` 冲突] → 每个图标独立文件并通过 `<img>` 引入，不内联。
- [图标 404 导致 SW 安装失败] → `PRECACHE` 路径与文件一一核对；`img` 的 `onerror` 回退保证即使运行时缺图也不破版。
- [Dock 遮挡内容] → 主体 `padding-bottom` 预留 Dock 高度 + 安全区；Dock 使用 `position: fixed` 而非覆盖式绝对定位。
- [对话框打开时背景仍可滚动（iOS）] → 打开时给根元素加 `dialog-open` 并设 `overflow: hidden`；关闭时移除。
- [暗色首屏闪烁] → `<head>` 内联主题脚本先于样式表执行。
- [图标体系后续扩展成本] → 新应用只需在 `js/config.js` 加条目、在 `icons/apps/` 放一个同构 SVG，并在 `sw.js` 的 `PRECACHE` 补一行。

## Migration Plan

1. 先落 `js/config.js` 的 `icon`/`emoji`/`dock` 字段和 7 个 SVG 图标，保证旧页面即使未改也能继续用 emoji 回退。
2. 重写 `index.html` 与 `css/style.css`，再改 `js/app.js` 的渲染、分页、Dock、浮层和长按逻辑。
3. 更新 `manifest.json`、`icons/icon.svg`、`icons/icon-maskable.svg`，最后把 `sw.js` 缓存版本从 `v6` 升到 `v7` 并补齐预缓存。
4. 本地 320/375/768/1280 + 明暗 + 键盘 + 离线全量验收后再提交；回滚只需还原上述 7 个文件与 `icons/` 目录。

## Open Questions

无。需要用户后续确认的只有 Dock 默认四个应用是否符合日常使用习惯，这不改变规格或任务拆分，可在实施后直接调 `js/config.js`。
