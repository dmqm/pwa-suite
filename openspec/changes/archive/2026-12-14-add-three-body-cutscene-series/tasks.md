# Tasks

## 1. 播放器抽取与迁移

- [x] 1.1 新增 `three-body-pwa/src/cutscene/shared.js`：`clamp`、`lerp`、`createRandom`、`formatCount`、缓动与 `prefersReducedMotion`。
- [x] 1.2 新增 `three-body-pwa/src/cutscene/player.js`：`playCutscene(createScene, options)` 持有覆盖层、Canvas、HUD（标题/副标题/计数）、字幕、进度、标签池与时钟，提供暂停/继续、重播、跳过、关闭、Esc/Space、焦点恢复、滚动锁定、减少动态与暂停态重绘。
- [x] 1.3 把 `doomsday.js` 迁移为 `createDoomsdayScene({ ctx, size })`：只保留舰队、路径、粒子、水滴、幸存者与字幕/HUD/标签数据；行为与文案保持不变。
- [x] 1.4 用新播放器复测末日之战：计数 2,000→5、字幕、暂停/重播/跳过、Esc、焦点恢复、减少动态、移动端无溢出。

## 2. 目录与场景接入

- [x] 2.1 新增 `src/cutscene/catalog.js`：登记 `doomsday` / `red-coast` / `guzheng` / `flattening` 的标题、简介与场景工厂，导出 `openCutscene(id, options)`。
- [x] 2.2 修改 `src/ui.js`：根据场景的 `cutscene` 从目录取标题与简介渲染入口，点击按 id 打开；`hashchange` 关闭正在播放的过场。
- [x] 2.3 修改 `src/data/chapters.js`：`p1-red-coast` → `cutscene: 'red-coast'`，`c2-guzheng` → `cutscene: 'guzheng'`，`y1-foil` → `cutscene: 'flattening'`；运行 `verify:content`。

## 3. 红岸信号

- [x] 3.1 实现星空、银河、层叠山脊与雷达峰剪影；天线随过场时间转向信号源。
- [x] 3.2 实现信号演出：半人马座方向的脉冲扩散、抵达天线的光点与线、抛物面随信号泛光；HUD 显示「监听强度」。
- [x] 3.3 实现监听屏：细网格、波形与逐字出现的「不要回答！」（三次），尾随光标闪烁；标签「半人马座 α · 4.22 光年」。
- [x] 3.4 总时长约 19 秒；字幕与场景叙事一致；重播后波形、文字与天线角度复位。

## 4. 古筝行动

- [x] 4.1 实现运河侧视场景：黄昏天空、对岸建筑灯光、贴岸薄雾、水面反光。
- [x] 4.2 按 30 个水平切片绘制船体（船体、集装箱、舰桥、桅杆、灯光），巨轮自左向右驶过纳米丝幕。
- [x] 4.3 实现切片时序：船首方向先切、依次脱离，切片倾斜、下落、停在江面，入水生成水花；已切部分留在切口处，船体继续前移。
- [x] 4.4 实现纳米丝发光与切割高光；HUD「已切 X / 30」；标签「飞刃 · 纳米丝」；总时长约 20 秒。

## 5. 太阳系二维化

- [x] 5.1 实现星空、太阳、行星与倾斜椭圆轨道；行星各自公转。
- [x] 5.2 实现二向箔展开与扩张的二维化边界；边界扫过的区域被替换成正视的平面画作，轨道由倾斜椭圆摊成同心圆，星光被拉长成短痕。
- [x] 5.3 实现尾声的平面画作：同心环线、暖色笔触、太阳与行星落进画里、地球蓝点与标签；HUD「二维化边界 X%」；总时长约 22 秒。
- [x] 5.4 重播复位：行星轨道、边界半径与画作进度回到初始状态。

## 6. 样式与文档

- [x] 6.1 检查 `/src/styles.css` 的过场区块：目录化入口、长标题、标签在 375px 下的换行与截断；标签按实际宽度收缩位置，避免窄屏裁切。
- [x] 6.2 更新 `three-body-pwa/README.md`：过场系列列表、播放器与场景模块的目录结构、新增场景的三处接入点。

## 7. 验证

- [x] 7.1 `npm --prefix three-body-pwa run verify:content` 与 `npm --prefix three-body-pwa run build` 均 exit 0，产物仍是单个 `index.html`。
- [x] 7.2 浏览器逐段手测：红岸信号、古筝行动、二维化、末日之战；检查画面、字幕、HUD、标签与结束停留。
- [x] 7.3 控制与无障碍：每段过场的暂停/继续、重播、跳过、Esc、Space、焦点恢复、滚动锁定、`aria-live`。
- [x] 7.4 降级与移动端：390×844 下四段过场无横向溢出，控件可点；`prefers-reduced-motion` 下均停在静态画面。
- [x] 7.5 隔离与离线：播放前后场景进度/观测值/档案不变；生产预览断网重载后四段过场均可播放，外部请求为 0。
- [x] 7.6 运行 `openspec validate add-three-body-cutscene-series --strict`，修正全部 error/warning；实现完成、用户确认后归档并合并回 `openspec/specs/three-body-explorer-cutscene/spec.md`。

> 归档安排：用户在此前的「末日之战」变更中已明确要求完成后归档；本次系列变更沿用同一约定，验证通过后直接归档。
