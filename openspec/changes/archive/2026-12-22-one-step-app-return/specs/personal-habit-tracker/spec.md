# Spec Delta

## MODIFIED Requirements

### Requirement: PWA 安装与离线可用

系统 SHALL 以相对路径构建为单文件应用，并通过 Service Worker 预缓存应用壳与静态资源；应用壳缓存完成后 MUST 支持断网冷启动与打卡；在线检测到新版本 Service Worker 就绪时 MUST 询问用户是否刷新更新，离线时 MUST NOT 弹出更新确认；离线且无可用缓存时 MUST 显示可重试的错误提示而非白屏；Chromium 触发 `beforeinstallprompt` 时 MUST 显示受控安装入口，其他环境 MUST 提供手动添加到主屏幕的说明。应用 MUST 作为 pwa-suite 子应用从门户进入，门户 Service Worker MUST 不拦截其路径。Service Worker 激活并清理旧缓存时 MUST 只删除 `habit-tracker-cache-` 前缀的缓存，MUST NOT 删除门户或其他子应用的缓存。

#### Scenario: 断网启动

- **WHEN** 用户曾联网打开应用并完成缓存，之后断网重新打开
- **THEN** 应用正常启动，已保存的习惯与打卡记录可继续使用

#### Scenario: 无缓存离线启动

- **WHEN** 用户在从未成功缓存应用壳的情况下离线打开
- **THEN** 页面显示可重试的离线提示，而不是空白页

#### Scenario: 在线更新提示

- **WHEN** 应用在线时检测到新的 Service Worker 安装完成
- **THEN** 应用弹出刷新确认，用户确认后刷新到新版本；离线时不弹出该确认

#### Scenario: 从门户进入

- **WHEN** 用户在门户点击「小日常」卡片
- **THEN** 打开 `./habit-tracker-pwa/`，该路径由门户 Service Worker 直接放行

#### Scenario: 清理旧缓存不波及其他应用

- **WHEN** 小日常激活新版本 Service Worker
- **THEN** 只清理 `habit-tracker-cache-` 前缀的旧缓存，门户 `pwa-hub-*` 缓存与其他子应用缓存保持存在，离线返回门户首页仍可正常加载
