# Proposal

## Why

`three-body-pwa` 的「水滴」场景（`c4-droplet`）目前只有文字与一道选择题。末日之战是三部曲里最具画面感的瞬间，纯文本难以传达「两千艘战舰在几分钟内熄灭」的压迫感。用一段可播放的过场动画补上这个画面，能在不引入新依赖、不改变单文件构建与离线能力的前提下显著提升场景表现力。

## What Changes

- 为 `c4-droplet` 场景增加「播放过场」入口，入口在场景到达后即出现，与答题完成状态无关。
- 新增 Canvas 2D 过场动画（约 25 秒）：深空星野与联合舰队阵列 → 水滴自远处切入 → 多次穿透、战舰沿阵列连锁爆炸 → 残骸漂散，少数提前进入深海状态的战舰脱离舰队。
- 过场叠加 HUD：纪元标题、剩余战舰计数、分段时间字幕、进度条，以及暂停/继续、重播、跳过、关闭控制。
- 关闭与降级：Esc 或「关闭」退出并恢复焦点；`prefers-reduced-motion` 下不自动播放，先给静态画面与手动播放；播放期间锁定页面滚动。
- 保持既有架构约束：不新增运行时依赖、无网络请求、无新增构建步骤，产物仍是单个 `index.html`，离线可用。
- 同步更新 `three-body-pwa/README.md` 的玩法说明。

## Capabilities

### New Capabilities

- `three-body-explorer-cutscene`: 定义末日之战过场动画的播放入口、演出内容、播放控制、性能与无障碍降级，以及与既有存档/进度体系的隔离。

### Modified Capabilities

<!-- 无：过场动画是新增的独立能力，不改变场景推进、判分与图鉴的既有需求。 -->

## Impact

- 修改 `three-body-pwa/src/data/chapters.js`（`c4-droplet` 增加 `cutscene` 标识）、`src/ui.js`（场景页入口与打开/关闭）、`src/styles.css`（过场样式）、`README.md`（玩法说明）。
- 新增 `three-body-pwa/src/cutscene/doomsday.js`（Canvas 2D 动画、HUD 与控制器）。
- 依赖：无新增依赖；仅使用浏览器 Canvas 2D、`requestAnimationFrame` 与既有工具函数。
- 数据：过场不读写 localStorage，不改变观测值、场景完成状态或档案解锁；关闭后回到原场景。
