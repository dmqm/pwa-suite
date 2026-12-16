# Design

## Context

`space-odyssey-pwa` 目前是「门户 + 三个独立任务」结构：`missions/` 用纯数据 DSL 描述阶段、飞行剖面与终局判定（不依赖 three，可在 Node 中直接断言），`scenes/` 为每关提供程序化 three.js 场景与机位，`runner.ts` 统一判定，`main.ts` 负责状态机与时间倍率。当前存在若干写死为三关的地方：

- `missions/types.ts` 的 `MissionId` 只有 `starship | apollo | buran`，`StageAction` 也只覆盖三关动作。
- `storage.ts` 的 `MISSION_IDS`、`unlocked` 上限（1~3）以及 `recordMissionResult` 的 `Math.min(3, ...)` 写死三关。
- `missions/challenges.ts` 的专精判定按 `missionId` 分支写死三关。
- `ui/hud.ts` 的阶段标签、`main.ts` 的发动机推力时间窗按 `mission.id` 分支。
- `ui/cards.ts` 的菜单与兜底页文案写死「三次真实航天任务」「三关」。
- `missions/index.ts` 与 `scenes/index.ts` 是静态注册表。

## Goals / Non-Goals

**Goals:**

- 新增天问一号、神舟十二号交会对接、韦伯望远镜三关，每关具备独立任务脚本与程序化 3D 场景，可玩、可计分、有勋章、可解锁。
- 把「按关卡 id 写分支」的元数据下沉为 `Mission` 的可选声明字段，新增关卡只改自己的任务与场景文件 + 注册表，不改判定内核与 HUD。
- 进度存档、解锁上限跟随关卡注册表；旧三关存档无损兼容。
- 三关实现彼此独立（各自 `missions/<id>.ts` + `scenes/<id>.ts`），适合并行开发；共享地基先由一人完成，避免并行冲突。

**Non-Goals:**

- 不新增后端、远程资源、音频文件或 third-party 模型贴图。
- 不改现有三关的判定、阶段时序、最佳成绩与勋章规则。
- 不引入自动化测试框架；继续用 `tsc -b`、`vite build` 与临时 Node 断言脚本 + 浏览器调试接口验证。
- 不重做现有三关的视觉。

## Decisions

### 1. Mission 元数据声明化

在 `missions/types.ts` 给 `Mission` 增加可选字段：

- `phases?: Array<{ until: number; label: string }>` 与 `preLabel?: string`：HUD 阶段标签按时间区间匹配；未提供时回退到既有三关的 `mission.id` 分支。
- `thrust?: Array<{ from: number; to: number; level: number }>`：`main.ts` 计算发动机音效推力等级；
- `specialCheck?: (summary: SpecialContext) => { earned: boolean; reason: string }`：任务专精判定由关卡模块导出纯函数，`challenges.ts` 不再按 id 写 switch；既有三关的专精判定迁入各自任务文件。
- `terminal` 已足够表达着陆/接地终局判定，天问一号复用；神舟对接与韦伯望远镜可不配置 `terminal`，或按需配置触地/高度判定。

`SpecialContext` 定义为只含 `results`、`interventions`、`practice` 的最小结构，`MissionSummary` 结构兼容，避免 `types.ts` 反向依赖 `runner.ts`。

### 2. 动作与场景契约

`StageAction` 扩展为：保留现有动作字面量，并允许 `(string & {})` 作为扩展动作，便于各新关卡与自己的场景使用自定义动作名，不必改动共享联合类型。新场景仍实现 `LevelScene` 接口：`root/focus/framing/update/action/reset/setQuality/dispose/describe`，共用 `scenes/common.ts` 的程序化贴图与几何工具；低画质用 `drawRange` 或在创建时减量；不引入外部资源。

每关视觉尺度在 `scaleNote` 写明；`profile` 使用国际单位（米、米/秒）以驱动遥测与场景插值；`timelineNote` 区分「玩法压缩时钟」与「历史参考」。

### 3. 关卡注册与懒加载

- `missions/index.ts` 导入三关新任务并加入 `MISSIONS` 数组，按 `order` 4/5/6 排序。
- `scenes/index.ts` 的 `loaders` 增加三个懒加载入口，保持首屏只加载当前关场景 chunk。
- `MissionId` 扩展为六关联合。

### 4. 存档泛化与兼容

- `storage.ts` 的 `MISSION_IDS` 改为由 `MISSIONS` 派生；`unlocked` 合法范围改为 `1..MISSIONS.length`；`decodeProgress` 一致性检查与 `recordMissionResult` 的解锁上限改用 `MISSIONS.length`。
- 旧存档（`unlocked ≤ 3`、仅前三关记录）天然满足新范围与阈值校验，无需迁移；未知关卡 key 仍按既有策略忽略或判非法。
- 保留 `localStorage` 键名占位符不动。

### 5. 并行实施切分

先完成共享地基（类型、存档、挑战、HUD/主循环元数据化、卡片文案、注册表、README 框架），再并行推进三个互不重叠的实现单元：

- 单元 A：`missions/tianwen.ts` + `scenes/tianwen.ts`（火星着陆场景）
- 单元 B：`missions/shenzhou.ts` + `scenes/shenzhou.ts`（轨道交会对接场景）
- 单元 C：`missions/jwst.ts` + `scenes/jwst.ts`（望远镜部署场景）

各单元只在新建文件内实现，不改共享文件；完成后由主流程检查接口、并入注册表、统一 lint/build 与 Node 断言，必要时补共享素材（如火星贴图）到 `scenes/common.ts`。

### 6. 内容与史实口径

每关阶段数量控制在 6~8 个，权重和为 100 左右（归一化按权重总和计算，不强制 100）；每个阶段提供 `note` 真实出处；任务时钟与历史时间线不同时明确在 `timelineNote` 标注。对无法确证的细节采用保守、与公开任务流程一致的表述，不编造精确到秒的虚构数据。

## Risks / Trade-offs

- **旧存档被新上限误伤**：需在 Node 断言中覆盖旧 `unlocked: 3` 存档在六关注册表下的读取与解锁推进。
- **并行文件接口漂移**：`Mission`/`LevelScene` 接口与动作命名在启动并行前先固定并写入单元任务描述；集成时以 `tsc -b` 兜底。
- **场景性能**：三个新场景若粒子/几何过多可能触发自动降级；要求复用现有高/低画质裁剪模式并在 `setQuality` 减少星空/粒子。
- **工作区已有未提交改动**：`space-odyssey-pwa` 存在上一轮可玩性改进的未提交修改，本次在其上叠加，不做回退或覆盖。
