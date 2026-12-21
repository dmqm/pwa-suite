import { CalendarDays } from 'lucide-react';
import type { Habit } from '../types';
import { habitStore } from '../lib/store';
import { formatDate, getWeekDays, todayString, WEEK_DAYS_SHORT } from '../lib/date';
import { getHabitStreaks, getHabitsForDate } from '../lib/stats';
import { TIME_OF_DAY_CATEGORIES } from './constants';
import { HabitCard } from './HabitCard';
import { HabitIcon } from './icons';

interface DashboardViewProps {
  habits: Habit[];
  selectedDate: string;
  onCreate: () => void;
  onEdit: (habit: Habit) => void;
}

function getGreeting(hour: number): string {
  if (hour < 9) return '晨安，美好一天开始';
  if (hour < 12) return '上午好，保持专注';
  if (hour < 18) return '下午好，继续坚持';
  return '晚安，回味充实的一天';
}

/** 打卡视图：紧凑日期行、周日期条、按晨间/午后/晚间/全天分组的习惯卡。 */
export function DashboardView({ habits, selectedDate, onCreate, onEdit }: DashboardViewProps) {
  const todayStr = todayString();
  const isToday = selectedDate === todayStr;
  const greeting = getGreeting(new Date().getHours());
  const [, monthPart = '', dayPart = ''] = selectedDate.split('-');
  const dateLabel =
    monthPart && dayPart ? `${Number(monthPart)}月${Number(dayPart)}日` : selectedDate;

  const weekDays = getWeekDays(selectedDate);
  const habitsForSelectedDate = getHabitsForDate(habits, selectedDate);

  return (
    <section className="habit-dashboard" aria-label="打卡">
      <div className="habit-dash-head">
        <p className="habit-dash-sub">{isToday ? greeting : `${dateLabel} 的记录`}</p>
        <div className="habit-dash-meta">
          {!isToday && (
            <button
              type="button"
              className="habit-today-btn"
              onClick={() => habitStore.setSelectedDate(todayStr)}
            >
              回到今天
            </button>
          )}
          <span className="habit-dash-date">{dateLabel}</span>
        </div>
      </div>

      <div className="week-strip" role="group" aria-label="选择日期">
        {weekDays.map((day) => {
          const dateStr = formatDate(day);
          const dayName = WEEK_DAYS_SHORT[day.getDay()] ?? '';
          const habitsForDay = getHabitsForDate(habits, dateStr);
          const completed =
            habitsForDay.length > 0 &&
            habitsForDay.every((habit) => Boolean(habit.history?.[dateStr]));
          const dayClass = [
            'day-card',
            dateStr === selectedDate ? 'active' : '',
            dateStr === todayStr ? 'today' : '',
            completed ? 'completed' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={dateStr}
              type="button"
              className={dayClass}
              aria-label={`${day.getMonth() + 1}月${day.getDate()}日 ${dayName}`}
              aria-pressed={dateStr === selectedDate}
              onClick={() => habitStore.setSelectedDate(dateStr)}
            >
              <span className="day-name">{dayName}</span>
              <span className="day-number">{day.getDate()}</span>
              <span className="day-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {habitsForSelectedDate.length === 0 ? (
        <div className="glass-card habit-empty">
          <div className="habit-empty-emoji" aria-hidden="true">
            <CalendarDays size={30} />
          </div>
          <p className="habit-empty-title">
            {isToday ? '今天没有安排任何习惯' : `${dateLabel} 没有安排任何习惯`}
          </p>
          <p className="habit-empty-hint">
            {isToday
              ? '点击「新建习惯」，从今天慢慢积累。'
              : '切回今天，或新建一个从今天开始打卡的习惯。'}
          </p>
          <div className="habit-empty-actions">
            {!isToday && (
              <button
                type="button"
                className="btn-secondary habit-empty-btn habit-empty-btn--ghost"
                onClick={() => habitStore.setSelectedDate(todayStr)}
              >
                回到今天
              </button>
            )}
            <button type="button" className="btn-secondary habit-empty-btn" onClick={onCreate}>
              新建习惯
            </button>
          </div>
        </div>
      ) : (
        TIME_OF_DAY_CATEGORIES.map((category) => {
          const filtered = habitsForSelectedDate.filter(
            (habit) => habit.timeOfDay === category.id,
          );
          if (filtered.length === 0) return null;
          return (
            <div key={category.id} className="habit-group">
              <div className="habit-group-title">
                <HabitIcon name={category.icon} />
                <span>{category.categoryLabel}</span>
              </div>
              <div className="habit-list">
                {filtered.map((habit) => {
                  const checked = Boolean(habit.history?.[selectedDate]);
                  const streakDays = getHabitStreaks(habit).currentStreak;
                  return (
                    <HabitCard
                      key={habit.id}
                      habit={habit}
                      checked={checked}
                      streakDays={streakDays}
                      onToggle={() => {
                        habitStore.toggleCheck(habit.id, selectedDate);
                      }}
                      onEdit={() => onEdit(habit)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}
