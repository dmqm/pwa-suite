import { useEffect, useState } from 'react';
import { DiaryList } from './components/DiaryList';
import { CalendarView } from './components/CalendarView';
import { SettingsPanel } from './components/SettingsPanel';
import { DiaryForm } from './components/DiaryForm';
import { EntryDetail } from './components/EntryDetail';
import { startReminderWatcher } from './lib/reminder';
import { formatDateCN, todayISO, weekdayCN } from './lib/date';

type Tab = 'list' | 'calendar' | 'settings';

interface FormState {
  open: boolean;
  entryId: string | null;
  date?: string;
}

export function App() {
  const [tab, setTab] = useState<Tab>('list');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ open: false, entryId: null });

  useEffect(() => startReminderWatcher(), []);

  const openCreate = (date?: string) => {
    setForm({ open: true, entryId: null, date: date ?? selectedDate ?? undefined });
  };

  const openEdit = (id: string) => {
    setDetailId(null);
    setForm({ open: true, entryId: id });
  };

  const closeForm = () => setForm({ open: false, entryId: null });

  const today = todayISO();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="app-title">一页日记</h1>
          <p className="app-subtitle">
            {formatDateCN(today)} {weekdayCN(today)} · 数据只存本机
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-new" onClick={() => openCreate()}>
          写日记
        </button>
      </header>

      <main className="app-main">
        {tab === 'list' && (
          <DiaryList
            selectedDate={selectedDate}
            onClearSelectedDate={() => setSelectedDate(null)}
            onCreate={() => openCreate()}
            onOpen={setDetailId}
          />
        )}
        {tab === 'calendar' && (
          <CalendarView
            onSelectDate={(date) => {
              setSelectedDate(date);
              setTab('list');
            }}
          />
        )}
        {tab === 'settings' && <SettingsPanel />}
      </main>

      <nav className="tab-bar" aria-label="主导航">
        <button
          type="button"
          className={`tab-item ${tab === 'list' ? 'active' : ''}`}
          onClick={() => setTab('list')}
        >
          <span className="tab-icon" aria-hidden="true">📖</span>
          <span>日记</span>
        </button>
        <button
          type="button"
          className={`tab-item ${tab === 'calendar' ? 'active' : ''}`}
          onClick={() => setTab('calendar')}
        >
          <span className="tab-icon" aria-hidden="true">🗓️</span>
          <span>日历</span>
        </button>
        <button
          type="button"
          className={`tab-item ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          <span className="tab-icon" aria-hidden="true">⚙️</span>
          <span>设置</span>
        </button>
      </nav>

      {detailId && (
        <EntryDetail
          entryId={detailId}
          onClose={() => setDetailId(null)}
          onEdit={openEdit}
          onDeleted={() => setDetailId(null)}
        />
      )}

      {form.open && (
        <DiaryForm
          entryId={form.entryId}
          defaultDate={form.date}
          onClose={closeForm}
          onSaved={closeForm}
        />
      )}
    </div>
  );
}
