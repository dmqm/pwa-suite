# Design

## Context

`pwa-suite` 是「1 个静态门户 + 8 个独立 Vite 子应用」的假 monorepo，没有 workspaces、没有测试套件，验证方式是构建通过 + 浏览器手点。记录类应用的现成范式是 `diary-pwa`（React 19 + TS + Vite 8 + Dexie，`vite-plugin-pwa` 自动更新，`base: './'`），本应用沿用同一骨架。门户需要 5 处同步（`js/config.js`、`sw.js`、`scripts/build-site.sh`、根 `package.json`、`README.md`）。

需求见 `specs/personal-health-records/spec.md` 与 `specs/personal-health-digest/spec.md`；动机见 `proposal.md`。当前工作区里 `add-video-log-app` 变更尚未归档，`sw.js` 的 `CACHE_NAME` 已是 `pwa-hub-v9`，两项变更都改同一组门户文件。

## Goals / Non-Goals

**Goals:**

- 复用 `diary-pwa` 的工程骨架与 Dexie 封装风格，把新增应用的维护面压到最低。
- 指标、日志、汇总共用一份本地数据源；汇总不落冗余统计表，避免数据与文档不一致。
- 汇总生成做成纯函数，输入数据与区间、输出结构化结果与 Markdown，便于离线、可重复且不依赖界面。
- AI 摘要保持为可选增量：不配置时零外发，配置后也只由用户显式点击触发。

**Non-Goals:**

- 不做医疗判断、风险分级或用药建议；不做账号、云同步、推送提醒。
- 不引入图表库与 Markdown 渲染库：趋势用自绘 SVG，文档内容按纯文本 / 预格式化展示。
- 不做图片附件与多用户；不接入 Apple Health / Google Fit 等平台。

## Decisions

### 数据模型：定义、测量、日志、文档四张表

Dexie 库 `HealthLogDatabase`，版本 1：

- `metricDefs`：`id, name, unit, type: 'single' | 'pair', valueLabels?: [string, string], normalMin?, normalMax?, normalMin2?, normalMax2?, builtin: boolean, visible: boolean, order: number`
  - 内置指标用稳定 id（`weight`、`blood-pressure`、`heart-rate`、`blood-glucose`、`temperature`、`sleep`、`exercise`、`water`），首次启动按 id 逐个补种；已存在则不覆盖，避免抹掉用户改过的参考范围。
  - 索引：`id, order, builtin`
- `measurements`：`id, metricId, value: number, value2?: number, measuredAt: string (ISO), note?: string, tags: string[], createdAt, updatedAt`
  - 血压 `type === 'pair'`，`value` 为收缩压、`value2` 为舒张压；其他指标只写 `value`。
  - 索引：`id, metricId, measuredAt, *tags`
- `journals`：`id, content: string, status?: 'good' | 'ok' | 'bad', tags: string[], createdAt, updatedAt`
  - 索引：`id, createdAt, *tags, status`
- `digests`：`id, kind: 'day' | 'week' | 'month' | 'custom', periodStart: 'YYYY-MM-DD', periodEnd: 'YYYY-MM-DD', title, content: string (Markdown), aiSummary?: string, aiModel?: string, createdAt, updatedAt`
  - 索引：`id, createdAt, periodStart`
- `settings`：`key` → `{ key, value }`，存 AI 配置、默认周期、上次选择的指标等轻量偏好。

理由：四张表职责清晰；测量记录量级（每天几条、多年几千条）用 `toArray()` 内存过滤完全够用，不需要为统计建聚合表。血压用「一条记录两个值」而不是两条记录，避免收缩/舒张配对丢失。

### 删除指标与记录的一致性

删除自定义指标时，在同一个 Dexie 事务内删除该指标的 `measurements`，再删除定义；内置指标不允许删除，只允许隐藏。这是唯一需要跨表级联的地方，集中在一个 `deleteMetric()` 函数里。

### 汇总生成：纯函数 + 预览与快照分离

`lib/digest.ts` 暴露 `buildDigest({ defs, measurements, journals, range })`，返回结构化 `DigestResult` 与 `markdown`：

- 每个有数据的指标：次数、均值、最小、最大、最新、与上一个等长区间（紧邻区间）的均值变化、超出参考范围次数（只对配置了参考范围的指标、双值指标分别统计）。
- 日志：条数、标签计数降序、状态分布、最近 5 条摘录（每条截断到约 80 字）。
- 区间无数据时输出「该区间暂无记录」的明确段落。

预览页每次切换周期都直接调用该函数，不落库；「保存为文档」才把 Markdown 与元数据写入 `digests`。再次保存创建新快照。快照正文允许编辑（普通 `<textarea>`），自动段落作为初始内容，用户可追加自己的观察。

备选：把统计结果也存进 `digests` 结构化字段。这样文档与原始数据会双份存储、可能不一致，且编辑后无法对应，放弃。

### 趋势图：自绘 SVG 折线

