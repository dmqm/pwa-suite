# three-body-explorer-codex Specification

## Purpose

为「三体 · 纪元回响」提供图鉴收集与本地存档能力：随场景完成解锁人物、事件、设定、地点四类档案，支持分类浏览与进度统计；全部进度只存本机，离线可玩，并通过门户统一进入。

## Requirements

### Requirement: 档案收集与解锁

系统 SHALL 提供不少于 120 条档案，分为人物、事件、设定、地点四类，其中人物不少于 28、事件不少于 40、设定不少于 30、地点不少于 22；每条档案 MUST 由至少一个场景的完成事件或场景观察点解锁；同一档案 MUST NOT 重复解锁；未解锁档案 MUST 以占位形式出现，且 MUST NOT 可读其正文。

#### Scenario: 完成场景解锁档案

- **WHEN** 玩家首次完成一个场景
- **THEN** 该场景声明的全部档案立即变为已解锁，并出现在图鉴中

#### Scenario: 观察点解锁隐藏档案

- **WHEN** 玩家首次观察一个声明了档案奖励的观察点
- **THEN** 该档案立即解锁，图鉴总数与分类进度同步增加

#### Scenario: 重复完成不重复解锁

- **WHEN** 玩家重玩并再次完成场景，或重复观察同一观察点
- **THEN** 档案数量与解锁状态保持不变

#### Scenario: 未解锁占位

- **WHEN** 玩家浏览图鉴中的未解锁档案
- **THEN** 只显示「？？？」、所属分类与解锁提示，点击不展示正文

### Requirement: 图鉴浏览与进度

图鉴页 MUST 展示总收集进度与分类收集进度；MUST 支持按「全部 / 人物 / 事件 / 设定 / 地点」筛选，并 MUST 支持按纪元筛选；已解锁档案 MUST 可查看标题、分类、纪元、摘要、正文与关联档案。

#### Scenario: 分类筛选

- **WHEN** 玩家选择「人物」分类
- **THEN** 图鉴只展示人物类档案，分类进度与总数正确

#### Scenario: 纪元筛选

- **WHEN** 玩家选择「威慑纪元」
- **THEN** 图鉴只展示该纪元的档案，且可与分类筛选叠加

#### Scenario: 进度计算

- **WHEN** 玩家完成场景或观察观察点
- **THEN** 总进度与对应分类进度按「已解锁数 / 总数」同步更新

#### Scenario: 查看详情

- **WHEN** 玩家点击已解锁档案
- **THEN** 打开详情弹层，展示标题、分类、纪元、摘要与正文，并可跳转到关联档案或来源场景

### Requirement: 本地存档

玩家进度 MUST 只保存在本机浏览器 localStorage，键名为 `three-body-explorer.v1`；刷新或重新打开应用 MUST 恢复已完成场景、首次奖励、已观察点、纪元抉择与已见结局；存档损坏或结构非法时 MUST 安全回退到初始进度且不抛错；v1 存档 MUST 迁移为 v2 并保留既有场景进度；应用 MUST 提供二次确认的清除进度操作。

#### Scenario: 刷新恢复

- **WHEN** 玩家完成若干场景并观察若干观察点后刷新页面
- **THEN** 观测值、章节进度、档案解锁、观察记录与刷新前一致

#### Scenario: v1 存档迁移

- **WHEN** 应用读取 version 为 1 的旧存档
- **THEN** 已完成场景、作答次数、最后位置与观测值保留，新字段以空值补齐

#### Scenario: 坏存档容错

- **WHEN** localStorage 中的值不是合法 JSON 或字段类型非法
- **THEN** 应用按初始进度启动，不清空浏览器中的其他键，也不把坏数据写回

#### Scenario: 清除进度

- **WHEN** 玩家在关于页确认清除进度
- **THEN** 存档被移除，时间线、图鉴、成就与观察记录回到初始状态，未确认时不做任何修改

### Requirement: 本地优先与离线

除加载自身静态资源外，应用 MUST NOT 发起任何网络请求；构建产物 MUST 在首次加载后可离线打开；门户 Service Worker MUST NOT 接管子应用路径的请求。

#### Scenario: 离线打开

- **WHEN** 玩家在联网状态打开一次应用后断网并重新打开
- **THEN** 应用外壳、章节内容与已解锁档案均可正常加载与游玩

#### Scenario: 门户放行

- **WHEN** 门户 Service Worker 收到 `three-body-pwa` 子路径的请求
- **THEN** 直接放行给子应用自身的缓存策略，不由门户缓存响应

### Requirement: 门户集成

门户 MUST 在应用网格中显示「三体 · 纪元回响」卡片并可进入子应用；全量构建 MUST 产出 `_site/three-body-pwa/`；门户 MUST 预缓存对应图标，且新增应用后 MUST 递增门户缓存版本。

#### Scenario: 从门户进入

- **WHEN** 玩家在门户点击「三体 · 纪元回响」卡片
- **THEN** 打开 `./three-body-pwa/` 并正常加载时间线

#### Scenario: 构建产物

- **WHEN** 执行 `npm --prefix three-body-pwa run build` 与全量构建
- **THEN** 子应用 `dist/` 与 `_site/three-body-pwa/` 均包含可离线运行的 `index.html`、manifest 与 Service Worker

### Requirement: 内容与兼容

全部档案文案 MUST 使用简体中文；图标与主题色 MUST 与门户卡片一致；应用 MUST 兼容桌面与现代移动浏览器，并在 375px 宽度下正常显示图鉴与结算。

#### Scenario: 移动端图鉴

- **WHEN** 在 375px 宽度视口浏览图鉴
- **THEN** 分类标签可横向操作，卡片单列或双列自适应，无横向溢出

#### Scenario: 视觉一致

- **WHEN** 对比门户卡片与应用内主题
- **THEN** 卡片图标、主色与启动页主题色一致

### Requirement: 档案纪元与关联

每条档案 SHALL 声明所属纪元（`era`）与 0–4 个关联档案 id（`related`）；关联 id MUST 指向存在的档案；图鉴详情 MUST 以可点击 chips 展示关联档案，并在来源场景可进入时提供跳转。

#### Scenario: 纪元标注

- **WHEN** 玩家查看任一已解锁档案
- **THEN** 详情中显示该档案所属纪元

#### Scenario: 关联跳转

- **WHEN** 玩家点击详情中的关联档案 chip
- **THEN** 若目标档案已解锁则打开其详情，未解锁时提示尚未解锁

#### Scenario: 关联完整性

- **WHEN** 运行内容校验
- **THEN** 所有 `related` id 均存在，且不出现自引用或重复 id
