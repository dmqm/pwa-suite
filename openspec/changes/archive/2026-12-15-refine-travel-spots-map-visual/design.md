# Design

## Context

- 地图由 `src/js/map.js` 在 `#map-svg` 内联生成：每省四条同形状 path（base / texture / fog / border）+ 标签组 + 标记层；缩放平移修改 `viewBox`，标记与文字按 `screenScale()` 反向缩放保持屏幕大小。
- 现有视觉：`.atlas-stage` 绿色径向渐变 + CSS 64px 方形网格；`.province-base` 纯色填充（`#163024` / `#235039` / `#2f6444`）；`#terrain-texture` 为两条正弦曲线；`#fog-texture` 为 9px 圆点；边界单层细线；全国档徽记为深色圆 + 细进度弧；省名 sans-serif 低透明度。
- 约束：单文件构建（CSS/JS/数据全内联）、离线、零运行时依赖、不引入图片素材与外部字体、`prefers-reduced-motion` 降级、移动端可用。

## Goals / Non-Goals

**Goals:**

- 第一眼看去像一张有光照、有地形起伏、有纸质触感的深色舆图，而不是平涂色块拼图。
- 雾区、已涉足、走遍、想去、无 5A 五种地块状态在质感与明度上清晰可辨，同时保持原有交互与文字对比度。
- 纹理与光照全部由内联 SVG 程序化生成或 CSS 渐变/数据 URI 实现，单文件体积几乎不增。

**Non-Goals:**

- 不改地图数据、投影算法、缩放阈值、聚合规则与手势逻辑。
- 不做在线瓦片、真实高程数据、卫星图或第三方地图 SDK。
- 不重做 HUD、抽屉、图鉴、清单等地图外的界面。
- 不改变任何可访问性语义（`aria-label`、`tabindex`、标题文本）。

## Decisions

### 光照：地图坐标系内的统一渐变

每个省份仍是一层 path，填充改为 `fill: url(#land-fog | #land-lit | #land-done | #land-want | #land-plain | #land-selected)`。渐变用 `gradientUnits="userSpaceOnUse"` 以整张图（0,0 → home.w, home.h）为坐标，保证左上光源方向在所有省份上一致，而不是各省自成一格。每色阶 3 个色标：左上亮、中部本色、右下暗，明度差控制在 10% 左右，避免花哨。

### 地形浮雕与云雾：pattern 内的静止滤镜瓦片

- 地形：`<filter id="relief-filter">` 用 `feTurbulence`（fractalNoise，多倍频，`stitchTiles="stitch"`）接 `feDiffuseLighting`（`feDistantLight` 方位 315°、仰角 58°）生成浮雕灰度，放进 280×280 的 `<pattern id="terrain-texture">` 平铺。`.province-texture` 以低不透明度 + `mix-blend-mode: soft-light` 叠在底色上。
- 雾区：`<filter id="fog-filter">` 用低频 `feTurbulence` + `feColorMatrix` 生成不均匀的云雾斑块，叠加一层深色纱幕，放进 320×320 的 `<pattern id="fog-texture">`，替换规则圆点。雾层透明度仍由既有 `--fog` 变量控制。
- 性能：滤镜只作用于 pattern 内的小瓦片，浏览器按瓦片栅格化缓存，不随省份数量或平移逐帧重算；`patternTransform` 仍按 `unitsPerPx` 缩放以保持屏幕纹理密度。

### 纵深：投影、边缘光与外发光

- `.map-land` 图层组整体加 `filter: drop-shadow(0 10px 20px rgba(0,0,0,.45)) drop-shadow(0 0 10px rgba(86,190,146,.14))`：`drop-shadow` 基于整组 alpha 轮廓，不会在省界内部产生多余的影线。
- 省界之外新增 `.province-glow` 层（同样 `d`），平时透明；已涉足时金色低不透明度宽描边、走遍时加亮，形成外发光，避免对每条 path 使用高斯模糊。
- 走遍边界保留 1.9× 宽度；选中态用独立 `#land-selected` 渐变 + 标签提亮。

### 经纬网与纸纹

- 经纬网在 `mount()` 中用既有的 `project()` 生成：经线每 10°（70°E–140°E）、纬线每 10°（10°N–60°N），细采样折线，`vector-effect: non-scaling-stroke` 保持屏幕 1px 视觉粗细，位于所有地图图层之下，低对比度。
- 纸纹用 CSS `data:image/svg+xml` 极小噪声纹理（`feTurbulence` 渐变透明度）铺在 `.atlas-stage::before`，`mix-blend-mode: soft-light`，`pointer-events: none`；暗角放在 `::after`。移除原方形网格。

### 字体与徽记

- 新增 `--serif` 字体栈（`"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", "SimSun", serif`），只用于省名、徽记数字与品牌标题；不加载网络字体，系统无衬线兜底。
- 省名按领地状态写 `data-state` 到标签组：雾区更暗、已涉足提亮、走遍偏暖象牙金；文字保留深色描边光晕（`paint-order: stroke`）保证可读。
- 徽记结构：阴影圆 + 径向渐变底圆 + 外描边 + 内细环 + 半透明高光弧 + 进度环弧（去过段前再叠一条更宽的柔光弧）+ 衬线数字。所有尺寸继续按 `unitsPerPx` 计算，屏幕观感稳定。
- 景点标记：去过加外圈光晕圆（低不透明度翠绿）+ 暖色描边；想去用琥珀径向渐变；未去保持低饱和灰绿。描边宽度按 `unitsPerPx` 写入，避免放大后变粗。

## Risks

- 部分旧浏览器对 pattern 内滤镜或 `mix-blend-mode` 支持不完整：纹理退化为纯色渐变，底色与可读性不受影响。
- `filter: drop-shadow` 对整组在个别移动设备上可能略增合成开销；影响范围仅陆地图层组，且不含逐帧滤镜更新。
- 单文件构建体积增量预计 < 5 KB（gzip < 2 KB），构建后实测记录。
