import { useEffect, useState } from 'react';
import {
  FolderOpen,
  Gauge,
  House,
  NotebookPen,
  Settings,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { ensureBuiltinMetrics } from './db/db';
import { formatDateCN, todayISO, weekdayCN } from './lib/date';
import { HomeView } from './components/HomeView';
import { MetricsView } from './components/MetricsView';
import { TrendView } from './components/TrendView';
import { JournalView } from './components/JournalView';
import { DigestView } from './components/DigestView';
import { SettingsView } from './components/SettingsView';
import './index.css';

type Tab = 'home' | 'metrics' | 'trend' | 'journal' | 'digest';

const TABS: Array<{ id: Tab; icon: LucideIcon; label: string }> = [
  { id: 'home', icon: House, label: '首页' },
  { id: 'metrics', icon: Gauge, label: '指标' },
  { id: 'trend', icon: TrendingUp, label: '趋势' },
  { id: 'journal', icon: NotebookPen, label: '日志' },
  { id: 'digest', icon: FolderOpen, label: '汇总' },
];

export function HealthModule() {
  const [tab, setTab] = useState<Tab>('home');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    ensureBuiltinMetrics()
      .catch((error: unknown) => {
        if (alive) setInitError(error instanceof Error ? error.message : '本地数据库初始化失败');
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const today = todayISO();

  return (
    <div className="ll-module-root module-health">
      <header className="ll-module-head">
        <div>
          <h2 className="ll-module-title">健康</h2>
          <p className="ll-module-sub">
            {formatDateCN(today)} {weekdayCN(today)}
          </p>
        </div>
        <button
          type="button"
          className="ll-icon-btn"
          aria-label="打开健康设置"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings size={19} aria-hidden="true" />
        </button>
      </header>

      <nav className="ll-segment" role="tablist" aria-label="健康视图">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            <item.icon size={15} aria-hidden="true" />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="ll-module-body">
        {initError && (
          <p className="notice notice-error" role="alert">初始化失败：{initError}</p>
        )}
        {!ready ? (
          <div className="ll-module-loading" role="status">
            <span className="ll-loading-dot" aria-hidden="true" />
            正在准备本地数据…
          </div>
        ) : (
          <>
            {tab === 'home' && <HomeView />}
            {tab === 'metrics' && <MetricsView />}
            {tab === 'trend' && <TrendView />}
            {tab === 'journal' && <JournalView />}
            {tab === 'digest' && <DigestView />}
          </>
        )}
      </div>

      {settingsOpen && <SettingsView onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
