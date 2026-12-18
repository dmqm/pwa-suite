# Spec Delta

## MODIFIED Requirements

### Requirement: 门户安装图标

门户 SHALL 提供「蓝紫满版渐变底 + 3×3 多彩应用磁贴」构图的门户图标，并同时提供 maskable 版本，使安装图标在圆形或圆角遮罩下不被裁切。图标 MUST 采用满版彩色背景，MUST NOT 使用白色外框、白色底板或居中缩小的标志式构图。

#### Scenario: 安装图标清单

- **WHEN** 浏览器读取门户 `manifest.json`
- **THEN** 图标列表包含 `icons/icon.svg`、`icons/icon-192.png`、`icons/icon-512.png` 的 `any` 用途，以及 `icons/icon-maskable.svg` 的 `maskable` 用途

#### Scenario: maskable 安全区

- **WHEN** 系统以圆形或圆角遮罩裁切 `icons/icon-maskable.svg`
- **THEN** 满版渐变背景铺满整个方形画布，3×3 应用磁贴整体位于画布中心 80% 安全区内，不被裁切

#### Scenario: 品牌标记一致

- **WHEN** 用户比较页头品牌标记与安装图标
- **THEN** 两者使用相同的蓝紫渐变底板、3×3 应用磁贴布局和同一组九种应用色
