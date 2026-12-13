# 坐标与简介数据是怎么来的

`src/data/spot-extras.js` 与 `src/data/china-provinces.js` 都是**一次性离线生成**的静态数据，
构建期与运行期都不会联网。本文件记录来源、方法与复现所需的信息。

## 1. 底图省界（`src/data/china-provinces.js`）

- 来源：Natural Earth **1:10m Admin-1 States & Provinces**（公有领域 / public domain）
  <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/>
- 港澳台在 Natural Earth 中按县级单元提供，生成时合并为多环轮廓，渲染时不描边（避免县界接缝）。
- 处理：Douglas–Peucker 简化（容差 0.015°，最小环面积 0.008 平方度），坐标保留 3 位小数；
  34 个省级行政区，约 1.05 万个顶点，源码约 160 KB（gzip 后约 30 KB）。
- 投影：`src/js/geo.js` 自实现的 Albers 等积圆锥投影（标准纬线 25°N/47°N、中央经线 105°E、原点 35°N），
  省界与景点标记共用同一投影函数。

## 2. 景点坐标（`spotExtras[id].lat/lng`）

网络环境说明：本机运行时 `zh.wikipedia.org` / `www.wikidata.org` / `nominatim.openstreetmap.org` /
`photon.komoot.io` 均连接超时，可用的公开数据源只有部分 Overpass 镜像与 GeoNames。因此坐标分两轮：

**第一轮（OSM / GeoNames）**

1. 用 Overpass 按景区名抓取候选要素：先按完整名精确匹配，再按「去括号 / 分词 / 去后缀」得到的词干做
   正则匹配（每批 10~30 个词干），范围限定中国经纬度框 `18,73,54,135`，只取 `out tags center`；
   同时补充 GeoNames 中国数据集（`CN.zip`，取 T/L/S/H/V 类且有中文名的地物）。
2. 把候选与 360 条目录按归一化名称（只保留汉字与数字）比对打分：
   完全相等 > 词干相等 > 互相包含；再按「是否落在所属省份多边形内」「与省界距离」
   「tags 中的省市信息」「与所属地级市驻地（GeoNames 聚落点）的距离」加减分。
3. 分数低于阈值（86）的**不采用**，记为 `null`。

**第二轮（第三方 5A 总览页坐标锚点）**

- 来源：全国 5A 景区总览页 `gjgy-5a.html` 内 `nearby.html#lat,lng,名称` 形式的坐标锚点（373 条）。
  **只取坐标事实，不复制该站点的任何文字**；坐标本身为该站自行标注，仅供参考，不代表官方测绘成果。
- 匹配：名称去括号/去省市前缀/去「景区·旅游区·风景名胜区」等后缀、按「— · 及」拆分成子景区，
  先比完全相同，再比去通用词后的包含关系与字符二元组相似度；同时要求坐标落在所属省份内
  （简化边界外 40 km 内视为容差），名称不够像又跨省的直接否决。
- 只补第一轮仍为 `null` 的景点，**已有坐标不覆盖**；两条人工确认的特例（省界简化导致省份判定偏差的
  灵武水洞沟、同音的泽普金湖杨）在脚本里以显式白名单标注。

最终 358 / 360 有坐标；仍为 `null` 的 2 条：
`BJ-009 北京（通州）大运河文化旅游景区`（该页给的锚点在天津武清，与名称矛盾，弃用）、
`GX-002 乐满地度假世界`（该页未收录，OSM/GeoNames 也没有可靠对应要素）。

原始响应与中间结果曾缓存在
`C:\Users\admin\AppData\Local\Temp\opencode\add-travel-spots-map\raw\`（Overpass 批次 JSON、GeoNames 数据集），
生成脚本为同目录下 `build/` 内的一次性 Node 脚本（`fetch-*.mjs` / `match.mjs` / `match-gjgy.mjs` /
`assemble-extras.mjs`）。这些脚本不进构建、不参与运行；数据更新时按上面两轮重跑并覆盖 `spot-extras.js` 即可。
GeoNames 数据来源：<https://download.geonames.org/export/dump/CN.zip>（CC BY 4.0，需署名）。

## 3. 一句话简介（`spotExtras[id].intro`）

- 由公开事实（所在市县、地貌或建筑类型、代表性看点）**自行概括**，不复制百科或官网原文；
- 每条 30–60 字（`scripts/verify-data.mjs` 按码点计数校验），缺失写空字符串，详情显示「暂无简介」。

## 4. 校验

```bash
node scripts/verify-data.mjs
```

检查项：坐标是否成对、是否落在中国范围（18–54N / 73–135E）、是否重复、是否落在所属省份（简化边界外
40 km 内视为容差）、简介长度（0 或 30–60）、extras 与目录 id 是否一一对应，并输出逐省坐标覆盖与缺失清单。
