export interface MarkOption {
  value: string;
  label: string;
  emoji: string;
}

/** 心情标记，value 持久化到 entries.mood。 */
export const MOODS: MarkOption[] = [
  { value: 'happy', label: '开心', emoji: '😊' },
  { value: 'calm', label: '平静', emoji: '😌' },
  { value: 'excited', label: '兴奋', emoji: '🤩' },
  { value: 'tired', label: '疲惫', emoji: '😪' },
  { value: 'sad', label: '难过', emoji: '😢' },
  { value: 'angry', label: '生气', emoji: '😤' },
];

/** 天气标记，value 持久化到 entries.weather。 */
export const WEATHERS: MarkOption[] = [
  { value: 'sunny', label: '晴', emoji: '☀️' },
  { value: 'cloudy', label: '多云', emoji: '⛅' },
  { value: 'overcast', label: '阴', emoji: '☁️' },
  { value: 'rainy', label: '雨', emoji: '🌧️' },
  { value: 'snowy', label: '雪', emoji: '❄️' },
  { value: 'windy', label: '风', emoji: '🌬️' },
];

export function findMark(options: MarkOption[], value?: string): MarkOption | undefined {
  if (!value) return undefined;
  return options.find((option) => option.value === value);
}
