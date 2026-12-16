# Proposal

## Why

`three-body-pwa` 已经有一段「末日之战」过场，验证了 Canvas 2D 在单文件、零依赖架构里的表现力。但这段动画和它的播放器耦合在一个模块里，再加场景只能复制整套覆盖层与控制逻辑。把播放器抽出来，并补上三个最经典的场景，可以让「过场动画」成为这个应用可持续扩展的一条产品线，而不是一次性彩蛋。

## What Changes

- 抽取共享过场播放器 `src/cutscene/player.js`：负责覆盖层、Canvas、HUD、字幕、进度、暂停/重播/跳过/关闭、焦点与滚动锁定、减少动态降级；场景只实现 `draw(t)`、`hud(t)`、`tags(t)`、`reset()`、`resize()`。
- 建立场景目录 `src/cutscene/catalog.js`：每个过场有 id、标题、副标题与入口文案；`js` 数据里用 `cutscene: '<id>'` 绑定到场景。
- 把现有「末日之战」迁移到新播放器，行为与视觉保持不变。
- 新增三段经典场景过场：
  - **红岸信号**（`p1-red-coast`）：雷达峰的深夜、抛物面天线、来自半人马座的脉冲，以及屏幕上逐字出现的「不要回答！」。
  - **古筝行动**（`c2-guzheng`）：巴拿马运河晨雾中的巨轮、横在两岸的纳米丝、船体被切成薄片并逐段倾覆。
  - **太阳系二维化**（`y1-foil`）：透明小纸片展开、二维化边界以光速扩张、行星轨道被压平，最终整个太阳系变成一幅平铺的画。
- 场景页入口改为按目录显示对应标题与简介；不改变任何答题、观测值与档案逻辑。

## Capabilities

### New Capabilities

<!-- 无：本次扩展现有 three-body-explorer-cutscene 能力。 -->

### Modified Capabilities

- `three-body-explorer-cutscene`：新增「系列化播放器与场景目录」以及三段过场的演出要求；原有「末日之战」要求保持不变。

## Impact

- 新增 `three-body-pwa/src/cutscene/player.js`、`shared.js`、`catalog.js`、`guzheng.js`、`red-coast.js`、`flattening.js`。
- 修改 `src/cutscene/doomsday.js`（迁移到播放器接口）、`src/ui.js`（按目录渲染入口并打开对应过场）、`src/data/chapters.js`（三个场景增加 `cutscene` 标识）、`src/styles.css`（如需补充舰船/屏幕等通用视觉）、`README.md`。
- 依赖：仍然零运行时依赖、无网络请求、单文件构建、离线可用。
- 数据：过场不读写 localStorage，不改变任何进度。
