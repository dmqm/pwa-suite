/**
 * 日期与区间工具（本地时区）。
 *
 * 约束：本文件不允许出现任何运行时 import —— 它要能被 Node 直接动态 import 做断言。
 * 所有对外日期都是本地时区的 `YYYY-MM-DD`，区间闭区间 [start, end]。
 */

const pad2 = (n: number) => String(n).padStart(2, '0');

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

/** 周期类型：日 / 周（周一起） / 月 / 自定义。 */
export type RangeKind = 'day' | 'week' | 'month' | 'custom';

/** 闭区间日期范围，两端都是 `YYYY-MM-DD`。 */
export interface DateRange {
  start: string;
  end: string;
}

/** Date → 本地时区的 YYYY-MM-DD。 */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

/** YYYY-MM-DD → 本地零点 Date，不用 new Date(string) 以免按 UTC 解析。 */
export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseISODate(value);
  return !Number.isNaN(date.getTime()) && toISODate(date) === value;
}

export function formatDateCN(iso: string): string {
  const date = parseISODate(iso);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

export function formatShortCN(iso: string): string {
  const date = parseISODate(iso);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function weekdayCN(iso: string): string {
  return `周${WEEKDAY_LABELS[parseISODate(iso).getDay()]}`;
}

/** ISO 时间戳 → 本地 HH:MM。 */
export function formatClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** ISO 时间戳 → 本地 `YYYY-MM-DD HH:MM`。 */
export function formatDateTimeCN(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${toISODate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** ISO 时间戳 → 它落在本地时区的哪一天。 */
export function timestampToISODate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return toISODate(date);
}

/** ISO 时间戳 → `<input type="datetime-local">` 的 value。 */
export function toDateTimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${toISODate(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** `<input type="datetime-local">` 的 value → ISO 时间戳；非法输入返回 null。 */
export function fromDateTimeLocalValue(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function addDays(iso: string, delta: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + delta);
  return toISODate(date);
}

/** end - start 的天数差（按本地零点计算，跨夏令时也取整）。 */
export function diffDays(start: string, end: string): number {
  const a = parseISODate(start).getTime();
  const b = parseISODate(end).getTime();
  return Math.round((b - a) / 86400000);
}

/** 所在周的周一。 */
export function startOfWeekISO(iso: string): string {
  const date = parseISODate(iso);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return toISODate(date);
}

export function monthRange(iso: string): DateRange {
  const date = parseISODate(iso);
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { start: toISODate(start), end: toISODate(end) };
}

/** 按周期类型与锚点日期算出区间；custom 必须传 custom 参数。 */
export function rangeFor(kind: RangeKind, anchorISO: string, custom?: DateRange): DateRange {
  if (kind === 'custom' && custom) {
    return custom.start <= custom.end
      ? { start: custom.start, end: custom.end }
      : { start: custom.end, end: custom.start };
  }
  if (kind === 'day' || kind === 'custom') {
    return { start: anchorISO, end: anchorISO };
  }
  if (kind === 'week') {
    const start = startOfWeekISO(anchorISO);
    return { start, end: addDays(start, 6) };
  }
  return monthRange(anchorISO);
}

/** 紧邻在当前区间之前、长度相同的区间。 */
export function previousRange(range: DateRange): DateRange {
  const length = diffDays(range.start, range.end) + 1;
  const end = addDays(range.start, -1);
  return { start: addDays(end, -(length - 1)), end };
}

/** 紧邻在当前区间之后、长度相同的区间。 */
export function nextRange(range: DateRange): DateRange {
  const length = diffDays(range.start, range.end) + 1;
  const start = addDays(range.end, 1);
  return { start, end: addDays(start, length - 1) };
}

export function rangeLength(range: DateRange): number {
  return diffDays(range.start, range.end) + 1;
}

/** 区间标题：日=年月日，周=起–止，月=年月，自定义=起–止。 */
export function rangeTitle(range: DateRange, kind: RangeKind): string {
  if (kind === 'day') return formatDateCN(range.start);
  if (kind === 'month') {
    const date = parseISODate(range.start);
    return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  }
  const start = parseISODate(range.start);
  const end = parseISODate(range.end);
  if (start.getFullYear() !== end.getFullYear()) {
    return `${formatDateCN(range.start)} – ${formatDateCN(range.end)}`;
  }
  return `${formatDateCN(range.start)} – ${formatShortCN(range.end)}`;
}

/** 日期（YYYY-MM-DD）是否落在闭区间内。 */
export function isWithin(iso: string, range: DateRange): boolean {
  return iso >= range.start && iso <= range.end;
}

/** 按周期类型把锚点前后移动：日 ±1 天、周 ±7 天、月 ±1 月、自定义不动。 */
export function shiftAnchor(kind: RangeKind, anchorISO: string, delta: number): string {
  if (kind === 'day') return addDays(anchorISO, delta);
  if (kind === 'week') return addDays(anchorISO, delta * 7);
  if (kind === 'month') {
    const date = parseISODate(anchorISO);
    const shifted = new Date(date.getFullYear(), date.getMonth() + delta, 1);
    return toISODate(shifted);
  }
  return anchorISO;
}
