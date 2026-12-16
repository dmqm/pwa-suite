# Design

## 尺寸方案

| 视口 | 网格列数 | 图标尺寸 | 名称字号 | 磁贴内边距 | 网格间距 | 内容区最大宽度 |
|---|---|---|---|---|---|---|
| < 480px（如 320、390） | 4 列 | 48px | 0.75rem（12px） | 8px 3px 7px | 8px 4px | 不限（受视口约束） |
| 480px–899px | 5 列 | 52px | 0.8125rem（13px） | 9px 4px 8px | 10px 6px | 600px |
| ≥ 900px | 5 列 | 56px | 0.8125rem（13px） | 10px 4px 8px | 12px 8px | 600px |

- 图标区为正方形，`--tile-icon-size` 仍是唯一尺寸来源；`img` 的 `width/height` 属性（72）只作占位提示，实际由 CSS 100% 撑满。
- 320px 视口可用宽度约 292px，4 列每列约 70px，48px 图标与 12px 中文名称（4 字一行，长名称折两行）不重叠、不出现横向滚动。
- 磁贴整块可点击，`min-height` 由图标 + 名称 + 内边距自然超过 44px。
- 图标投影由 `0 10px 14px` 收紧为 `0 6px 10px` + `0 1px 2px`，避免小图标下方出现大块色晕。

## 信息极简

- 磁贴 DOM 保持 `<a class="app-tile">` 内仅含 `.app-tile-icon` 与 `.app-tile-name`。
- `aria-label` 与 `title` 使用 `app.name`，不再拼接副标题；读屏与悬停都只出现图标对应的名称。
- `matchesApp()` 的搜索字段不变：`name`、`subtitle`、`description`、`tags`，极简展示不影响按用途检索。
- `js/config.js` 数据结构不变，已有 `subtitle` / `description` / `tags` 字段继续服务搜索与未来使用。

## 兼容与风险

- 窄屏网格从单列卡片回到 4 列图标网格，长名称（如「三体 · 纪元回响」）在 70px 列宽内折成两行；名称仍使用 `-webkit-line-clamp: 2` 与 `word-break: break-word` 防止溢出。
- 图标为独立 SVG，缩小后白色线性符号仍清晰；无 SVG 时 emoji 回退字号按 `--tile-icon-size * 0.42` 等比缩小。
- Service Worker 预缓存列表与 URL 不变，仅递增 `CACHE_NAME` 让旧样式失效。
- 无数据与存储变化，不涉及备份兼容。
