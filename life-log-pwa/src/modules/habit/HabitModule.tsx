import { useEffect, useState } from 'react';
import { habitStore, useHabitState } from './lib/store';
import { todayString } from './lib/date';
import { getHabitsForDate } from './lib/stats';
import { DashboardView } from './components/DashboardView';
import { StatsView } from './components/StatsView';
import { SettingsView } from './components/SettingsView';
import { HabitModal } from './components/HabitModal';
import './index.css';

type View = 'dashboard' | 'stats' | 'settings';

const VIEW_TABS: Array<{ id: View; label: string }> = [
  { id: 'dashboard', label: '打卡' },
  { id: 'stats', label: '统计' },
  { id: 'settings', label: '偏好' },
];

interface ModalState {
  open: boolean;
  habitId: string | null;
}

export function HabitModule() {
  const state = useHabitState();
  const [view, setView] = useState<View>('dashboard');
  const [modal, setModal] = useState<ModalState>({ open: false, habitId: null });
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
  const todayDone = todayHabits.filter((habit) => Boolean(habit.history[today])).length;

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
            <h2 className="ll-module-title">
              <span className="ll-module-glyph" aria-hidden="true">
                ☘️
              </span>
              小日常
            </h2>
            <p className="ll-module-sub">
              已记录 {state.habits.length} 个习惯 · 今日已打卡 {todayDone}/{todayHabits.length}
            </p>
          </div>
          <button type="button" className="ll-head-action" onClick={openCreate}>
            新建习惯
          </button>
        </header>

        <nav className="ll-segment" role="tablist" aria-label="打卡视图">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              onClick={() => setView(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="ll-module-body">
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
