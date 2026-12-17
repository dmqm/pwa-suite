# Tasks

## 1. 规格

- [x] 1.1 新建 OpenSpec 变更 `remove-level-unlock`，写入提案、设计、任务与规格增量，并通过 `openspec validate remove-level-unlock --strict`。

## 2. 太空奥德赛

- [x] 2.1 `space-odyssey-pwa/src/storage.ts`：移除 `unlocked` 字段、解锁推进与 `isUnlocked`/`MAX_UNLOCKED`；旧存档忽略 `unlocked` 并保留最佳成绩与勋章。
- [x] 2.2 `space-odyssey-pwa/src/main.ts`：通关记录不再传 `order`；结算页下一关不再判断解锁数；练习仍不写入正式进度。
- [x] 2.3 `space-odyssey-pwa/src/ui/cards.ts` 与 `src/styles.css`：关卡选择全部可点击、去掉「未解锁」与禁用状态及说明文案；失败/结算练习说明移除关卡解锁。
- [x] 2.4 `space-odyssey-pwa/README.md`：更新玩法说明，去掉关卡解锁表述。

## 3. 三体 · 纪元回响

- [x] 3.1 `three-body-pwa/src/logic.js`：移除章节解锁函数与 `resumeTarget` 的解锁过滤。
- [x] 3.2 `three-body-pwa/src/ui.js`：时间线章节与章节内场景全部可进入，移除锁定状态/拦截页/对应事件分支，更新关于页玩法说明。
- [x] 3.3 `three-body-pwa/src/styles.css`：移除章节与场景锁定样式。
- [x] 3.4 `three-body-pwa/README.md`：更新玩法与目录说明，去掉按顺序解锁表述。

## 4. 验收

- [x] 4.1 构建与校验：`space-odyssey-pwa` 执行 `npm run build` 与 `npm run lint`；`three-body-pwa` 执行 `npm run build`、`npm run verify:content` 与 `STRICT_CONTENT=1 npm run verify:content`，全部通过。
- [x] 4.2 三体 390×844 与 1440×1200 浏览器冒烟：无存档时可进入任意章节与任意场景，完成场景正常记录，图鉴/成就/结局不受影响，控制台无未捕获错误。
- [x] 4.3 太空奥德赛 390×844 与 1440×1200 浏览器冒烟：无存档时六关全部可开始，旧存档成绩与勋章保留且六关全部可选，练习不写入进度，控制台无未捕获错误。
- [x] 4.4 同步主规格 Purpose 中残留的解锁表述，归档变更并运行 `openspec validate --all --strict`、`openspec list`，确认无遗留活跃变更。
- [x] 4.5 提交本次改动，确认 `git status` 无 `dist/`、`_site/` 或临时文件。
