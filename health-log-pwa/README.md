# 健康簿（health-log-pwa）

本地优先的个人健康记录 PWA：按指标记录身体数值并看趋势，用普通文本框写下健康日志（语音交给手机输入法），再把一段时间的指标与日志自动梳理成可保存、可导出的健康小结。**数据只保存在本机浏览器的 IndexedDB，除用户显式点击「生成 AI 摘要」外不向任何服务器发送健康数据。**

技术栈与 `diary-pwa` 一致：React 19 + TypeScript + Vite 8 + Dexie（IndexedDB）+ `vite-plugin-pwa`（`registerType: 'autoUpdate'`、`base: './'`）。不引入图表库（趋势用自绘 SVG）、不引入 Markdown 渲染库（文档按纯文本 / `pre-wrap` 展示）。

## 功能

- **内置指标**：体重、血压、心率、血糖、体温、睡眠时长、运动时长、饮水量（内置指标可隐藏、可改参考范围，不能删除）。支持新增自定义单值指标（名称、单位、可选参考范围）。
- **记录**：单值 / 血压双值（收缩压 ≥ 舒张压校验）、测量时间默认当前且可改、备注与标签；最近记录可筛选、编辑、删除。
- **健康日志**：多行文本 + 预设标签（症状 / 用药 / 饮食 / 运动 / 睡眠 / 心情 / 就诊）与自定义标签 + 状态（良好 / 一般 / 不适）；按关键词、标签、日期范围筛选；首页「快速记录」按非空行拆成多条日志。
- **趋势**：每个指标最近 7 / 30 / 90 天折线（血压两条线），统计卡给出次数、均值、最小、最大、最新值、与上一等长区间的均值变化、超出参考范围次数；无数据显示空状态。
- **规则汇总**：打开即按本周预览，可切日 / 周 / 月 / 自定义区间；每个指标给出统计，日志给出条数、标签分布、状态分布与最近 5 条摘录（每条约 80 字），无数据时明确输出「该区间暂无记录」。可保存为文档快照（同区间可多份）、补充编辑、删除、导出 Markdown。
- **可选 AI 摘要**：用户自行配置 OpenAI 兼容接口（Base URL / 模型 / API Key）。默认关闭、默认只发汇总统计（不附日志原文）；只有点击「生成 AI 摘要」才发起一次请求，失败只提示原因，规则汇总与已保存文档不受影响。
- **备份**：JSON 导出 / 导入；导出剔除 AI API Key，导入先完整校验再单事务替换，非法文件不触碰现有数据。

## 开发与构建

在仓库根目录执行：

```bash
# 安装依赖（各子应用独立安装，根目录没有 node_modules）
npm --prefix health-log-pwa install

# 本地开发（默认 http://localhost:5173）
npm run dev:health

# 代码检查
npm --prefix health-log-pwa run lint

# 生产构建（含 tsc -b 类型检查，产物在 health-log-pwa/dist/）
npm --prefix health-log-pwa run build

# 预览构建产物（默认 http://localhost:4173）
npm --prefix health-log-pwa run preview
```

`npm run dev:health` / `npm run build:health` 由根 `package.json` 提供；本目录的直接命令是 `npm run dev` / `npm run build`。构建会生成 `manifest.webmanifest` 与 `sw.js`；`base: './'` 用于适配 GitHub Pages 的 `/pwa-suite/health-log-pwa/` 子目录部署。

## 数据模型

IndexedDB 数据库 `HealthLogDatabase`（版本 1），五张表：

| 表 | 索引 | 说明 |
| --- | --- | --- |
| `metricDefs` | `id, order` | 指标定义：名称、单位、`type: 'single' \| 'pair'`、`valueLabels`、参考范围（`normalMin/Max`、`normalMin2/Max2`）、`builtin`、`visible`、`order` |
| `measurements` | `id, metricId, measuredAt, *tags` | 测量记录：`value`（血压为收缩压）、`value2`（舒张压）、ISO `measuredAt`、`note`、`tags` |
| `journals` | `id, createdAt, *tags, status` | 健康日志：`content`、`status?`、`tags` |
| `digests` | `id, createdAt, periodStart` | 汇总文档快照：`kind`、`periodStart/End`、`title`、Markdown `content`、可选 `aiSummary/aiModel` |
| `settings` | `key` | 轻量设置；`ai` 键存 AI 配置（含 API Key，导出时剔除） |

说明：

