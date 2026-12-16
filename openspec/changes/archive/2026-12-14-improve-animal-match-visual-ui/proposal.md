# Proposal

## Why

当前棋盘里的动物头像共用同一张脸谱模板，主要靠底色和小花纹区分，缩到 45px 左右后多个品种看起来像同一只动物；同时竖屏上下有大块空白，横屏右侧也没有利用，和成熟三消游戏“棋盘优先、信息贴着棋盘”的节奏感有明显差距。玩家还需要更明确的提示与反馈，避免第一次进入时不知道可以滑动，或长时间找不到可消除的一步。

## What Changes

- 重画猫、狗两套内联 SVG 头像：为每个品种提供可辨认的脸型、耳形、花纹、眼睛和毛发明暗，头像更接近真实猫狗的照片剪影，但保留大眼、短吻等可爱比例。
- 棋盘从深色方块改为暖色“野外手账”风格：圆角照片牌、交替格底色、柔和高光与投影，格子和动物之间保留清晰边界。
- 重排首屏：顶部压缩为品牌与设置，棋盘上方集中关卡/目标/分数/步数，棋盘下方增加本关动物图鉴、进度与操作；竖屏减少上下空白，横屏把右侧空白改成任务面板。
- 增加同类游戏常见的辅助体验：空闲自动提示、手动提示、无效交换反馈、达成目标后的清晰结算、减少动态效果偏好支持、44px 以上触控目标。
- 更新应用主题色、manifest 与 Service Worker 缓存版本，确保新界面发布后老用户能拿到。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `animal-match-game`: 修改“品种辨识度与素材”“布局与空间利用”，新增棋盘视觉可读性、空闲提示与辅助反馈、响应式与可访问性要求。

## Impact

- 主要代码：`animal-match-pwa/src/assets/svg.js`、`src/assets/themes/*`、`src/styles.css`、`index.html`、`src/main.js`、`src/ui/render.js`、`src/game/level.js`。
- PWA 外壳：`animal-match-pwa/public/manifest.json`、`animal-match-pwa/public/sw.js`、页面 `theme-color`。
- 不新增运行时依赖，不加载外部图片，不改棋盘规则、难度曲线、计分与存档格式。
- 现有存档继续可用；主题切换只替换外观的约束保持不变。
