# 全国景点收集（travel-spots-pwa）

把旅行足迹当收集来玩的小 PWA：内置全国国家 5A 级旅游景区目录，给每个景点记录「未去 / 想去 / 去过」，
「去过」还能记到访日期、1–5 星评分与 200 字内笔记；按省份和全国统计进度，达到阈值解锁徽章。
无账号、无后端、运行期不联网，数据只存在本机 `localStorage`，支持 JSON 导出/导入。

## 技术栈

- 原生 JS + Vite，构建使用 `vite-plugin-singlefile`，产物是**单个 `index.html`**（CSS/JS 内联）
- `base: './'`：产物可部署到任意子目录（门户里的 `./travel-spots-pwa/`）
- 零运行时依赖；自带 `sw.js` + 构建期生成的 `sw-precache.js` 实现离线可用

## 本地开发

```bash
cd travel-spots-pwa
npm install          # 首次；仓库其余子应用同理，根目录没有 node_modules
npm run dev          # http://localhost:5173
npm run build        # 产物 dist/index.html
npm run preview      # http://localhost:8791
```

从仓库根目录：

```bash
npm run dev:spots      # = npm run dev --prefix travel-spots-pwa
npm run build:spots    # = npm run build --prefix travel-spots-pwa
```

## 目录结构

```text
travel-spots-pwa/
├── index.html              # 应用外壳（顶栏 / 三个视图 / 详情与确认弹层）
├── vite.config.js          # base './'、单文件构建、closeBundle 生成 sw-precache.js
├── public/
│   ├── sw.js               # Service Worker：缓存优先，离线回退
│   ├── sw-precache.js      # 占位文件，构建时按产物真实资源覆盖
│   ├── manifest.json       # PWA 清单（构建时把 start_url/scope/id/图标改为相对路径）
│   └── icon.svg
├── src/
│   ├── main.js             # 入口：读存档 → 渲染 → 订阅变更 → 成就解锁
│   ├── styles.css
│   ├── data/spots.js       # 5A 目录 + 34 省级行政区 + 7 大区 + 数据版本与来源
│   └── js/
│       ├── store.js        # localStorage 读写、记录校验、损坏降级
│       ├── stats.js        # 省份 / 全国统计（纯函数）
│       ├── achievements.js # 成就表 + 纯函数判定
│       ├── backup.js       # JSON 导出结构与导入校验
│       └── ui.js           # 目录 / 进度 / 设置 / 详情 / 导入导出渲染与事件
└── scripts/verify-data.mjs # 目录数据校验脚本
```

## 目录数据

- 数据版本：**2024-12**（截至 2024-12-26 文化和旅游部确定 19 家 5A 景区；官方累计 **358** 家）
- 本目录共 **360** 条：按「跨省 / 兵团拆条」口径整理，条数与官方「家」数不逐一对应（口径见下）
- 覆盖：内地 31 个省级行政区；**香港、澳门、台湾暂无国家 5A 级景区**（5A 评定只覆盖内地），
  省份表仍保留这 3 个条目，进度网格显示「暂无」
- 来源（抓取整理日期 2026-12-12）：
  1. 文化和旅游部《关于确定19家旅游景区为国家5A级旅游景区的公告》（文旅资源发〔2024〕100号，2024-12-26）
     <https://www.gov.cn/zhengce/zhengceku/202412/content_6995024.htm>
  2. 文化和旅游部《关于确定21家旅游景区为国家5A级旅游景区的公告》（2024-02-06）
     <https://zwgk.mct.gov.cn/zfxxgkml/zykf/202402/t20240206_951222.html>
  3. 逐条景区名单（含所属城市、评定年份，339 家，2024-12-20 发布）
     <http://www.yanling.gov.cn/jczwgkbzhgfhml/016001/016001027/016001027003/20241220/82f83291-ecbf-4b28-a6a7-0d758e871ffe.html>
- 摘牌与复牌：重庆神龙峡（2016 年 8 月摘牌，未复牌）不收录，南川区金佛山（2013 年评定）单独收录；
  晋中乔家大院 2019 年 7 月摘牌、2024 年恢复 5A，按首次评定年份 2014 收录；山海关 2015 年摘牌、2018 年 11 月复牌，按 2007 收录
- 2026-11-05 文化和旅游部公示的 17 家拟确定景区截至整理日尚未发布正式公告，未计入本版本

校验脚本会打印总条数、逐省条数与大区条数，并检查 ID 唯一性/格式、字段完整性：

```bash
node scripts/verify-data.mjs   # 退出码 0 表示通过
```

## 存档与备份

- 单个 `localStorage` 键 `travelSpots.state.v1`：
  `{ schemaVersion, records: { [spotId]: { status, visitDate, rating, note } }, achievements, dataVersion }`
- 解析失败或结构不符时按空记录启动并提示，不进入错误页
- 设置页可导出 JSON 备份（`app/schemaVersion/dataVersion/exportedAt/records/achievements`）；
  导入前先校验结构，确认后整体覆盖
- 清缓存会丢记录，换设备前请先导出

## 已知口径

- 条数口径：黄河壶口瀑布旅游区跨陕西、山西两省，目录按 **1 条计入陕西**（故山西 11 条比双计口径少 1）；
  屈原故里文化旅游区按独立景区条目拆分；新疆生产建设兵团的 2 家（第十师白沙湖、阿拉尔塔克拉玛干·三五九旅）
  并入新疆维吾尔自治区，故新疆 18 条
- 公开流传的「按省统计表」在湖北、重庆上与该表逐条明细不一致（表：鄂 16 / 渝 12；逐条：鄂 17 / 渝 12），
  本目录以逐条景区记录为准（湖北含屈原故里独立条目）
- `city` 取景区名称里的行政区前缀；名单中少数条目未写城市（如长白山景区、青海湖风景区），回填所属省级行政区名
