# Tasks

## 1. 规格与审计

- [x] 1.1 确认打卡默认黑底来自旧存档 `theme: 'dark'` 与模块根 `--ll-surface` 覆盖
- [x] 1.2 建立 OpenSpec 变更并通过 `openspec validate fix-life-log-habit-theme-and-backup --strict`

## 2. 打卡主题与表面修复

- [x] 2.1 在 `habit/lib/store.ts` 实现旧 `dark` 存档迁移、`themeExplicit` 标记与跨标签同步
- [x] 2.2 移除 `habit/index.css` 中对 `--ll-surface` 的覆盖，统一模块根表面
- [x] 2.3 验证旧存档迁移、显式深色持久化与浅/深色模块根背景一致

## 3. 完整备份合并

- [x] 3.1 新增 `src/lib/backup.ts`：完整备份构建、五模块完整校验、恢复与本地加解密
- [x] 3.2 改造 `MePage.tsx` 导出分段为单张完整备份卡，更新导入说明、确认文案与结果提示
- [x] 3.3 保留旧版按模块备份（含旧打卡加密包）导入兼容
- [x] 3.4 验证完整备份往返、加密往返、损坏文件/取消不改动数据与旧备份导入

## 4. 收尾与验证

- [x] 4.1 `npm --prefix life-log-pwa run lint` 与 `npm --prefix life-log-pwa run build` 通过
- [x] 4.2 390×844 与 1440×1200 视口手工冒烟，控制台无未捕获错误
- [x] 4.3 更新 `life-log-pwa/README.md` 中备份格式与打卡主题说明
- [x] 4.4 勾选任务，归档变更并执行 `openspec validate --all --strict`、`openspec list`
