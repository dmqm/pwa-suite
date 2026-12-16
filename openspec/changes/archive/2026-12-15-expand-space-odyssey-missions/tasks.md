# Tasks

## 1. 共享地基与元数据声明化

- [x] 1.1 扩展 `src/missions/types.ts`：`MissionId` 增加 `tianwen | shenzhou | jwst`，`StageAction` 允许自定义动作字面量，`Mission` 增加可选 `phases`、`preLabel`、`thrust`、`specialCheck` 与 `SpecialContext` 类型；用 `npm --prefix space-odyssey-pwa run lint` 确认类型检查通过。
- [x] 1.2 把既有三关的任务专精判定迁入各自任务模块（`starship.ts`/`apollo.ts`/`buran.ts` 的 `specialCheck`），`missions/challenges.ts` 改为调用 `mission.specialCheck`，保留原结果与原因文案；用临时 Node 断言验证三关专精边界不变。
- [x] 1.3 泛化 `storage.ts`：关卡 id 集合与解锁上限改为跟随 `MISSIONS`，`decodeProgress` 一致性校验与 `recordMissionResult` 使用 `MISSIONS.length`；用 Node 断言覆盖旧三关存档、六关解锁推进、越界解锁与损坏存档回退。
- [x] 1.4 让 `ui/hud.ts` 的 `phaseLabel` 与 `main.ts` 的 `thrustLevel` 优先读取 `Mission.phases`/`preLabel`/`thrust` 并在缺失时回退既有分支；`ui/cards.ts` 的菜单导语与无 WebGL 兜底文案改为动态关卡数量与名称。
- [x] 1.5 预留注册表接入点并编写 README 更新框架（关卡列表、玩法与目录说明待三关完成后补全）。

## 2. 天问一号 · 祝融号火星着陆（并行单元 A）

- [x] 2.1 新建 `src/missions/tianwen.ts`：`id: 'tianwen'`、`order: 4`，设计 6~8 个阶段（两器分离与再入姿态、进入大气、伞降、抛防热大底/背罩、悬停避障、着陆确认、祝融号驶离等），配置飞行剖面、`terminal` 接地判定、`phases`、`thrust`、三枚勋章与 `specialCheck`，每阶段写明真实出处 `note` 与 `timelineNote`。
- [x] 2.2 新建 `src/scenes/tianwen.ts`：程序化火星地表（赭红色天空/环形山/岩石）、着陆平台与祝融号火星车、降落伞与背罩/防热大底分离表现、悬停火焰与着陆扬尘；实现 `LevelScene` 接口、`reset`/`setQuality`/`dispose` 与镜头 framing；只用 `three` 与 `scenes/common.ts` 工具，不请求外部资源。
- [x] 2.3 自测：用 Node 断言脚本跑通天问一号的完整成功路径、每个阶段的失败路径与专精勋章判定；确认阶段权重、`enterAt` 单调递增与 `endTime` 覆盖全部阶段。

## 3. 神舟十二号 · 天和核心舱交会对接（并行单元 B）

- [x] 3.1 新建 `src/missions/shenzhou.ts`：`id: 'shenzhou'`、`order: 5`，设计 6~8 个阶段（发射入轨、远距离自主导引、停泊点保持、最终逼近、对接环接触与锁紧、航天员进驻等），配置飞行剖面、`phases`、`thrust`、三枚勋章与 `specialCheck`，每阶段写明真实出处 `note` 与 `timelineNote`；等待段如设置 `fastForward` 须与快进机制兼容。
- [x] 3.2 新建 `src/scenes/shenzhou.ts`：程序化近地轨道背景（地球弧线与大气辉光、星空）、天和核心舱（舱段、太阳翼、对接机构）与神舟飞船（推进舱/返回舱/轨道舱、太阳翼），随任务时钟表现入轨、变轨、逼近与对接锁紧动作；实现 `LevelScene` 接口与高/低画质裁剪。
- [x] 3.3 自测：用 Node 断言脚本跑通神舟十二号的完整成功路径、每个阶段的失败路径与专精勋章判定；确认阶段权重、`enterAt` 单调递增与近似参数窗口可落入。

## 4. 韦伯望远镜 · L2 部署（并行单元 C）

- [x] 4.1 新建 `src/missions/jwst.ts`：`id: 'jwst'`、`order: 6`，设计 6~8 个阶段（发射与星箭分离、太阳翼与遮阳罩展开、次镜支架展开、主镜展开、L2 轨道插入机动、镜段校正与调试等），配置飞行剖面、`phases`、`thrust`、三枚勋章与 `specialCheck`，每阶段写明真实出处 `note` 与 `timelineNote`。
- [x] 4.2 新建 `src/scenes/jwst.ts`：程序化深空背景（星空、地球/太阳远景）、金色六边形拼接主镜、次镜支架、五层菱形遮阳罩与航天器平台，按动作与剖面表现展开、点火与校正；实现 `LevelScene` 接口与高/低画质裁剪。
- [x] 4.3 自测：用 Node 断言脚本跑通韦伯望远镜的完整成功路径、每个阶段的失败路径与专精勋章判定；确认阶段权重、`enterAt` 单调递增与部署顺序约束。

## 5. 集成、文档与验证

- [x] 5.1 在 `missions/index.ts` 注册三个新任务，在 `scenes/index.ts` 增加三个懒加载入口；确认 `npm --prefix space-odyssey-pwa run lint` 通过。
- [x] 5.2 执行 `npm --prefix space-odyssey-pwa run build`，确认 `tsc -b` 与 Vite 构建均以 0 退出，检查 `dist/` 无新增外部资源请求。
- [x] 5.3 用 Node 断言脚本验证六关整体注册表：顺序 1~6、id 唯一、阶段 id 唯一、每关 3 枚勋章、`startTime < 首阶段 enterAt <= ... < endTime`、所有 `param` 阶段 `target ± tolerance` 落在 `[min, max]` 内，以及 `storage` 旧三关存档与六关进度读写。
- [x] 5.4 更新 `space-odyssey-pwa/README.md`：补充三关的任务节点、操作/勋章说明、目录结构（新 missions/scenes 文件）与本地验证命令。
- [x] 5.5 浏览器走查（环境检查：本机 Playwright 未找到 Chrome，按替代方案执行）：通过 `window.__spaceOdyssey` 启动三个新关卡，确认模式为可进入简报/任务、调试快照返回新关卡 id，并记录未执行项；本机浏览器驱动不可用，未做实机走查；已由 Node 断言、tsc 与 Vite 构建验证代替。
- [x] 5.6 运行 `openspec validate expand-space-odyssey-missions --strict` 确认变更文档结构合法，并回填本 tasks.md 的勾选状态。

## Workflow follow-up

- 实现完成、用户确认后，走 `openspec-archive-change` 归档本变更，并把 delta 合并回 `openspec/specs/space-odyssey-game/spec.md`。
