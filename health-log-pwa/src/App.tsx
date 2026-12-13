import { useEffect, useState } from 'react';
import { ensureBuiltinMetrics } from './db/db';
import { formatDateCN, todayISO, weekdayCN } from './lib/date';
import { HomeView } from './components/HomeView';
import { MetricsView } from './components/MetricsView';
import { TrendView } from './components/TrendView';
import { JournalView } from './components/JournalView';
import { DigestView } from './components/DigestView';
import { SettingsView } from './components/SettingsView';

type Tab = 'home' | 'metrics' | 'trend' | 'journal' | 'digest';

const TABS: Array<{ id: Tab; icon: string; label: string }> = [
  { id: 'home', icon: '🏠', label: '首页' },
  { id: 'metrics', icon: '🧮', label: '指标' },
  { id: 'trend', icon: '📈', label: '趋势' },
  { id: 'journal', icon: '📝', label: '日志' },
  { id: 'digest', icon: '🗂️', label: '汇总' },
];

export function App() {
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
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="app-title">健康簿</h1>
          <p className="app-subtitle">
            {formatDateCN(today)} {weekdayCN(today)} · 数据只存本机
          </p>
        </div>
        <button
          type="button"
          className="btn-icon"
          aria-label="打开设置"
          onClick={() => setSettingsOpen(true)}
        >
          ⚙️
        </button>
      </header>

      <main className="app-main">
        {initError && <p className="notice notice-error">初始化失败：{initError}</p>}
        {!ready ? (
          <p className="loading-hint">正在准备本地数据…</p>
        ) : (
          <>
            {tab === 'home' && <HomeView />}
            {tab === 'metrics' && <MetricsView />}
            {tab === 'trend' && <TrendView />}
            {tab === 'journal' && <JournalView />}
            {tab === 'digest' && <DigestView />}
          </>
        )}
      </main>

      <nav className="tab-bar" aria-label="主导航">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tab-item ${tab === item.id ? 'active' : ''}`}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => setTab(item.id)}
          >
            <span className="tab-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {settingsOpen && <SettingsView onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
