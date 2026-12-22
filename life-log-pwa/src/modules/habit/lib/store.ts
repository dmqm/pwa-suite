/** 打卡模块数据仓库：复用旧小日常的 localStorage 键与字段。 */

import { useSyncExternalStore } from 'react';
import type { Habit, HabitBackup, HabitDraft, HabitSnapshot, HabitState, HabitTheme } from '../types';
import { todayString } from './date';
import { getHabitsForDate, getOverallStreaks } from './stats';

export const HABIT_STORAGE_KEY = 'habit_tracker_data';
const THEME_EXPLICIT_FIELD = 'themeExplicit';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHabitTheme(value: unknown): value is HabitTheme {
  return value === 'dark' || value === 'light' || value === 'auto';
}

function createEmptyState(): HabitState {
  return {
    habits: [],
    selectedDate: todayString(),
    theme: 'auto',
    notifications: false,
  };
}

interface HabitStorageRead {
  state: HabitState;
  exists: boolean;
  corrupt: boolean;
  themeExplicit: boolean;
  themeNeedsMigration: boolean;
}

/**
 * 解析存档主题。旧小日常首次运行会默认写入 theme: 'dark'，没有生活簿的
 * themeExplicit 标记时按旧默认值处理为跟随系统；显式选过主题的 dark 保持不变。
 */
function parseTheme(parsed: Record<string, unknown>): {
  theme: HabitTheme;
  explicit: boolean;
  needsMigration: boolean;
} {
  const rawTheme = isHabitTheme(parsed.theme) ? parsed.theme : null;
  const explicit = parsed[THEME_EXPLICIT_FIELD] === true;
  if (rawTheme === null) return { theme: 'auto', explicit: false, needsMigration: false };
  if (rawTheme === 'dark' && !explicit) {
    return { theme: 'auto', explicit: false, needsMigration: true };
  }
  return { theme: rawTheme, explicit, needsMigration: false };
}

/** 无副作用读取 localStorage 中的打卡存档，不写示例数据。 */
export function readHabitStorage(): HabitStorageRead {
  let raw: string | null;
  try {
    if (typeof localStorage === 'undefined') {
      return {
        state: createEmptyState(),
        exists: false,
        corrupt: false,
        themeExplicit: false,
        themeNeedsMigration: false,
      };
    }
    raw = localStorage.getItem(HABIT_STORAGE_KEY);
  } catch {
    return {
      state: createEmptyState(),
      exists: false,
      corrupt: false,
      themeExplicit: false,
      themeNeedsMigration: false,
    };
  }

  if (raw === null) {
    return {
      state: createEmptyState(),
      exists: false,
      corrupt: false,
      themeExplicit: false,
      themeNeedsMigration: false,
    };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.habits)) {
      return {
        state: createEmptyState(),
        exists: true,
        corrupt: true,
        themeExplicit: false,
        themeNeedsMigration: false,
      };
    }
    const { theme, explicit, needsMigration } = parseTheme(parsed);
    return {
      state: {
        habits: parsed.habits as Habit[],
        selectedDate: todayString(),
        theme,
        notifications: parsed.notifications === true,
      },
      exists: true,
      corrupt: false,
      themeExplicit: explicit,
      themeNeedsMigration: needsMigration,
    };
  } catch {
    return {
      state: createEmptyState(),
      exists: true,
      corrupt: true,
      themeExplicit: false,
      themeNeedsMigration: false,
    };
  }
}

/** 无副作用读取当前存档并计算今天摘要（今天页使用，不触发示例写入）。 */
export function getHabitSnapshot(now: Date = new Date()): HabitSnapshot {
  const { state } = readHabitStorage();
  const today = todayString(now);
  const habits = state.habits;

  const todayHabits = getHabitsForDate(habits, today);
  const todayTotal = todayHabits.length;
  const todayChecked = todayHabits.filter((habit) => Boolean(habit.history && habit.history[today])).length;
  const rate = todayTotal === 0 ? 0 : Math.round((todayChecked / todayTotal) * 100);
  const totalChecks = getOverallStreaks(habits, today).totalChecks;

  let latestCheckedHabit: { habit: Habit; date: string } | undefined;
  let latestCreatedHabit: Habit | undefined;

  for (const habit of habits) {
    if (habit.history) {
      for (const date of Object.keys(habit.history)) {
        if (!habit.history[date]) continue;
        // 取最大日期；同日不替换，保留遍历顺序中的首个习惯。
        if (!latestCheckedHabit || date > latestCheckedHabit.date) {
          latestCheckedHabit = { habit, date };
        }
      }
    }
    const createdAt = typeof habit.createdAt === 'string' ? habit.createdAt : '';
    if (!latestCreatedHabit || createdAt > latestCreatedHabit.createdAt) {
      latestCreatedHabit = habit;
    }
  }

  const snapshot: HabitSnapshot = {
    total: habits.length,
    todayTotal,
    todayChecked,
    rate,
    totalChecks,
  };
  if (latestCheckedHabit) snapshot.latestCheckedHabit = latestCheckedHabit;
  if (latestCreatedHabit) snapshot.latestCreatedHabit = latestCreatedHabit;
  return snapshot;
}

