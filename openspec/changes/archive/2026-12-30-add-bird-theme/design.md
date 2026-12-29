# 设计：鸟类主题与主题渲染部件化

## 数据模型

主题结构保持 `{ id, name, icon, species[] }`，每个主题不少于 8 个品种。品种字段：

- 既有必填：`id`、`name`、`color`、`face`、`pattern`、`ear`、`eye { color, shape }`。
- 新增 `muzzle`：`cat | dog | beak`。猫主题全部 `cat`，狗主题全部 `dog`，鸟主题全部 `beak`。渲染层据此选口鼻/喙部件，不再按 `themeId === 'dog'` 特判。
- 新增 `beak`：当 `muzzle === 'beak'` 时必填，`{ shape, color }`；`shape` 取喙型词表（短锥、钩、长直、巨、下弯），`color` 为十六进制颜色。非鸟品种可省略。
- 新增可选 `crest`：冠羽词表（簇冠、扇形冠、顶冠），缺省不画。
- `ear` 词表新增 `none`：鸟主题无耳品种使用，渲染层跳过耳朵。

渲染分层（由后到前）：冠羽 → 耳朵（`none` 跳过）→ 头部轮廓 → 裁切在轮廓内的花纹与柔光 → 眼睛 → 口鼻/喙。所有部件仍为内联 SVG，不运行时加载图片；clip id 仍由调用方传入前缀保证唯一。

## 主题校验

- `src/assets/svg.js` 导出统一的部件词表（脸型、耳形、花纹、眼形、口鼻、喙型、冠羽），校验器与渲染器共用同一来源，新增部件不会两处漂移。
- `validateTheme()` 校验：品种数 ≥ 8、品种 id 唯一、字段类型、各部件取值在词表内、`muzzle === 'beak'` 时 `beak` 完整合法；`normalizeThemes()` 额外拒绝重复主题 id。
- 非法主题只告警并忽略，不阻塞启动；未知主题 id 仍回退第一个合法主题。

## 鸟类 8 品种

id 固定 `bird`，`name: '鸟'`，`icon: '🐦'`。品种池：

| id | 名称 | 辨识要点 |
| --- | --- | --- |
| penguin | 企鹅 | 墨黑底 + 白脸腹斑 + 橙短锥喙 |
| owl | 猫头鹰 | 棕褐底 + 大面盘 + 耳羽簇 + 钩喙 |
| macaw | 金刚鹦鹉 | 朱红底 + 白脸斑 + 黑黄大钩喙 + 冠羽 |
| toucan | 巨嘴鸟 | 黑底 + 白喉 + 橙黄巨喙 |
| peacock | 孔雀 | 蓝绿底 + 扇形眼斑冠羽 |
| crane | 丹顶鹤 | 白底 + 黑颈 + 红顶 + 细长喙 |
| flamingo | 火烈鸟 | 珊瑚粉底 + 下弯黑尖喙 |
| canary | 金丝雀 | 明黄底 + 橙腮 + 小簇冠 |

每个品种以底色 + 喙型/冠羽/耳羽 + 花纹/面盘至少三类特征区分，44px 棋子下可辨。

## 界面

- 首屏选择与设置面板共用主题卡：三套主题纵向排列的横向卡片（名称 + 预览头像 + 选中态），移动端与桌面均不落单。
- 文案去「猫狗」「两套」，改为三套主题泛化表述；`index.html` 标题/描述、`manifest.json`、`portal/js/config.js` 副标题、根 `README.md`、`AGENTS.md` 同步。
- 本关图鉴：6 个品种时三字名称在窄屏会被截断，改为以头像为主、名称放入 `title`/`aria-label`，点按图鉴头像用 toast 显示品种名；去掉预览白底与多余内框。
- 门户 `portal/sw.js` 已放行本子应用路径，无需改动。

## 缓存与兼容

- 改写资源后递增 `animal-match-pwa/public/sw.js` 的 `CACHE_NAME`（v6 → v7）。
- 存储键与 `cat`/`dog` id 不变；旧存档仍有效。新主题 `bird` 通过既有 `theme` 字段持久化；非法/未知主题按既有逻辑回到首次选择。
- 无自动化测试套件；新增零依赖 `tools/verify-themes.mjs` 做数据/校验回归，既有 `tools/verify-settlement.mjs` 与 `tools/assert-curve.mjs` 复跑证明游戏逻辑未动。
- 验证：`npm --prefix animal-match-pwa run build`、`node tools/verify-themes.mjs`、`node tools/verify-settlement.mjs`、`node tools/assert-curve.mjs`，生产 `preview` 在 390×844 与 1440×1200 浏览器点验三主题切换、图鉴、存档兼容与离线。

## 风险

- 动物头像 44px 辨识度依赖实际渲染效果：须用真实浏览器截图检查 8 种鸟在棋盘与图鉴中的可辨性，不达标就调部件对比度。
- 主题卡由图改列触及首屏与设置弹层：须双尺寸检查无溢出、无遮挡。
