import {
  Angry,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudSun,
  Frown,
  Laugh,
  Meh,
  Moon,
  Smile,
  Sun,
  Wind,
  type LucideIcon,
} from 'lucide-react';

export interface MarkOption {
  value: string;
  label: string;
  /** 仅用于 Markdown 备份的旧标记，界面改用 icon 渲染 */
  emoji: string;
  icon: LucideIcon;
}

/** 心情标记，value 持久化到 entries.mood。 */
export const MOODS: MarkOption[] = [
  { value: 'happy', label: '开心', emoji: '😊', icon: Smile },
  { value: 'calm', label: '平静', emoji: '😌', icon: Meh },
  { value: 'excited', label: '兴奋', emoji: '🤩', icon: Laugh },
  { value: 'tired', label: '疲惫', emoji: '😪', icon: Moon },
  { value: 'sad', label: '难过', emoji: '😢', icon: Frown },
  { value: 'angry', label: '生气', emoji: '😤', icon: Angry },
];

/** 天气标记，value 持久化到 entries.weather。 */
export const WEATHERS: MarkOption[] = [
  { value: 'sunny', label: '晴', emoji: '☀️', icon: Sun },
  { value: 'cloudy', label: '多云', emoji: '⛅', icon: CloudSun },
  { value: 'overcast', label: '阴', emoji: '☁️', icon: Cloud },
  { value: 'rainy', label: '雨', emoji: '🌧️', icon: CloudRain },
  { value: 'snowy', label: '雪', emoji: '❄️', icon: CloudSnow },
  { value: 'windy', label: '风', emoji: '🌬️', icon: Wind },
];

export function findMark(options: MarkOption[], value?: string): MarkOption | undefined {
  if (!value) return undefined;
  return options.find((option) => option.value === value);
}
