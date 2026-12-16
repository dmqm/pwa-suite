# Tasks

## 1. 脚手架与数据层

- [x] 1.1 以 `diary-pwa` 为模板创建 `health-log-pwa/`（`package.json`、`tsconfig*.json`、`eslint.config.js`、`vite.config.ts`、`index.html`、`public/icon.svg`、`src/main.tsx`、`src/App.tsx`、`src/index.css`），改为健康主题与 PWA 名称；运行 `npm --prefix health-log-pwa install` 生成 lock 文件，并验证 `npm --prefix health-log-pwa run build` 通过（含 `tsc -b`）。
- [x] 1.2 实现 `src/db/db.ts`：`HealthLogDatabase` 五张表、内置指标按稳定 id 幂等补种、测量/日志的增删改、`deleteMetric()` 同事务级联删除；验证构建通过，并在浏览器 Application → IndexedDB 中确认首次打开有 8 个内置指标、删除自定义指标后其测量记录一并消失。
- [x] 1.3 实现 `src/lib/date.ts` 的日/周/月/自定义区间与「上一个等长区间」计算（本地时区，输出 `YYYY-MM-DD`）；用 Node 26 直接动态 import 该依赖-free 模块，断言跨月、跨年、周一起始等样例的区间边界正确。

## 2. 记录与日志

- [x] 2.1 实现指标记录表单：单值/血压双值、测量时间默认当前且可改、备注与标签、数值与「收缩压 ≥ 舒张压」校验；实现最近记录列表与编辑/删除；验证构建通过并在浏览器手点新建、修改、删除各一条记录。
- [x] 2.2 实现日志编辑与倒序列表，含预设/自定义标签与状态（良好/一般/不适）；实现快速记录框按非空行拆分为多条；验证手点连续输入三行后生成三条独立日志。
- [x] 2.3 实现检索与筛选（关键词、标签、指标、日期范围及组合）；验证手点组合条件有结果、无结果时显示空状态且数据不变。

## 3. 趋势与统计

- [x] 3.1 实现 `src/components/TrendChart.tsx` 自绘 SVG 折线（单序列/血压双序列、单点圆点、空状态、`non-scaling-stroke`）；验证构建通过，并在 375px 宽度下手点 7/30/90 天切换与无数据区间显示。
- [x] 3.2 实现 `src/lib/stats.ts`（次数、均值、最小、最大、最新、与上一等长区间的均值变化、超参考范围次数、双值分别统计）；用 Node 动态 import 对固定样本断言输出数值。

## 4. 自动汇总

- [x] 4.1 实现 `src/lib/digest.ts` 的 `buildDigest()`：输入定义、测量、日志与区间，输出结构化结果与 Markdown（指标统计、日志条数/标签分布/状态分布/最近 5 条摘录、无数据明确提示、上一区间对比）；用 Node 动态 import 对固定样本断言 Markdown 含关键统计且无数据区间输出「该区间暂无记录」。
- [x] 4.2 实现汇总页：打开即按本周自动预览、日/周/月/自定义切换、保存快照、快照列表与编辑补充、删除、导出 Markdown；验证手点保存两份同区间快照并存、编辑后刷新仍在、导出的 `.md` 内容与预览一致。

## 5. 可选 AI 摘要

- [x] 5.1 实现设置页 AI 配置（Base URL、模型、API Key、总开关、`includeJournalText` 开关，默认只发统计）：保存、读取、掩码显示与清空；验证手点保存后 Key 显示为掩码、刷新后仍生效、关闭开关时汇总页无 AI 入口。
- [x] 5.2 实现 `src/lib/ai.ts`：OpenAI 兼容 `POST {baseUrl}/chat/completions`、30 秒超时、`buildAiPayload()` 按开关决定是否附日志原文、错误归一化；用本机 Ollama 的 `/v1` 端点实测成功生成摘要，再用错误 Key 与断网各测一次失败降级，确认规则汇总不变。
- [x] 5.3 落实密钥保护：备份导出剔除 `ai.apiKey`，错误提示与 console 不出现 Key，界面不回显明文；验证导出的 JSON 中 `grep` 不到 Key 字符串，错误提示只显示状态码/原因。

## 6. 备份、指标管理与隐私

- [x] 6.1 实现 `src/lib/backup.ts` 的 JSON 导出与导入（结构校验、事务内替换、失败不触碰现有数据、不含 API Key）；验证手点导入非法 JSON 后原有数据完整，导入合法备份后数据恢复。
- [x] 6.2 实现指标管理页：内置指标隐藏/取消隐藏与参考范围编辑、自定义指标新增/编辑/删除；验证手点隐藏内置指标后记录入口消失，删除自定义指标时二次确认并级联清理。
- [x] 6.3 在设置页加入隐私说明（数据只存本机、AI 为可选项、Key 存在浏览器中的风险与建议专用 Key）与备份提醒；验证文案可见且与实现行为一致。

## 7. 应用外壳与文档

- [x] 7.1 实现底部 5 标签导航（首页/指标/趋势/日志/汇总）、首页今日概览与快速记录、移动优先响应式样式（最大宽度 640px，青绿主题）；验证构建通过并在 375px 视口手点全部标签无横向溢出。
- [x] 7.2 配置 `vite-plugin-pwa`（`autoUpdate`、`base: './'`、manifest 与 `icon.svg`），验证 `dist/` 含 manifest 与 service worker，`npm run preview` 下首次访问后断网重开可加载外壳与已存数据。
- [x] 7.3 编写 `health-log-pwa/README.md`（应用定位、功能、数据模型、隐私与 AI 说明、`npm run dev` / `npm run build` 命令）；验证 README 中的命令与 `package.json` 一致。

## 8. 门户集成与验收

- [x] 8.1 完成门户 5 处集成：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` + `PRECACHE` + `CACHE_NAME` 升到 `pwa-hub-v10`、`scripts/build-site.sh` 的 `build_app`、根 `package.json` 的 `dev:health` / `build:health`、`README.md` 两张表，并新增 `icons/apps/health-log.svg`；验证 `grep -l "health-log-pwa" js/config.js sw.js scripts/build-site.sh package.json README.md` 全部命中。
- [x] 8.2 与未归档的 `add-video-log-app` 核对冲突：确认 `sw.js` 同时保留 `video-log-pwa` 与 `health-log-pwa` 条目、`CACHE_NAME` 为两者中最新版本、门户预缓存图标均存在；验证 `node -e` 读取 `sw.js` 文本断言两项都在且版本号唯一。
- [x] 8.3 按 spec 场景做浏览器手工验收（记录单值/血压、按行拆分、检索组合、趋势空状态、汇总保存/导出、AI 失败降级、离线打开、门户进入）；逐条勾选并把结果记入变更说明。

## Workflow follow-up

- 运行 `openspec validate "add-health-log-app" --strict` 并修正校验问题。
- 评审通过后归档变更，并复核归档后的主 spec。
