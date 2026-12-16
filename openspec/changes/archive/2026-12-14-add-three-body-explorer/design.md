# Design

## Context

`pwa-suite` 是「1 个静态门户 + 9 个独立 Vite 子应用」的假 monorepo，没有测试套件，验证方式是构建通过 + 浏览器手点。游戏类应用的现成范式有两种：`space-odyssey-pwa` 用 three.js + TS 做 3D，`animal-match-pwa` / `travel-spots-pwa` 用原生 JS + Vite 5 + `vite-plugin-singlefile` 做零框架单文件构建。本应用属于后者：以文字与选择为主，不需要 3D，也不需要框架。门户需要 6 处同步（`js/config.js`、`sw.js`、`scripts/build-site.sh`、根 `package.json`、`README.md`、`icons/apps/`）。

需求见 `specs/three-body-explorer-story/spec.md` 与 `specs/three-body-explorer-codex/spec.md`；动机见 `proposal.md`。当前 `sw.js` 的 `CACHE_NAME` 是 `pwa-hub-v12`。

## Goals / Non-Goals

**Goals:**

- 内容与引擎分离：章节、场景、谜题、档案全部是纯数据，新增或改写内容不改渲染与判定逻辑。
- 单文件构建、零运行时依赖，产物体积控制在 1 MB 以内，移动端首屏快。
- 存档向前兼容，坏数据不崩溃；刷新、离线、后台切换都能恢复。
- 每个场景对应一个明确的知识点，答错有可读提示，不靠穷举也能学会。

**Non-Goals:**

- 不做战斗、资源管理、角色养成，不做多结局分支（选择只影响反馈，不改变主线）。
- 不引入后端、账号、云同步、排行榜、广告。
- 不复制原著长段落，不使用影视/插画素材；文本为原创概述。

## Decisions

### 技术选型：原生 JS + Vite 5 + 单文件构建

与 `animal-match-pwa` 保持一致：`vite-plugin-singlefile` 把 JS/CSS 内联进 `index.html`，`base: './'` 保证 GitHub Pages 子目录可用。理由：本应用是文本 + 按钮，React 带来的状态与包体成本没有必要；单文件产物让离线缓存与门户直连都最简单。备选 React 19 + Dexie（记录类应用范式）被放弃：不需要结构化查询与图表。

### 内容模型：章节 → 场景 → 交互

`src/data/chapters.js` 导出一组章节，结构固定：

```js
{
  id, name, period, tagline, intro,
  scenes: [{
    id, title, place, time, paragraphs: string[],
    interaction: {
      type: 'choice' | 'text' | 'number',
      prompt, options?: [{ id, label }], answer,
      aliases?: string[], tolerance?: number,
      hint, success, wrong?: { [optionId]: string }
    },
    codex: string[]
  }]
}
```

`src/data/codex.js` 导出档案：`{ id, title, category: 'person' | 'event' | 'concept' | 'place', summary, detail }`。场景通过 `codex` 字段声明解锁哪些档案，档案正文与场景叙事分离，便于扩充。

理由：内容可整块替换；场景与档案靠 id 关联，避免正文重复；`scripts/verify-content.mjs` 可在构建前校验 id 唯一、联动完整、答案非空、章节非空。

### 判定：三类交互 + 统一归一化

- `choice`：比较选项 id。
- `text`：`normalizeText()` 做 NFKC、去空白、去中英文标点、小写后，与 `answer` 或 `aliases` 精确比较。覆盖「不要回答」「647」这类用户会带标点/全角的答案。
- `number`：从输入中提取数字（允许带「年」「光年」「倍」等单位），与 `answer` 比较，容差默认 0.01。

答错不推进、不锁死：累计 `attempts`，展示 `hint`（或选项对应的 `wrong` 说明），玩家可继续作答。理由：本作定位是探索与学习，不是考试；惩罚只体现在「首次答对奖励」上。

### 状态与存档：最小存储 + 派生数据

存储只保留事实，其余全部派生：

```js
{
  version: 1,
  scenes: { [sceneId]: { attempts, firstTry: boolean, completedAt: string } },
  lastSceneId: string | null,
  updatedAt: string
}
```

