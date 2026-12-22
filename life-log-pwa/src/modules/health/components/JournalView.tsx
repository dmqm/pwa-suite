import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { NotebookPen, Plus, Search, SearchX } from 'lucide-react';
import { db, deleteJournal, type Journal } from '../db/db';
import { formatDateTimeCN, timestampToISODate } from '../lib/date';
import { PRESET_JOURNAL_TAGS, statusLabel } from '../lib/tags';
import { JournalForm } from './JournalForm';

/** 日志页：倒序列表、编辑删除、关键词 / 标签 / 日期筛选。 */
export function JournalView() {
  const journals = useLiveQuery(() => db.journals.orderBy('createdAt').reverse().toArray(), [], []);

  const [keyword, setKeyword] = useState('');
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Journal | null>(null);

  const tagOptions = useMemo(() => {
    const set = new Set<string>(PRESET_JOURNAL_TAGS);
    for (const row of journals) for (const tag of row.tags) set.add(tag);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  }, [journals]);

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return journals.filter((row) => {
      if (activeTags.length > 0 && !activeTags.every((tag) => row.tags.includes(tag))) return false;
      const day = timestampToISODate(row.createdAt);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (needle) {
        const haystack = `${row.content}\n${row.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [journals, activeTags, from, to, keyword]);

  const toggleTag = (tag: string) => {
    setActiveTags((current) =>
      current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag],
    );
  };

  const clearFilters = () => {
    setKeyword('');
    setActiveTags([]);
    setFrom('');
    setTo('');
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('删除这条日志？删除后无法恢复。')) return;
    await deleteJournal(id);
  };

  const hasFilters = Boolean(keyword || from || to || activeTags.length > 0);
  // 没有任何日志且没有筛选时收起搜索、标签与日期筛选，只显示空状态与新建入口
  const showFilters = journals.length > 0 || hasFilters;

  return (
    <div className="stack">
      <div className="card-head">
        <h2 className="card-title">健康日志</h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          <Plus size={15} aria-hidden="true" />
          新建日志
        </button>
      </div>

      {showFilters && (
        <section className="section-card">
          <div className="search-field">
            <span className="search-icon" aria-hidden="true">
              <Search size={16} />
            </span>
            <input
              className="search-input"
              value={keyword}
              aria-label="搜索健康日志"
              placeholder="搜索正文或标签"
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <div className="chip-row chip-row-tight">
            {tagOptions.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip ${activeTags.includes(tag) ? 'chip-active' : ''}`}
                aria-pressed={activeTags.includes(tag)}
                onClick={() => toggleTag(tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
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
          <p className="list-meta">
            共 {filtered.length} 条{hasFilters ? `（全部 ${journals.length} 条）` : ''}
          </p>
        </section>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">
            {journals.length === 0 ? <NotebookPen size={26} /> : <SearchX size={26} />}
          </div>
          <p className="empty-title">
            {journals.length === 0 ? '还没有健康日志' : '没有符合条件的日志'}
          </p>
          <p className="empty-hint">
            {journals.length === 0
              ? '在首页快速记录，或点上面的「新建日志」写一条。'
              : '换个关键词、标签或日期范围试试。筛选不会修改任何数据。'}
          </p>
          {journals.length === 0 ? (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              新建日志
            </button>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              清除筛选
            </button>
          )}
        </div>
      ) : (
        <ul className="journal-list">
          {filtered.map((row) => (
            <li key={row.id} className="journal-card">
              <div className="journal-head">
                <span className="journal-time">{formatDateTimeCN(row.createdAt)}</span>
                {row.status && (
                  <span className={`status-pill status-${row.status}`}>{statusLabel(row.status)}</span>
                )}
              </div>
              <p className="journal-content">{row.content}</p>
              {row.tags.length > 0 && (
                <p className="journal-tags">
                  {row.tags.map((tag) => (
                    <span key={tag} className="tag">
                      #{tag}
                    </span>
                  ))}
                </p>
              )}
              <div className="record-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setEditing(row);
                    setFormOpen(true);
                  }}
                >
                  编辑
                </button>
                <button
                  type="button"
                  className="text-button text-danger"
                  onClick={() => void handleDelete(row.id)}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {formOpen && <JournalForm journal={editing} onClose={() => setFormOpen(false)} />}
    </div>
  );
}
