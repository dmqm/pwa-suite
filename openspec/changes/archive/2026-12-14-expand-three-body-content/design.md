# Design

## Context

`three-body-pwa` 是原生 JS + Vite 5 + `vite-plugin-singlefile` 的单文件应用：视图由 `src/ui.js` 根据路由与存档整体重渲染；内容集中在 `src/data/chapters.js` 与 `src/data/codex.js`；过场由共享 `player.js` + 独立场景模块组成。应用没有测试套件，验证方式是 `verify:content` + 构建 + 浏览器手测。

现状：6 章 16 场景、1,702 字正文、43 条档案、4 段过场、3 类交互。目标是 8 章 50 场景、约 30,000 字、120 条档案、8 段过场、6 类交互，并加观察点、成就与结局。

约束沿用既有规格：零运行时依赖、无网络请求、产物是单个 `index.html`、离线可玩、进度只存 localStorage、界面简体中文、叙事为原创概述与改写。

## Goals / Non-Goals

**Goals:**

- 主线内容量提升约 18 倍，关键情节与人物弧线完整覆盖三部曲。
- 图鉴与探索形成正反馈：观察点、隐藏档案、关联档案、纪元筛选。
- 交互从「读一段做一题」升级为多种题型，但仍保持零依赖与可键盘操作。
- 增长线目标：24 成就与 3 结局，全部由既有进度与少量 flag 派生。
- 旧存档可迁移，不丢已完成场景与观测值。

**Non-Goals:**

- 不做分支剧情树、自由探索地图、战斗或资源管理。
- 不引入后端、账号、云同步、音效或外部素材。
- 不做逐字复制原著的改编；只做概述、改写与概念性名词。
- 不新增测试框架；继续用 Node 校验脚本 + 临时 CDP 脚本验收。

## Decisions

### 1. 数据按章节与分类拆分

`src/data/chapters.js` 改为聚合入口，章节数据放 `src/data/chapters/<chapter>.js`；`src/data/codex.js` 按人物/事件/设定/地点拆分。每个文件 3,000–6,000 字，便于分批写作与审阅。

旧导入路径保留为 re-export，避免一次性改动 `ui.js` / `logic.js` / `verify-content.mjs` 的所有 import。

### 2. 场景 schema 增加 observations

```js
{
  id, title, place, time,
  paragraphs: string[],          // 5–7 段，500–700 字
  observations: [{ id, label, text, codex? }],
  interaction: { type, prompt, hint, success, ... },
  codex: string[],
  cutscene?: string
}
```

观察点是场景内的可选阅读，不阻塞推进；`observation.codex` 存在时，首次观察解锁该档案。这样「探索」有实际收集回报，但主线仍可一条线走完。

### 3. 六类交互保持统一布尔判定

`checkAnswer(interaction, raw)` 继续返回布尔值，新增：

- `ordering`：raw 为 id 数组，与 `interaction.answer` 全等。
- `multi`：raw 为 id 数组，去重排序后与 `answers` 集合相等。
- `match`：raw 为 `{ leftId: rightId }`，与 `interaction.answer` 逐项相等。

UI 负责把控件状态序列化成上述结构；`renderDoneInteraction` 为每种类型生成可读答案。这样计分、重试、存档逻辑完全不变。

### 4. 存档 v2 只做加法

```js
{
  version: 2,
  scenes, drafts, lastSceneId, updatedAt,
  observed: { [sceneId]: string[] },
  flags: { [key]: string },
  endingsSeen: string[]
}
```

`normalizeState` 接受 v1 与 v2：v1 的 `scenes/drafts/lastSceneId` 原样保留，新字段补默认值。`loadState` 不再把 v1 判为 `shape` 异常。

`unlockedCodexIds(scenes, observed)` 把观察点解锁的档案计入；所有调用点同步更新。

### 5. 成就派生，结局用 flag

- 成就 24 条全部由 `scenes` / `observed` / `endingsSeen` 派生，不新增「成就进度」字段，避免双写。
- 结局 3 个：在三个章节末尾提供不影响对错的「纪元抉择」，写入 `flags`；全部章节完成后 `#/ending` 按 flag 展示对应结语，并写入 `endingsSeen`。
- 关键抉择不参与判分、不影响章节解锁；重玩可改写 flag。

### 6. 过场继续用共享播放器

`catalog.js` 从 4 项扩到 8 项；新过场只实现 `createScene({ ctx, size })` 返回的 `duration/captions/draw/hud/tags/reset/resize`，控件、焦点、滚动锁定、减少动态全部复用 `player.js`。

四个新过场选择画面感强、可用 Canvas 2D 表达的场景：三日凌空、咒语恒星毁灭、黑暗战役、引力波广播。避免人物特写与复杂 3D。

### 7. 一次性交付、分批写作

用户选择一次性完成。实施仍按批次推进：基础设施 → 8 章内容 → 交互 UI → 4 段过场 → 长线系统 → 全量验收。每批跑 `verify:content`；全部通过后才提交与推送。

## Risks / Trade-offs

- [30,000 字正文写作量大、风格漂移] → 统一第二人称与 5–7 段结构；每章写完立即自查并跑校验。
- [单文件体积增长] → 预算 < 600 KB（gzip < 200 KB）；超限时压缩过场绘制与重复文案，不引入懒加载依赖。
- [旧存档迁移出错] → 保留旧场景 id；用 v1 存档夹具做迁移测试；迁移只补字段、不重置。
- [观察点导致图鉴进度口径变化] → `unlockedCodexIds` 统一接收 `observed`；图鉴、时间线、章节统计使用同一函数。
- [三种新交互的移动端操作] → 排序用上/下按钮而非拖拽；多选用原生 checkbox；配对用原生 select，保证键盘与 375px 可用。
- [一次交付周期长] → 每批可独立构建与验收，降低最后一次性排错成本。
