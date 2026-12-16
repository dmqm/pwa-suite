# Tasks

## 1. 动物头像与主题数据

- [x] 1.1 重构 `src/assets/svg.js` 的绘制模板，支持 `round / wide / wedge / fluff` 脸型、渐变毛发、双高光眼睛、猫狗不同口鼻与脸缘绒毛；用 `node` 导入 `speciesSvg()` 生成 16 个品种的 SVG，确认无重复 id、无外部 URL 且输出包含独立 `face` 特征。
- [x] 1.2 更新 `src/assets/themes/cat.js` 与 `dog.js`，为 8+8 个品种补齐脸型、耳形、花纹与眼色；在 390px 视口并排截图，确认任选两个品种至少有三项可辨差异，白猫/萨摩耶等浅色品种仍有清晰轮廓。

## 2. 棋盘、首屏与横屏布局

- [x] 2.1 重写 `index.html` 的游戏区结构与 `src/styles.css` 样式：加入品牌栏、紧凑任务条、本关图鉴、进度与提示/重开操作；确认 375×667、390×844 下无纵向滚动，390×844 棋盘单格 ≥44px，棋盘与配置之间无大块空白。
- [x] 2.2 实现宽度 ≥700px 的横屏两列任务面板，确认 844×390 下棋盘单格 ≥40px、右侧无大块空白且页面 `scrollHeight <= innerHeight`。
- [x] 2.3 增加选中、提示、格子边界、弹层与焦点的对比样式，并加 `prefers-reduced-motion` 分支；用截图确认浅色白猫和深色黑猫在交替格上都清楚，键盘 Tab 焦点可见。

## 3. 提示、说明与反馈

- [x] 3.1 在 `src/game/level.js` 新增 `findMove(board)`，让 `hasMove()` 复用它；用 `node` 断言随机生成的 100 个棋盘上 `hasMove` 与 `findMove` 结果一致，返回的交换经 `swapCreatesMatch` 必定为真。
- [x] 3.2 在渲染层增加 `setHint()`，在主循环加入 5 秒空闲提示、手动“提示”按钮、操作后清除提示；用 Playwright 验证提示不改变棋盘/分数/步数，点击后立即消失。
- [x] 3.3 增加首次操作说明和成功交换后的文案切换，保留无效交换抖动与 toast；用 Playwright 验证首次进入可见、完成一次有效交换后切换、无效交换不扣步。

## 4. PWA 外观与缓存

- [x] 4.1 更新页面 `theme-color`、`manifest.json` 的纸色/森林绿与 `orientation: any`，并把 `public/sw.js` 缓存名升到 `animal-match-cache-v3`；运行 `node` 检查 manifest JSON 与 SW 版本字符串。
- [x] 4.2 重新构建 `animal-match-pwa`，确认 `dist/index.html` 包含新标题、图鉴与提示入口，`dist/sw.js` 为 v3；用本地静态服务检查离线壳资源可访问。

## 5. 集成验收

- [x] 5.1 用 Playwright 在 390×844 与 844×390 截图并记录棋盘尺寸、单格尺寸、上下空白和滚动高度；确认与改造前截图相比棋盘更大、空白被任务/图鉴/操作填充。
- [x] 5.2 复跑 `node tools/verify-settlement.mjs` 与主题校验脚本，确认交换结算、难度、8 品种主题池、无外部素材请求等既有行为未回归。

## Workflow follow-up

- 实现完成并验证后，走 `openspec-archive-change` 归档本变更，把 delta 合并回 `openspec/specs/animal-match-game/spec.md`。
