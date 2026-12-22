import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Gauge, NotebookPen } from 'lucide-react';
import { createJournals, db, type JournalStatus } from '../db/db';
import { addDays, formatDateCN, formatDateTimeCN, timestampToISODate, todayISO, weekdayCN } from '../lib/date';
import { formatReading, latestByMetric } from '../lib/stats';
import { JOURNAL_STATUS_OPTIONS, PRESET_JOURNAL_TAGS } from '../lib/tags';
import { TagPicker } from './TagPicker';

/** 首页：今日概览、最新指标、快速记录框。 */
export function HomeView() {
  const defs = useLiveQuery(() => db.metricDefs.orderBy('order').toArray(), [], []);
  const measurements = useLiveQuery(() => db.measurements.toArray(), [], []);
  const journals = useLiveQuery(() => db.journals.orderBy('createdAt').reverse().toArray(), [], []);

  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [status, setStatus] = useState<JournalStatus | ''>('');
  const [splitLines, setSplitLines] = useState(true);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const today = todayISO();
  const weekStart = addDays(today, -6);

  const todayMeasurements = useMemo(
    () => measurements.filter((row) => timestampToISODate(row.measuredAt) === today),
    [measurements, today],
  );
  const weekMeasurements = useMemo(
    () =>
      measurements.filter((row) => {
        const day = timestampToISODate(row.measuredAt);
        return day >= weekStart && day <= today;
      }),
    [measurements, weekStart, today],
  );
  const todayJournals = useMemo(
    () => journals.filter((row) => timestampToISODate(row.createdAt) === today),
    [journals, today],
  );

  const visibleDefs = useMemo(() => defs.filter((def) => def.visible), [defs]);
  const latest = useMemo(() => latestByMetric(visibleDefs, measurements).slice(0, 6), [visibleDefs, measurements]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>(PRESET_JOURNAL_TAGS);
    for (const row of journals) for (const tag of row.tags) set.add(tag);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  }, [journals]);

  const handleQuickSave = async () => {
    const lines = splitLines
      ? content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
      : [content.trim()].filter(Boolean);
    if (lines.length === 0) {
      setNotice({ kind: 'error', text: '请先写点内容再保存' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const count = await createJournals(
        lines.map((line) => ({ content: line, tags, status: status || undefined })),
      );
      setContent('');
      setNotice({ kind: 'info', text: `已保存 ${count} 条日志` });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? `保存失败：${error.message}` : '保存失败' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <section className="section-card">
        <h2 className="card-title">今日概览</h2>
        <div className="stat-grid">
          <div className="stat-card">
            <p className="stat-value">{todayMeasurements.length}</p>
            <p className="stat-label">今日指标记录</p>
          </div>
          <div className="stat-card">
            <p className="stat-value">{todayJournals.length}</p>
            <p className="stat-label">今日日志</p>
          </div>
          <div className="stat-card">
            <p className="stat-value">{weekMeasurements.length}</p>
            <p className="stat-label">近 7 天指标</p>
          </div>
          <div className="stat-card">
            <p className="stat-value">{journals.length}</p>
            <p className="stat-label">累计日志</p>
          </div>
        </div>
        <p className="card-hint">
          今天是 {formatDateCN(today)} {weekdayCN(today)}，数据只保存在这台设备的浏览器里。
        </p>
      </section>

      <section className="section-card">
        <div className="card-head">
          <h2 className="card-title">最新指标</h2>
          <span className="card-hint">最近一次记录</span>
        </div>
        {latest.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <div className="empty-icon" aria-hidden="true">
              <Gauge size={22} />
            </div>
            <p className="empty-title">还没有指标记录</p>
            <p className="empty-hint">切到「指标」记一条体重或血压试试。</p>
          </div>
        ) : (
          <ul className="latest-list">
            {latest.map(({ def, latest: row }) => (
              <li key={def.id} className="latest-item">
                <div>
                  <p className="latest-name">{def.name}</p>
                  <p className="latest-time">{formatDateTimeCN(row.measuredAt)}</p>
                </div>
                <p className="latest-value">{formatReading(def, row)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section-card">
        <h2 className="card-title">快速记录</h2>
        <p className="card-hint">一行一条。可以用手机输入法的语音输入口述，应用自身不申请麦克风权限。</p>
        <textarea
          className="form-control content-input"
          rows={4}
          value={content}
          placeholder={'例：\n早上起床头晕，量了血压 128/82\n吃了降压药一片'}
          onChange={(event) => setContent(event.target.value)}
        />
        <label className="check-row">
          <input
            type="checkbox"
            checked={splitLines}
            onChange={(event) => setSplitLines(event.target.checked)}
          />
          按非空行拆分为多条日志
        </label>
        <div className="form-group">
          <span className="form-label">标签</span>
          <TagPicker available={tagOptions} selected={tags} onChange={setTags} />
        </div>
        <label className="form-group">
          <span className="form-label">状态</span>
          <select
            className="form-control"
            value={status}
            onChange={(event) => setStatus(event.target.value as JournalStatus | '')}
          >
            <option value="">未标记</option>
            {JOURNAL_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-primary btn-block" onClick={handleQuickSave} disabled={busy}>
          <NotebookPen size={16} aria-hidden="true" />
          {busy ? '保存中…' : '保存日志'}
        </button>
        {notice && (
          <p
            className={`notice notice-${notice.kind}`}
            role={notice.kind === 'error' ? 'alert' : 'status'}
          >
            {notice.text}
          </p>
        )}
      </section>
    </div>
  );
}
