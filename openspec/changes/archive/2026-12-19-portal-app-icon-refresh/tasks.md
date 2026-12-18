# Tasks

## 1. OpenSpec 变更

- [x] 1.1 建立 `portal-app-icon-refresh` 变更并写入提案、规格增量、设计与任务，运行 `openspec validate portal-app-icon-refresh --strict` 通过。

## 2. 门户图标资产

- [x] 2.1 将「应用九宫」方案写入 `portal/icons/icon.svg` 与 `portal/icons/icon-maskable.svg`（满版方形底 + 0.72 安全区缩放）。
- [x] 2.2 导出 `portal/icons/icon-512.png`、`portal/icons/icon-192.png`（透明圆角）与 `portal/icons/icon-180.png`（全出血不透明方形）。

## 3. 页头与缓存

- [x] 3.1 更新 `portal/index.html` 页头品牌标记为蓝紫渐变 + 3×3 应用磁贴。
- [x] 3.2 递增 `portal/sw.js` 的 `CACHE_NAME`，确认 `PRECACHE` 覆盖全部门户图标。
- [x] 3.3 更新 `README.md` 的门户图标与目录说明。

## 4. 验证与归档

- [x] 4.1 核对 manifest 与图标文件的尺寸、透明通道与 maskable 安全区。
- [x] 4.2 在本地门户预览下用 390×844 与 1440×1200 检查页头品牌标记与页面无异常，图标资源返回 200。
- [x] 4.3 勾选任务，归档变更，运行 `openspec validate --all --strict` 与 `openspec list`，确认无遗留活跃变更与生成产物。
