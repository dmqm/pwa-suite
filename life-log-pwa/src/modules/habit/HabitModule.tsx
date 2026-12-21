import { useEffect, useState } from 'react';
import {
  ChartNoAxesColumn,
  ListChecks,
  Plus,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import { habitStore, readHabitStorage, useHabitState } from './lib/store';
import { todayString } from './lib/date';
import { getHabitsForDate } from './lib/stats';
import { DashboardView } from './components/DashboardView';
import { StatsView } from './components/StatsView';
import { SettingsView } from './components/SettingsView';
import { HabitModal } from './components/HabitModal';
import './index.css';

type View = 'dashboard' | 'stats' | 'settings';

const VIEW_TABS: Array<{ id: View; label: string; icon: LucideIcon }> = [
  { id: 'dashboard', label: '打卡', icon: ListChecks },
  { id: 'stats', label: '统计', icon: ChartNoAxesColumn },
  { id: 'settings', label: '偏好', icon: SlidersHorizontal },
];

interface ModalState {
  open: boolean;
  habitId: string | null;
}

export function HabitModule() {
  const state = useHabitState();
  const [view, setView] = useState<View>('dashboard');
  const [modal, setModal] = useState<ModalState>({ open: false, habitId: null });
  const [corrupt] = useState(() => readHabitStorage().corrupt);
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    habitStore.init();
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme: 'dark' | 'light' =
    state.theme === 'auto' ? (systemDark ? 'dark' : 'light') : state.theme;

  const today = todayString();
  const todayHabits = getHabitsForDate(state.habits, today);
  const todayDone = todayHabits.filter((habit) => Boolean(habit.history?.[today])).length;

  const openCreate = () => setModal({ open: true, habitId: null });
  const openEdit = (habitId: string) => setModal({ open: true, habitId });
  const closeModal = () => setModal({ open: false, habitId: null });

  const editingHabit = modal.habitId
    ? state.habits.find((habit) => habit.id === modal.habitId) ?? null
    : null;

  return (
    <div className="ll-module-root module-habit" data-theme={resolvedTheme}>
      <div className="habit-app">
        <header className="ll-module-head">
          <div>
            <h2 className="ll-module-title">打卡</h2>
            <p className="ll-module-sub">
              已记录 {state.habits.length} 个习惯 · 今日已打卡 {todayDone}/{todayHabits.length}
            </p>
          </div>
          <button type="button" className="ll-head-action" onClick={openCreate}>
            <Plus size={15} aria-hidden="true" />
            新建习惯
          </button>
        </header>

        <nav className="ll-segment" role="tablist" aria-label="打卡视图">
          {VIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={view === tab.id}
                aria-controls={`habit-panel-${tab.id}`}
                id={`habit-tab-${tab.id}`}
                onClick={() => setView(tab.id)}
              >
                <Icon size={15} aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div
          className="ll-module-body"
          role="tabpanel"
          id={`habit-panel-${view}`}
          aria-labelledby={`habit-tab-${view}`}
        >
          {corrupt && (
            <p className="ll-notice ll-notice--error habit-corrupt-notice" role="alert">
              本地打卡存档无法解析，已按空习惯列表启动；原存档未被覆盖，导入备份即可恢复。
            </p>
          )}
          {view === 'dashboard' && (
            <DashboardView
              habits={state.habits}
              selectedDate={state.selectedDate}
              onCreate={openCreate}
              onEdit={(habit) => openEdit(habit.id)}
            />
          )}
          {view === 'stats' && <StatsView habits={state.habits} />}
          {view === 'settings' && <SettingsView />}
        </div>
      </div>

      {modal.open && (
        <HabitModal
          key={modal.habitId ?? 'new'}
          habit={editingHabit}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
