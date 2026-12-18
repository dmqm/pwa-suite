/**
 * 健康日志的预设标签与状态文案。纯常量，无运行时依赖。
 */
import type { JournalStatus } from '../db/db.ts';

export const PRESET_JOURNAL_TAGS = ['症状', '用药', '饮食', '运动', '睡眠', '心情', '就诊'];

export const STATUS_LABELS: Record<JournalStatus, string> = {
  good: '良好',
  ok: '一般',
  bad: '不适',
};

export const JOURNAL_STATUS_OPTIONS: ReadonlyArray<{ value: JournalStatus; label: string }> = [
  { value: 'good', label: STATUS_LABELS.good },
  { value: 'ok', label: STATUS_LABELS.ok },
  { value: 'bad', label: STATUS_LABELS.bad },
];

export const STATUS_VALUES: readonly JournalStatus[] = ['good', 'ok', 'bad'];

export function statusLabel(status?: JournalStatus): string {
  return status ? STATUS_LABELS[status] : '未标记';
}
