# personal-diary Specification

## Purpose

为 pwa-suite 提供一个本地优先的个人日记应用，让用户按日期记录文字、心情、天气和图片，并通过标签与搜索回顾，全部数据只保存在本机浏览器。

## Requirements

### Requirement: 创建、编辑与删除日记条目

系统 SHALL 允许用户按日期创建日记条目，并 MUST 支持编辑与删除已有条目；同一天 MAY 存在多篇条目。

#### Scenario: 新建当天日记

- **WHEN** 用户在某日期打开新建并输入正文后保存
- **THEN** 条目以该日期与创建时间写入本地数据库，并出现在列表首位

#### Scenario: 编辑与删除

- **WHEN** 用户修改已有条目正文并保存，或确认删除该条目
- **THEN** 修改内容立即持久化；删除后条目不再出现在列表与检索结果中

### Requirement: 按时间与日历浏览

系统 SHALL 默认按日期与时间倒序展示日记列表，并 MUST 提供日历视图让用户跳转到指定日期。

#### Scenario: 倒序列表

- **WHEN** 用户打开应用
- **THEN** 列表按条目时间从新到旧排列

#### Scenario: 日历定位

- **WHEN** 用户在日历中选择一个有日记的日期
- **THEN** 页面展示该日期的全部条目

### Requirement: 心情与天气标记

系统 SHALL 允许每条日记选择心情与天气标记，并 MUST 在列表与详情中显示已选标记。

#### Scenario: 选择标记

- **WHEN** 用户为条目选择心情和天气并保存
- **THEN** 该条目在列表和详情中显示对应标记

### Requirement: 标签与检索

系统 SHALL 支持为日记添加自定义标签，并 MUST 支持按关键词、标签和日期范围检索。

#### Scenario: 关键词检索

- **WHEN** 用户输入关键词
- **THEN** 结果只包含正文或标签匹配的条目

#### Scenario: 组合筛选

- **WHEN** 用户同时选择标签与日期范围
- **THEN** 结果同时满足两个条件，且无匹配时显示空状态

### Requirement: 图片附件

系统 SHALL 允许每条日记附加图片，并 MUST 在写入本地存储前于本地压缩；附件 MUST NOT 触发任何网络上传。

#### Scenario: 添加图片

- **WHEN** 用户选择图片并保存条目
- **THEN** 压缩后的图片随条目持久化，重新打开应用仍可查看

#### Scenario: 删除条目时清理图片

- **WHEN** 用户删除含图片的条目
- **THEN** 对应图片数据一并删除，不残留为孤立记录

### Requirement: 备份导出与导入

系统 SHALL 支持把全部日记导出为 JSON 与 Markdown 文件，并 MUST 支持从 JSON 备份导入恢复。

#### Scenario: 导出备份

- **WHEN** 用户点击导出 JSON 或 Markdown
- **THEN** 浏览器下载包含全部日记的文件

#### Scenario: 导入恢复

- **WHEN** 用户选择合法 JSON 备份导入
- **THEN** 条目被写回本地数据库；格式非法时给出错误提示且不修改现有数据

### Requirement: 每日写作提醒

系统 SHALL 提供可选的每日写作提醒，并 MUST 遵循浏览器通知权限；用户拒绝权限时其他功能 MUST 正常可用。

#### Scenario: 开启提醒

- **WHEN** 用户开启提醒并授予通知权限
- **THEN** 应用在设定时间显示写作提醒通知

#### Scenario: 拒绝权限

- **WHEN** 用户拒绝通知权限
- **THEN** 提醒保持关闭并提示原因，日记功能不受影响

### Requirement: 本地数据与隐私

日记数据 SHALL 仅存储在浏览器本地，应用 MUST NOT 向任何服务器发送日记内容或图片。

#### Scenario: 无网络写入

- **WHEN** 用户在断网状态下创建或编辑日记
- **THEN** 操作正常完成，数据保存在本地

### Requirement: 门户集成与离线可用

系统 SHALL 作为 pwa-suite 子应用从门户卡片进入，并在已访问或安装后支持离线打开；部署 MUST 使用相对路径以适配子目录。

#### Scenario: 从门户进入

- **WHEN** 用户在门户点击日记卡片
- **THEN** 打开 `./diary-pwa/` 且不经过门户 Service Worker 拦截

#### Scenario: 离线打开

- **WHEN** 用户访问过应用后断网重新打开
- **THEN** 应用外壳与已存数据仍可加载
