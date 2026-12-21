import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChartNoAxesColumn, EyeOff, Search, SearchX } from 'lucide-react';
import { db, deleteMeasurement, type Measurement } from '../db/db';
import { formatDateTimeCN, timestampToISODate } from '../lib/date';
import { formatReading } from '../lib/stats';
import { MeasurementForm } from './MeasurementForm';
import { MetricManager } from './MetricManager';

/** 指标页：选指标 → 记录表单 → 最近记录（可筛选、编辑、删除）→ 指标管理。 */
export function MetricsView() {
  const defs = useLiveQuery(() => db.metricDefs.orderBy('order').toArray(), [], []);
  const visibleDefs = useMemo(() => defs.filter((def) => def.visible), [defs]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Measurement | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const activeDef = useMemo(
    () => visibleDefs.find((def) => def.id === selectedId) ?? visibleDefs[0] ?? null,
    [visibleDefs, selectedId],
  );
  const activeId = activeDef?.id ?? null;

  const measurements = useLiveQuery(
    () =>
      activeId
        ? db.measurements.where('metricId').equals(activeId).toArray()
        : Promise.resolve<Measurement[]>([]),
    [activeId],
    [] as Measurement[],
  );

  const rows = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return measurements
      .filter((row) => {
        if (activeTags.length > 0 && !activeTags.every((tag) => row.tags.includes(tag))) return false;
        const day = timestampToISODate(row.measuredAt);
        if (from && day < from) return false;
        if (to && day > to) return false;
        if (needle) {
          const haystack = `${row.note ?? ''}\n${row.tags.join(' ')}`.toLowerCase();
          if (!haystack.includes(needle)) return false;
        }
        return true;
      })
      .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
  }, [measurements, keyword, activeTags, from, to]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    for (const row of measurements) for (const tag of row.tags) set.add(tag);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  }, [measurements]);

  const hasFilters = Boolean(keyword || from || to || activeTags.length > 0);

  const clearFilters = () => {
    setKeyword('');
    setActiveTags([]);
    setFrom('');
    setTo('');
  };

  const handleDelete = async (row: Measurement) => {
    if (!window.confirm(`删除 ${formatDateTimeCN(row.measuredAt)} 的这条记录？`)) return;
    await deleteMeasurement(row.id);
    if (editing?.id === row.id) setEditing(null);
  };

  return (
    <div className="stack">
      <div className="chip-row">
        {visibleDefs.map((def) => (
          <button
            key={def.id}
            type="button"
            className={`chip ${def.id === activeId ? 'chip-active' : ''}`}
            onClick={() => {
              setSelectedId(def.id);
              setEditing(null);
            }}
          >
            {def.name}
          </button>
        ))}
      </div>

      {!activeDef && (
        <div className="empty-state empty-state--compact">
          <div className="empty-icon" aria-hidden="true">
            <EyeOff size={22} />
          </div>
          <p className="empty-title">所有指标都被隐藏了</p>
          <p className="empty-hint">
            打开右上角设置 →「指标管理」可以恢复显示。
          </p>
        </div>
      )}

      {activeDef && (
        <section className="section-card">
          <div className="card-head">
            <h2 className="card-title">
              记录{activeDef.name}
              <span className="card-unit">{activeDef.unit}</span>
            </h2>
            <button type="button" className="text-button" onClick={() => setManageOpen(true)}>
              指标管理
            </button>
          </div>
          <MeasurementForm
            key={`${activeDef.id}-${editing?.id ?? 'new'}`}
            def={activeDef}
            editing={editing}
            onDone={() => setEditing(null)}
          />
        </section>
      )}

      {activeDef && (
        <section className="section-card">
          <h2 className="card-title">最近记录</h2>
          <div className="search-field">
            <span className="search-icon" aria-hidden="true">
              <Search size={16} />
            </span>
            <input
              className="search-input"
              value={keyword}
              aria-label="搜索测量记录"
              placeholder="搜索备注或标签"
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          {tagOptions.length > 0 && (
            <div className="chip-row chip-row-tight">
              {tagOptions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${activeTags.includes(tag) ? 'chip-active' : ''}`}
                  aria-pressed={activeTags.includes(tag)}
                  onClick={() =>
                    setActiveTags((current) =>
                      current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag],
                    )
                  }
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
          <div className="filter-row">
            <label className="date-field">
              从
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="date-field">
              到
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
            {hasFilters && (
              <button type="button" className="text-button" onClick={clearFilters}>
                清除筛选
              </button>
            )}
          </div>
          <p className="list-meta">共 {rows.length} 条匹配记录</p>
          {rows.length === 0 ? (
            <div className="empty-state empty-state--compact">
              <div className="empty-icon" aria-hidden="true">
                {measurements.length === 0 ? <ChartNoAxesColumn size={22} /> : <SearchX size={22} />}
              </div>
              <p className="empty-title">
                {measurements.length === 0 ? '这个指标还没有记录' : '没有符合筛选条件的记录'}
              </p>
              <p className="empty-hint">
                {measurements.length === 0
                  ? '在上方表单记录第一条，趋势与汇总会自动更新。'
                  : '换个关键词、标签或日期范围试试。'}
              </p>
              {measurements.length > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                  清除筛选
                </button>
              )}
            </div>
          ) : (
            <ul className="record-list">
              {rows.slice(0, 50).map((row) => (
                <li key={row.id} className="record-item">
                  <div>
                    <p className="record-value">{formatReading(activeDef, row)}</p>
                    <p className="record-meta">
                      {formatDateTimeCN(row.measuredAt)}
                      {row.tags.length > 0 ? ` · ${row.tags.map((tag) => `#${tag}`).join(' ')}` : ''}
                    </p>
                    {row.note && <p className="record-note">{row.note}</p>}
                  </div>
                  <div className="record-actions">
                    <button type="button" className="text-button" onClick={() => setEditing(row)}>
                      编辑
                    </button>
                    <button
                      type="button"
                      className="text-button text-danger"
                      onClick={() => void handleDelete(row)}
                    >
                      删除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {manageOpen && <MetricManager defs={defs} onClose={() => setManageOpen(false)} />}
    </div>
  );
}
