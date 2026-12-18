# Proposal

## Why

门户当前安装图标沿用「深色底板 + 虚线星环 + 白色底托四色方块」的旧构图，元素零碎、留白偏多，在 24px 及更小尺寸下辨识度差，也与子应用鲜明的 App 图标风格不统一。用户在 6 个重绘方案中选定「应用九宫」方案，需要将其落地为门户安装图标与页头品牌标记。

## What Changes

- 以「应用九宫」重绘门户安装图标：蓝紫满版渐变底 + 3×3 多彩应用磁贴，无白框、无白色底板。
- 同步产出 `icon.svg`、`icon-maskable.svg`（满版方形底 + 中心 80% 安全区缩放）、`icon-512.png`、`icon-192.png`（透明圆角）与 `icon-180.png`（全出血不透明方形，供 Apple Touch Icon 使用）。
- 更新页头品牌标记为同一套蓝紫渐变 + 3×3 应用磁贴构图，保持品牌一致。
- 递增门户 Service Worker 缓存版本，更新 README 中的门户图标说明。
- 修改 `app-center-portal` 主规格中的「门户安装图标」要求与验收场景。

## Capabilities

### Modified Capabilities

- `app-center-portal`: 门户安装图标由 2×2 四色块改为「蓝紫满版渐变 + 3×3 应用磁贴」，并补充 maskable 安全区与页头品牌标记一致性的验收约束。

## Impact

- 修改：`portal/icons/icon.svg`、`portal/icons/icon-maskable.svg`、`portal/icons/icon-512.png`、`portal/icons/icon-192.png`、`portal/icons/icon-180.png`、`portal/index.html`、`portal/sw.js`、`README.md`、`openspec/specs/app-center-portal/spec.md`。
- 不在本次范围：`portal/manifest.json` 的图标路径与用途、`portal/js/config.js` 子应用清单、各子应用自身图标。
