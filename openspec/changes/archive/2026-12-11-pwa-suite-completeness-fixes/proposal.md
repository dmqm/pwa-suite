# Proposal

## Why

迁移进 monorepo 后 105 天无提交、从未构建验证。本次首次跑通全量构建后，暴露出 26 个 ESLint error、三份 README 与实现不符、habit 约 500 KB 死资源随包发布、image-hub 在线搜图失败回退后结果区为空。这些缺口让「完成度高」缺少可维护性与可信度。

## What Changes

- 修复 `my-things-pwa` 与 `image-hub-pwa` 全部 ESLint error，不改变业务行为
- 按代码实际行为修正三份 README：habit 的通知能力、my-things 的部署/开发地址/压缩承诺、image-hub 的部署段与「在线功能需自备 Key」前提
- 删除 `habit-tracker-pwa/public/src/assets/icons/`（10 个 PNG，0 引用，约 500 KB）
- `image-hub-pwa` 在线搜图失败切到本地图库后自动重跑检索
- 清理仓库外垃圾文件 `C:\Users\admin\code\package.json.bad`（20 字节，内容 `name:t private:true`，会让 `code\` 下所有 Vite 项目构建失败）
- **非目标**：不为 habit 实现定时提醒调度（需新能力与平台支持，另行提案）

## Capabilities

### New Capabilities

- `image-search`: 图像检索在在线源与本地图库之间的回退行为，以及失败后的结果呈现

### Modified Capabilities

无。

## Impact

- 代码：`my-things-pwa/src/**`、`image-hub-pwa/src/components/SearchHub.tsx`、三份 `README.md`、`habit-tracker-pwa/public/`、`openspec/`
- 依赖与 API：不变
- 风险：lint 修复涉及 hooks 用法调整，必须构建 + lint 双验证；本项目无测试套件，运行时行为只能靠构建与人工路径检查
