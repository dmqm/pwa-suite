# Tasks

## 1. 脚手架与构建形态

- [x] 1.1 创建 `animal-match-pwa/`，`package.json` 只含 `vite` + `vite-plugin-singlefile` 开发依赖与 `dev`/`build`/`preview` 脚本，执行 `npm ci` 能装好依赖。
- [x] 1.2 复制 `habit-tracker-pwa` 的 `vite.config.js` 形态：`base: './'`、`viteSingleFile`、`closeBundle` 生成 `sw-precache.js`，预览端口改为 8789；执行 `npm run build` 后 `dist/index.html` 为单文件且 `dist/sw-precache.js` 存在。
- [x] 1.3 建 `index.html`、`public/manifest.json`、`public/sw.js`、`public/icon.svg`；`npm run build` 后 `dist/manifest.json` 的 `start_url`/`scope` 被改写为相对形式、`id` 为 `animal-match-local`，`icon.svg` 在产物中存在。

## 2. 核心逻辑（纯函数，不碰 DOM）

- [x] 2.1 实现 `src/game/board.js`：8×8 数据、横向/纵向匹配检测、相邻交换、消除集合计算、下落与顶部补充；用 `node --input-type=module -e` 跑断言脚本，覆盖「三连检测」「交换回退」「连锁直到稳定」三种输入并全部通过。
- [x] 2.2 实现 `src/game/level.js`：`mulberry32` 种子 PRNG、关卡参数推导（目标分/步数/品种数）、无初始三连生成、`hasMove()`、死局洗牌；断言同一关卡号两次推导参数完全一致，100 次生成的棋盘均 `hasMove() === true` 且前 10 关索引不超过 4。
- [x] 2.3 实现 `src/game/scoring.js`：单层得分 = 枚数 × 10 × 层数，层数封顶 8；断言一层 3 枚得 30、两层 3+3 枚得 90（30 + 60）。

## 3. 主题注册表与素材

- [x] 3.1 建 `src/assets/themes/index.js` 注册表与 `cat.js` / `dog.js`，每套恰好 6 个品种，字段 `{ id, name, color, pattern, eye, ear }`；用 `node --input-type=module -e` 断言两套主题各 6 项、主题内 id 唯一，拆掉一项后校验函数能识别并回退。
- [x] 3.2 按设计表画出 12 个 SVG 头像（猫 6 + 狗 6），同名主题内靠底色、花纹、眼睛/耳朵三重区分；浏览器中并排渲染每套 6 个，确认两两可区分，且第 10/11 关品种数在 5/6 之间切换正确。
- [x] 3.3 实现 `src/ui/themePicker.js`：首次打开无 `theme` 时弹层二选一（猫/狗，各带品种预览），设置面板可切换且结算期间禁用；确认首次进入必选、选择后立即生效、刷新后保持。
- [x] 3.4 确认素材零外链：断网加载应用，DevTools Network 面板中没有任何外部图片/字体/音频请求，图标与棋子仍正常显示。

## 4. 渲染与输入

- [x] 4.1 实现 `src/ui/render.js`：DOM 棋盘、按当前主题渲染品种 SVG、交换/消除/下落动画与 `transitionend` 超时兜底；浏览器中肉眼确认一次交换的动画完整播放且不残留旧棋子。
- [x] 4.2 实现 `src/ui/input.js`：指针点击两下与拖拽/滑动两种交换方式，`touch-action: none`；浏览器中确认两种方式各触发一次交换，非相邻点击只取消选中。
- [x] 4.3 在 `src/main.js` 接入 `idle → swapping → resolving → settling` 状态机并给棋盘加 `pointer-events` 锁；连续快速点击棋盘时确认结算期间操作被忽略、结束后恢复。

## 5. 关卡流程与存档

- [x] 5.1 顶部 HUD（关卡、目标分、当前分、剩余步数）与过关/失败弹层（下一关、重试）按规格表现；手工玩到过关与步数用尽两种结果，确认按钮行为正确。
- [x] 5.2 达成目标立即过关、重试保留最高分与已通关数、关卡参数不因重试改变；分别手工复现这三种情况并确认数值。
- [x] 5.3 实现 `src/storage.js`：`animalMatch.progress.v1`（含 `theme`）读写与非法值回退；刷新页面确认关卡、最高分与主题恢复，把该键写成非法内容后刷新确认从主题选择/第 1 关开始且不报错。

## 6. 音效

- [x] 6.1 实现 `src/audio.js` 的 WebAudio 合成音效与静音开关（开关状态存 `animalMatch.settings.v1`）；确认首次点击后才有声音、关闭开关后不再发声、刷新后开关状态保持。

## 7. 布局与移动端

- [x] 7.1 棋盘用 `aspect-ratio: 1` + `width: min(92vw, 480px)`，HUD、设置与底部按钮在桌面与 375px 宽度下均不溢出、可点击；用浏览器设备模拟器确认竖屏布局完整。

## 8. PWA 产物与离线

- [x] 8.1 补全 `public/sw.js` 的 cache-only 预缓存逻辑，`npm run build` 后 `dist/sw-precache.js` 列出 `index.html`、`manifest.json`、`sw.js`、`icon.svg`；用 `npm run preview` 打开 8789 端口，确认 Service Worker 注册成功且刷新后无 404。
- [x] 8.2 预览页首次加载后切到离线再刷新，确认应用外壳与主题素材可加载、存档仍可读写。

## 9. 门户接入

- [x] 9.1 修改 `js/config.js` 增加 `animal-match` 卡片（🐾 + 主色 + 标签）；本地起门户后确认卡片出现且指向 `./animal-match-pwa/`。
- [x] 9.2 修改 `sw.js`：`SUB_APPS` 增加 `'animal-match-pwa'`，`CACHE_NAME` 由 `pwa-hub-v3` 升为 `pwa-hub-v4`；确认门户 SW 不接管该子应用请求，且旧缓存被清理。
- [x] 9.3 修改 `scripts/build-site.sh`、根 `package.json`（`dev:animal`/`build:animal`）、`README.md` 访问地址表；用 Git Bash 执行 `bash scripts/build-site.sh`，确认 `_site/animal-match-pwa/` 产物存在且门户 `_site/js/config.js` 含新卡片。

## 10. 集成验收

- [x] 10.1 按规格逐条手工走查：初始无三连且至少一步可行、非相邻交换不扣步、无消除交换回退、连锁加分、死局自动洗牌不扣步、过关进入下一关、失败重试、刷新恢复存档、断网可玩；全部通过后记录结果。
- [x] 10.2 主题相关验收：首次必选主题、猫/狗切换只换外观而布局与进度不变、刷新后保持所选主题；临时注入第三套动物主题确认可直接游玩，验证后移除临时数据。
- [x] 10.3 执行 `npm --prefix animal-match-pwa run build` 以 0 退出，并在根 `AGENTS.md` 的子应用表与「常用命令」中补记新应用。

## Workflow follow-up

- 实现完成、用户确认后，走 `openspec-archive-change` 归档本次变更，并核对 `openspec/specs/animal-match-game/spec.md` 与门户上线结果。
