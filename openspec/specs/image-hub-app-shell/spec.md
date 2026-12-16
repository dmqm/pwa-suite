# image-hub-app-shell Specification

## Purpose

定义 ImageHub 首屏可用性与外部资源依赖约束，确保在第三方字体或静态资源不可达、响应缓慢的网络环境下，应用仍能及时渲染并可继续使用。

## Requirements

### Requirement: 首屏渲染不得被第三方字体资源阻塞

系统 SHALL 在首屏 HTML 中只引用同源或非阻塞的外部资源；外部字体域名不可达或响应缓慢时，MUST 使用系统字体回退并继续渲染页面，不得因等待字体样式表而出现空白页。

#### Scenario: 字体域名不可达

- **WHEN** 用户打开 ImageHub，浏览器无法连接外部字体域名
- **THEN** 页面在 5 秒内显示导航与首屏内容，文本使用系统字体正常呈现

#### Scenario: 字体域名响应缓慢

- **WHEN** 外部字体样式表请求超过 3 秒仍未返回
- **THEN** 首屏内容照常渲染，字体加载完成后仅做样式替换，不阻塞交互

### Requirement: 离线与外部资源失败时应用外壳仍可用

系统 SHALL 只把同源应用外壳资源纳入 Service Worker 预缓存；第三方字体或图片加载失败 MUST NOT 导致应用外壳缓存失败或整体离线不可用。

#### Scenario: 首次访问后离线打开

- **WHEN** 用户首次访问后断开网络并重新打开已缓存的应用
- **THEN** 应用外壳与本地功能正常显示，不出现整页错误或空白

#### Scenario: 外部字体请求失败

- **WHEN** 字体请求失败但应用外壳资源已缓存
- **THEN** 预缓存安装成功，页面使用系统字体正常运行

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
