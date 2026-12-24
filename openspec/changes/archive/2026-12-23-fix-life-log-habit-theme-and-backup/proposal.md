# Proposal

## Why

生活簿把五个模块收进同一外壳后，仍有两个真实问题没有解决：

- **打卡模块默认呈黑色，与生活簿主题割裂**：旧小日常首次运行就会把 `theme: 'dark'` 写入共享的 `habit_tracker_data`，生活簿沿用同一存档后直接读到了旧应用的深色默认值，即使系统与外壳是浅色，打卡卡片仍整块显示为深色。同时打卡模块样式在模块根上把外壳表面令牌 `--ll-surface` 覆盖成了卡片白/深卡片色，导致模块根背景与日记、健康、物品、影音模块不一致。
- **“我的”页备份中心有五个按模块拆分的导出入口**：用户需要逐个点击才能备份完整数据，容易漏掉模块；导入也需要分别挑选对应文件。备份应当一次导出、一次导入。

## What Changes

- **打卡旧存档主题对齐**：读取 `habit_tracker_data` 时，缺少生活簿显式主题标记的旧 `theme: 'dark'` 视为 `auto`（跟随系统）并在打卡模块初始化时写回；用户在生活簿偏好视图显式选择主题后写入 `themeExplicit: true`，显式选择的深色/浅色/跟随系统保持不变。习惯与打卡历史不迁移、不丢失。
- **打卡表面令牌修复**：移除打卡模块对 `--ll-surface` 的局部覆盖，使其根背景与生活簿其他模块共用 `--ll-surface` 的明/暗表面。
- **备份中心合并为完整备份**：`#/me` 的导出备份只保留一个「导出完整备份」入口，生成单份 `life-log-pwa-backup` v1 JSON，`modules` 下包含日记、物品、影音、健康、打卡五个模块的既有备份结构；可选密码本地加密加密整份文件。导入自动识别完整备份（普通/加密）与旧版按模块备份；完整备份在确认前完整校验五个模块，确认后一次恢复五个模块（日记按 ID 合并，其余整体替换），任一校验失败或取消时不改动现有数据。
- **文档与规格同步**：更新 `life-log-pwa/README.md` 中备份格式、打卡默认主题与模块主题说明；归档本变更并同步 `openspec/specs/life-log-app/spec.md`。

## Out of Scope

- 不修改五个模块的 IndexedDB 数据库名、表结构、主键规则与 `habit_tracker_data` 存储键。
- 不改动旧应用（`diary-pwa`、`my-things-pwa`、`video-log-pwa`、`health-log-pwa`、`habit-tracker-pwa`）源码与门户。
- 不删除各模块自身设置页中原有的单模块备份/重置工具；它们继续可用，完整备份是“我的”页的统一入口。
- 不修改打卡配色选项、习惯数据结构、加密算法或旧版按模块备份的导入兼容规则。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `life-log-app`：打卡旧存档深色默认值对齐生活簿主题与模块表面令牌修复；我的页备份中心由按模块导出合并为单份完整备份，并保留旧版按模块备份导入兼容。

## Impact

- 代码：`life-log-pwa/src/modules/habit/lib/store.ts`、`life-log-pwa/src/modules/habit/index.css`、`life-log-pwa/src/lib/backup.ts`（新增完整备份组装/校验/恢复）、`life-log-pwa/src/components/MePage.tsx`、`life-log-pwa/src/styles/app.css`。
- 数据：不新增存储键；旧存档缺少 `themeExplicit` 且主题为 `dark` 时在打卡模块初始化时把主题写回为 `auto`，其余字段保持原样；用户显式选主题后增加 `themeExplicit: true` 字段（旧小日常忽略未知字段）。
- 文档：`life-log-pwa/README.md`；`openspec/specs/life-log-app/spec.md` 由归档同步。
