import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChartNoAxesColumn } from 'lucide-react';
import { db, getSetting, listWatchedYears, setSetting, type VideoItem } from '../db/db';
import { genreLabel } from '../lib/genres';
import { barPercent, computeYearStats } from '../lib/stats';

const MONTH_LABELS = Array.from({ length: 12 }, (_, index) => `${index + 1}月`);

export function StatsView() {
  const currentYear = new Date().getFullYear();
  const years = useLiveQuery(listWatchedYears, [], [] as number[]);
  const videos = useLiveQuery(() => db.videos.toArray(), [], [] as VideoItem[]);
  const storedYear = useLiveQuery(() => getSetting<number | null>('statsYear', null), [], null);

  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const fallbackYear = years.includes(currentYear) ? currentYear : (years[0] ?? currentYear);
  const activeYear = pickedYear ?? storedYear ?? fallbackYear;

  const yearOptions = useMemo(() => {
    const set = new Set<number>(years);
    set.add(activeYear);
    return Array.from(set).sort((a, b) => b - a);
  }, [years, activeYear]);

  const stats = useMemo(() => computeYearStats(videos, activeYear), [videos, activeYear]);

  const maxGenre = stats.genreBuckets.reduce((max, bucket) => Math.max(max, bucket.count), 0);
  const maxMonth = stats.monthly.reduce((max, count) => Math.max(max, count), 0);
  const maxRating = stats.ratingBuckets.reduce((max, bucket) => Math.max(max, bucket.count), 0);

  const chooseYear = (year: number) => {
    setPickedYear(year);
    void setSetting('statsYear', year);
  };

  return (
    <section className="stats-view">
      <div className="stats-head">
        <label className="select-field">
          <span>年份</span>
          <select
            value={String(activeYear)}
            onChange={(event) => chooseYear(Number(event.target.value))}
          >
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year} 年
              </option>
            ))}
          </select>
        </label>
        <p className="stats-sub">只统计观看日期落在这一年的「已看」条目</p>
      </div>

      {!stats.hasData ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">
            <ChartNoAxesColumn size={28} />
          </div>
          <p className="empty-title">{activeYear} 年还没有已看的记录</p>
          <p className="empty-hint">
            在片库里把条目状态改成「已看」，并填上观看日期，统计就会出现在这里
          </p>
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <div className="metric-card">
              <span className="metric-value">{stats.movieCount}</span>
              <span className="metric-label">已看电影（部）</span>
            </div>
            <div className="metric-card">
              <span className="metric-value">{stats.seriesCount}</span>
              <span className="metric-label">已看剧集（部）</span>
            </div>
            <div className="metric-card">
              <span className="metric-value">{stats.episodeTotal}</span>
              <span className="metric-label">
                总集数（集）
                <em>已看 {stats.episodeWatched} 集</em>
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-value metric-rating">
                {stats.averageRating === null ? '—' : stats.averageRating.toFixed(1)}
              </span>
              <span className="metric-label">
                平均评分
                <em>基于 {stats.ratedCount} 条评分</em>
              </span>
            </div>
          </div>

          <section className="chart-card">
            <h3 className="chart-title">题材分布</h3>
            {stats.genreBuckets.length === 0 ? (
              <p className="chart-empty">这一年还没有给条目打过题材</p>
            ) : (
              <ul className="bar-list">
                {stats.genreBuckets.map((bucket) => (
                  <li key={bucket.key} className="bar-row">
                    <span className="bar-label">{genreLabel(bucket.key)}</span>
                    <span className="bar-track">
                      <span
                        className="bar-fill"
                        style={{ width: `${barPercent(bucket.count, maxGenre)}%` }}
                      />
                    </span>
                    <span className="bar-value">{bucket.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="chart-card">
            <h3 className="chart-title">月度观看量</h3>
            <ul className="bar-list bar-list-month">
              {stats.monthly.map((count, index) => (
                <li key={MONTH_LABELS[index]} className="bar-row">
                  <span className="bar-label">{MONTH_LABELS[index]}</span>
                  <span className="bar-track">
                    <span
                      className="bar-fill bar-fill-month"
                      style={{ width: `${barPercent(count, maxMonth)}%` }}
                    />
                  </span>
                  <span className="bar-value">{count}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="chart-card">
            <h3 className="chart-title">评分分布</h3>
            {stats.ratedCount === 0 ? (
              <p className="chart-empty">这一年还没有评分</p>
            ) : (
              <ul className="bar-list">
                {stats.ratingBuckets.map((bucket) => (
                  <li key={bucket.label} className="bar-row">
                    <span className="bar-label">{bucket.label}</span>
                    <span className="bar-track">
                      <span
                        className="bar-fill bar-fill-rating"
                        style={{ width: `${barPercent(bucket.count, maxRating)}%` }}
                      />
                    </span>
                    <span className="bar-value">{bucket.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  );
}