const initialStorage = readHabitStorage();
let currentState: HabitState = initialStorage.state;
let themeExplicit = initialStorage.themeExplicit;
let revision = 0;
let initialized = false;

type HabitListener = (state: HabitState) => void;
const listeners = new Set<HabitListener>();

function notify(): void {
  revision += 1;
  for (const listener of Array.from(listeners)) {
    listener(currentState);
  }
}

function persist(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const payload: Record<string, unknown> = {
      habits: currentState.habits,
      theme: currentState.theme,
      notifications: currentState.notifications,
    };
    if (themeExplicit) payload[THEME_EXPLICIT_FIELD] = true;
    localStorage.setItem(HABIT_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.error('持久化保存失败', error);
  }
}

function createDemoState(): HabitState {
  const today = todayString();
  return {
    habits: [
      {
        id: 'demo-1',
        name: '清晨一杯水',
        quote: '唤醒新一天的元气',
        timeOfDay: 'morning',
        color: 'blue',
        icon: 'droplet',
        frequency: [0, 1, 2, 3, 4, 5, 6],
        createdAt: new Date().toISOString(),
        history: { [today]: true },
      },
      {
        id: 'demo-2',
        name: '阅读一本书',
        quote: '书中自有黄金屋',
        timeOfDay: 'afternoon',
        color: 'purple',
        icon: 'book',
        frequency: [0, 1, 2, 3, 4, 5, 6],
        createdAt: new Date().toISOString(),
        history: {},
      },
      {
        id: 'demo-3',
        name: '睡前冥想',
        quote: '平息思绪，深度睡眠',
        timeOfDay: 'evening',
        color: 'orange',
        icon: 'brain',
        frequency: [0, 1, 2, 3, 4, 5, 6],
        createdAt: new Date().toISOString(),
        history: {},
      },
    ],
    selectedDate: today,
    theme: 'auto',
    notifications: false,
  };
}

let listeningWindow: unknown = null;

function ensureStorageListener(): void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  if (listeningWindow === window) return;
  listeningWindow = window;
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key !== HABIT_STORAGE_KEY) return;
    const stored = readHabitStorage();
    currentState = { ...stored.state, selectedDate: currentState.selectedDate };
    themeExplicit = stored.themeExplicit;
    notify();
  });
}

function initStore(): void {
  ensureStorageListener();
  if (initialized) return;
  initialized = true;

  const stored = readHabitStorage();
  if (stored.exists) {
    // 已有存档（含损坏存档）：保留原习惯与打卡历史；仅把旧小日常默认 dark 迁移为 auto。
    currentState = { ...stored.state, selectedDate: todayString() };
    themeExplicit = stored.themeExplicit;
    if (stored.themeNeedsMigration) persist();
  } else {
    currentState = createDemoState();
    themeExplicit = false;
    persist();
  }
  notify();
}

function setSelectedDate(dateString: string): void {
  currentState = { ...currentState, selectedDate: dateString };
  notify();
}

function randomSuffix(length: number): string {
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    suffix += Math.floor(Math.random() * 36).toString(36);
  }
  return suffix;
}

function addHabit(draft: HabitDraft): Habit {
  const newHabit: Habit = {
    id: `habit_${Date.now()}_${randomSuffix(5)}`,
    name: draft.name,
    quote: draft.quote,
    timeOfDay: draft.timeOfDay,
    color: draft.color,
    icon: draft.icon,
    frequency: [...draft.frequency],
    createdAt: new Date().toISOString(),
    history: {},
  };
  currentState = { ...currentState, habits: [...currentState.habits, newHabit] };
  persist();
  notify();
  return newHabit;
}

