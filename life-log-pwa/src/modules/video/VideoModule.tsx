import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChartNoAxesColumn, Library, Plus } from 'lucide-react';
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

  // 路由直达：模块已挂载时 initialCreate 变为 true 也要打开新建表单并清除 ?new=1
  useEffect(() => {
    if (!initialCreate) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ?new=1 在已挂载模块上再次进入时需要打开新建表单
    setDetailId(null);
    setFormVideoId(null);
    setFormOpen(true);
    window.history.replaceState(null, '', '#/collection/video');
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
          <h2 className="ll-module-title">影音</h2>
          <p className="ll-module-sub">已记录 {total} 部</p>
        </div>
        <button type="button" className="ll-head-action" onClick={openCreate}>
          <Plus size={16} aria-hidden="true" />
          添加影音
        </button>
      </header>

      <nav className="ll-segment" role="tablist" aria-label="影音视图">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'library'}
          onClick={() => setView('library')}
        >
          <Library size={15} aria-hidden="true" />
          片库
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'stats'}
          onClick={() => setView('stats')}
        >
          <ChartNoAxesColumn size={15} aria-hidden="true" />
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
