# Design

## Context

门户是零依赖静态页：`index.html` + `css/style.css` + `js/app.js` + `js/config.js`，数据源是 `APPS` 数组，构建与部署不参与门户本身。当前界面按 iOS 桌面实现：4 列图标网格、每页 8 个、底部 Dock、ⓘ/长按详情浮层。仓库没有测试套件，验证方式是本地静态服务器 + 浏览器手测（窄屏、平板、桌面、明暗主题、离线）。

目标是把门户从「模拟手机」改成「应用目录」：全部应用一页呈现，说明直接可见，宽窄屏都自然。

## Goals / Non-Goals

**Goals:**

- 任意视口下都能在一页内看到全部应用，无分页、无截断。
- 每张卡片直接给出打开决策所需的信息：图标、名称、副标题、描述、标签。
- 移除重复入口（Dock）与多余手势（ⓘ、长按），点击卡片即打开应用。
- 保留既有的主题、关于浮层、离线缓存、图标回退与键盘可访问性。
- 数据结构收敛：`APPS` 不再包含只有旧 UI 消费的字段。

**Non-Goals:**

- 不新增搜索、筛选、排序、收藏或分类分组。
- 不引入框架、构建步骤、运行时依赖或外部字体/图标。
- 不修改任何子应用、构建脚本或 GitHub Pages 工作流。
- 不做应用使用统计、最近打开或动态排序。

## Decisions

### 1. 自适应卡片目录，一页展示全部应用

`APPS` 全量渲染为 `<ul class="app-catalog">` 下的 `<li>`，每项一个 `<a class="app-card">`。网格用 `repeat(auto-fill, minmax(280px, 1fr))`：容器约 1040px 时 3 列，600px 左右 2 列，320px 时 1 列；列数由 CSS 决定，JS 不感知视口。

不分页：应用总数就是列表长度，DOM 一次渲染完。当前 10 个应用，未来增长到几十个也只是自然滚动。

### 2. 卡片即详情，整卡是唯一交互目标

卡片内直接排版名称、副标题、描述与标签；链接的 `aria-label` 使用「名称，副标题」，避免读屏把整段描述和标签连读。删除 ⓘ 按钮、长按手势和应用详情 `<dialog>`；关于说明保留独立 `<dialog>`。

卡片悬停只做 2px 上浮与边框着色，按压轻微缩放；`prefers-reduced-motion` 下只保留颜色/透明度变化。

### 3. 删除 Dock 与 `dock` 字段

Dock 与网格重复展示应用，只对 `dock: true` 的 4 个应用生效，既冗余又造成隐性分级。删除后所有应用在目录中平权；`js/config.js` 同步删除 `dock` 字段，避免留下无消费者的数据。

### 4. 数量与文案动态化

目录标题旁显示 `${APPS.length} 个应用`，由 JS 按清单渲染；页头导语保持静态短句。关于浮层文案不写死数量，新增或移除应用时无需改 HTML。

### 5. 保留关于浮层与主题

关于浮层是说明性内容，不是手机隐喻；沿用现有 `<dialog>`、焦点约束、遮罩关闭与焦点返回逻辑。主题切换、`localStorage` 持久化与 `theme-color` 同步保持不变。

### 6. 缓存与安装清单

改了 `index.html`、`css/`、`js/`，按既有约束把 `CACHE_NAME` 从 `pwa-hub-v14` 递增到 `pwa-hub-v15`，预缓存列表不变。`manifest.json` 删除 `orientation: "portrait"`，避免安装后在横屏/桌面窗口被强制竖屏；安装图标与 `any`/`maskable` 声明不动。

## Risks / Trade-offs

- **单列窄屏卡片变高**：10 张卡片在手机上需要滚动。以「说明直接可见」换取信息密度，符合目录语义；卡片高度控制在图标 52px + 两行文字左右。
- **读屏信息量**：链接 `aria-label` 只读名称与副标题，描述和标签仍作为可见文本存在；需要完整信息时可继续向下浏览，不牺牲可访问名称的简洁性。
- **旧缓存**：已安装的门户在 SW 更新后才会拿到新页面；`skipWaiting` + `clients.claim` 与版本递增沿用现有策略。

## Migration Plan

1. 先落地 OpenSpec 变更（本目录）并通过 `openspec validate redesign-portal-catalog --strict`。
2. 重写 `index.html`、`css/style.css`、`js/app.js`，清理 `js/config.js` 的 `dock` 字段。
3. 递增 `sw.js` 缓存版本，调整 `manifest.json`。
4. 本地 `python -m http.server 8000` 在 320px、768px、1280px 与明暗主题下回归；确认关于浮层、键盘焦点、图标回退和离线可用。
5. 更新 `README.md`；实现完成后归档变更，把规格合并回 `openspec/specs/app-center-portal/spec.md`。
