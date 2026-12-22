import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { EyeOff } from 'lucide-react';
import { db } from '../db/db';
import {
  addDays,
  isWithin,
  previousRange,
  timestampToISODate,
  todayISO,
} from '../lib/date';
import {
  buildChartPoints,
  formatNumber,
  formatSigned,
  summarizeMetric,
  type SeriesSummary,
} from '../lib/stats';
import { TrendChart, type TrendSeries } from './TrendChart';

const DAY_OPTIONS = [7, 30, 90];

function SeriesStats({ label, summary, unit }: { label: string; summary: SeriesSummary; unit: string }) {
  const changeText =
    summary.change === null
      ? '上一等长区间无记录，暂无对比'
      : `较上一等长区间 ${formatSigned(summary.change)}${unit}${summary.changePercent !== null ? `（${formatSigned(summary.changePercent)}%）` : ''}`;
  const rangeText = summary.reference
    ? `超出参考范围 ${summary.outOfRange} 次`
    : '未设置参考范围';

  return (
    <div className="series-block">
      <h3 className="sub-title">{label}</h3>
      <div className="stat-grid">
        <div className="stat-card">
          <p className="stat-value">{summary.count}</p>
          <p className="stat-label">次数</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{formatNumber(summary.mean)}</p>
          <p className="stat-label">平均值</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{formatNumber(summary.min)}</p>
          <p className="stat-label">最小值</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{formatNumber(summary.max)}</p>
          <p className="stat-label">最大值</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{formatNumber(summary.latest)}</p>
          <p className="stat-label">最新值</p>
        </div>
      </div>
      <p className="card-hint">
        {changeText}；{rangeText}
      </p>
    </div>
  );
}

/** 趋势页：指标切换、7/30/90 天折线、统计卡。 */
export function TrendView() {
  const defs = useLiveQuery(() => db.metricDefs.orderBy('order').toArray(), [], []);
  const measurements = useLiveQuery(() => db.measurements.toArray(), [], []);
  const [metricId, setMetricId] = useState<string | null>(null);
  const [days, setDays] = useState(30);

  const visibleDefs = useMemo(() => defs.filter((def) => def.visible), [defs]);
  const activeDef = useMemo(
    () => visibleDefs.find((def) => def.id === metricId) ?? visibleDefs[0] ?? null,
    [visibleDefs, metricId],
  );
  const activeId = activeDef?.id ?? null;

  const range = useMemo(() => {
    const end = todayISO();
    return { start: addDays(end, -(days - 1)), end };
  }, [days]);
  const previous = useMemo(() => previousRange(range), [range]);

  const currentRows = useMemo(
    () =>
      activeId
        ? measurements.filter(
            (row) => row.metricId === activeId && isWithin(timestampToISODate(row.measuredAt), range),
          )
        : [],
    [activeId, measurements, range],
  );
  const previousRows = useMemo(
    () =>
      activeId
        ? measurements.filter(
            (row) => row.metricId === activeId && isWithin(timestampToISODate(row.measuredAt), previous),
          )
        : [],
    [activeId, measurements, previous],
  );

  const summary = useMemo(
    () => (activeDef ? summarizeMetric(activeDef, currentRows, previousRows) : null),
    [activeDef, currentRows, previousRows],
  );

  const series: TrendSeries[] = useMemo(() => {
    if (!activeDef || currentRows.length === 0) return [];
    const labels = activeDef.valueLabels;
    const primary: TrendSeries = {
      label: activeDef.type === 'pair' ? (labels?.[0] ?? '数值一') : activeDef.name,
      color: 'var(--accent)',
      points: buildChartPoints(currentRows, 'value'),
    };
    if (activeDef.type !== 'pair') return [primary];
    return [
      primary,
      {
        label: labels?.[1] ?? '数值二',
        color: 'var(--warn)',
        points: buildChartPoints(currentRows, 'value2'),
      },
    ];
  }, [activeDef, currentRows]);

  return (
    <div className="stack">
      <div className="chip-row">
        {visibleDefs.map((def) => (
          <button
            key={def.id}
            type="button"
            className={`chip ${def.id === activeId ? 'chip-active' : ''}`}
            onClick={() => setMetricId(def.id)}
          >
            {def.name}
          </button>
        ))}
      </div>

      <div className="segmented" role="group" aria-label="时间范围">
        {DAY_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            className={`segment ${option === days ? 'segment-active' : ''}`}
            onClick={() => setDays(option)}
          >
            近 {option} 天
          </button>
        ))}
      </div>

      {!activeDef ? (
        <div className="empty-state empty-state--compact">
          <div className="empty-icon" aria-hidden="true">
            <EyeOff size={22} />
          </div>
          <p className="empty-title">所有指标都被隐藏了</p>
          <p className="empty-hint">去设置 →「指标管理」恢复显示后再看趋势。</p>
        </div>
      ) : (
        <>
          <section className="section-card">
            <div className="card-head">
              <h2 className="card-title">
                {activeDef.name}趋势
                <span className="card-unit">{activeDef.unit}</span>
              </h2>
              <span className="card-hint">
                {range.start} 至 {range.end}
              </span>
            </div>
            <TrendChart
              series={series}
              unit={activeDef.unit}
              emptyHint={`最近 ${days} 天没有记录，换个时间范围或先记一条`}
            />
            <p className="card-hint">
              本区间共 {summary?.recordCount ?? 0} 条记录，折线按测量时间先后排列。
            </p>
          </section>

          {summary?.primary && (
            <section className="section-card">
              <h2 className="card-title">区间统计</h2>
              <SeriesStats
                label={summary.secondary ? (activeDef.valueLabels?.[0] ?? '第一个数值') : '数值'}
                summary={summary.primary}
                unit={activeDef.unit}
              />
              {summary.secondary && (
                <SeriesStats
                  label={activeDef.valueLabels?.[1] ?? '第二个数值'}
                  summary={summary.secondary}
                  unit={activeDef.unit}
                />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
