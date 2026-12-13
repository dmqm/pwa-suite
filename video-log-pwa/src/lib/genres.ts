/** 预设题材。key 存进数据库，label 只用于显示，改文案不会影响已有数据。 */

export interface GenreOption {
  key: string;
  label: string;
}

export const GENRES: GenreOption[] = [
  { key: 'drama', label: '剧情' },
  { key: 'comedy', label: '喜剧' },
  { key: 'sci-fi', label: '科幻' },
  { key: 'animation', label: '动画' },
  { key: 'documentary', label: '纪录片' },
  { key: 'mystery', label: '悬疑' },
  { key: 'action', label: '动作' },
  { key: 'romance', label: '爱情' },
  { key: 'horror', label: '恐怖' },
  { key: 'fantasy', label: '奇幻' },
  { key: 'crime', label: '犯罪' },
  { key: 'adventure', label: '冒险' },
];

const GENRE_LABELS = new Map(GENRES.map((option) => [option.key, option.label]));

/** 未知 key（例如以后删掉的题材）原样显示，不丢数据。 */
export function genreLabel(key: string): string {
  return GENRE_LABELS.get(key) ?? key;
}