function updateHabit(id: string, patch: Partial<HabitDraft>): void {
  const index = currentState.habits.findIndex((habit) => habit.id === id);
  if (index === -1) return;

  const existing = currentState.habits[index];
  const updated: Habit = {
    ...existing,
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.quote !== undefined ? { quote: patch.quote } : {}),
    ...(patch.timeOfDay !== undefined ? { timeOfDay: patch.timeOfDay } : {}),
    ...(patch.color !== undefined ? { color: patch.color } : {}),
    ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
    frequency: patch.frequency !== undefined ? [...patch.frequency] : existing.frequency,
    id: existing.id,
    createdAt: existing.createdAt,
    history: existing.history,
  };

  const habits = currentState.habits.slice();
  habits[index] = updated;
  currentState = { ...currentState, habits };
  persist();
  notify();
}

function deleteHabit(id: string): void {
  currentState = { ...currentState, habits: currentState.habits.filter((habit) => habit.id !== id) };
  persist();
  notify();
}

function toggleCheck(habitId: string, dateString: string): boolean {
  const habit = currentState.habits.find((item) => item.id === habitId);
  if (!habit) return false;

  const nextHistory: Record<string, boolean> = { ...(habit.history ?? {}) };
  if (nextHistory[dateString]) {
    delete nextHistory[dateString];
  } else {
    nextHistory[dateString] = true;
  }

  const updated: Habit = { ...habit, history: nextHistory };
  currentState = {
    ...currentState,
    habits: currentState.habits.map((item) => (item.id === habitId ? updated : item)),
  };
  persist();
  notify();
  return Boolean(nextHistory[dateString]);
}

function setTheme(theme: HabitTheme): void {
  themeExplicit = true;
  currentState = { ...currentState, theme };
  persist();
  notify();
}

function setNotifications(enabled: boolean): void {
  currentState = { ...currentState, notifications: enabled };
  persist();
  notify();
}

function exportData(): string {
  return JSON.stringify(
    {
      habits: currentState.habits,
      theme: currentState.theme,
      notifications: currentState.notifications,
      version: '1.0',
    },
    null,
    2,
  );
}

function importData(jsonString: string): boolean {
  try {
    const parsed: unknown = JSON.parse(jsonString);
    if (!isRecord(parsed) || !Array.isArray(parsed.habits)) return false;

    if (isHabitTheme(parsed.theme)) {
      currentState = { ...currentState, theme: parsed.theme };
      themeExplicit = true;
    }
    currentState = {
      ...currentState,
      habits: parsed.habits as Habit[],
      notifications:
        parsed.notifications !== undefined ? (parsed.notifications as boolean) : currentState.notifications,
    };
    persist();
    notify();
    return true;
  } catch (error) {
    console.error('数据导入失败', error);
    return false;
  }
}

function replaceFromBackup(backup: HabitBackup): void {
  if (backup.theme !== undefined) themeExplicit = true;
  currentState = {
    ...currentState,
    habits: [...backup.habits],
    theme: backup.theme !== undefined ? backup.theme : currentState.theme,
    notifications: backup.notifications !== undefined ? backup.notifications : currentState.notifications,
  };
  persist();
  notify();
}

export const habitStore = {
  /** 幂等初始化：无存档时写入 3 条示例习惯，损坏存档不覆盖。 */
  init: initStore,
  getState(): HabitState {
    return currentState;
  },
  subscribe(listener: HabitListener): () => void {
    ensureStorageListener();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  setSelectedDate,
  addHabit,
  updateHabit,
  deleteHabit,
  toggleCheck,
  setTheme,
  setNotifications,
  exportData,
  importData,
  replaceFromBackup,
};

// 跨标签同步：其他标签页写入同一键时重读存档并通知订阅者。
ensureStorageListener();

const subscribeChange = (onStoreChange: () => void): (() => void) => habitStore.subscribe(() => onStoreChange());
const getStateSnapshot = (): HabitState => currentState;
const getRevisionSnapshot = (): number => revision;

/** React 订阅当前打卡状态（含跨标签同步）。 */
export function useHabitState(): HabitState {
  return useSyncExternalStore(subscribeChange, getStateSnapshot, getStateSnapshot);
}

/** React 订阅修订号：任何状态变化与跨标签 storage 变化都会递增。 */
export function useHabitRevision(): number {
  return useSyncExternalStore(subscribeChange, getRevisionSnapshot, getRevisionSnapshot);
}
