import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_FILTER, type VideoFilter } from './db/db';
import { LibraryView } from './components/LibraryView';
import { StatsView } from './components/StatsView';
import { VideoDetail } from './components/VideoDetail';
import { VideoForm } from './components/VideoForm';
import './index.css';

type View = 'library' | 'stats';

interface VideoModuleProps {
  initialCreate?: boolean;
}

export function VideoModule({ initialCreate = false }: VideoModuleProps) {
  const [view, setView] = useState<View>('library');
  const [filter, setFilter] = useState<VideoFilter>(DEFAULT_FILTER);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(initialCreate);
  const [formVideoId, setFormVideoId] = useState<string | null>(null);

  const total = useLiveQuery(() => db.videos.count(), [], 0);

  useEffect(() => {
    if (initialCreate) window.history.replaceState(null, '', '#/collection/video');
  }, [initialCreate]);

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
    <div className="ll-module-root module-video">
      <header className="ll-module-head">
        <div>
          <h2 className="ll-module-title">
            <span className="ll-module-glyph" aria-hidden="true">
              🎬
            </span>
            光影簿
          </h2>
          <p className="ll-module-sub">已记录 {total} 部 · 数据只存本机</p>
        </div>
      </header>

      <nav className="ll-segment" role="tablist" aria-label="影视视图">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'library'}
          onClick={() => setView('library')}
        >
          片库
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'stats'}
          onClick={() => setView('stats')}
        >
          统计
        </button>
      </nav>

      <div className="ll-module-body">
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
      </div>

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
