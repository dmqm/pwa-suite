/** 打卡统计纯函数：与旧小日常 `store.js` 的统计口径保持一致。 */

import type { Habit, HabitStreaks, HeatmapDay, HeatmapLevel, OverallStreaks } from '../types';
import { getDiffDays, todayString } from './date';

const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

/** 把 YYYY-MM-DD 平移若干天，返回同样格式的日期字符串（按 UTC 日历计算）。 */
function shiftDate(dateString: string, deltaDays: number): string {
  const match = DATE_PREFIX.exec(dateString);
  if (match) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays));
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const date = new Date(dateString);
  date.setDate(date.getDate() + deltaDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 日期字符串对应的本地星期几（0 为周日）。 */
function weekdayOf(dateString: string): number {
  const match = DATE_PREFIX.exec(dateString);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getDay();
  }
  return new Date(dateString).getDay();
}

/** 把创建时间转换为本地日期 YYYY-MM-DD，避免负 UTC 偏移时区被 GMT 日期提前过滤。 */
function toLocalDateString(value: string): string {
  if (!value) return '';
  const dateOnly = DATE_PREFIX.exec(value);
  if (dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return dateOnly ? `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}` : '';
}

/** 指定日期应打卡的习惯列表（按创建日期与星期频率过滤）。 */
export function getHabitsForDate(habits: Habit[], dateString: string): Habit[] {
  const dayOfWeek = weekdayOf(dateString);
  return habits.filter((habit) => {
    const createdAt = typeof habit.createdAt === 'string' ? habit.createdAt : '';
    const createdDateStr = toLocalDateString(createdAt);
    if (createdDateStr && createdDateStr > dateString) return false;

    if (!Array.isArray(habit.frequency) || habit.frequency.length === 0) return true;
    return habit.frequency.includes(dayOfWeek);
  });
}

/** 指定日期所有应打卡习惯的完成率（0-100 整数）。 */
export function getCompletionRateForDate(habits: Habit[], dateString: string): number {
  const habitsForDay = getHabitsForDate(habits, dateString);
  if (habitsForDay.length === 0) return 0;

  const completedCount = habitsForDay.filter((habit) => Boolean(habit.history && habit.history[dateString])).length;
  return Math.round((completedCount / habitsForDay.length) * 100);
}

/** 按升序去重日期计算连续打卡天数。 */
function calculateStreaks(dates: string[], today: string): HabitStreaks {
  const sorted = Array.from(new Set(dates)).sort();
  if (sorted.length === 0) return { currentStreak: 0, longestStreak: 0 };

  let longest = 0;
  let tempStreak = 0;
  let lastDate: string | null = null;

  for (const date of sorted) {
    if (lastDate === null) {
      tempStreak = 1;
    } else {
      const diffDays = getDiffDays(lastDate, date);
      if (diffDays === 1) {
        tempStreak += 1;
      } else if (diffDays > 1) {
        if (tempStreak > longest) longest = tempStreak;
        tempStreak = 1;
      }
    }
    lastDate = date;
  }

  if (tempStreak > longest) longest = tempStreak;

  const lastCheckedDate = sorted[sorted.length - 1];
  const yesterday = shiftDate(today, -1);
  const currentStreak = lastCheckedDate === today || lastCheckedDate === yesterday ? tempStreak : 0;

  return { currentStreak, longestStreak: longest };
}

/** 某一习惯的当前连续与历史最长连续打卡天数。 */
export function getHabitStreaks(habit: Habit, today: string = todayString()): HabitStreaks {
  if (!habit.history) return { currentStreak: 0, longestStreak: 0 };
  const checkedDates = Object.keys(habit.history).filter((date) => Boolean(habit.history[date]));
  if (checkedDates.length === 0) return { currentStreak: 0, longestStreak: 0 };
  return calculateStreaks(checkedDates, today);
}

/** 所有习惯合并去重后的整体连续打卡与累计打卡天数。 */
export function getOverallStreaks(habits: Habit[], today: string = todayString()): OverallStreaks {
  const allCheckedDates = new Set<string>();
  for (const habit of habits) {
    if (!habit.history) continue;
    for (const date of Object.keys(habit.history)) {
      if (habit.history[date]) allCheckedDates.add(date);
    }
  }

  const streaks = calculateStreaks(Array.from(allCheckedDates), today);
  return {
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.longestStreak,
    totalChecks: allCheckedDates.size,
  };
}

/**
 * 生成热力图数据：从 daysLimit-1 天前到今天，按日期升序。
 * habitId 为空/null 时统计全部习惯。
 */
export function getHeatmapData(
  habits: Habit[],
  habitId: string | null = null,
  daysLimit: number = 90,
  today: string = todayString(),
): HeatmapDay[] {
  const data: HeatmapDay[] = [];
  const targetHabit = habitId ? habits.find((habit) => habit.id === habitId) : undefined;

  for (let i = daysLimit - 1; i >= 0; i -= 1) {
    const dateStr = shiftDate(today, -i);
    const dayOfWeek = weekdayOf(dateStr);

    if (habitId) {
      const completed = Boolean(targetHabit && targetHabit.history && targetHabit.history[dateStr]);
      data.push({
        date: dateStr,
        completedCount: completed ? 1 : 0,
        totalHabits: 1,
        rate: completed ? 100 : 0,
        level: completed ? 4 : 0,
        dayOfWeek,
      });
    } else {
      const rate = getCompletionRateForDate(habits, dateStr);
      const totalHabits = getHabitsForDate(habits, dateStr).length;
      let completedCount = 0;
      for (const habit of habits) {
        if (habit.history && habit.history[dateStr]) completedCount += 1;
      }

      let level: HeatmapLevel = 0;
      if (completedCount > 0) {
        if (rate <= 25) level = 1;
        else if (rate <= 50) level = 2;
        else if (rate <= 75) level = 3;
        else level = 4;
      }

      data.push({
        date: dateStr,
        completedCount,
        totalHabits,
        rate,
        level,
        dayOfWeek,
      });
    }
  }

  return data;
}
