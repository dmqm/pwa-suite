import {
  SORT_LABELS,
  STATUS_LABELS,
  STATUS_ORDER,
  TYPE_LABELS,
  type SortKey,
  type VideoFilter,
  type VideoStatus,
  type VideoType,
} from '../db/db';
import { genreLabel } from '../lib/genres';

interface FilterBarProps {
  filter: VideoFilter;
  onChange: (patch: Partial<VideoFilter>) => void;
  /** 片库里出现过的题材 key */
  genreOptions: string[];
  /** 片库里出现过的自定义标签 */
  tagOptions: string[];
  /** 片库里出现过的发行年 */
  yearOptions: number[];
  hasFilters: boolean;
  onClear: () => void;
}

const TYPE_TABS: { value: 'all' | VideoType; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'movie', label: TYPE_LABELS.movie },
  { value: 'series', label: TYPE_LABELS.series },
];

const SORT_KEYS: SortKey[] = ['recent', 'rating', 'title'];

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function FilterBar({
  filter,
  onChange,
  genreOptions,
  tagOptions,
  yearOptions,
  hasFilters,
  onClear,
}: FilterBarProps) {
  return (
    <div className="filter-bar">
      <div className="segmented segmented-sm" role="group" aria-label="内容类型">
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={`segmented-item ${filter.type === tab.value ? 'active' : ''}`}
            aria-pressed={filter.type === tab.value}
            onClick={() => onChange({ type: tab.value })}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="chip-row chip-row-scroll" role="group" aria-label="观看状态">
        <button
          type="button"
          className={`chip ${filter.status === 'all' ? 'chip-active' : ''}`}
          onClick={() => onChange({ status: 'all' })}
        >
          全部状态
        </button>
        {STATUS_ORDER.map((status: VideoStatus) => (
          <button
            key={status}
            type="button"
            className={`chip ${filter.status === status ? 'chip-active' : ''}`}
            onClick={() => onChange({ status: filter.status === status ? 'all' : status })}
          >
            {STATUS_LABELS[status]}
          </button>
        ))}
      </div>

      {genreOptions.length > 0 && (
        <div className="chip-row chip-row-scroll" role="group" aria-label="题材">
          {genreOptions.map((key) => (
            <button
              key={key}
              type="button"
              className={`chip ${filter.genres.includes(key) ? 'chip-active' : ''}`}
              onClick={() => onChange({ genres: toggle(filter.genres, key) })}
            >
              {genreLabel(key)}
            </button>
          ))}
        </div>
      )}

      <div className="filter-row">
        <label className="select-field">
          <span>排序</span>
          <select
            value={filter.sort}
            onChange={(event) => onChange({ sort: event.target.value as SortKey })}
          >
            {SORT_KEYS.map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </label>

        <label className="select-field">
          <span>年份</span>
          <select
            value={filter.year === null ? '' : String(filter.year)}
            onChange={(event) =>
              onChange({ year: event.target.value ? Number(event.target.value) : null })
            }
          >
            <option value="">不限</option>
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        {hasFilters && (
          <button type="button" className="text-button" onClick={onClear}>
            清除筛选
          </button>
        )}
      </div>

      {tagOptions.length > 0 && (
        <details className="filter-more">
          <summary>
            按标签筛选
            {filter.tags.length > 0 ? `（已选 ${filter.tags.length} 个）` : ''}
          </summary>
          <div className="chip-row">
            {tagOptions.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip ${filter.tags.includes(tag) ? 'chip-active' : ''}`}
                onClick={() => onChange({ tags: toggle(filter.tags, tag) })}
              >
                #{tag}
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
