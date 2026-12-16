# Tasks

## 1. 应用骨架

- [x] 1.1 新建 `video-log-pwa/`，从 `diary-pwa` 复制工程配置（`tsconfig*.json`、`eslint.config.js`、`.gitignore`），改写 `package.json`（name `video-log-pwa`，脚本 `dev/build/lint/preview`）与 `vite.config.ts`（`base: './'`、`VitePWA` manifest 名称「光影簿」、theme `#6D28D9`）；验证：`npm --prefix video-log-pwa install` 成功且生成 `package-lock.json`
- [x] 1.2 编写 `index.html`（zh-CN、主题色、标题「光影簿 | 本地影视记录」）与 `public/icon.svg`（深底 + 🎬 票根/胶片意象的独立 SVG）；验证：`public/icon.svg` 存在且被 `vite.config.ts` 的 `includeAssets` 引用

## 2. 数据层

- [x] 2.1 实现 `src/db/db.ts`：`VideoItem` / `SeasonProgress` / `VideoPoster` 类型，Dexie 库 `VideoLogDatabase` v1，表 `videos(id, type, status, watchedAt, year, *tags, *genres, title, updatedAt)`、`posters(id, videoId)`、`settings(key)`；验证：`npm --prefix video-log-pwa run build` 通过 `tsc -b`
- [x] 2.2 实现 `createVideo / updateVideo / deleteVideo`（整条 `put()` 覆盖写、删除同事务级联删海报、`done` 且无观看日期时自动填当天）、`queryVideos(filter)`（关键词/类型/状态/题材/标签/年份 + 三种排序，未评分排末位）、`listYears / listAllTags / listAllGenres`、`getSetting / setSetting`；验证：`tsc -b` 通过，且排序与未评分分支有明确实现而非 TODO
- [x] 2.3 实现 `src/lib/compressImage.ts`（最长边 600px、JPEG 0.82，参照 diary 实现）与 `src/lib/genres.ts`（预设题材 key 与中文名，含「剧情/喜剧/科幻/动画/纪录片/悬疑/动作/爱情/恐怖/奇幻/犯罪/冒险」）；验证：`tsc -b` 通过

## 3. 片库视图

- [x] 3.1 实现 `src/components/VideoForm.tsx`：标题（必填，空白拦截）、类型切换（电影/剧集）、年份、状态、评分滑块 + 清除评分、短评、标签输入、题材多选、观看日期、剧集季列表（增删季、每季总集数/已看集数，越界纠正到 0..总集数）、海报选择与预览；验证：`tsc -b` 通过，且电影类型下不含季/集字段
- [x] 3.2 实现 `src/components/VideoCard.tsx` 与 `src/components/PosterThumb.tsx`：海报缩略图（`URL.createObjectURL` + 卸载 revoke，无海报时首字占位）、标题、年份、类型徽标、状态徽标、评分、剧集进度条（已看/总集数）、标签；验证：`tsc -b` 通过
- [x] 3.3 实现 `src/components/FilterBar.tsx` 与片库列表：搜索框、类型/状态/题材/标签/年份筛选、排序下拉、空状态文案、浮动「+ 记录」按钮；验证：`tsc -b` 通过，浏览器手点筛选组合与空状态
- [x] 3.4 实现 `src/components/VideoDetail.tsx`：展示完整信息与编辑/删除入口，「下一集」快捷按钮（最后一季未看完时 `watched + 1`，全部看完自动置 `done` 并补观看日期）；验证：`tsc -b` 通过，浏览器手点「下一集」与删除

## 4. 统计视图

- [x] 4.1 实现 `src/lib/stats.ts`：按年份聚合已看电影数、已看剧集数、总集数、平均评分、题材分布、月度观看量、评分分布；验证：`tsc -b` 通过，且空年份返回全零结构而不是异常
- [x] 4.2 实现 `src/components/StatsView.tsx`：年份选择器、指标卡、纯 CSS 条形图（题材 / 月度 / 评分分布）、空年份提示；验证：`tsc -b` 通过，浏览器手点切换年份

## 5. 应用外壳与样式

- [x] 5.1 实现 `src/App.tsx`（片库/统计分段切换 + 模态管理，`dexie-react-hooks` 的 `useLiveQuery` 驱动列表）与 `src/main.tsx`；验证：`tsc -b` 与 `vite build` 通过
- [x] 5.2 实现 `src/index.css` 深色影院风视觉（背景 `#0f0d16`、卡片 `#1a1725`、强调 `#a78bfa`、评分琥珀 `#fbbf24`），移动端优先布局；验证：`npm --prefix video-log-pwa run build` 成功，本地 `npm --prefix video-log-pwa run dev` 打开页面布局正常
- [x] 5.3 为 `VideoForm` 补充删除确认与保存后关闭模态的行为，确保清空评分/短评/观看日期后字段真正消失；验证：浏览器手点，重新打开条目确认字段已清空

## 6. 门户接入

- [x] 6.1 新增 `icons/apps/video-log.svg`（与子应用图标同源图形）；验证：文件存在且为合法 SVG（`svg` 根元素 + `viewBox`）
- [x] 6.2 `js/config.js` 追加 `video-log` 卡片（`name: '光影簿'`、`url: './video-log-pwa/'`、`color: '#6D28D9'`、`emoji: '🎬'`）；验证：`node --input-type=module -e "import('./js/config.js').then(m=>console.log(m.APPS.map(a=>a.id).join(',')))"` 输出包含 `video-log`
- [x] 6.3 `sw.js` 的 `SUB_APPS` 追加 `video-log-pwa`、`PRECACHE` 追加图标、`CACHE_NAME` 递增到 `pwa-hub-v9`；验证：`grep` 三处均命中，且 `CACHE_NAME` 与 `SUB_APPS` 一致
- [x] 6.4 `scripts/build-site.sh` 追加 `build_app "video-log-pwa"`，根 `package.json` 追加 `dev:video` / `build:video`，`README.md` 两张表各加一行；验证：`node -e "JSON.parse(require('fs').readFileSync('package.json','utf8'))"` 通过，`grep -c video-log-pwa scripts/build-site.sh` 为 1，README 两张表均出现「光影簿」

## 7. 集成验证

- [x] 7.1 运行 `npm --prefix video-log-pwa run build`，确认 `dist/` 含 `index.html`、`assets/`、`sw.js`、`manifest.webmanifest`，且 `dist/index.html` 的资源引用是相对路径（`./assets/`）；验证：命令退出码 0 + 检查产物
- [x] 7.2 门户本地预览手点：`python -m http.server 8000` 打开首页，确认卡片可见、点击进入 `./video-log-pwa/`、控制台无报错；验证：浏览器实测记录结果
- [x] 7.3 运行 `openspec validate add-video-log-app --strict` 与 `openspec status --change add-video-log-app`；验证：validate 无 error

## Workflow follow-up

- 用户确认实现后归档本次变更（`openspec archive add-video-log-app`），归档后主规范落到 `openspec/specs/personal-video-log/spec.md`。
