# Proposal

## Why

pwa-suite 已有三消、打卡、3D 航天任务等游戏，但没有一款以「叙事探索 + 知识收集」为核心：玩家在推进故事的同时，用解谜解锁世界设定。刘慈欣《三体》三部曲时间跨度大、概念密度高，天然适合做成按纪元推进的探索游戏——玩家扮演「观察员」，沿时间线重访红岸、三体游戏、面壁计划、黑暗森林威慑、降维打击等关键节点，用选择与解谜推进剧情，并把人物、事件、设定、地点收集成图鉴。现在新增独立子应用 `three-body-pwa/`（门户名「三体 · 纪元回响」）。

## What Changes

- 新增独立子应用 `three-body-pwa/`，技术栈与 `animal-match-pwa` / `travel-spots-pwa` 一致：原生 JS + Vite 5 + `vite-plugin-singlefile`，零框架、单文件构建、离线可玩。
- **纪元时间线**：序章（红岸往事）+ 危机纪元、威慑纪元、广播纪元、掩体纪元、银河纪元共 6 章，按顺序解锁；每章 1–4 个场景，共 16 个场景。
- **叙事场景与三类解谜**：每个场景包含原创概述文本与一次交互（单选、文本填空、数值输入）；答对推进剧情，答错给出提示并允许重试，不清空已有进度。
- **图鉴收集**：43 条档案，分人物、事件、设定、地点四类，随场景完成解锁；未解锁显示为「？？？」，图鉴页支持分类筛选、按章查看与收集进度。
- **观测值与首次通关奖励**：完成场景得 100 观测值，首次即答对额外 +50；重复游玩可回顾剧情但不重复计分，避免刷分。
- **本地存档**：全部进度存 localStorage（键 `three-body-explorer.v1`），刷新与离线可恢复；损坏数据安全回退，提供二次确认的清除进度。
- **门户集成 6 处**：`js/config.js` 卡片、`sw.js`（`SUB_APPS` + 图标预缓存 + `CACHE_NAME` 递增）、`scripts/build-site.sh`、根 `package.json`、`README.md`、新增 `icons/apps/three-body.svg`。
- **内容边界**：非官方同人作品，故事文本为原创概述与改写，不复制原著长段落；关于页与 README 标注原著与作者来源。

## Capabilities

### New Capabilities

- `three-body-explorer-story`: 定义叙事探索主流程——纪元时间线、场景推进、三类解谜判定、纪元解锁、观测值计分、章末结算与失败重试。
- `three-body-explorer-codex`: 定义图鉴收集与本地存档——档案解锁与分类浏览、收集进度、存档结构与容错、重置进度、离线与门户集成。

### Modified Capabilities

<!-- 无。app-center-portal 只要求卡片来自 js/config.js，新增一张卡片不改变其需求 -->

## Impact

- 新增目录 `three-body-pwa/`（源码、`package.json`、`vite.config.js`、`index.html`、`public/`、`scripts/verify-content.mjs`、README）。
- 修改根文件：`package.json`（`dev:three-body` / `build:three-body`）、`js/config.js`（新增卡片，`dock: false`）、`sw.js`（`SUB_APPS` 追加 `three-body-pwa`、`PRECACHE` 追加图标、`CACHE_NAME` 从 `pwa-hub-v12` 递增到 `pwa-hub-v13`）、`scripts/build-site.sh`（追加 `build_app "three-body-pwa"`）、`README.md`（访问地址表与目录树）、新增 `icons/apps/three-body.svg`。
- 依赖：仅 `vite` 与 `vite-plugin-singlefile`（devDependencies），无运行时依赖、无后端、无第三方网络请求。
- 数据：章节、场景、谜题与档案以静态 JS 模块内置，玩家进度只存本机 localStorage。
