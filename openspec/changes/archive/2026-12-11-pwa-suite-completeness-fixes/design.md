# Design

## Context

见 `proposal.md`。四个项目已在本机首次构建通过（三个子应用 exit=0，`_site` 41 个文件）。lint 规则来自 ESLint 10 + `eslint-plugin-react-hooks` 新规则集；三个子应用统一由根流水线部署，`base: './'` 是承重配置。

## Goals / Non-Goals

**Goals:**

- 两个 React 应用 `npm run lint` 退出码 0，且不靠大范围 `eslint-disable` 换绿
- 文档与代码行为一致，删掉不成立的承诺
- habit 构建产物不再包含 0 引用的迁移残留
- 搜图失败回退后结果区非空

**Non-Goals:**

- 不实现定时通知、不重构组件结构、不引入测试框架或新依赖
- 不做 lint 规则的全局降级（不改 `eslint.config.js` 的规则集）

## Decisions

1. **lint 修复方式**：优先改代码消除 error（`set-state-in-effect` 改为派生状态或在事件中设置；`no-explicit-any` 补具体类型）。仅当规则与 React 19 既有模式冲突（如 `react-refresh/only-export-components` 命中 context 文件）时，才在该文件加局部 `eslint-disable` 并注明原因。替代方案（整体关闭规则）被否决，因为会把后续真实问题一起吞掉。
2. **文档以代码为准**：README 只描述已实现能力；不新增功能描述。habit 的通知、my-things 的压缩与部署、image-hub 的部署与 Key 前提，全部按源码事实改写。
3. **死资源删除**：先对 `public/src/assets/icons/` 做全仓引用检查（含 `vite.config.js`、`sw.js`、`manifest.json`、`index.html`），0 引用才删；删除后重新构建，确认 `dist` 中不再出现该目录且 `sw-precache.js` 不悬空。
4. **搜图回退**：把检索执行逻辑抽成接受 `source` 参数的可重入函数；在线失败分支设置 `source = 'local'` 后调用同一函数，不引入对网络的循环重试。替代方案（失败后仅提示用户手动切换）被否决，因为结果区为空正是本次要修的行为。
5. **Google Fonts**：先查 CSS 是否实际依赖该字体族。不依赖则移除外链；依赖则保留外链并删除 README「针对中国大陆网络深度优化」表述。两种结果都必须在提交说明中记录选择了哪一支及依据。

## Risks / Trade-offs

- hooks 规则修复可能改变渲染时序 → 用 `tsc`/`vite build` 加关键路径人工检查兜底；仓库无测试，这是已知残余风险。
- 删除 `public/` 下资源可能被 manifest 间接引用 → 删除前 grep，删除后比对 `dist` 文件清单。
- 文档改动对外可见 → 只陈述现状，不夸大。

## Migration Plan

无数据迁移。发布沿用根 `deploy.yml`（push main → gh-pages），回滚为 revert 提交。