`components/TrendChart.tsx` 接收 `{ points: { x: number; y: number }[] }` 或双序列，计算 viewBox 内的缩放与留白。单点画圆点不画线；数据点少于 2 个时不给假线。双值指标画两条不同颜色的折线并给图例。用固定 viewBox + `preserveAspectRatio="none"` 会拉伸线宽，因此线宽用 `vector-effect="non-scaling-stroke"`。

备选：引入 `recharts`。为一个折线图增加约 100KB 依赖，且现有应用没有图表库先例，不值得。

### 输入与语音：标准 textarea，不碰麦克风

日志与备注都用原生 `<textarea>`；快速记录框支持「按非空行拆分为多条」，每行生成一条 `journals` 记录。应用不请求 `getUserMedia`、不使用 Web Speech API——语音完全由手机输入法承担。这样桌面与不支持语音的环境行为一致，也不增加权限与隐私面。

### AI 摘要：OpenAI 兼容、显式触发、可剥离日志原文

- 配置项：`baseUrl`、`model`、`apiKey`、`includeJournalText`（默认 `false`，即「只发送汇总统计」默认开启）。
- 请求：`POST ${baseUrl 去掉尾斜杠}/chat/completions`，`Authorization: Bearer <key>`，body `{ model, messages, temperature: 0.3 }`；用 `AbortController` 设 30 秒超时。
- 发送内容由 `buildAiPayload()` 生成：始终包含各指标统计与日志计数/标签分布；仅当 `includeJournalText` 为真时才附日志原文摘录。
- 失败处理：任何异常只更新本地错误提示，不修改已生成预览或已保存文档；不做自动重试。
- 安全：Key 只存 Dexie `settings`，备份导出前显式剔除；界面只显示掩码（如 `sk-****1234`）；错误提示与 console 不打印 Key；AI 返回内容按纯文本展示，不 `dangerouslySetInnerHTML`，避免模型输出注入。

备选：把 AI 调用放到后端代理。GitHub Pages 是纯静态托管，没有后端；用户自带端点是唯一可行方案。Key 暴露在前端的风险在界面上明示。

### 界面结构

移动优先，底部 5 个标签：**首页**（今日概览、最新指标、快速记录框）、**指标**（选指标 → 记录表单 + 最近记录列表）、**趋势**（指标切换 + 7/30/90 天折线 + 统计卡）、**日志**（倒序列表 + 标签/关键词筛选）、**汇总**（周期选择 + 预览 + 保存/导出 + AI 区块）。设置（指标管理、AI 配置、备份）放在首页右上角齿轮。配色采用健康主题的青绿色（`#10B981` 主色），复用日记应用的卡片与圆角风格；最大宽度 640px，桌面居中。

### 备份与导入

`lib/backup.ts` 导出 `{ version, exportedAt, metricDefs, measurements, journals, digests, settings（剔除 ai.apiKey） }`。导入时先校验顶层结构与各数组元素的关键字段，再在一个事务里 `clear()` 后 `bulkPut()`；校验失败直接抛错，不触碰现有数据。不导入 AI Key。

### 门户集成

按现有 5 处同步，新增 `health-log-pwa`：`js/config.js` 卡片（`id: 'health-log'`、`url: './health-log-pwa/'`、`dock: false`、主题色 `#10B981`）、`sw.js` 的 `SUB_APPS` 与 `PRECACHE` 图标、`CACHE_NAME` 从 `pwa-hub-v9` 升到 `pwa-hub-v10`、`scripts/build-site.sh` 追加 `build_app "health-log-pwa"`、根 `package.json` 追加 `dev:health` / `build:health`、`README.md` 两张表追加行、新增 `icons/apps/health-log.svg`。若 `add-video-log-app` 先合入或后合入，后合入者负责再递增 `CACHE_NAME` 并保留对方条目。

## Risks / Trade-offs

- **API Key 存在浏览器前端** → 界面明示风险，默认不配置；Key 不进备份、不打印、掩码显示；建议用户用可随时吊销的专用 Key。
- **AI 输出内容不可信 / 可能包含 HTML** → 以纯文本渲染，不执行 HTML，不自动写入用户数据（摘要保存需用户确认）。
- **IndexedDB 被清理导致数据丢失** → 提供显式 JSON 导出，并在设置页提示定期备份；不做自动后台同步。
- **时区与「日/周/月」边界** → 统一用本地时间计算区间边界，存储用 ISO 时间；`date` 聚合用本地 `YYYY-MM-DD`，与 diary 的日期处理保持一致。
- **血压双值输入错误顺序** → 表单校验收缩压 ≥ 舒张压，不满足时提示并拒绝保存。
- **门户缓存版本冲突** → 与未归档的 `add-video-log-app` 协调，后合入者递增 `CACHE_NAME`；构建后按 README 手工核对门户卡片与 SW 放行。
- **无自动化测试** → 仓库没有任何测试套件，本次不新引入测试框架；以 `npm run build`（含 `tsc -b`）为硬门槛，配合浏览器手点清单覆盖记录、趋势、汇总、导出、AI 失败降级。
