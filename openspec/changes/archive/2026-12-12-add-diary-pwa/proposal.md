# Proposal

## Why

pwa-suite 目前已有习惯追踪、物品整理、图像工具三个本地优先 PWA，但缺少一个长期记录私人日记的入口。用户希望把日记也放进门户统一管理，数据只留在本机浏览器，不引入账号与后端。

## What Changes

- 新增第四个独立子应用 `diary-pwa/`（React 19 + TypeScript + Vite + Dexie），与 `my-things-pwa` 技术栈一致，构建时包含 `tsc -b` 类型检查。
- 支持按日期写、改、删纯文字日记；同一天可有多篇，默认按时间倒序展示，并提供日历视图定位某一天。
- 每条日记可选心情与天气标记，便于回顾。
- 支持自定义标签，以及按关键词、标签、日期范围检索历史日记。
- 每条日记可附图片；图片在写入 IndexedDB 前于本地压缩，不发起网络请求。
- 支持手动导出/导入备份（JSON 与 Markdown 导出，JSON 导入恢复），用于换设备或清缓存前自保。
- 支持可选的每日写作提醒（浏览器通知），未授权时不影响其他功能。
- 接入门户：门户卡片、门户 Service Worker 的子应用排除列表、全量构建脚本、根 `package.json` 脚本与 README 访问表同步更新。
- 子应用自身提供 `manifest` 与 Service Worker（`vite-plugin-pwa`，`registerType: 'autoUpdate'`），`base: './'` 保持相对路径以适配 GitHub Pages 子目录部署。

## Capabilities

### New Capabilities

- `personal-diary`: 定义本地日记的核心行为——日记条目的创建/编辑/删除、按日期与时间浏览、心情与天气标记、标签与检索、图片附件、备份导出/导入、每日提醒，以及数据只落本地存储的约束。

### Modified Capabilities

<!-- 无。现有 image-search 能力不涉及日记。 -->

## Impact

- 新增目录：`diary-pwa/`（源码、`package.json`、`vite.config.ts`、PWA 图标等）。
- 修改根文件：`package.json`（新增 `dev:diary` / `build:diary`）、`js/config.js`（新增卡片）、`sw.js`（`SUB_APPS` 与缓存版本递增）、`scripts/build-site.sh`（新增 `build_app "diary-pwa"`）、`README.md`（访问地址表）。
- 依赖：`react`、`react-dom`、`dexie`、`dexie-react-hooks`、`vite`、`@vitejs/plugin-react`、`vite-plugin-pwa`、`typescript`；不新增后端、云存储或第三方网络服务。
- 数据：全部存于浏览器 IndexedDB；导出文件由用户手动保存。
