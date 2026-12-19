import { useState, type CSSProperties } from 'react';
import type { Habit } from '../types';
import { todayString } from '../lib/date';
import {
  getCompletionRateForDate,
  getHeatmapData,
  getOverallStreaks,
} from '../lib/stats';
import { HabitIcon } from './icons';

interface StatsViewProps {
  habits: Habit[];
}

type HeatmapRange = 30 | 90;

const RING_RADIUS = 42;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** 统计视图：今日完成率环形进度、连续打卡与 30/90 天热力图。 */
export function StatsView({ habits }: StatsViewProps) {
  const [filter, setFilter] = useState('all');
  const [range, setRange] = useState<HeatmapRange>(90);

  const today = todayString();
  const effectiveFilter =
    filter !== 'all' && habits.some((habit) => habit.id === filter) ? filter : 'all';
  const isAll = effectiveFilter === 'all';

  const overallStreaks = getOverallStreaks(habits, today);
  const rate = getCompletionRateForDate(habits, today);

  const is30 = range === 30;
  const numRows = is30 ? 5 : 7;
  const numCols = is30 ? 7 : 13;
  const daysActual = numRows * numCols;
  const heatmapData = getHeatmapData(habits, isAll ? null : effectiveFilter, daysActual, today);

  const selectedHabit = isAll
    ? null
    : habits.find((habit) => habit.id === effectiveFilter) ?? null;

  let totalChecks = overallStreaks.totalChecks;
  if (!isAll && selectedHabit) {
    totalChecks = Object.keys(selectedHabit.history).filter(
      (date) => selectedHabit.history[date],
    ).length;
  }

  const ringOffset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE * rate) / 100;
  const gridStyle = {
    '--num-rows': numRows,
    '--num-cols': numCols,
    gridAutoFlow: is30 ? 'row' : 'column',
  } as CSSProperties;

  return (
    <section className="stats-view" aria-label="统计">
      <div className="stats-summary-grid">
        <div className="glass-card stat-box">
          <span className="stat-box-label">当前连续打卡</span>
          <div className="stat-box-value stat-value-orange">
            {overallStreaks.currentStreak}
          </div>
          <span className="stat-box-label">天</span>
        </div>
        <div className="glass-card stat-box">
          <span className="stat-box-label">最长连续打卡</span>
          <div className="stat-box-value stat-value-blue">
            {overallStreaks.longestStreak}
          </div>
          <span className="stat-box-label">天</span>
        </div>
      </div>

      <div className="glass-card habit-stats-card">
        <div className="stats-card-title">今日习惯完成率</div>
        <div className="progress-container">
          <svg width="100" height="100" viewBox="0 0 100 100" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--border-glass)"
              strokeWidth="6"
            />
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--color-success)"
              strokeWidth="6"
              strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
              strokeDashoffset={ringOffset.toFixed(2)}
              strokeLinecap="round"
              transform="rotate(-90 50 50)"
              style={{ transition: 'stroke-dashoffset 0.8s ease' }}
            />
          </svg>
          <div className="progress-center-text">
            <span className="progress-center-val">{rate}%</span>
            <span className="progress-center-lbl">已完成</span>
          </div>
        </div>
      </div>

      <div className="glass-card heatmap-card habit-stats-card">
        <div className="heatmap-header">
          <div className="heatmap-title">
            <HabitIcon name="bar-chart" className="heatmap-title-icon" />
            <span>打卡热力图</span>
          </div>
          <div
            className="heatmap-segment heatmap-time-segment"
            role="tablist"
            aria-label="热力图时间范围"
          >
            {([30, 90] as HeatmapRange[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={range === value}
                className={`segment-item ${range === value ? 'active' : ''}`}
                data-range={value}
                onClick={() => setRange(value)}
              >
                {value}天
              </button>
            ))}
          </div>
        </div>

        <div className="heatmap-filter-wrapper">
          <div
            className="heatmap-segment heatmap-habit-segment"
            role="tablist"
            aria-label="热力图习惯筛选"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveFilter === 'all'}
              className={`segment-item ${effectiveFilter === 'all' ? 'active' : ''}`}
              data-value="all"
              onClick={() => setFilter('all')}
            >
              全部习惯
            </button>
            {habits.map((habit) => (
              <button
                key={habit.id}
                type="button"
                role="tab"
                aria-selected={effectiveFilter === habit.id}
                className={`segment-item ${effectiveFilter === habit.id ? 'active' : ''}`}
                data-value={habit.id}
                title={habit.name}
                onClick={(event) => {
                  setFilter(habit.id);
                  event.currentTarget.scrollIntoView?.({
                    inline: 'nearest',
                    block: 'nearest',
                    behavior: 'smooth',
                  });
                }}
              >
                {habit.name}
              </button>
            ))}
          </div>
        </div>

        <div className="heatmap-scroll-container">
          <div className="heatmap-grid" style={gridStyle}>
            {heatmapData.map((day) => {
              const tip = isAll
                ? `${day.date} 完成率 ${day.rate}% (${day.completedCount}/${day.totalHabits} 个习惯)`
                : `${day.date} ${day.completedCount > 0 ? '已打卡' : '未打卡'}`;
              return (
                <div
                  key={day.date}
                  className="heatmap-cell"
                  data-level={day.level}
                  data-tooltip={tip}
                  title={tip}
                />
              );
            })}
          </div>
        </div>

        <div className="heatmap-footer">
          <span>累计打卡: {totalChecks} 次</span>
          <span className="heatmap-footer-hint">提示: 单元格越亮，完成度越高</span>
        </div>
      </div>
    </section>
  );
}
