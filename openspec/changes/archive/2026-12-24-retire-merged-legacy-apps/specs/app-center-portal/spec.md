# Spec Delta

## MODIFIED Requirements

### Requirement: 门户离线可用与缓存更新

门户 SHALL 预缓存首页、样式、脚本、应用清单和全部图标；发布新版本时 MUST 通过递增缓存版本使旧缓存失效。

#### Scenario: 离线打开门户

- **WHEN** 用户已成功访问过门户一次，随后离线刷新首页
- **THEN** 首页、样式、脚本、应用清单和图标从缓存加载，应用网格仍可渲染

#### Scenario: 新增图标进入预缓存

- **WHEN** 门户安装新的 Service Worker
- **THEN** 预缓存列表包含全部应用图标和门户图标，且缓存版本号已递增

#### Scenario: 子应用不被门户缓存接管

- **WHEN** 用户访问 `/life-log-pwa/` 等仍在维护的子应用路径
- **THEN** 门户 Service Worker 不拦截该请求，继续由子应用自己的 Service Worker 处理
