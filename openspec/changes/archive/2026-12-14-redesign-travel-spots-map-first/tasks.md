# Tasks

## 1. 外壳与信息架构

- [x] 1.1 重构 `travel-spots-pwa/index.html`：删除 `.tabs` 与四个 `#view-*` 区块及共用 `.filters`，建立 `.atlas` 舞台（地图、HUD、图例 chips、可展开搜索、缩放控件、`#sheet-root`）；保留详情与确认所需的表单节点（可迁入模板）。
- [x] 1.2 在 `src/js/ui.js` 实现统一的 sheet 管理器：打开/关闭/栈、遮罩、Esc 逐层关闭、焦点陷阱与恢复、`body` 滚动锁定；验证省份卷轴上叠开景点详情后关闭能回到卷轴。
- [x] 1.3 把目录迁入「清单」抽屉：复用 `renderCatalog` 与 `spot-list` 事件，抽屉顶部提供省份/状态/关键词筛选；地图与清单共享同一个 `filters` 对象。
- [x] 1.4 把进度与成就合并为「图鉴」抽屉：复用统计卡、省份进度与成就墙渲染；确认成就提示仍通过 toast 出现。
- [x] 1.5 把设置与备份导入导出迁入「设置」抽屉：复用 `renderSettings`、导出、导入与确认框逻辑。
- [x] 1.6 移除 `switchView`、页签事件与相关 `hidden` 切换；首次渲染直接进入地图，刷新后不出现旧页签闪烁。

## 2. 省份领地视觉

- [x] 2.1 在 `src/js/stats.js` 增加 `provinceTerritory(bucket)` 纯函数，返回 `{ state: 'fog' | 'lit' | 'done', rate, want }`；用现有统计单测/手算核对 `visited=0`、部分、走遍、`total=0` 四种边界。
- [x] 2.2 改造 `src/js/map.js` 的 `mount()`：每省输出 terrain / fog / border 三层 path（同一 `d`），分层为 `map-terrain`、`map-fog`、`map-borders`、`map-labels`、`map-markers`、`map-effects`；确认投影与省份顺序不变。
- [x] 2.3 增加 `updateTerritory(stats)`：按 `provinceTerritory` 给每省写 `data-state`、`data-want` 与 CSS 变量（雾层透明度、边界亮度）；不重建底图，状态变化只改属性。
- [x] 2.4 在 `src/styles.css` 定义地形 pattern、雾区网点 pattern、金线边界与走遍样式；`total=0` 的港澳台保持中性地块、不显示徽记。
- [x] 2.5 全国档渲染省份徽记（`去过/总数`），未涉足弱化；区域档缩小徽记并显示省名，局部档隐藏徽记、显示景点名；验证 34 省标签在 375px 与 1280px 下不互相压字。
- [x] 2.6 确认领地状态在导入备份、清空存档、取消「去过」后都按记录重新推导，且不写入 `localStorage`。

## 3. 交互与浮层

- [x] 3.1 点击省份地块、省份徽记或聚合标记时打开「省份卷轴」（`openProvinceSheet(code)`）；地图空白处点击取消选中；保留拖动/双指手势与 `suppressClick` 逻辑。
- [x] 3.2 实现省份卷轴内容：省名、状态、走遍印章、进度环/条、`visited/total`、该省景点列表（去过→想去→未去排序，含「位置待补」标注）、「聚焦此省」「在清单中查看」。
- [x] 3.3 「聚焦此省」复用 `zoomToProvince`；新增「回到全国」按钮复用 `reset()`；缩放按钮与滚轮/双指在三档间表现一致。
- [x] 3.4 状态图例 chips：全部/未去/想去/去过 + 数量，点选过滤、再次点选或「全部」取消，选中态与 `aria-pressed` 同步；图例数量随记录即时更新。
- [x] 3.5 可展开搜索条：默认收起为按钮，展开后省份下拉 + 关键词；有激活条件时显示计数；清除后恢复全部景点。
- [x] 3.6 空结果状态：保留底图与领地着色，隐藏标记，显示「没有符合条件的景点 · 清除筛选」，点击可一键清空。
- [x] 3.7 键盘与焦点：省份 SVG 元素可聚焦（`tabindex`/`role="button"`/`aria-label`），Enter/Space 打开卷轴；浮层内 Tab 循环；Esc 逐层关闭并恢复焦点。

## 4. 视觉、反馈与响应式

- [x] 4.1 重做整体视觉为「墨绿地舆」：地图铺满视口、低对比地形底纹、经纬网、雾区网点、金线疆界、去过标记光晕；沿用 `--bg/--gold/--green/--amber` 品牌色，不引入图片素材。
- [x] 4.2 HUD：左上品牌 + `去过 X / Y · 走遍 A / B 省 · 徽章 C`；右上「图鉴 / 清单 / 设置」图标按钮；底部一条极细的山河总进度条；数值变化用 `aria-live` 播报。
- [x] 4.3 点亮/走遍反馈：省份边界 `stroke-dashoffset` 过渡 + 雾层透明度过渡，走遍加短促金色脉冲与印章；首次点亮、走遍各给一次文字 toast。
- [x] 4.4 `prefers-reduced-motion: reduce` 下取消描线、脉冲与位移，状态与 toast 保留；用系统设置验证。
- [x] 4.5 响应式：`<720px` 底部抽屉（默认 64vh、可上滑到 90vh、下拉/遮罩关闭）；`>=720px` 右侧 388px 侧栏；适配 `env(safe-area-inset-*)`，触控目标 ≥44×44。
- [x] 4.6 对比度与可访问性自查：徽记数字、雾区上的标记、图例选中态达到 WCAG AA；地图 SVG 保留总体文本描述，交互元素有文本替代。

## 5. 构建、验证与文档

- [x] 5.1 运行 `npm --prefix travel-spots-pwa run build`，确认产物是单个 `dist/index.html`、无外部资源；记录 gzip 体积，确认不超过改造前 +15%。
- [x] 5.2 运行 `npm --prefix travel-spots-pwa run verify:data`，确认数据校验仍 exit 0（本次不应改数据）。
- [x] 5.3 浏览器手测：全国/区域/局部三档、点击省份开卷轴、聚焦/回到全国、chips 筛选、搜索、空状态、景点详情叠层、状态切换后领地与 HUD 更新。
- [x] 5.4 浏览器手测回归：清单筛选与批量浏览、统计与成就解锁、导出/导入备份、刷新后记录恢复、清空/损坏存档降级。
- [x] 5.5 离线验证：构建产物起静态服务，加载后断网重开，地图、领地与记录仍可用；DevTools 确认无网络请求。
- [x] 5.6 响应式与动效验证：375px / 768px / 1280px 三档截图对照，`prefers-reduced-motion` 开关各走一遍点亮与走遍。
- [x] 5.7 递增 `travel-spots-pwa/public/sw.js` 缓存名 `travel-spots-cache-v2` → `v3`；更新 `travel-spots-pwa/README.md` 的界面、目录结构与交互说明。
- [x] 5.8 如更新门户 `js/config.js` 中该应用卡片描述，同步递增门户 `sw.js` 的 `CACHE_NAME`；否则不动门户。
- [x] 5.9 运行 `openspec validate redesign-travel-spots-map-first --strict`，修正所有 error/warning；实现完成并确认后按 OpenSpec 流程归档。
