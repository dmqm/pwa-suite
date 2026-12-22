import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, Search, SearchX } from 'lucide-react';
import { db, listAllTags, queryEntries } from '../db/db';
import { formatClock, formatDateCN, weekdayCN } from '../lib/date';
import { MOODS, WEATHERS, findMark } from '../lib/marks';

interface DiaryListProps {
  selectedDate: string | null;
  onClearSelectedDate: () => void;
  onCreate: () => void;
  onOpen: (id: string) => void;
}

export function DiaryList({ selectedDate, onClearSelectedDate, onCreate, onOpen }: DiaryListProps) {
  const [keyword, setKeyword] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const effectiveFrom = selectedDate ?? dateFrom;
  const effectiveTo = selectedDate ?? dateTo;

  const entries = useLiveQuery(
    () => queryEntries({ keyword, tags, dateFrom: effectiveFrom, dateTo: effectiveTo }),
    [keyword, tags, effectiveFrom, effectiveTo],
    [],
  );
  const allTags = useLiveQuery(listAllTags, [], []);
  const totalCount = useLiveQuery(() => db.entries.count(), [], 0);

  const hasFilters = Boolean(
    keyword.trim() || tags.length > 0 || effectiveFrom || effectiveTo,
  );
  // 没有任何日记且没有筛选时，收起搜索、标签、日期与计数，只留空状态与 CTA
  const hideControls = totalCount === 0 && !hasFilters;

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]));
  };

  const clearFilters = () => {
    setKeyword('');
    setTags([]);
    setDateFrom('');
    setDateTo('');
    onClearSelectedDate();
  };

  return (
    <section className="list-view">
      {!hideControls && (
        <>
          <div className="search-field">
            <span className="search-icon" aria-hidden="true">
              <Search size={16} />
            </span>
            <input
              className="search-input"
              type="search"
              aria-label="搜索日记"
              placeholder="搜索正文或标签"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>

          {allTags.length > 0 && (
            <div className="chip-row">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${tags.includes(tag) ? 'chip-active' : ''}`}
                  aria-pressed={tags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          <div className="filter-row">
            {!selectedDate && (
              <>
                <label className="date-field">
                  <span>从</span>
                  <input
                    type="date"
                    value={effectiveFrom}
                    max={effectiveTo || undefined}
                    onChange={(event) => setDateFrom(event.target.value)}
                  />
                </label>
                <label className="date-field">
                  <span>到</span>
                  <input
                    type="date"
                    value={effectiveTo}
                    min={effectiveFrom || undefined}
                    onChange={(event) => setDateTo(event.target.value)}
                  />
                </label>
              </>
            )}
            {hasFilters && (
              <button type="button" className="text-button" onClick={clearFilters}>
                清除筛选
              </button>
            )}
          </div>

          {selectedDate && (
            <div className="date-banner">
              <span>{formatDateCN(selectedDate)} {weekdayCN(selectedDate)}</span>
              <button type="button" className="text-button" onClick={onClearSelectedDate}>
                查看全部
              </button>
            </div>
          )}

          <div className="list-meta">
            <span>{hasFilters ? `筛选出 ${entries.length} 篇` : `共 ${entries.length} 篇日记`}</span>
          </div>
        </>
      )}

      {entries.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">
            {hasFilters ? <SearchX size={26} /> : <BookOpen size={26} />}
          </div>
          {hasFilters ? (
            <>
              <p className="empty-title">没有找到符合条件的日记</p>
              <p className="empty-hint">换个关键词、标签或日期范围试试</p>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                清除筛选
              </button>
            </>
          ) : (
            <>
              <p className="empty-title">还没有日记</p>
              <p className="empty-hint">写下今天发生的事，它只会保存在这台设备上</p>
              <button type="button" className="btn btn-primary" onClick={onCreate}>
                写第一篇日记
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="entry-list">
          {entries.map((entry) => {
            const mood = findMark(MOODS, entry.mood);
            const weather = findMark(WEATHERS, entry.weather);
            return (
              <button
                key={entry.id}
                type="button"
                className="entry-card"
                onClick={() => onOpen(entry.id)}
              >
                <div className="entry-card-head">
                  <span className="entry-date">
                    {formatDateCN(entry.date)}
                    <em>{weekdayCN(entry.date)}</em>
                  </span>
                  <span className="entry-clock">{formatClock(entry.createdAt)}</span>
                </div>
                {(mood || weather) && (
                  <div className="entry-marks">
                    {mood && (
                      <span className="mark" title={mood.label}>
                        <mood.icon size={13} aria-hidden="true" />
                        {mood.label}
                      </span>
                    )}
                    {weather && (
                      <span className="mark" title={weather.label}>
                        <weather.icon size={13} aria-hidden="true" />
                        {weather.label}
                      </span>
                    )}
                  </div>
                )}
                <p className="entry-preview">{entry.content}</p>
                {entry.tags.length > 0 && (
                  <div className="entry-tags">
                    {entry.tags.map((tag) => (
                      <span key={tag} className="tag">#{tag}</span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
