import { useEffect, useState } from 'react';
import {
  CalendarDays,
  List,
  PenLine,
  Settings as SettingsIcon,
  type LucideIcon,
} from 'lucide-react';
import { DiaryList } from './components/DiaryList';
import { CalendarView } from './components/CalendarView';
import { SettingsPanel } from './components/SettingsPanel';
import { DiaryForm } from './components/DiaryForm';
import { EntryDetail } from './components/EntryDetail';
import { startReminderWatcher } from './lib/reminder';
import { formatDateCN, todayISO, weekdayCN } from './lib/date';
import './index.css';

type Tab = 'list' | 'calendar' | 'settings';

interface FormState {
  open: boolean;
  entryId: string | null;
  date?: string;
}

interface DiaryModuleProps {
  initialCreate?: boolean;
}

const TABS: Array<{ id: Tab; label: string; icon: LucideIcon }> = [
  { id: 'list', label: '日记', icon: List },
  { id: 'calendar', label: '日历', icon: CalendarDays },
  { id: 'settings', label: '设置', icon: SettingsIcon },
];

export function DiaryModule({ initialCreate = false }: DiaryModuleProps) {
  const [tab, setTab] = useState<Tab>('list');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(() => ({
    open: initialCreate,
    entryId: null,
  }));

  useEffect(() => startReminderWatcher(), []);

  useEffect(() => {
    if (!initialCreate) return;
    // 路由直达：模块已挂载时 initialCreate 变为 true，需要打开新建表单并清理 URL
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 由路由 prop 触发的一次性表单开关
    setTab('list');
    setForm({ open: true, entryId: null });
    window.history.replaceState(null, '', '#/daily/diary');
  }, [initialCreate]);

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
    <div className="ll-module-root module-diary">
      <header className="ll-module-head">
        <div>
          <h2 className="ll-module-title">日记</h2>
          <p className="ll-module-sub">
            {formatDateCN(today)} {weekdayCN(today)}
          </p>
        </div>
        <button type="button" className="ll-head-action" onClick={() => openCreate()}>
          <PenLine size={16} aria-hidden="true" />
          写日记
        </button>
      </header>

      <nav className="ll-segment" role="tablist" aria-label="日记视图">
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
      </div>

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
