# Tasks

## 1. 难度模型与曲线

- [x] 1.1 新建 `src/game/difficulty.js`（三档表：id/name/targetFactor/targetSpan/movesDelta/kinds），把 `levelParams(level, difficultyId)` 改为查表计算；用 `node` 断言同一难度同一关卡两次结果一致、三档在目标分/步数/品种数上互不相同。
- [x] 1.2 新增 `tools/calibrate.mjs`（仅开发用）：**期望值贪心** —— 每个候选步独立抽样 8 次结算（评估随机流与实战随机流分离、种子按关卡号+局号+步号推导）取期望最高者；三档 × 第 1/10/20 关各 200 局 × 4 组独立种子全部落设计第 3 节验收带，结果与最终常数写入 `tools/calibrate.md`。
- [x] 1.3 断言目标分随关卡单调不减、步数落在档位区间、轻松档步数多于标准档、挑战档品种数固定为 6；命令与输出落盘。
- [x] 1.4 加 `--eval-check`：证明「预演期望」与「真实期望」的差距（单次预演中位相对误差 66.6% → 8 次抽样 15.4%），确认标定用的是期望而不是噪声。
- [x] 1.5 目标分改为「增幅逐关递减、收敛到上界」（`TARGET_DECAY` + `targetSpan`），并对第 1–9999 关断言：单调、不超过 `targetCeiling`、不超过 `maxReachableScore(步数)`，第 304 关封顶后仍可过（三档分别 ≥80% / ≥8% / ≥3%）。
- [x] 1.6 结算与校准同源：`src/game/board.js` 的 `planSwap` 与 `MAX_CASCADE_LAYERS` 是唯一结算实现与唯一上限常量，`main.js` 播放 plan、`calibrate.mjs` 调 `applySwap`；退化固定补货序列（40 层）与 1000 次普通序列下两者总分/棋盘必须完全相等（`tools/verify-settlement.mjs`）。
- [x] 1.7 目标分区分「未取整曲线」与「显示整数」：`levelParams` 同时返回 `rawTarget` 与 `target`，断言未取整曲线每关新增分数逐关不增、显示值单调不减。

## 2. 品种池与启用子集

- [x] 2.1 在 `src/assets/themes/cat.js`、`dog.js` 各新增 2 个品种（猫：布偶猫、美短；狗：萨摩耶、泰迪），并在 `svg.js` 画出对应的花纹/耳形/眼睛组合；浏览器并排渲染每套 8 个，确认两两可区分。
- [x] 2.2 `themes/index.js` 的校验从「恰好 6」改为「不少于 8、id 唯一、字段完整」；断言 8 种通过、删到 7 种被拒、重复 id 被拒。
- [x] 2.3 实现 `activeSpeciesIds(theme, level, kinds)`（种子洗牌取前 `kinds` 个），渲染与棋盘使用局部索引映射；断言同参数结果稳定、每关子集无重复、长度为 5 或 6，且切换主题后局部索引对应的位置不变。
- [x] 2.4 确认连续 10 关内 8 个品种都会出现（统计子集并集为 8），避免扩充后仍有品种永不出现。

## 3. 棋子视觉

- [x] 3.1 收紧 `svg.js` 的 viewBox 到画面实际包围盒，`styles.css` 的 `.tile` padding 降到 0.5–1%、去掉 `.board` 无效 padding、提高格子底可见度、收小圆角、加粗眼睛与胡须；在 390px 宽视口截图，确认棋子约占单格 95% 以上、相邻间隙 2–3px 且不压线。
- [x] 3.2 对照截图确认 5 个启用品种在两两比较时仍可区分（颜色 + 花纹 + 眼/耳三选一以上不同），不能只靠眼色。

## 4. 布局

- [x] 4.1 把页面改为 `grid-template-rows: auto 1fr auto` + 命名区域：顶部集中「难度 / 主题 / 音效」配置入口，底部放关卡信息与「重开本关」，棋盘按可用宽高双约束缩放；浏览器确认三块区域都在首屏且配置入口只有一处。
- [x] 4.2 用 Playwright 分别以 375×667、390×844、844×390 打开，断言 `scrollHeight <= innerHeight`、棋盘完整可见且单格 ≥40px。
- [x] 4.3 横屏（宽度 ≥700px 且高度受限）改为左右分栏：棋盘在左按可用高度放大、配置与关卡信息在右，844×390 下单格 ≥40px 且仍无纵向滚动；竖屏布局保持不变。
- [x] 4.4 明确 40px 门槛的适用范围：宽度 ≥700px 的横屏必须 ≥40px 且无滚动；宽度 <700px 的单栏横屏以不滚动优先、单格可小于 40px，并在 delta 与 design 中写明该例外。

