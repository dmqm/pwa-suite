/**
 * 剧集季级进度的纯计算。
 * 只处理整数集数，所有越界值在这里收敛，写入数据库前一定会经过 normalizeSeasons。
 */

import type { SeasonProgress } from '../db/db';

function toInt(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.trunc(num);
}

function isSeasonLike(value: unknown): value is SeasonProgress {
  return value !== null && typeof value === 'object';
}

export interface NormalizedSeasons {
  seasons: SeasonProgress[];
  /** true 表示用户填的数字被纠正过，界面据此提示 */
  adjusted: boolean;
}

/**
 * 规整整季列表：按填写的季号排序，随后连续编号 1..n；
 * 总集数收敛到 ≥0，已看集数收敛到 0..总集数。
 */
export function normalizeSeasons(raw: SeasonProgress[]): NormalizedSeasons {
  const items = raw.filter(isSeasonLike);
  const sorted = [...items].sort((a, b) => toInt(a.number) - toInt(b.number));
  let adjusted = items.length !== raw.length;

  const seasons = sorted.map((item, index) => {
    const number = index + 1;
    const episodes = Math.max(0, toInt(item.episodes));
    const watched = Math.min(episodes, Math.max(0, toInt(item.watched)));
    if (number !== item.number || episodes !== item.episodes || watched !== item.watched) {
      adjusted = true;
    }
    return { number, episodes, watched };
  });

  return { seasons, adjusted };
}

export interface SeriesTotals {
  /** 已看集数合计 */
  watched: number;
  /** 总集数合计 */
  episodes: number;
  /** 0–100 的整数百分比 */
  percent: number;
  /** 全部季都看完 */
  complete: boolean;
}

export function seriesTotals(seasons: SeasonProgress[] | undefined): SeriesTotals {
  if (!seasons || seasons.length === 0) {
    return { watched: 0, episodes: 0, percent: 0, complete: false };
  }
  let watched = 0;
  let episodes = 0;
  for (const season of seasons) {
    watched += season.watched;
    episodes += season.episodes;
  }
  const percent = episodes > 0 ? Math.round((watched / episodes) * 100) : 0;
  return { watched, episodes, percent, complete: episodes > 0 && watched >= episodes };
}

/** 季按季号升序的副本。 */
export function sortSeasons(seasons: SeasonProgress[] | undefined): SeasonProgress[] {
  return [...(seasons ?? [])].sort((a, b) => a.number - b.number);
}

/** 「下一集」的目标季：季号最大的那一季里还没看完的；全部看完返回 null。 */
export function nextSeasonToWatch(seasons: SeasonProgress[] | undefined): SeasonProgress | null {
  const pending = sortSeasons(seasons).filter((season) => season.watched < season.episodes);
  if (pending.length === 0) return null;
  return pending[pending.length - 1];
}
