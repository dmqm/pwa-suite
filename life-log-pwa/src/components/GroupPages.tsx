import { lazy, Suspense } from 'react';
import { HeartPulse, ListChecks, NotebookPen, Package, Clapperboard } from 'lucide-react';
import type { CollectionModuleId, DailyModuleId } from '../lib/route';

const HabitModule = lazy(() =>
  import('../modules/habit/HabitModule').then((module) => ({ default: module.HabitModule })),
);

const DiaryModule = lazy(() =>
  import('../modules/diary/DiaryModule').then((module) => ({ default: module.DiaryModule })),
);
const HealthModule = lazy(() =>
  import('../modules/health/HealthModule').then((module) => ({ default: module.HealthModule })),
);
const ThingsModule = lazy(() =>
  import('../modules/things/ThingsModule').then((module) => ({ default: module.ThingsModule })),
);
const VideoModule = lazy(() =>
  import('../modules/video/VideoModule').then((module) => ({ default: module.VideoModule })),
);

function ModuleFallback() {
  return (
    <div className="ll-module-loading" role="status">
      <span className="ll-loading-dot" aria-hidden="true" />
      正在打开这一册…
    </div>
  );
}

export function DailyPage({
  module,
  initialCreate,
}: {
  module: DailyModuleId;
  initialCreate: boolean;
}) {
  return (
    <div className="ll-page">
      <header className="ll-page-head">
        <p className="ll-eyebrow">日常</p>
        <h1 className="ll-display-title">把每天发生的，写下来</h1>
        <p className="ll-page-desc">
          日记、健康与打卡都留在本机浏览器里，无需账号，也不会上传到任何服务器。
        </p>
      </header>

      <nav className="ll-switch" aria-label="日常模块">
        <a
          href="#/daily/diary"
          className={module === 'diary' ? 'is-active' : ''}
          aria-current={module === 'diary' ? 'page' : undefined}
        >
          <NotebookPen size={15} aria-hidden="true" />
          日记
        </a>
        <a
          href="#/daily/health"
          className={module === 'health' ? 'is-active' : ''}
          aria-current={module === 'health' ? 'page' : undefined}
        >
          <HeartPulse size={15} aria-hidden="true" />
          健康
        </a>
        <a
          href="#/daily/habit"
          className={module === 'habit' ? 'is-active' : ''}
          aria-current={module === 'habit' ? 'page' : undefined}
        >
          <ListChecks size={15} aria-hidden="true" />
          打卡
        </a>
      </nav>

      <Suspense fallback={<ModuleFallback />}>
        {module === 'diary' ? (
          <DiaryModule initialCreate={initialCreate} />
        ) : module === 'health' ? (
          <HealthModule />
        ) : (
          <HabitModule />
        )}
      </Suspense>
    </div>
  );
}

export function CollectionPage({
  module,
  initialCreate,
}: {
  module: CollectionModuleId;
  initialCreate: boolean;
}) {
  return (
    <div className="ll-page">
      <header className="ll-page-head">
        <p className="ll-eyebrow">收藏</p>
        <h1 className="ll-display-title">拥有的，与看过的</h1>
        <p className="ll-page-desc">
          物品和影音都按自己的节奏整理；之后还会加入读书与心愿单，先从这里开始。
        </p>
      </header>

      <nav className="ll-switch" aria-label="收藏模块">
        <a
          href="#/collection/things"
          className={module === 'things' ? 'is-active' : ''}
          aria-current={module === 'things' ? 'page' : undefined}
        >
          <Package size={15} aria-hidden="true" />
          物品
        </a>
        <a
          href="#/collection/video"
          className={module === 'video' ? 'is-active' : ''}
          aria-current={module === 'video' ? 'page' : undefined}
        >
          <Clapperboard size={15} aria-hidden="true" />
          影音
        </a>
      </nav>

      <Suspense fallback={<ModuleFallback />}>
        {module === 'things' ? (
          <ThingsModule initialCreate={initialCreate} />
        ) : (
          <VideoModule initialCreate={initialCreate} />
        )}
      </Suspense>
    </div>
  );
}
