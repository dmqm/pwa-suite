import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_FILTER, type VideoFilter } from './db/db';
import { LibraryView } from './components/LibraryView';
import { StatsView } from './components/StatsView';
import { VideoDetail } from './components/VideoDetail';
import { VideoForm } from './components/VideoForm';

type View = 'library' | 'stats';

export function App() {
  const [view, setView] = useState<View>('library');
  const [filter, setFilter] = useState<VideoFilter>(DEFAULT_FILTER);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formVideoId, setFormVideoId] = useState<string | null>(null);

  const total = useLiveQuery(() => db.videos.count(), [], 0);

  const patchFilter = (patch: Partial<VideoFilter>) =>
    setFilter((prev) => ({ ...prev, ...patch }));

  const clearFilters = () => setFilter(DEFAULT_FILTER);

  const hasFilters = Boolean(
    filter.keyword.trim() ||
      filter.type !== 'all' ||
      filter.status !== 'all' ||
      filter.genres.length > 0 ||
      filter.tags.length > 0 ||
      filter.year !== null,
  );

  const openCreate = () => {
    setFormVideoId(null);
    setFormOpen(true);
  };

  const openEdit = (id: string) => {
    setDetailId(null);
    setFormVideoId(id);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setFormVideoId(null);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            🎬
          </span>
          <div>
            <h1 className="app-title">光影簿</h1>
            <p className="app-subtitle">
              已记录 {total} 部 · 数据只存本机
            </p>
          </div>
        </div>
      </header>

      <div className="view-switch segmented" role="tablist" aria-label="视图切换">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'library'}
          className={`segmented-item ${view === 'library' ? 'active' : ''}`}
          onClick={() => setView('library')}
        >
          片库
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'stats'}
          className={`segmented-item ${view === 'stats' ? 'active' : ''}`}
          onClick={() => setView('stats')}
        >
          统计
        </button>
      </div>

      <main className="app-main">
        {view === 'library' ? (
          <LibraryView
            filter={filter}
            onFilterChange={patchFilter}
            onClearFilters={clearFilters}
            hasFilters={hasFilters}
            onOpen={setDetailId}
            onCreate={openCreate}
          />
        ) : (
          <StatsView />
        )}

        <footer className="app-footer">
          记录、短评与海报都只存在这台设备的浏览器里，不联网、不上传。
        </footer>
      </main>

      {detailId && (
        <VideoDetail
          videoId={detailId}
          onClose={() => setDetailId(null)}
          onEdit={openEdit}
          onDeleted={() => setDetailId(null)}
        />
      )}

      {formOpen && (
        <VideoForm videoId={formVideoId} onClose={closeForm} onSaved={closeForm} />
      )}
    </div>
  );
}
