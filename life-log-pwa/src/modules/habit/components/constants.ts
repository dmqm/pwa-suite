import type { HabitColor, HabitTheme, HabitTimeOfDay } from '../types';

export interface HabitColorOption {
  id: HabitColor;
  label: string;
}

export const HABIT_COLORS: HabitColorOption[] = [
  { id: 'green', label: '绿色' },
  { id: 'orange', label: '橙色' },
  { id: 'purple', label: '紫色' },
  { id: 'blue', label: '蓝色' },
  { id: 'pink', label: '粉色' },
  { id: 'lime', label: '青柠' },
];

export interface HabitIconOption {
  id: string;
  label: string;
}

export const HABIT_ICON_OPTIONS: HabitIconOption[] = [
  { id: 'droplet', label: '水滴' },
  { id: 'book', label: '书本' },
  { id: 'brain', label: '大脑' },
  { id: 'dumbbell', label: '哑铃' },
  { id: 'coffee', label: '咖啡' },
  { id: 'heart', label: '爱心' },
  { id: 'smile', label: '微笑' },
  { id: 'gift', label: '礼物' },
  { id: 'music', label: '音乐' },
  { id: 'sun', label: '太阳' },
  { id: 'moon', label: '月亮' },
  { id: 'clock', label: '时钟' },
];

export interface TimeOfDayOption {
  id: HabitTimeOfDay;
  label: string;
}

export const TIME_OF_DAY_OPTIONS: TimeOfDayOption[] = [
  { id: 'morning', label: '晨间' },
  { id: 'afternoon', label: '午后' },
  { id: 'evening', label: '晚间' },
  { id: 'all', label: '全天' },
];

export interface TimeOfDayCategory extends TimeOfDayOption {
  categoryLabel: string;
  icon: string;
}

export const TIME_OF_DAY_CATEGORIES: TimeOfDayCategory[] = [
  { id: 'morning', label: '晨间', categoryLabel: '晨间习惯', icon: 'sun' },
  { id: 'afternoon', label: '午后', categoryLabel: '午后习惯', icon: 'coffee' },
  { id: 'evening', label: '晚间', categoryLabel: '晚间习惯', icon: 'moon' },
  { id: 'all', label: '全天', categoryLabel: '全天习惯', icon: 'clock' },
];

export interface WeekdayOption {
  day: number;
  label: string;
}

/** 与旧小日常弹层一致：从周一排到周日（0 表示周日）。 */
export const WEEKDAY_OPTIONS: WeekdayOption[] = [
  { day: 1, label: '一' },
  { day: 2, label: '二' },
  { day: 3, label: '三' },
  { day: 4, label: '四' },
  { day: 5, label: '五' },
  { day: 6, label: '六' },
  { day: 0, label: '日' },
];

export const DEFAULT_FREQUENCY: number[] = [0, 1, 2, 3, 4, 5, 6];

export const DEFAULT_COLOR: HabitColor = 'green';
export const DEFAULT_ICON = 'droplet';
export const DEFAULT_TIME_OF_DAY: HabitTimeOfDay = 'morning';

export interface ThemeOption {
  id: HabitTheme;
  label: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'dark', label: '深色太空' },
  { id: 'light', label: '浅净明亮' },
  { id: 'auto', label: '跟随系统' },
];
