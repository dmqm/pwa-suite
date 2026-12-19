/**
 * 打卡模块（原小日常）数据类型定义。
 * 字段与旧应用 `habit-tracker-pwa` 的 localStorage 存档保持一致。
 */

export type HabitColor = 'green' | 'orange' | 'purple' | 'blue' | 'pink' | 'lime';
export type HabitTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'all';
export type HabitTheme = 'dark' | 'light' | 'auto';

export interface Habit {
  id: string;
  name: string;
  quote: string;
  timeOfDay: HabitTimeOfDay;
  color: HabitColor;
  icon: string;
  frequency: number[];
  createdAt: string;
  history: Record<string, boolean>;
}

export interface HabitState {
  habits: Habit[];
  selectedDate: string;
  theme: HabitTheme;
  notifications: boolean;
}

export interface HabitDraft {
  name: string;
  quote: string;
  timeOfDay: HabitTimeOfDay;
  color: HabitColor;
  icon: string;
  frequency: number[];
}

export interface HabitStreaks {
  currentStreak: number;
  longestStreak: number;
}

export interface OverallStreaks extends HabitStreaks {
  totalChecks: number;
}

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapDay {
  date: string;
  completedCount: number;
  totalHabits: number;
  rate: number;
  level: HeatmapLevel;
  dayOfWeek: number;
}

export interface HabitBackup {
  habits: Habit[];
  theme?: HabitTheme;
  notifications?: boolean;
  version?: string;
}

export interface HabitEncryptedEnvelope {
  encrypted: true;
  localOnly: true;
  cipher: string;
  version: number;
  data: string;
}

export interface HabitLatestCheck {
  habit: Habit;
  date: string;
}

export interface HabitSnapshot {
  /** 习惯总数 */
  total: number;
  /** 今天应打卡习惯数 */
  todayTotal: number;
  /** 今天已打卡数（应打卡习惯中 history[today] 为真） */
  todayChecked: number;
  /** 今天完成率 0-100 */
  rate: number;
  /** 所有习惯打卡日期去重后的累计天数 */
  totalChecks: number;
  /** 所有习惯中最近一条打卡（取最大日期；同日取首个） */
  latestCheckedHabit?: HabitLatestCheck;
  /** 最近创建的习惯（createdAt 最大） */
  latestCreatedHabit?: Habit;
}
