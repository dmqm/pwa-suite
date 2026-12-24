# 光影簿（video-log-pwa）

本地优先的影视记录应用：电影与剧集统一记录，剧集按季追踪集进度，按年份回顾观影量与口味分布。数据只存浏览器 IndexedDB，不联网、不上传。

## 功能

- 创建 / 编辑 / 删除影视条目，类型为电影或剧集；标题必填，年份限 1900–2100。
- 剧集按季填写总集数与已看集数，自动汇总总体进度；「下一集」一键推进，看完自动置「已看」并补观看日期。
- 状态（想看 / 在看 / 已看 / 弃看）、0–10 分评分（0.5 步进，可留空）、短评、自定义标签、预设题材、观看日期。
- 片库筛选：关键词、类型、状态、题材、标签、年份；排序：最近观看 / 评分 / 标题（未评分排末尾）。
- 年度统计：已看电影数、已看剧集数、总集数、平均评分、题材分布、月度观看量、评分分布。
- 海报为可选本地图片，写入前在本地压缩（最长边 600px、JPEG 0.82），删除条目时级联清理。

## 开发与构建

```bash
npm install
npm run dev      # 5173
npm run build    # tsc -b && vite build → dist/
npm run lint
```

构建产物用相对路径（`base: './'`），部署到 GitHub Pages 的 `/pwa-suite/video-log-pwa/` 子目录。

## 技术栈

React 19 + TypeScript + Vite 8 + Dexie 4（`dexie-react-hooks`）+ `vite-plugin-pwa`（`registerType: 'autoUpdate'`）。

## 数据

- Dexie 库 `VideoLogDatabase`，版本 1：`videos`、`posters`（压缩后的海报 Blob）、`settings`。
- 评分用 `undefined` 表示未评分，不用 0；更新时整条覆盖写入，确保清空的字段被真正删除。
- 本变更不含 JSON 备份导入导出与外部片库 API。

## 返回应用中心

作为 pwa-suite 子应用部署在门户子目录时，顶部显示统一的小程序式胶囊栏与右侧「返回应用中心」胶囊（`src/lib/portal-return.ts`），应用骨架整体位于胶囊栏下方；浏览器/Android 系统返回或点击胶囊一次回到门户首页，直接打开时替换到 `../`。本地 Vite dev/preview 根路径不显示胶囊栏也不偏移布局。
