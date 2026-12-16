# Tasks

## 1. OpenSpec 与准备

- [x] 1.1 新建 change `refine-travel-spots-map-visual`，撰写 proposal / design / tasks 与 `travel-spot-map` 规格增量。
- [x] 1.2 运行 `openspec validate refine-travel-spots-map-visual --strict` 通过。

## 2. 底图材质与光照

- [x] 2.1 `src/js/map.js` 的 `<defs>` 增加地图坐标系的省份状态渐变（`land-fog / land-lit / land-done / land-want / land-plain / land-selected`）、地形浮雕滤镜与 pattern、云雾滤镜与 pattern、徽记径向渐变。
- [x] 2.2 重排 `mount()` 图层：经纬网（由 `project()` 生成经线/纬线，`non-scaling-stroke`）→ 陆地图层组（base / texture / fog / glow / border）→ 标签 → 标记；新增 `.province-glow` 层。
- [x] 2.3 `paint()` 中同步更新外发光描边宽度、地形/雾 pattern 的 `patternTransform` 与经纬网；保留标记与文字屏幕像素反向缩放。
- [x] 2.4 `src/styles.css` 重做 `.atlas-stage` 背景、纸纹（CSS data URI 噪声）与暗角，移除方形网格；陆地图层组加柔和投影与边缘光；地形/雾纹理应用混合模式与不透明度；省界与发光层按领地状态着色。

## 3. 标注、徽记与标记

- [x] 3.1 新增 `--serif` 字体栈，省名、徽记数字与品牌标题改用衬线；省名按领地状态写入 `data-state` 并区分明暗与描边光晕。
- [x] 3.2 全国档徽记改为奖章结构：阴影圆、渐变底圆、外描边、内细环、高光弧、去过强调弧与衬线数字；屏幕尺寸继续按 `unitsPerPx` 计算。
- [x] 3.3 景点标记增强：去过光晕圆与暖色描边、想去琥珀渐变、未去低饱和灰绿；描边宽度按 `unitsPerPx` 写入。
- [x] 3.4 确认选中态、筛选压暗、雾层透明度与 `prefers-reduced-motion` 行为不受影响。

## 4. 构建、验证与文档

- [x] 4.1 运行 `npm --prefix travel-spots-pwa run build` 与 `verify:data`，确认单文件产物、无外部资源，记录体积变化（目标增幅 ≤ +5%）。
- [x] 4.2 用无头浏览器加载构建产物，检查无控制台错误、图层与 defs 完整，截取全国/区域/局部三档截图对照。
- [x] 4.3 更新 `travel-spots-pwa/README.md` 的地图与界面说明；递增 `public/sw.js` 缓存名 `travel-spots-cache-v3` → `v4`。
- [x] 4.4 完成后归档 change 并同步主规格 `openspec/specs/travel-spot-map/spec.md`。
