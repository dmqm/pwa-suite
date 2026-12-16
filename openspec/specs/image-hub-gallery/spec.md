# image-hub-gallery Specification

## Purpose

定义 ImageHub 本地画廊对已收藏图片的持久化、复制、下载、删除与备份恢复行为，保证不同来源（PNG/JPEG/SVG/在线链接）的条目都能被可靠地取出使用，而不是受内部存储格式限制。

## Requirements

### Requirement: 复制图片必须输出 PNG

系统 SHALL 在用户点击画廊条目的「复制图片」时把任意来源的图片转换为 PNG 后写入剪贴板；写入的 `ClipboardItem` MIME MUST 与 Blob 的真实类型一致。转换或写入失败时 MUST 显示可操作的失败提示，不得静默失败。

#### Scenario: 复制 JPEG 条目

- **WHEN** 用户对一条以 JPEG data URL 保存的图片点击复制，且浏览器支持图片剪贴板
- **THEN** 剪贴板中得到一张 `image/png` 图片，界面显示「已复制」

#### Scenario: 复制 SVG 或在线条目

- **WHEN** 用户对内置 SVG 收藏或在线链接收藏点击复制
- **THEN** 系统先解码并转换为 PNG 再写入；若跨域或浏览器不支持，则提示改用下载

### Requirement: 下载文件名必须与真实格式一致

系统 SHALL 根据图片的实际 MIME 决定下载文件扩展名；JPEG 条目 MUST 以 `.jpg` 下载，SVG 条目 MUST 以 `.svg` 下载，其余以 `.png` 下载。下载 MUST 通过临时 `<a>` 元素触发并从 DOM 移除。

#### Scenario: 下载 JPEG 条目

- **WHEN** 用户下载一条由 Studio 收藏的 JPEG 图片
- **THEN** 保存下来的文件名以 `.jpg` 结尾，内容仍是 JPEG

### Requirement: 删除只在确认后生效

系统 SHALL 在用户确认删除后移除条目并关闭抽屉；用户取消确认时 MUST 保留条目且抽屉保持打开。

#### Scenario: 取消删除

- **WHEN** 用户在删除确认框中点击取消
- **THEN** 条目仍在画廊中，操作抽屉不关闭

### Requirement: 备份导出不得受 data URI 长度限制

系统 SHALL 使用 Blob 与临时 ObjectURL 导出备份 JSON，导出文件名 MUST 反映本地日期；导出内容 MUST 包含完整画廊并可被同一应用的导入功能恢复。

#### Scenario: 导出大量图片的备份

- **WHEN** 画廊包含多张高分辨率图片且用户点击导出备份
- **THEN** 浏览器正常下载 JSON 文件，文件可被导入并恢复条目

#### Scenario: 导入备份

- **WHEN** 用户选择由本应用导出的 JSON 备份
- **THEN** 有效条目合并进画廊，重复 id 不产生重复条目

### Requirement: 画廊状态更新必须合并而不是覆盖

系统 SHALL 在连续新增或删除条目时基于最新内存状态合并，MUST 避免因闭包中的旧数组导致已保存条目丢失；数据库异步回读完成前新增的条目 MUST 保留。

#### Scenario: 连续收藏

- **WHEN** 用户在短时间内连续收藏两张图片
- **THEN** 两张图片都出现在画廊与持久化存储中

#### Scenario: 回读与新增竞争

- **WHEN** 画廊尚未完成首次 IndexedDB 回读时用户新增条目
- **THEN** 回读完成后新增条目仍然存在
