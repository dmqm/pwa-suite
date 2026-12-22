import { useLiveQuery } from 'dexie-react-hooks';
import { Clapperboard, Search } from 'lucide-react';
import {
  db,
  getPosterMap,
  listAllGenres,
  listAllTags,
  listYears,
  queryVideos,
  type VideoFilter,
  type VideoItem,
} from '../db/db';
import { FilterBar } from './FilterBar';
import { VideoCard } from './VideoCard';

interface LibraryViewProps {
  filter: VideoFilter;
  onFilterChange: (patch: Partial<VideoFilter>) => void;
  onClearFilters: () => void;
  hasFilters: boolean;
  onOpen: (id: string) => void;
  onCreate: () => void;
}

export function LibraryView({
  filter,
  onFilterChange,
  onClearFilters,
  hasFilters,
  onOpen,
  onCreate,
}: LibraryViewProps) {
  const { keyword, type, status, genres, tags, year, sort } = filter;

  const totalCount = useLiveQuery(() => db.videos.count(), [], 0);
  const videos = useLiveQuery(
    () => queryVideos({ keyword, type, status, genres, tags, year, sort }),
    [keyword, type, status, genres, tags, year, sort],
    [] as VideoItem[],
  );
  const posterMap = useLiveQuery(getPosterMap, [], new Map<string, Blob>());
  const tagOptions = useLiveQuery(listAllTags, [], [] as string[]);
  const genreOptions = useLiveQuery(listAllGenres, [], [] as string[]);
  const yearOptions = useLiveQuery(listYears, [], [] as number[]);

  // 完全没有记录且没有筛选时，隐藏搜索与筛选栏，只展示空状态
  const showEmptyLibrary = totalCount === 0 && !hasFilters;

  return (
    <section className="library-view">
      {!showEmptyLibrary && (
        <>
          <div className="search-field">
            <span className="search-icon" aria-hidden="true">
              <Search size={18} />
            </span>
            <input
              className="search-input"
              type="search"
              aria-label="搜索影视"
              placeholder="搜索片名、短评或标签"
              value={keyword}
              onChange={(event) => onFilterChange({ keyword: event.target.value })}
            />
          </div>

          <FilterBar
            filter={filter}
            onChange={onFilterChange}
            genreOptions={genreOptions}
            tagOptions={tagOptions}
            yearOptions={yearOptions}
            hasFilters={hasFilters}
            onClear={onClearFilters}
          />

          <div className="list-meta">
            <span>
              {hasFilters ? `筛选出 ${videos.length} 部` : `共 ${videos.length} 部记录`}
            </span>
          </div>
        </>
      )}

      {videos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">
            <Clapperboard size={28} />
          </div>
          {hasFilters ? (
            <>
              <p className="empty-title">没有符合条件的影视</p>
              <p className="empty-hint">换个关键词，或者放宽类型、状态、题材、年份</p>
              <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
                清除筛选
              </button>
            </>
          ) : (
            <>
              <p className="empty-title">片库还是空的</p>
              <p className="empty-hint">记下第一部看过的电影或剧集，它只留在这台设备上</p>
              <button type="button" className="btn btn-primary" onClick={onCreate}>
                添加第一条记录
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="video-list">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              poster={posterMap.get(video.id)}
              onOpen={() => onOpen(video.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
