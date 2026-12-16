# Tasks

## 1. 子应用脚手架

- [x] 1.1 新建 `travel-spots-pwa/`：`package.json`、`vite.config.js`（`base: './'`、`viteSingleFile`、`closeBundle` 生成 `sw-precache.js`）、`index.html`、`src/main.js`、`manifest.json` 与图标；执行 `npm --prefix travel-spots-pwa ci`（或 `install`）后 `npm --prefix travel-spots-pwa run build` 成功，`dist/index.html` 存在
- [x] 1.2 检查构建产物中所有资源引用均为相对路径（无 `/assets/...` 绝对路径），验证：`grep -o 'src="[^"]*"' travel-spots-pwa/dist/index.html` 结果全部以 `./` 开头
- [x] 1.3 在 `travel-spots-pwa/README.md` 记录本地开发/构建命令与目录说明，验证：按 README 命令从零构建成功

## 2. 景区目录数据

- [x] 2.1 定义 `src/data/spots.js` 结构：`dataVersion`、`source`、`provinces`（34 个省级行政区 code/名称）、`regions`（7 大区映射）、`spots`（`id/name/province/city/year`）；用 Node 脚本校验省份表长度为 34、内地 31 个有 5A 的省份各至少 1 条景点
- [x] 2.2 按省级行政区整理全国 5A 景区并写入目录，来源以文化和旅游部公开评定名单为准；验证：运行 `node -e` 统计脚本，输出总条数与逐省条数，总条数 > 300 且逐省无空缺，与来源名单逐省数量一致
- [x] 2.3 校验 ID 稳定性与唯一性：同省内 ID 不重复、ID 与景点一一对应；验证：Node 脚本遍历 `spots`，断言 `id` 全局唯一且符合 `<省份代码>-<三位序号>` 格式

## 3. 状态与到访记录

- [x] 3.1 实现存储模块：读写 `localStorage` 键 `travelSpots.state.v1`，含 `schemaVersion/records/achievements/dataVersion`；损坏数据降级为空状态并提示；验证：浏览器控制台写入非法 JSON 后刷新，应用正常打开且出现提示
- [x] 3.2 实现景点状态流转（未去/想去/去过），切换后即时保存；验证：标记→刷新→状态保持，改回后统计下降
- [x] 3.3 实现到访记录编辑（默认当天日期、1–5 星评分、≤200 字笔记），含范围校验；验证：输入 6 星或 201 字被拒绝并提示，合法值保存后刷新可恢复

## 4. 进度与统计

- [x] 4.1 实现统计计算：按省份「已去过/总数/完成率」、全国总数与完成率、已走遍省份数；验证：手工标记若干景点后，页面数字与逐条点数一致
- [x] 4.2 实现进度视图：全国总览数字 + 34 省进度网格；验证：浏览器中网格数量为 34，完成率随状态变化即时更新

## 5. 成就系统

- [x] 5.1 实现成就表（首站、10/50/100 站、首次走遍某省、走遍 31 个有 5A 的省份、集齐某大区）与纯函数判定；验证：构造样例记录分别触发各阈值，断言解锁集合符合预期
- [x] 5.2 实现解锁即时提示、成就墙与「解锁不回退」；验证：解锁某省成就后取消该省一个景点，刷新后成就仍为已解锁

## 6. 浏览、筛选与详情

- [x] 6.1 实现目录视图：按省份/状态筛选、按景点名或城市搜索、条件组合与空状态提示；验证：组合筛选结果与手工核对一致，无匹配时显示空状态文案
- [x] 6.2 实现景点详情：展示名称/省份/城市/年份，支持状态切换与记录编辑，返回目录保留筛选条件；验证：进出详情后筛选与搜索词仍在

## 7. JSON 备份

- [x] 7.1 实现导出：生成含 `app/schemaVersion/dataVersion/exportedAt/records/achievements` 的 JSON 并下载；验证：导出文件可被 JSON 解析，记录与成就与当前状态一致
- [x] 7.2 实现导入：结构校验、非法文件拒绝、确认后覆盖；验证：导入合法备份后记录恢复；导入缺字段或类型错误的文件被拒绝且现有记录不变

## 8. PWA 与离线

- [x] 8.1 配置子应用 Service Worker 与构建期 `sw-precache.js`，注册使用相对 URL；验证：构建产物含 `sw.js`/`sw-precache.js`，devtools Application 中 SW 激活
- [x] 8.2 验证离线可用：首次加载后切换 devtools 离线模式并刷新，目录与打卡操作仍可用；验证：断网刷新页面正常渲染（截图或控制台确认无网络报错导致空白）

## 9. 门户接入

- [x] 9.1 同步五处：`js/config.js` 卡片、`sw.js` 的 `SUB_APPS` 与 `CACHE_NAME` 递增、`scripts/build-site.sh` 的 `build_app`、根 `package.json` 的 `dev:spots`/`build:spots`、`README.md` 地址表；验证：`grep` 确认五处均含 `travel-spots`，`CACHE_NAME` 已从实施时当前值递增
- [x] 9.2 执行 `npm --prefix travel-spots-pwa run build` 与根站点构建（`bash scripts/build-site.sh` 或等价逐应用构建），验证：`_site/travel-spots-pwa/index.html` 存在，门户卡片指向 `./travel-spots-pwa/` 可打开

## 10. 验收与文档

- [x] 10.1 在设置/关于页展示数据版本与来源说明；验证：页面可见 `dataVersion` 与来源文案，且与 `src/data/spots.js` 一致
- [x] 10.2 按 `specs/travel-spot-collection/spec.md` 的每个 Scenario 在浏览器逐条手测并记录结果（通过/不通过），验证：全部 Scenario 有明确结论，不通过项已修复或记录为已知问题

## Workflow follow-up

- 实现完成并通过浏览器手测后，再启动 `openspec-archive-change` 归档本变更。
- 若 `add-animal-match-pwa` 先落地，重新确认门户 `CACHE_NAME` 的实际值后再递增，避免两变更撞版本号。
