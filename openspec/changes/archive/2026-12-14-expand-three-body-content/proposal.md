# Proposal

## Why

「三体 · 纪元回响」的第一版只有 6 章 16 个场景、1,702 字正文（平均每场景约 106 字，序章仅 148 字）、43 条档案和 4 段过场。玩家实际打开序章后，反馈内容量严重不足：一个横跨三部曲的叙事探索游戏，读起来更像一份提纲。

在不引入运行时依赖、保持单文件构建与离线可用的前提下，把主线、图鉴、过场与长线系统一起扩到与「三部曲全跨度」相称的体量。

## What Changes

- **主线**：6 章 16 场景 → 8 章 50 场景，正文约 30,000 字。新增「黑暗森林」「归零 · 宇宙尽头」两章；现有 16 个场景保留 id 并扩写到每场景 500–700 字。
- **图鉴**：43 条 → 120 条（人物 28 / 事件 40 / 设定 30 / 地点 22），新增纪元与关联档案字段；30 条档案只能通过场景观察点解锁。
- **探索**：每个场景提供 2–3 个可点击观察点，共 100+ 条；观察记录持久化。
- **交互**：3 类 → 6 类，新增排序、多选、配对；现有 choice / text / number 保持兼容。
- **过场**：4 段 → 8 段，新增「三日凌空」「咒语 · 恒星毁灭」「黑暗战役」「引力波广播」。
- **长线**：24 个成就、3 个纪元结局（由关键抉择 flag 驱动）、章节回顾与过场回放。
- **存档**：升级到 v2，新增 `observed` / `flags` / `endingsSeen`；v1 存档原地迁移，不丢进度。
- 保持架构约束：零运行时依赖、无网络请求、无新增构建步骤，产物仍是单个 `index.html`，离线可玩。

## Capabilities

### New Capabilities

- `three-body-explorer-progression`: 成就、纪元结局、关键抉择、章节回顾与过场回放。

### Modified Capabilities

- `three-body-explorer-story`: 章节与场景体量、六类交互、场景观察点、纪元结构与内容边界。
- `three-body-explorer-codex`: 档案数量与分类、纪元与关联字段、观察点隐藏解锁、存档 v2 迁移。
- `three-body-explorer-cutscene`: 过场由 4 段扩到 8 段，入口覆盖全部绑定场景。

## Impact

- 数据：`src/data/chapters.js` 拆为 `src/data/chapters/*`；`src/data/codex.js` 拆为 `src/data/codex/*`；新增 `achievements.js`、`endings.js`。
- 逻辑：`src/logic.js` 增加排序/多选/配对判定与观察点档案解锁；`src/state.js` 升到 v2。
- 界面：`src/ui.js`、`src/router.js`、`src/styles.css` 增加观察点、三种交互、图鉴筛选与关联、成就页、结局页、章节回顾。
- 过场：`src/cutscene/catalog.js` 扩到 8 项，新增 4 个场景模块，复用 `player.js` / `shared.js`。
- 校验：`scripts/verify-content.mjs` 放宽每章 4 场景限制，增加体量、观察点、关联、六类交互与过场目录校验。
- 文档与门户：`three-body-pwa/README.md`、`index.html` meta、`pwa-suite/AGENTS.md`、`js/config.js`、门户 `sw.js` 缓存版本。
