/** 打卡模块日期工具：日历日期统一使用本地时区的 YYYY-MM-DD。 */

export const WEEK_DAYS: string[] = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export const WEEK_DAYS_SHORT: string[] = ['日', '一', '二', '三', '四', '五', '六'];

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

/** 把 YYYY-MM-DD（或带时间的字符串）解析为本地零点 Date。 */
function parseLocalDate(dateString: string): Date {
  const match = DATE_PREFIX.exec(dateString);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return new Date(dateString);
}

/** 把 YYYY-MM-DD 转为 UTC 毫秒时间戳（仅用于日期差，避免时区/夏令时偏差）。 */
function toUtcTime(dateString: string): number {
  const match = DATE_PREFIX.exec(dateString);
  if (match) {
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return Date.parse(dateString);
}

/** 格式化为本地 YYYY-MM-DD。 */
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 本地今天（可传入指定时间便于验证）。 */
export function todayString(now: Date = new Date()): string {
  return formatDate(now);
}

/** 获取指定日期所在的一周（周日为第一天），返回 7 个本地 Date。 */
export function getWeekDays(centerDate: string): Date[] {
  const current = parseLocalDate(centerDate);
  const startOfWeek = new Date(current.getFullYear(), current.getMonth(), current.getDate() - current.getDay());
  const weekDays: Date[] = [];
  for (let i = 0; i < 7; i += 1) {
    weekDays.push(new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + i));
  }
  return weekDays;
}

/** 两个日期相差的天数（按 UTC 日期计算，返回非负整数）。 */
export function getDiffDays(dateStr1: string, dateStr2: string): number {
  const t1 = toUtcTime(dateStr1);
  const t2 = toUtcTime(dateStr2);
  if (!Number.isFinite(t1) || !Number.isFinite(t2)) return Number.NaN;
  return Math.round(Math.abs(t2 - t1) / MS_PER_DAY);
}
