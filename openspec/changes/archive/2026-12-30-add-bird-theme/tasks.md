# 任务清单

## 1. OpenSpec

- [x] 建立变更 add-bird-theme（proposal / design / 增量 spec / tasks）
- [x] `openspec validate add-bird-theme --strict` 通过

## 2. 主题渲染与校验

- [x] `src/assets/svg.js`：导出部件词表，口鼻改查表，新增冠羽/喙/无耳支持
- [x] `src/assets/themes/cat.js`、`dog.js`：品种显式声明 `muzzle`
- [x] 新增 `src/assets/themes/bird.js`（8 品种）并登记到主题注册表
- [x] `src/assets/themes/index.js`：部件词表校验、主题 id 查重
- [x] 新增 `tools/verify-themes.mjs` 并跑通

## 3. 界面与文案

- [x] 三套主题卡自适应布局（首屏 + 设置面板）
- [x] 本关图鉴不截断名字（title/aria-label + 点按显示），去预览白底/多余边框
- [x] 更新 `index.html`、`public/manifest.json`、`portal/js/config.js`、根 `README.md`、`AGENTS.md` 去「猫狗/两套」
- [x] `public/sw.js` 递增 `CACHE_NAME`

## 4. 验证与收尾

- [x] `npm --prefix animal-match-pwa run build` 通过
- [x] `tools/verify-settlement.mjs`、`tools/assert-curve.mjs` 通过
- [x] 390×844 与 1440×1200 真实浏览器点验三主题、切换不改数值、持久化、离线
- [x] 更新主规格并归档变更，`openspec validate --all --strict` 通过
- [x] 提交、合并 main、推送并清理 worktree 与临时服务
