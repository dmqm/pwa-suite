/** 日期工具：只处理 YYYY-MM-DD 这种日历日期，不涉及时区换算。 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 本地时区的今天，格式 YYYY-MM-DD。 */
export function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 是否是合法日历日期（含闰年、月份天数校验）。 */
export function isValidISODate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** 2026-03-05 → 2026年3月5日 */
export function formatDateCN(value: string): string {
  if (!isValidISODate(value)) return value;
  const [year, month, day] = value.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}

/** 2026-03-05 → 2026.03.05，用于卡片等紧凑位置。 */
export function formatDateDot(value: string): string {
  return value.replaceAll('-', '.');
}

/** 从 YYYY-MM-DD 里取年份；非法返回 null。 */
export function yearOf(value: string): number | null {
  if (!isValidISODate(value)) return null;
  return Number(value.slice(0, 4));
}
