# Spec Delta

## MODIFIED Requirements

### Requirement: 游戏与降级路径统一接入

全部子应用（含太空奥德赛、三体、动物消消乐、山河集章）MUST 接入同一返回能力；太空奥德赛 WebGL 降级页的“返回门户”按钮 MUST 使用统一返回路径，MUST NOT 保留硬编码的 `window.location.href = '../'` 跳转。

#### Scenario: 太空奥德赛运行中返回

- **WHEN** 玩家在太空奥德赛关卡选择、任务简报或任务运行中点击返回入口或触发系统返回
- **THEN** 立即返回门户首页；不新增暂停或二次确认，现有任务未完成不写入存档的行为保持不变

#### Scenario: 太空奥德赛降级页返回

- **WHEN** 设备不支持 WebGL 或 WebGL 上下文丢失进入降级页，玩家点击“返回门户”按钮或返回入口
- **THEN** 通过与普通页面一致的路径一次回到门户首页
