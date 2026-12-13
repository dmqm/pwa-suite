/**
 * 指标统计：次数、均值、极值、最新值、与上一等长区间的均值变化、超参考范围次数。
 * 血压这类双值指标（type === 'pair'）分别统计收缩压与舒张压。
 *
 * 约束：只允许 `import type`，保持可被 Node 直接动态 import 断言。
 */
import type { Measurement, MetricDef, MetricType } from '../db/db.ts';

export interface NumberRange {
  min?: number;
  max?: number;
}

export interface SeriesSummary {
  /** 区间内数值个数 */
  count: number;
  mean: number;
  min: number;
  max: number;
  /** 按测量时间最晚的那个数值 */
  latest: number;
  latestAt: string;
  /** 超出参考范围的次数（未配置参考范围时为 0） */
  outOfRange: number;
  reference: NumberRange | null;
  /** 上一个等长区间的数值个数 */
  previousCount: number;
  previousMean: number | null;
  /** 本区间均值 - 上一区间均值；上一区间无数据时为 null */
  change: number | null;
  /** change / |previousMean| 的百分比 */
  changePercent: number | null;
}

export interface MetricSummary {
  metricId: string;
  name: string;
  unit: string;
  type: MetricType;
  /** 区间内记录条数（双值指标也按条数算） */
  recordCount: number;
  primary: SeriesSummary | null;
  secondary: SeriesSummary | null;
}

export interface ChartPoint {
  /** epoch 毫秒 */
  x: number;
  y: number;
}

export type ValuePick = 'value' | 'value2';

export function roundTo(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** 展示用：最多保留 digits 位小数，整数不带小数点。 */
export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—';
  return String(roundTo(value, digits));
}

export function formatSigned(value: number, digits = 1): string {
  const text = formatNumber(value, digits);
  return value > 0 ? `+${text}` : text;
}

export interface ValueSummary {
  count: number;
  mean: number;
  min: number;
  max: number;
  outOfRange: number;
}

/** 一组数值的基础统计；空数组返回 null。 */
export function summarizeValues(values: number[], reference?: NumberRange): ValueSummary | null {
  const valid = values.filter((value) => Number.isFinite(value));
  if (valid.length === 0) return null;
  let sum = 0;
  let min = valid[0];
  let max = valid[0];
  let outOfRange = 0;
  const hasRange = reference !== undefined && (reference.min !== undefined || reference.max !== undefined);
  for (const value of valid) {
    sum += value;
    if (value < min) min = value;
    if (value > max) max = value;
    if (hasRange) {
      if (reference.min !== undefined && value < reference.min) outOfRange += 1;
      else if (reference.max !== undefined && value > reference.max) outOfRange += 1;
    }
  }
  return { count: valid.length, mean: sum / valid.length, min, max, outOfRange };
}

interface ValuePoint {
  value: number;
  at: string;
}

/** 取出某一路数值，按测量时间升序（同一时间保持原顺序）。 */
export function pickPoints(rows: Measurement[], pick: ValuePick): ValuePoint[] {
  const points: ValuePoint[] = [];
  for (const row of rows) {
    const value = pick === 'value' ? row.value : row.value2;
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    points.push({ value, at: row.measuredAt });
  }
  points.sort((a, b) => a.at.localeCompare(b.at));
  return points;
}

function rangeOf(reference: NumberRange | undefined): NumberRange | null {
  if (!reference) return null;
  if (reference.min === undefined && reference.max === undefined) return null;
  const result: NumberRange = {};
  if (reference.min !== undefined) result.min = reference.min;
  if (reference.max !== undefined) result.max = reference.max;
  return result;
}

function summarizeSeries(
  current: Measurement[],
  previous: Measurement[],
  pick: ValuePick,
  reference: NumberRange | undefined,
): SeriesSummary | null {
  const currentPoints = pickPoints(current, pick);
  const currentValues = currentPoints.map((point) => point.value);
  const stats = summarizeValues(currentValues, reference);
  if (!stats) return null;

  const latestPoint = currentPoints.reduce((acc, point) => (point.at >= acc.at ? point : acc), currentPoints[0]);
  const previousPoints = pickPoints(previous, pick);
  const previousStats = summarizeValues(previousPoints.map((point) => point.value));
  const change = previousStats ? stats.mean - previousStats.mean : null;
  const changePercent =
    previousStats && previousStats.mean !== 0
      ? ((stats.mean - previousStats.mean) / Math.abs(previousStats.mean)) * 100
      : null;

  return {
    count: stats.count,
    mean: stats.mean,
    min: stats.min,
    max: stats.max,
    latest: latestPoint.value,
    latestAt: latestPoint.at,
    outOfRange: stats.outOfRange,
    reference: rangeOf(reference),
    previousCount: previousStats?.count ?? 0,
    previousMean: previousStats?.mean ?? null,
    change,
    changePercent,
  };
}

function referenceFor(def: MetricDef, pick: ValuePick): NumberRange | undefined {
  if (pick === 'value') {
    if (def.normalMin === undefined && def.normalMax === undefined) return undefined;
    return { min: def.normalMin, max: def.normalMax };
  }
  if (def.normalMin2 === undefined && def.normalMax2 === undefined) return undefined;
  return { min: def.normalMin2, max: def.normalMax2 };
}

/**
 * 汇总单个指标。`current` / `previous` 分别是本区间与上一等长区间的所有记录，
 * 内部会再按 metricId 过滤，调用方不必预先分组。
 */
export function summarizeMetric(def: MetricDef, current: Measurement[], previous: Measurement[]): MetricSummary {
  const currentRows = current.filter((row) => row.metricId === def.id);
  const previousRows = previous.filter((row) => row.metricId === def.id);
  return {
    metricId: def.id,
    name: def.name,
    unit: def.unit,
    type: def.type,
    recordCount: currentRows.length,
    primary: summarizeSeries(currentRows, previousRows, 'value', referenceFor(def, 'value')),
    secondary:
      def.type === 'pair'
        ? summarizeSeries(currentRows, previousRows, 'value2', referenceFor(def, 'value2'))
        : null,
  };
}

/** 趋势图数据点（epoch 毫秒 + 数值），按时间升序。 */
export function buildChartPoints(rows: Measurement[], pick: ValuePick = 'value'): ChartPoint[] {
  return pickPoints(rows, pick).map((point) => ({ x: new Date(point.at).getTime(), y: point.value }));
}

export interface LatestReading {
  def: MetricDef;
  latest: Measurement;
}

/** 每个指标的最新一条记录（只返回有数据的指标，按定义顺序）。 */
export function latestByMetric(defs: MetricDef[], rows: Measurement[]): LatestReading[] {
  const byMetric = new Map<string, Measurement>();
  for (const row of rows) {
    const current = byMetric.get(row.metricId);
    if (!current || row.measuredAt > current.measuredAt) byMetric.set(row.metricId, row);
  }
  const readings: LatestReading[] = [];
  for (const def of defs) {
    const latest = byMetric.get(def.id);
    if (latest) readings.push({ def, latest });
  }
  readings.sort((a, b) => a.def.order - b.def.order);
  return readings;
}

/** 一条记录的展示文本，例如 `68.5 kg` 或 `128/82 mmHg`。 */
export function formatReading(def: MetricDef, row: Measurement): string {
  if (def.type === 'pair') {
    return `${formatNumber(row.value, 0)}/${formatNumber(row.value2 ?? row.value, 0)} ${def.unit}`;
  }
  return `${formatNumber(row.value, 1)} ${def.unit}`;
}
