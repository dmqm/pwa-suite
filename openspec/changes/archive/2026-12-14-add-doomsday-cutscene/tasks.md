# Tasks

## 1. 数据与入口接入

- [x] 1.1 在 `three-body-pwa/src/data/chapters.js` 的 `c4-droplet` 场景增加 `cutscene: 'doomsday'` 标识；运行 `npm --prefix three-body-pwa run verify:content` 确认 exit 0。
- [x] 1.2 在 `three-body-pwa/src/ui.js` 的场景页渲染中，根据 `scene.cutscene` 插入「播放过场」入口（与答题状态无关，已完成场景仍显示）；验证进入与完成「水滴」场景时入口均可见。
- [x] 1.3 在 `ui.js` 的点击委托中接入 `cutscene` 动作并在 `hashchange` 时关闭仍在播放的过场；验证播放中切换路由后覆盖层被移除、页面正常渲染。

## 2. 动画模块

- [x] 2.1 新建 `three-body-pwa/src/cutscene/doomsday.js`：创建覆盖层 DOM、Canvas、HUD（标题、剩余战舰计数、字幕、进度条、控制按钮），导出 `openDoomsdayCutscene()` 返回可关闭的句柄。
- [x] 2.2 实现画布尺寸与针孔投影：处理 `devicePixelRatio`（上限 2）、`resize` 重建、相机俯仰与缩放；验证窗口缩放后舰队不漂移、不拉伸。
- [x] 2.3 实现深空背景：渐变、星野与缓慢闪烁；按时间 `t` 绘制 2000 艘战舰的网格阵列、近处竖线/远处点、存活闪烁与死亡余烬。
- [x] 2.4 实现水滴路径与死亡时间预计算：4 段穿透折线、按最近路径点 + 距离延迟生成连锁爆炸时间；5 艘幸存战舰不参与死亡并记录脱离时刻。
- [x] 2.5 实现水滴绘制：镜面泪滴、光晕、屏幕空间拖尾；经过时留下高亮切痕。
- [x] 2.6 实现爆炸与残骸：固定容量粒子池（环 + 火花）、加色混合、按 `t` 计算年龄衰减；验证连续重播后粒子数不增长。
- [x] 2.7 实现尾声：幸存战舰加速脱离并显示「深海状态」标签，字幕收束到「少数战舰逃向深空」；总时长 25 秒后停在尾声。
- [x] 2.8 实现 HUD 更新：剩余战舰计数（含幸存者）、分段字幕（`aria-live`）、进度条；验证计数从 2000 递减到 5、字幕按时间切换。

## 3. 播放控制与降级

- [x] 3.1 实现 `playing / paused / finished` 状态机与暂停/继续、重播、跳过、关闭控制；重播复位时间线、计数、字幕、残骸与幸存者。
- [x] 3.2 实现键盘与焦点：Esc 关闭、Space 切换暂停；关闭时移除覆盖层、恢复打开前焦点、解除 `body` 滚动锁定与监听。
- [x] 3.3 实现 `prefers-reduced-motion` 降级：以暂停状态打开并显示静态画面，按钮文案提示可手动播放；验证不自动推进时间线。
- [x] 3.4 实现暂停/恢复的 `requestAnimationFrame` 生命周期与页面隐藏时暂停；验证后台切换回来不跳帧。

## 4. 样式与文档

- [x] 4.1 在 `three-body-pwa/src/styles.css` 增加「末日之战过场」区块：覆盖层、HUD、标签、字幕、进度条、控制按钮、`cutscene-open` 滚动锁定与移动端适配；验证 375px 下控制按钮不溢出。
- [x] 4.2 在 `three-body-pwa/README.md` 的玩法与目录结构补充过场动画说明；确认文档仍声明零运行时依赖与单文件构建。

## 5. 验证

- [x] 5.1 运行 `npm --prefix three-body-pwa run verify:content` 与 `npm --prefix three-body-pwa run build`；验证 exit 0、产物为单个 `dist/index.html`。
- [x] 5.2 浏览器手测：进入「水滴」场景播放过场，检查舰队、水滴、连锁爆炸、幸存者与字幕；暂停/继续、重播、跳过、Esc 关闭各走一遍。
- [x] 5.3 验证隔离性：播放前后对比场景完成状态、观测值、作答次数与档案解锁均无变化；完成后入口仍可重看。
- [x] 5.4 验证降级与离线：启用 `prefers-reduced-motion` 打开过场不自动播放；`npm --prefix three-body-pwa run preview` 打开一次后断网重开仍可播放，且 DevTools 无网络请求。
- [x] 5.5 运行 `openspec validate add-doomsday-cutscene --strict`，修正所有 error/warning；实现完成、用户确认后再按 `openspec-archive-change` 归档。
