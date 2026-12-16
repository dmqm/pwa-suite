# Tasks

## 1. my-things-pwa lint

- [x] 1.1 修复 `my-things-pwa` 全部 ESLint error（当前 5 errors / 2 warnings，主要是 `react-hooks/set-state-in-effect` 与 `no-explicit-any`），验证：`npm --prefix my-things-pwa run lint` 退出码 0
- [x] 1.2 回归构建，验证：`npm --prefix my-things-pwa run build` 退出码 0 且 `dist/index.html` 存在

## 2. my-things-pwa 文档

- [x] 2.1 修正 `README.md` 三处与实现不符的描述：删除「项目内部已配置 GitHub Actions」、开发地址改为 `http://localhost:5173/`（依据 `vite.config.ts` 的 `base: './'`）、压缩承诺改为「最长边 800px + JPEG 质量 0.7 的启发式压缩」（依据 `ItemForm.tsx` 压缩逻辑），验证：改后逐条对照源码，README 中不再出现无实现支撑的表述

## 3. image-hub-pwa lint

- [x] 3.1 修复 `image-hub-pwa` 全部 ESLint error（当前 21 errors / 4 warnings），验证：`npm --prefix image-hub-pwa run lint` 退出码 0
- [x] 3.2 回归构建，验证：`npm --prefix image-hub-pwa run build` 退出码 0 且 `dist/index.html` 中存在 `./assets/` 相对引用

## 4. image-hub-pwa 搜图回退

- [x] 4.1 在线检索失败后自动切到本地图库并以同一查询重跑，满足 `specs/image-search/spec.md`；验证：`npm --prefix image-hub-pwa run build` 退出码 0，并在代码中确认失败分支调用了重跑函数（无测试框架，需在任务记录中说明验证方式）

## 5. image-hub-pwa 文档与字体外链

- [x] 5.1 按 design.md 决策 5 处理 Google Fonts：检查 CSS 是否依赖该字体族，决定移除外链或改写 README 表述，验证：`grep -r "fonts.googleapis.com" image-hub-pwa/src image-hub-pwa/index.html` 的结果与 README 表述一致
- [x] 5.2 修正 README 部署段（改为根 `.github/workflows/deploy.yml` 统一发布）并补充「在线搜图与 AI 生图需自备 API Key，本地图库与 Pollinations 免费路径可用」，验证：README 不再包含 `git init` 建独立仓库的旧流程

## 6. habit-tracker-pwa 资源与文档

- [x] 6.1 删除 `habit-tracker-pwa/public/src/assets/icons/`（先确认全仓 0 引用），验证：重新构建后 `dist` 中不再出现 `src/assets/icons`，且 `dist/sw-precache.js` 引用的文件全部存在
- [x] 6.2 README 通知描述改为「申请通知权限后可发送一次测试通知」，与 `src/js/pwa.js` 实现一致，验证：README 中不再出现「由 Service Worker 发送提醒」的表述

## 7. 仓库外清理

- [x] 7.1 删除 `C:\Users\admin\code\package.json.bad`，验证：`Test-Path` 为 False

## 8. 集成验证

- [x] 8.1 全量构建通过：`npm run build`（Git Bash）退出码 0，`_site` 含四个入口
- [x] 8.2 两个 React 应用 lint 均退出码 0
- [x] 8.3 `openspec validate --change pwa-suite-completeness-fixes` 通过
