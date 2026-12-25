# Design

## 命名与兼容边界

- 展示品牌：**岁时记**；目录与 URL 保持 `life-log-pwa/`，避免旧书签、已安装 PWA 的 `start_url` 与门户 `SUB_APPS` 同时失效。
- 品牌印章：侧栏与移动端品牌条中的「生」改为「岁」；副标题「本地记录」与侧栏说明保持原样。
- 不动兼容面：四个 Dexie 数据库名、`habit_tracker_data` 与主题偏好键、各备份 `format` / 版本字段、加密包外壳字段、`package.json` 名称与 OpenSpec 能力名 `life-log-app`。

## 界面与 Manifest

- `life-log-pwa/index.html`：`apple-mobile-web-app-title`、描述与 `<title>` 改为「岁时记」，描述补全五个模块。
- `life-log-pwa/vite.config.ts`：PWA manifest 的 `name` / `short_name` 改为「岁时记」，描述补全打卡。
- `life-log-pwa/src/App.tsx`：`document.title`、导航 `aria-label`、品牌链接 `aria-label`、品牌文字与印章字更新。
- `life-log-pwa/src/components/MePage.tsx`、`TodayPage.tsx`、提醒设置与打卡设置文案中的「生活簿」改为「岁时记」。
- 图标 `public/icon.svg` 与 `portal/icons/apps/life-log.svg` 的 `aria-label` 改为「岁时记」。

## 导出与提示文案

- 统一使用「岁时记」前缀：`岁时记_日记备份_<日期>.json`、`岁时记_日记导出_<日期>.md`、`岁时记_收纳备份_<日期>.json`、`岁时记_影音备份_<日期>.json`、`岁时记_健康备份_<日期>.json`、`岁时记_打卡备份_<日期>.json`（加密备份保留 `_encrypted` 后缀）。
- 模块内导出文件名同样统一：日记模块设置页导出改为 `岁时记_日记备份_<日期>.json` / `岁时记_日记导出_<日期>.md`，健康模块改为 `岁时记_健康备份_<日期>.json`，收纳模块改为 `岁时记_收纳备份_<日期>.json`。
- 备份 Markdown 标题改为 `# 岁时记日记导出`；校验错误提示改为「这不是日记/健康/影音/收纳备份…」；导入识别提示改为「识别为健康备份」「识别为打卡备份」。
- 备份文件内部 `format` 字段与解析逻辑不变，旧文件导入兼容不受影响。

## 门户与缓存

- `portal/js/config.js` 的 `name` 改为「岁时记」，描述已包含打卡；`portal/index.html` 与 `portal/manifest.json` 描述同步改为「聚合岁时记、喵汪消消乐、山河集章等本地 PWA 应用的一站式入口」。
- 修改了门户 `index.html` / `config.js` / `manifest.json`，`portal/sw.js` 的 `CACHE_NAME` 由 `pwa-hub-v21` 递增到 `pwa-hub-v22`。

## 规格同步

- `life-log-app`：把当前规格中含「生活簿」的需求改为「岁时记」；因「离线优先与门户集成」需修改场景名，按退役旧需求 + 新增「离线与门户集成」处理，并补充安装与标题品牌场景。
- `portal-app-return`：把示例与缓存隔离场景中的「生活簿」改为「岁时记」，子应用数量由 10 修正为 5，「小日常」改为「任一子应用」。
- 历史归档变更保持原样，不回改历史记录。
