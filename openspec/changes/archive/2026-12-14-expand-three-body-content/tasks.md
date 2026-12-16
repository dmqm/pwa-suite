# Tasks

## 1. 基础设施

- [x] 1.1 把 `src/data/chapters.js` 拆为 `src/data/chapters/*` 聚合结构，旧导入路径保留 re-export；现有 16 场景 `verify:content` 仍通过。
- [x] 1.2 把 `src/data/codex.js` 拆为 `src/data/codex/*` 聚合结构，保留现有导出；现有 43 档案校验通过。
- [x] 1.3 `src/state.js` 升级到 v2：`observed` / `flags` / `endingsSeen`，兼容 v1 迁移；用 v1 夹具验证进度不丢。
- [x] 1.4 `src/logic.js` 增加 ordering / multi / match 判定与 `unlockedCodexIds(scenes, observed)`；纯 Node 断言通过。
- [x] 1.5 `src/router.js` 增加 `#/achievements`、`#/ending`；`src/ui.js` 渲染分支与占位页面可访问。
- [x] 1.6 `scripts/verify-content.mjs` 去掉每章最多 4 场景限制，增加观察点、六类交互、关联档案、过场目录与体量校验（体量阈值用 `STRICT_CONTENT=1` 控制）。

## 2. 序章 · 红岸往事（5 场景）

- [x] 2.1 扩写 `p1-red-coast` 到 500–700 字，新增 4 个序章场景（雷达峰、发射、监听员、降临派）。
- [x] 2.2 为序章补 12–14 条人物/事件/地点档案与观察点，保留 `red-coast`、`ye-wenjie`、`do-not-answer` 等旧 id。
- [x] 2.3 序章至少 1 个排序或配对交互；`verify:content` 通过。

## 3. 危机纪元（8 场景）

- [x] 3.1 保留 `c1`–`c4`，扩写正文并新增 4 个场景（面壁、破壁、末日前夜、威慑转折），移除与 `d1-spell` 重复的旧咒语场景。
- [x] 3.2 为危机纪元补 18–22 条档案与观察点；新增「三日凌空」过场绑定 `c1-three-body-game`。
- [x] 3.3 危机纪元覆盖 choice / text / number / ordering / multi 中至少 4 类；`verify:content` 通过。

## 4. 威慑纪元（7 场景）

- [x] 4.1 扩写 `d1`–`d3` 并新增 4 个场景（咒语生效、黑暗森林法则、执剑人、威慑建立）。
- [x] 4.2 补 14–16 条档案与观察点；新增「咒语 · 恒星毁灭」过场绑定 `d1-spell`。
- [x] 4.3 章末加入第一个纪元抉择 flag；`verify:content` 通过。

## 5. 黑暗森林（6 场景，新章）

- [x] 5.1 新建 `src/data/chapters/dark-forest.js`，6 个场景覆盖三体入侵、黑暗战役、引力波广播、坐标暴露。
- [x] 5.2 补 12–14 条档案与观察点；新增「黑暗战役」过场绑定 `f2-dark-battle`。
- [x] 5.3 至少 1 个配对交互；`verify:content` 通过。

## 6. 广播纪元（7 场景）

- [x] 6.1 扩写 `b1`–`b3` 并新增 4 个场景（大移民、童话、光速飞船线索、三体星系毁灭）。
- [x] 6.2 补 14–16 条档案与观察点；新增「引力波广播」过场绑定 `b1-broadcast`。
- [x] 6.3 章末加入第二个纪元抉择 flag；`verify:content` 通过。

## 7. 掩体纪元（6 场景）

- [x] 7.1 扩写 `y1`–`y3` 并新增 3 个场景（掩体计划、星环城、光速飞船）。
- [x] 7.2 补 12–14 条档案与观察点；保留并扩写 `y1-foil` 的二维化过场。
- [x] 7.3 至少 1 个多选交互；`verify:content` 通过。

## 8. 银河纪元（6 场景）

- [x] 8.1 扩写 `g1`–`g2` 并新增 4 个场景（星舰文明、蓝色空间、647 号宇宙、时间之外）。
- [x] 8.2 补 12–14 条档案与观察点。
- [x] 8.3 章末加入第三个纪元抉择 flag；`verify:content` 通过。

## 9. 归零 · 宇宙尽头（5 场景，新章）

- [x] 9.1 新建 `src/data/chapters/zero.js`，5 个场景覆盖田园宇宙、归零广播、质量账本、质量归还、宇宙重启。
- [x] 9.2 补 3 条归零档案并复用既有档案与观察点；结局所需 flag 与结语写入 `src/data/endings.js`。
- [x] 9.3 `verify:content` 通过。

## 10. 交互与界面

- [x] 10.1 `renderInteraction` / `renderDoneInteraction` / `onSubmit` 支持排序、多选、配对，错误反馈与键盘操作可用。
- [x] 10.2 场景页渲染观察点开合、观察解锁档案、刷新后保留；正文分段与移动端排版通过。
- [x] 10.3 图鉴页增加纪元筛选、关联档案 chips、来源场景跳转、未解锁提示。
- [x] 10.4 章节页增加「本章回顾」：场景状态、档案统计、带过场场景的回放按钮。

## 11. 过场

- [x] 11.1 `catalog.js` 扩到 8 项并导出 `CUTSCENE_IDS`；场景页入口按目录显示标题与简介。
- [x] 11.2 实现 `three-suns.js`（三日凌空）并通过播放/暂停/跳过/Esc/减少动态验收。
- [x] 11.3 实现 `spell.js`（咒语 · 恒星毁灭）并验收。
- [x] 11.4 实现 `dark-battle.js`（黑暗战役）并验收。
- [x] 11.5 实现 `gravity-broadcast.js`（引力波广播）并验收。

## 12. 长线系统

- [x] 12.1 新建 `src/data/achievements.js` 与派生逻辑，24 个成就按进度/收集/解谜/探索/过场/结局点亮。
- [x] 12.2 成就页 `#/achievements`：已解锁、未解锁条件提示、总进度。
- [x] 12.3 结局页 `#/ending`：按 flags 展示 3 种结语，写入 `endingsSeen`；全通后时间线出现入口。
- [x] 12.4 重玩可改写 flag；成就与结局不改变观测值、章节解锁与档案统计。

## 13. 验收与发布

- [x] 13.1 `STRICT_CONTENT=1 npm run verify:content`：8 章 / 50 场景 / 120 档案 / ≥30,000 字 / 8 过场，无悬空引用。
- [x] 13.2 `npm run build`：单个 `dist/index.html`，无新增依赖，体积 < 600 KB（gzip < 200 KB）。
- [x] 13.3 本地浏览器回归：8 章解锁、6 类交互、观察点、24 成就、3 结局、8 过场、v1 存档迁移、离线、375px、无网络请求与控制台异常。
- [x] 13.4 更新 `README.md`、`index.html` meta、`pwa-suite/AGENTS.md`、门户 `js/config.js` 与门户 `sw.js` 缓存版本。
- [x] 13.5 `openspec validate expand-three-body-content --strict` 通过。
- [x] 13.6 提交、推送、等待 GitHub Pages 部署并在线上冒烟。
