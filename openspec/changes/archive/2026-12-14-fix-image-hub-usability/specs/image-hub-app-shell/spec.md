# Spec Delta

## ADDED Requirements

### Requirement: 桌面端内容宽度必须受限并居中

系统 SHALL 在宽屏（≥768px）下把搜图、画廊等内容页限制在 600px 左右并水平居中；导航条内容同样 MUST 居中且不超过同一宽度，避免缩略图被拉伸到整屏。

#### Scenario: 桌面浏览器打开搜图

- **WHEN** 用户在 1280px 宽的窗口打开搜图页
- **THEN** 搜索面板与结果网格居中显示，单张缩略图宽度不超过约 220px

#### Scenario: 桌面浏览器打开画廊

- **WHEN** 用户在桌面浏览器打开本地画廊
- **THEN** 画廊网格居中，不横跨整个窗口

### Requirement: Service Worker 首次安装不得触发整页刷新

系统 SHALL 只在页面原本已被 Service Worker 控制、且新 Worker 接管时才刷新一次；首次安装并 `clients.claim()` 时 MUST NOT 触发刷新，避免首次访问出现二次加载。

#### Scenario: 首次访问

- **WHEN** 用户第一次打开应用并完成 Service Worker 安装
- **THEN** 页面不发生自动刷新，应用正常使用

#### Scenario: 发布新版本

- **WHEN** 已受控页面检测到新 Service Worker 并完成接管
- **THEN** 页面自动刷新一次以加载新资源

### Requirement: 备份导出必须走 Blob 下载

系统 SHALL 使用 Blob 与 ObjectURL 生成备份文件并触发下载，下载完成后释放 ObjectURL；MUST NOT 使用可能超过浏览器长度限制的 data URI。

#### Scenario: 导出一份大备份

- **WHEN** 画廊数据超过 2MB 且用户点击导出备份
- **THEN** 浏览器正常下载完整 JSON，文件名包含本地日期