- 8 个内置指标用稳定 id（`weight`、`blood-pressure`、`heart-rate`、`blood-glucose`、`temperature`、`sleep`、`exercise`、`water`），首次打开按 id 幂等补种，已存在则跳过，不覆盖用户改过的参考范围与隐藏状态。
- 内置指标不可删除，只能隐藏；删除自定义指标时在**同一个 Dexie 事务**里先删它的 `measurements` 再删定义，不留孤立记录。
- `builtin` 是布尔值，IndexedDB 不能索引布尔键，所以指标表实际索引只有 `id` 与 `order`，按 `builtin` 过滤在内存里做。
- 汇总不落聚合表：`src/lib/digest.ts` 的 `buildDigest()` 是纯函数，预览每次现算；只有「保存为文档」才写入 `digests`。

## 隐私与 AI

- 全部健康数据只存本机浏览器；断网时记录、检索、汇总、保存、导出均正常。清除站点数据 / 换浏览器 / 换设备都会丢数据，请定期导出 JSON。
- 日志输入框是原生 `<textarea>`：**不申请麦克风权限、不调用 Web Speech API、不调用 `getUserMedia`**，语音转文字完全由手机输入法提供。
- AI 摘要是可选增量：未配置或开关关闭时汇总页没有 AI 入口，也不会发请求。请求发往用户自己填的 `POST {baseUrl}/chat/completions`（30 秒 `AbortController` 超时），默认只发送指标统计与日志条数/标签/状态分布；打开「发送日志原文」才会附带最近 5 条摘录。
- API Key 只存本机 `settings`，界面只显示掩码（如 `sk-****1234`），不写入备份、不写入 Markdown 导出、不出现在错误提示或 console；错误只提示状态码与可读原因。
- AI 返回内容按纯文本展示，不使用 `dangerouslySetInnerHTML`。
- 前端持有 Key 有被本机扩展或他人读取的风险：界面已提示，建议使用可随时吊销的专用 Key 并设置额度上限。

## 目录

```
health-log-pwa/
├── index.html               # 标题 / 主题色 #10b981 / PWA meta
├── vite.config.ts           # base './'、VitePWA(autoUpdate)、manifest
├── public/icon.svg          # 青绿主题自绘图标
└── src/
    ├── App.tsx              # 头部 + 底部 5 标签 + 设置入口，启动时补种内置指标
    ├── db/db.ts             # HealthLogDatabase、种子、CRUD、deleteMetric 级联
    ├── lib/
    │   ├── date.ts          # 日/周(周一起)/月/自定义区间、上一等长区间（无 import）
    │   ├── stats.ts         # 次数/均值/极值/最新/超范围/区间变化（无运行时依赖）
    │   ├── digest.ts        # buildDigest：结构化结果 + Markdown（无运行时依赖）
    │   ├── ai.ts            # OpenAI 兼容请求、payload 构建、错误归一化
    │   ├── backup.ts        # 备份格式、校验、事务内恢复（db 以参数注入）
    │   └── tags.ts          # 预设标签与状态文案
    └── components/
        ├── HomeView.tsx     # 今日概览、最新指标、快速记录
        ├── MetricsView.tsx  # 指标选择、记录表单、最近记录
        ├── MeasurementForm.tsx
        ├── MetricManager.tsx
        ├── TrendView.tsx / TrendChart.tsx
        ├── JournalView.tsx / JournalForm.tsx
        ├── DigestView.tsx / SnapshotSheet.tsx
        └── SettingsView.tsx / Sheet.tsx / TagPicker.tsx
```

`lib/date.ts`、`lib/stats.ts`、`lib/digest.ts`、`lib/backup.ts` 对 db 只用 `import type`，可被 Node 直接 `import` 做断言（本仓没有测试框架，验证方式是构建 + 浏览器手点 + 临时脚本断言）。

## 与门户的约定

作为 pwa-suite 子应用从门户卡片进入：路径 `./health-log-pwa/`，主题色 `#10B981`。门户侧需要在 `portal/js/config.js`、`portal/sw.js`（`SUB_APPS` + 预缓存 + `CACHE_NAME` 递增）、`scripts/build-site.sh`、根 `package.json`、`README.md` 同步登记，并在 `portal/icons/apps/` 放一份图标；这些改动不在本目录内。

## 已知边界

- 不做医疗诊断、风险分级或用药建议；不做账号、云同步、推送提醒、图片附件，也不接入 Apple Health / Google Fit。
- 汇总与趋势都把数据拉到内存过滤，适合个人量级（每天几条、多年几千条）。
- 导入备份会整体替换本机数据（含设置）；备份不含 API Key，导入后需要重新填写。

## 返回应用中心

作为 pwa-suite 子应用部署在门户子目录时，顶部显示统一的小程序式胶囊栏与右侧「返回应用中心」胶囊（`src/lib/portal-return.ts`），应用骨架整体位于胶囊栏下方；浏览器/Android 系统返回或点击胶囊一次回到门户首页，直接打开时替换到 `../`。本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。
