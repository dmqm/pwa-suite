# Spec Delta

## MODIFIED Requirements

### Requirement: 门户集成与离线可用

系统 SHALL 使用「动物消消乐」作为展示品牌（页面标题、Web App Manifest 的 `name` / `short_name`、界面品牌栏与门户卡片），并作为 pwa-suite 子应用从门户卡片进入，路径 MUST 使用相对形式 `./animal-match-pwa/`；门户 Service Worker MUST NOT 拦截该子应用路径；应用在访问过或安装后可离线打开；展示品牌或预缓存资源变化时 MUST 递增手写 Service Worker 的 `CACHE_NAME`。

#### Scenario: 从门户进入

- **WHEN** 用户在门户点击「动物消消乐」卡片
- **THEN** 打开 `./animal-match-pwa/`，且请求不被门户 Service Worker 接管

#### Scenario: 离线打开

- **WHEN** 用户访问过应用后断网重新打开
- **THEN** 应用外壳、素材与本地存档均正常加载，可继续游玩

#### Scenario: 安装与标题品牌

- **WHEN** 用户查看浏览器标签页、安装提示或已安装应用名称
- **THEN** 页面标题、Web App Manifest 名称、界面品牌栏与门户卡片均显示「动物消消乐」，应用地址仍为 `./animal-match-pwa/`
