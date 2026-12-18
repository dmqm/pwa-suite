/** 年度统计：从同一份本地数据纯函数推导，不落冗余聚合表。 */

import type { VideoItem } from '../db/db';

export interface GenreBucket {
  /** 题材 key */
  key: string;
  count: number;
}

export interface RatingBucket {
  label: string;
  count: number;
}

export interface YearStats {
  year: number;
  /** 该年看完的电影数量 */
  movieCount: number;
  /** 该年看完的剧集数量 */
  seriesCount: number;
  /** 这些剧集的已看集数合计 */
  episodeWatched: number;
  /** 这些剧集的总集数合计 */
  episodeTotal: number;
  /** 平均评分（仅统计有评分的条目），无评分时为 null */
  averageRating: number | null;
  ratedCount: number;
  genreBuckets: GenreBucket[];
  /** 12 个月各自的观看条数，索引 0 = 1 月 */
  monthly: number[];
  /** 0–1、1–2 … 9–10 共 10 档 */
  ratingBuckets: RatingBucket[];
  /** 该年是否有任何已看条目 */
  hasData: boolean;
}

/** 条目是否算「该年已看」：状态已看，且观看日期落在该年。 */
export function isWatchedInYear(item: VideoItem, year: number): boolean {
  return item.status === 'done' && Boolean(item.watchedAt?.startsWith(`${year}-`));
}

function monthOf(watchedAt: string): number {
  const month = Number(watchedAt.slice(5, 7));
  return Number.isFinite(month) && month >= 1 && month <= 12 ? month : 0;
}

/** 空年份也返回结构完整的全零结果，界面直接渲染空状态。 */
export function computeYearStats(items: VideoItem[], year: number): YearStats {
  const monthly = Array.from({ length: 12 }, () => 0);
  const ratingCounts = Array.from({ length: 10 }, () => 0);
  const genreCounts = new Map<string, number>();

  let movieCount = 0;
  let seriesCount = 0;
  let episodeWatched = 0;
  let episodeTotal = 0;
  let ratingSum = 0;
  let ratedCount = 0;

  for (const item of items) {
    if (!isWatchedInYear(item, year)) continue;
    const watchedAt = item.watchedAt ?? '';
    const month = monthOf(watchedAt);
    if (month > 0) monthly[month - 1] += 1;

    if (item.type === 'movie') {
      movieCount += 1;
    } else {
      seriesCount += 1;
      for (const season of item.seasons ?? []) {
        episodeWatched += season.watched;
        episodeTotal += season.episodes;
      }
    }

    if (item.rating !== undefined) {
      ratingSum += item.rating;
      ratedCount += 1;
      const index = Math.min(9, Math.max(0, Math.floor(item.rating)));
      ratingCounts[index] += 1;
    }

    for (const key of item.genres) {
      genreCounts.set(key, (genreCounts.get(key) ?? 0) + 1);
    }
  }

  const genreBuckets = Array.from(genreCounts, ([key, count]) => ({ key, count })).sort(
    (a, b) => (b.count !== a.count ? b.count - a.count : a.key.localeCompare(b.key)),
  );

  const ratingBuckets = ratingCounts.map((count, index) => ({
    label: `${index}–${index + 1}`,
    count,
  }));

  return {
    year,
    movieCount,
    seriesCount,
    episodeWatched,
    episodeTotal,
    averageRating: ratedCount > 0 ? Math.round((ratingSum / ratedCount) * 10) / 10 : null,
    ratedCount,
    genreBuckets,
    monthly,
    ratingBuckets,
    hasData: movieCount + seriesCount > 0,
  };
}

/** 条形图百分比：相对当前图表里的最大值，空数据返回 0。 */
export function barPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(4, Math.round((value / max) * 100));
}
