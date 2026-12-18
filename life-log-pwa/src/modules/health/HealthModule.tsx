import { useEffect, useState } from 'react';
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

const TABS: Array<{ id: Tab; icon: string; label: string }> = [
  { id: 'home', icon: '🏠', label: '首页' },
  { id: 'metrics', icon: '🧮', label: '指标' },
  { id: 'trend', icon: '📈', label: '趋势' },
  { id: 'journal', icon: '📝', label: '日志' },
  { id: 'digest', icon: '🗂️', label: '汇总' },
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
          <h2 className="ll-module-title">健康簿</h2>
          <p className="ll-module-sub">
            {formatDateCN(today)} {weekdayCN(today)} · 数据只存本机
          </p>
        </div>
        <button
          type="button"
          className="ll-icon-btn"
          aria-label="打开健康簿设置"
          onClick={() => setSettingsOpen(true)}
        >
          ⚙️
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
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="ll-module-body">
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
      </div>

      {settingsOpen && <SettingsView onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