## 5. 配置交互与存档

- [x] 5.1 实现难度选择入口与持久化，默认轻松；刷新后确认难度保持，HUD 显示当前难度。
- [x] 5.2 实现难度变更提示层：确认后按新难度重开本关（分数步数重置、最高分与已通关保留）。
- [x] 5.3 确认「稍后」不改变当前生效难度、棋盘、分数与步数，只把新难度记为待生效，顶部显示「当前 → 待生效」；再选回当前档可取消待生效。
- [x] 5.4 待生效难度在「重开本关 / 失败重试 / 进入下一关」时套用（三者共用 `startLevel()` 入口），并用手工走查 + Playwright 各验证一次。
- [x] 5.5 确认层独占输入：打开弹层给背景加 `inert`、焦点移入并在层内循环、Esc 等价「稍后」；Playwright 断言连续 Tab/Shift+Tab 不离开确认层、强行点背景「重开本关」不会重开。
- [x] 5.6 `storage.js` 增加 `difficulty` 字段：缺失或非法回退 `easy`，其余字段照常恢复；存「玩家最后选择的档位（含待生效）」；构造缺字段与非法值的存档各测一次，确认可玩且不覆盖坏数据。
- [x] 5.7 确认主题与音效修改不弹重开提示、不改变棋盘与步数。
- [x] 5.8 弹层生命周期只有一个出口：`closeOverlay()` 负责隐藏、清 `activeModal`、解除 `inert`、恢复焦点；「稍后」、选回当前档、Esc、点遮罩、各面板关闭按钮全部走它；Playwright 覆盖「改挑战 → 稍后 → 重开难度 → 选回当前档」后 `inert === false` 且顶部按钮可点。
- [x] 5.9 把主规格 `openspec/specs/animal-match-game/spec.md` 的「步数用尽失败」场景改为「重试按当前难度（含待生效档）重新计算参数」，与 delta 的新场景一致。

## 6. PWA 更新

- [x] 6.1 `public/sw.js` 缓存名升为 `animal-match-cache-v2`，`activate` 清理旧版本缓存；导航 network-first 的 **3 秒时限覆盖响应体**（`AbortController` + 在时限内读完响应体），静态资源保持 cache-first。
- [x] 6.2 用旧版本页面加载后再部署新构建，连续刷新两次内确认加载新版本；断网刷新确认仍可打开并保留存档。
- [x] 6.3 在根路径与子目录（`/pwa-suite/animal-match-pwa/`）各验证一次「慢响应体 / 慢响应头」：3 秒内回退到缓存版本，并记录实际回退耗时。
- [x] 6.4 预缓存可重试 + 离线壳别名 + 未命中自愈：install 失败的资源在 activate 与每次导航时补抓；**只有入口文档（路径以 `/` 或 `/index.html` 结尾）且响应是可识别应用 HTML 的导航**才写 `./` 与 `./index.html`，其它导航（如直接打开 `manifest.json`）只按自身 URL 缓存；读取壳时丢弃非 HTML 的污染条目并回退网络/最小壳；静态资源未命中时回源并写回。浏览器验证「首次装 manifest 503 → 恢复后能取到」「在线换壳后断网打开 index.html 是新壳」「清理只作用于 `animal-match-cache-*`」「在线打开 manifest.json 后断网入口仍是棋盘页」「污染壳缓存被丢弃」「manifest.json 在线/离线均为 JSON」。

## 7. 集成验收

- [x] 7.1 复跑已有回归：初始无三连且必可解、死局洗牌不扣步、连击计分、非法交换不扣步、重试保留成绩、主题切换只换外观、无外部素材请求；全部通过后记录。
- [x] 7.2 执行 `npm --prefix animal-match-pwa run build` 以 0 退出，并用 Git Bash 跑 `bash scripts/build-site.sh` 确认 `_site/animal-match-pwa/` 产物更新；检查 `dist/sw.js` 缓存名为 v2。

## Workflow follow-up

- 实现完成、用户确认后，走 `openspec-archive-change` 归档本变更，把 delta 合并回 `openspec/specs/animal-match-game/spec.md`。
