import { useRef, useState } from 'react';
import { Download, FileText, Upload } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSetting, setSetting } from '../db/db';
import {
  backupToMarkdown,
  buildBackup,
  downloadFile,
  mergeBackup,
  validateBackup,
} from '../lib/backup';
import { todayISO } from '../lib/date';
import {
  DEFAULT_REMINDER_TIME,
  REMINDER_ENABLED_KEY,
  REMINDER_TIME_KEY,
  notificationPermission,
  requestNotificationPermission,
} from '../lib/reminder';

interface Notice {
  kind: 'info' | 'error';
  text: string;
}

export function SettingsPanel() {
  const reminderEnabled = useLiveQuery(
    () => getSetting(REMINDER_ENABLED_KEY, false),
    [],
    false,
  );
  const reminderTime = useLiveQuery(
    () => getSetting(REMINDER_TIME_KEY, DEFAULT_REMINDER_TIME),
    [],
    DEFAULT_REMINDER_TIME,
  );
  const entryCount = useLiveQuery(() => db.entries.count(), [], 0);
  const photoCount = useLiveQuery(() => db.photos.count(), [], 0);

  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    notificationPermission(),
  );
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleToggleReminder = async () => {
    if (reminderEnabled) {
      await setSetting(REMINDER_ENABLED_KEY, false);
      setNotice({ kind: 'info', text: '每日提醒已关闭' });
      return;
    }

    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'unsupported') {
      setNotice({ kind: 'error', text: '当前浏览器不支持通知，提醒无法开启' });
      return;
    }
    if (result !== 'granted') {
      await setSetting(REMINDER_ENABLED_KEY, false);
      setNotice({
        kind: 'error',
        text: '未获得通知权限，提醒保持关闭。可以在浏览器站点设置里重新授权后再开启。',
      });
      return;
    }

    await setSetting(REMINDER_ENABLED_KEY, true);
    setNotice({ kind: 'info', text: `每日提醒已开启：${reminderTime}` });
  };

  const handleTimeChange = async (value: string) => {
    const next = value || DEFAULT_REMINDER_TIME;
    await setSetting(REMINDER_TIME_KEY, next);
    setNotice({ kind: 'info', text: `提醒时间已设为 ${next}` });
  };

  const handleExportJson = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const backup = await buildBackup();
      downloadFile(
        `岁时记_日记备份_${todayISO()}.json`,
        'application/json',
        JSON.stringify(backup, null, 2),
      );
      setNotice({ kind: 'info', text: `已导出 ${backup.entries.length} 条日记（含 ${backup.photos.length} 张图片）` });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: `导出失败：${error instanceof Error ? error.message : '未知错误'}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportMarkdown = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const backup = await buildBackup();
      downloadFile(
        `岁时记_日记导出_${todayISO()}.md`,
        'text/markdown',
        backupToMarkdown(backup),
      );
      setNotice({ kind: 'info', text: `已导出 ${backup.entries.length} 条日记为 Markdown` });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: `导出失败：${error instanceof Error ? error.message : '未知错误'}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    setNotice(null);
    try {
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('文件不是有效的 JSON');
      }
      const parsed = validateBackup(raw);
      const confirmed = window.confirm(
        `备份包含 ${parsed.entries.length} 条日记、${parsed.photos.length} 张图片。\n导入会按 ID 合并，同 ID 的条目会被覆盖，是否继续？`,
      );
      if (!confirmed) {
        setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
        return;
      }
      const result = await mergeBackup(parsed);
      setNotice({
        kind: 'info',
        text: `导入完成：${result.entries} 条日记、${result.photos} 张图片`,
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: `导入失败：${error instanceof Error ? error.message : '未知错误'}（现有数据未改动）`,
      });
    } finally {
      setBusy(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const permissionText =
    permission === 'unsupported'
      ? '当前浏览器不支持通知'
      : permission === 'granted'
        ? '通知权限已授予'
        : permission === 'denied'
          ? '通知权限已被拒绝'
          : '尚未请求通知权限';

  return (
    <section className="settings-view">
      <div className="settings-card">
        <h2 className="settings-title">每日提醒</h2>
        <div className="settings-row">
          <div>
            <p className="settings-label">开启每日写作提醒</p>
            <p className="settings-desc">{permissionText}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(reminderEnabled)}
            aria-label="开启每日写作提醒"
            className={`switch ${reminderEnabled ? 'switch-on' : ''}`}
            onClick={handleToggleReminder}
          >
            <span className="switch-knob" />
          </button>
        </div>
        <div className="settings-row">
          <div>
            <p className="settings-label">提醒时间</p>
            <p className="settings-desc">每天到这个时间提醒一次</p>
          </div>
          <input
            className="form-control time-input"
            type="time"
            value={reminderTime}
            onChange={(event) => {
              void handleTimeChange(event.target.value);
            }}
          />
        </div>
        <p className="settings-warning">
          限制：应用关闭时无法后台提醒。提醒只会在岁时记处于打开状态（含安装到桌面后打开）时检查并弹出通知，请不要把它当作闹钟使用。
        </p>
      </div>

      <div className="settings-card">
        <h2 className="settings-title">数据备份</h2>
        <p className="settings-desc">
          当前共 {entryCount} 条日记、{photoCount} 张图片。清除站点数据或更换设备前，请先导出备份。
        </p>
        <div className="settings-actions">
          <button type="button" className="btn btn-secondary" onClick={handleExportJson} disabled={busy}>
            <Download size={15} aria-hidden="true" />
            导出 JSON 备份
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleExportMarkdown} disabled={busy}>
            <FileText size={15} aria-hidden="true" />
            导出 Markdown
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => importInputRef.current?.click()}
            disabled={busy}
          >
            <Upload size={15} aria-hidden="true" />
            导入 JSON 备份
          </button>
          <input
            ref={importInputRef}
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImport(file);
            }}
          />
        </div>
        <p className="settings-desc">
          JSON 备份包含日记与图片，导入时会先完整校验格式，再按 ID 合并写回；Markdown 只包含文字内容。
        </p>
      </div>

      {notice && (
        <p
          className={`notice notice-${notice.kind}`}
          role={notice.kind === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      )}

      <div className="settings-card">
        <h2 className="settings-title">关于</h2>
        <p className="settings-desc">
          日记模块本地优先运行：所有日记、标签与图片只保存在本机浏览器的 IndexedDB 中，不会上传到任何服务器，也不需要账号。
        </p>
        <p className="settings-desc">数据只存在当前浏览器：换浏览器、换设备或清除站点数据都会丢失，请定期导出 JSON 备份。</p>
      </div>
    </section>
  );
}