- 观测值 = Σ 已完成场景 `100 + (firstTry ? 50 : 0)`。
- 已解锁档案 = 已完成场景的 `codex` 并集。
- 章节进度、解锁状态、下一场景均由场景完成集合推导，不单独存储，避免漂移。
- `firstTry` 在首次完成时按 `attempts === 1` 固化；之后重玩不再改变。
- 读取时 `normalizeState()` 丢弃未知场景 id、截断非法数字、拒绝非法结构；任何异常回退空存档且不写回坏值。
- 写入用 `localStorage`，键 `three-body-explorer.v1`；`pagehide` 与 `visibilitychange` 时 flush。

### 路由与视图

路由用 hash，不引入路由库：`#/`（时间线）、`#/chapter/<id>`、`#/scene/<id>`、`#/codex`、`#/about`。hash 让浏览器返回键与移动端手势自然工作，也让刷新后停留在同一页面。渲染层是「一个根节点 + 按路由重建 innerHTML + 事件委托」，状态变更后重渲染当前视图。

### 视图结构

- **时间线**：顶部总览（观测值、档案收集、总进度）+ 6 张章节卡（序号、名称、年代、进度条、锁定态）。锁定章节点击只提示，不进入。
- **章节**：返回按钮、章节简介、场景列表（已完成可回顾 / 当前可进入 / 后续锁定）。全部完成后显示章末结算（场景数、档案数、观测值、首次答对次数）与「下一章」。
- **场景**：章节与场景进度点、地点/时间、叙事段落、交互卡（按钮或输入框）、提示区（`aria-live`）。已完成场景只读展示原文与正确答案，可返回或继续。
- **图鉴**：总进度与分类筛选（全部/人物/事件/设定/地点），卡片网格；未解锁显示「？？？」与分类，已解锁点击打开详情弹层。
- **关于**：玩法说明、内容边界（非官方同人、原著来源）、清除进度（二次确认）、版本信息。

### 视觉方向

深空黑蓝底（`#05070d`）+ 青色信号光 + 琥珀色三星，时间线是一条发光的竖线，章节节点用同心圆与序号。叙事正文用衬线字体栈（`Songti SC` / `Noto Serif SC` / `serif`），UI 用系统无衬线，形成「档案 + 终端」的双层质感。移动优先，最大宽度 760px。

### PWA 与离线

- 子应用使用 `dynamic-import` 无关的静态外壳：`public/manifest.json`、`public/icon.svg`、`public/apple-touch-icon.png`、`public/sw.js`、构建时生成的 `public/sw-precache.js`。
- `sw.js` 沿用 `animal-match-pwa` 的稳健策略：导航 network-first（3 秒覆盖响应体）+ 静态资源 cache-first + 预缓存缺失自愈 + 按前缀清理旧缓存；缓存名 `three-body-cache-v1`，壳判定改为检查本应用的根节点标记。
- `vite.config.js` 的 `closeBundle` 扫描 `dist` 生成 `sw-precache.js`，只写入真实存在的资源。
- 门户 `sw.js` 把 `three-body-pwa` 加入 `SUB_APPS`，避免门户缓存接管子应用；`CACHE_NAME` 升到 `pwa-hub-v13`。

### 图标资源

- `three-body-pwa/public/icon.svg` 与 `icons/apps/three-body.svg` 用同一套视觉：深蓝圆角底、三颗相互环绕的太阳、一条信号弧线与一个小地球点。
- `apple-touch-icon.png` 由 SVG 渲染为 180×180；若本机无 SVG 渲染工具，则用现有截图链路生成并在 README 记一笔，保证 iOS 桌面图标不退化为首字。

### 测试与验证

仓库没有测试框架。新增 `scripts/verify-content.mjs`（零依赖 Node 脚本，`npm run verify:content`）：校验章节/场景/档案 id 唯一、场景奖励的档案全部存在、每个交互答案非空、章节至少一个场景、场景至少一段叙事。构建验证用 `npm --prefix three-body-pwa run build`；交互与离线在浏览器手点验收。

### 内容边界

非官方同人作品，基于刘慈欣《三体》三部曲。叙事为原创概述与改写，只使用「不要回答」「黑暗森林」「水滴」「二向箔」等概念性名词；关于页明确声明来源与用途（个人学习娱乐，非商业）。
