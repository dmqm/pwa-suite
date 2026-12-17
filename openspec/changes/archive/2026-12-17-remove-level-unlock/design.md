# Design

## 总体方案

本变更只移除「进入关卡/章节/场景前的解锁门槛」，不改动关卡内部流程、计分与收集规则。两款应用分别处理：

- **太空奥德赛**：进度模型去掉 `unlocked`，菜单卡片全部可点击。
- **三体**：时间线与章节页去掉锁定判定与拦截页，所有章节、场景直接可进入。

## 太空奥德赛

### 进度模型与旧存档兼容

- `Progress` 由 `{ unlocked, best, medals, updatedAt }` 改为 `{ best, medals, updatedAt }`；`defaultProgress()` 返回 `{ best: {}, medals: {}, updatedAt: 0 }`。
- `decodeProgress()` 不再读取或校验 `unlocked`。旧存档中的 `unlocked` 作为未知字段忽略；`best`、`medals`、`updatedAt` 继续按原规则校验（星级阈值、关卡/挑战标识合法、重复勋章非法等），非法时仍整体回退默认值。
- `recordMissionResult()` 移除 `order` 参数与解锁数推进逻辑，只更新最佳分数/星级、勋章与 `updatedAt`。旧格式 `encodeProgress` 写回后自然不再包含 `unlocked`。
- 删除 `isUnlocked()` 与 `MAX_UNLOCKED`；`MISSION_IDS` 仍用于校验 `best`/`medals` 中的关卡标识。
- 旧三关与现行六关存档均可直接读取：所有最佳成绩与勋章保留，六关全部可直接开始。

### 界面与流程

- `showMenu()`：每张关卡卡片始终 `enabled`，显示最佳星级/分数或「可开始」及三枚勋章；键盘数字键可直接进入对应关卡。底部说明改为「全部关卡可直接选择开始，已完成关卡可随时重玩」。
- `completeMission()`：结算页「下一关：xxx」保持既有 `order + 1` 查找方式，仅受「是否练习」限制，不再受解锁数限制；第六关无下一关。
- 失败页、练习结算与 README 中「不更新……关卡解锁」改为只列出最佳分数、星级、勋章。
- `styles.css` 移除不再使用的 `未解锁` 样式（`.mission-meta .locked`）。

## 三体 · 纪元回响

### 逻辑层

- 删除 `logic.js` 的 `isChapterUnlocked()`；`resumeTarget()` 不再跳过锁定章节，直接按章节顺序寻找第一个未完成场景，用于「继续探索」快捷入口。
- 存档结构 v2 不变；已有关卡完成记录、观察点、抉择与结局数据无需迁移。

### 界面层

- 时间线章节卡片：全部章节可点击，不再输出 `locked` 状态、禁用动作或「完成上一章后解锁」文案；已完成显示「已完成」，未完成显示进度百分比。
- 章节页：移除章节锁定拦截页；场景行全部可点击进入，不再按前置场景判断 `reached`；已完成显示「已完成」，未完成显示「进入」。
- 场景页：移除章节锁定与场景未到达拦截，同时移除 `renderLockedChapter()`、`renderLockedScene()` 与 `locked-chapter` / `locked-scene` 事件分支；场景顶部进度点仍标记已完成与当前场景。
- `openChapter()` / `openScene()` 不再做解锁或前置场景检查，直接跳转。
- 图鉴档案解锁、成就解锁、结局入口、章末结算、纪元抉择与关于页清除进度等行为保持不变；关于页玩法说明改为八章与场景均可自由进入。
- `styles.css` 移除不再使用的章节/场景锁定样式（`.chapter-card.locked`、`.lock-note`、`.scene-row.locked` 及其禁用光标规则）。

## 兼容与风险

- 太空奥德赛旧存档中 `unlocked` 字段被忽略后，原先尚未通关的玩家立刻可以进入全部六关；这是本次预期行为。
- 太空奥德赛存档若 `best`/`medals` 本身非法仍整体回退默认值，不会因为忽略 `unlocked` 而放松既有字段校验。
- 三体直接访问旧链接 `#/chapter/<id>` 或 `#/scene/<id>`（即使前置章节未完成）现在会正常渲染，不再显示未解锁占位页；无效 id 仍走既有的未找到页面。
- 两款应用均无需修改 Service Worker 缓存版本策略：三体为单文件构建产物，太空奥德赛由 Vite PWA 构建生成；但涉及离线验证时按开发流程使用生产构建检查。
