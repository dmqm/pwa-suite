# Implementation Design

## 1. 打卡旧存档主题迁移

### 现状

旧小日常 `habit-tracker-pwa/src/js/store.js` 的初始状态与缺省回退都是 `theme: 'dark'`，且首次运行即把整个状态写进 `habit_tracker_data`。生活簿复用了同一个存储键，所以即使生活簿的新存档默认改为 `auto`，已有存档仍会读到 `dark`，表现为系统浅色时打卡模块整块黑底。

### 方案

在 `life-log-pwa/src/modules/habit/lib/store.ts` 中区分“旧应用默认写入的 dark”和“用户显式选择的主题”：

- `readHabitStorage()` 保持无副作用，返回 `themeExplicit`（存档里 `themeExplicit === true`）与 `themeNeedsMigration`（存档主题为 `dark` 且没有显式标记）。
- 读取时若 `themeNeedsMigration` 为真，`state.theme` 使用 `auto`；`light` / `auto` 仍按原值读取，显式标记存在时 `dark` 也按原值读取。
- `habitStore.init()` 在模块初始化时，若发现旧存档需要迁移，将当前 `auto` 状态写回 `habit_tracker_data`（只写 `habits`、`theme`、`notifications`，不写示例习惯、不改习惯与历史），让旧小日常并行打开时也读取到 `auto`。
- `setTheme()` 显式选择主题时把模块级 `themeExplicit` 置为 `true`；`persist()` 在显式选择后写入 `themeExplicit: true`。`importData()` / `replaceFromBackup()` 在备份携带主题时视为显式主题。
- 跨标签 `storage` 监听同步 `themeExplicit` 状态。

### 兼容与风险

- 旧小日常只读取 `habits`、`theme`、`notifications`，会忽略额外的 `themeExplicit` 字段；它保存时会丢掉该字段，属于旧应用并存期的已知边界：若用户在旧应用重新保存并再次写入 `dark`，生活簿会再次按旧默认值迁移为 `auto`。旧应用从门户下线后不再存在该边界。
- 无法区分“旧应用默认 dark”和“旧应用里主动选过深色”的存档；为了修复默认黑底，统一按旧默认迁移为 `auto`，用户仍可在生活簿偏好中一键切回深色。
- 存档损坏时维持既有安全降级：不覆盖原字符串，空习惯列表 + `auto` 主题 + 模块内错误提示。

## 2. 打卡表面令牌对齐

`life-log-pwa/src/modules/habit/index.css` 顶部的 `.ll-module-root.module-habit` 块为了映射外壳组件变量，写了 `--ll-surface: var(--bg-card-solid)`。该规则与 `app.css` 的 `.ll-module-root[data-theme="light"|"dark"]` 优先级相同且加载更晚，覆盖了生活簿在模块根上的 `--ll-surface`，使打卡模块根背景变成 `--ll-surface-strong`（浅色 `#ffffff`、深色 `#1c2a25`），与日记/健康/物品/影音的 `#fbf9f3` / `#16211d` 不一致。

修复：删除这一行 `--ll-surface` 覆盖，保留其余外壳变量映射；打卡根背景恢复由 `app.css` 的 `--ll-surface` 控制，内部卡片仍使用 `--ll-surface-strong`。

## 3. 完整备份格式

新增 `life-log-pwa/src/lib/backup.ts`：

```json
{
  "format": "life-log-pwa-backup",
  "version": 1,
  "exportedAt": "2026-12-23T...",
  "modules": {
    "diary": { "format": "diary-pwa-backup", "version": 1, "entries": [], "photos": [] },
    "things": { "version": 1, "timestamp": "...", "items": [], "categories": [], "locations": [] },
    "video": { "format": "video-log-pwa-backup", "version": 1, "videos": [], "posters": [] },
    "health": { "format": "health-log-pwa-backup", "version": 1, "metricDefs": [], "measurements": [], "journals": [], "digests": [], "settings": [] },
    "habit": { "habits": [], "theme": "auto", "notifications": false, "version": "1.0" }
  }
}
```

- 组装复用各模块既有构建函数：`buildBackup()`（日记，含图片 dataUrl）、`buildThingsBackup()`、`buildVideoBackup()`、`buildBackupFile()`（健康，沿用剔除 AI API Key 的规则）、`buildHabitBackup()`（打卡）。
- 校验复用各模块既有校验函数：`validateDiaryBackup`、`validateThingsBackup`、`validateVideoBackup`、`validateHealthBackup`、`validateHabitBackup`；先全部校验通过才允许确认，错误信息按模块加前缀。
- 恢复复用既有恢复规则：日记 `mergeDiaryBackup`（按 ID 合并）、物品 `restoreThingsBackup`、影音 `restoreVideoBackup`、健康 `restoreHealthBackup`、打卡 `habitStore.replaceFromBackup`；确认文案明确说明“日记按 ID 合并，其余模块整体替换”。
- 可选密码本地加密：复用 `wrapLocalEncryptedBackup` / `decryptLocal`（PBKDF2-SHA256 100k + AES-256-GCM，与旧小日常兼容的外壳字段）；加密的是整份完整备份 JSON。导入加密外壳时先解密再判断解密结果：`format: 'life-log-pwa-backup'` 走完整备份流程，`habits` 数组走旧版打卡备份流程。

## 4. “我的”页交互调整

- 导出分段由五张按模块卡片改为一张「完整备份」卡片：展示五个模块当前数量摘要与「导出完整备份」主按钮；可选密码提示与旧打卡导出保持一致（留空或取消导出普通 JSON，输入密码则导出 `_encrypted.json` 加密外壳）。
- 导入分段说明文案更新为优先说明完整备份，同时保留旧版按模块备份（日记、收纳、健康、影音、打卡普通/加密）自动识别说明。
- 保留导出/导入分段切换、顶部提示固定显示、隐藏文件输入不可 Tab 聚焦等既有行为。
- 完整备份导出/导入结果提示包含五个模块的数量摘要；任一校验失败、密码错误或取消确认时提示原因且不修改任何数据。
- 单模块设置页（日记/健康/物品）的备份工具保持不变，避免影响既有单模块能力。

## 5. 验证方案

- `npm --prefix life-log-pwa run lint`、`npm --prefix life-log-pwa run build`。
- 390×844 与 1440×1200 视口冒烟：`#/daily/habit` 浅/深色根背景与健康/日记模块一致；预置旧存档 `{theme:'dark'}` 时浅色系统打开为浅色（`data-theme="light"`、存储写回 `auto`）；在偏好中显式选深色并刷新仍为深色。
- 备份往返：有数据的五个模块各写入测试数据，点击「导出完整备份」检查单个 JSON 结构与文件名；清空/重置后导入确认恢复五个模块；加密完整备份往返；损坏某模块字段时导入失败且数据不变；旧版单模块备份（含旧加密打卡备份）仍可导入。
- 检查 `openspec validate --all --strict` 与 `openspec list`。
