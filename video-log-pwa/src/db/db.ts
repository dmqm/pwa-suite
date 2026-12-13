import Dexie, { type Table } from 'dexie';
import { todayISO } from '../lib/date';
import { nextSeasonToWatch, normalizeSeasons, sortSeasons } from '../lib/progress';

export type VideoType = 'movie' | 'series';
export type VideoStatus = 'want' | 'watching' | 'done' | 'dropped';
export type SortKey = 'recent' | 'rating' | 'title';

/** 一季的进度。仅 type === 'series' 的条目才有季列表。 */
export interface SeasonProgress {
  /** 季号，从 1 开始且连续 */
  number: number;
  /** 该季总集数 */
  episodes: number;
  /** 已看集数，0..episodes */
  watched: number;
}

/** 一条影视记录。海报不放这里，避免列表加载时解码大字段。 */
export interface VideoItem {
  id: string;
  type: VideoType;
  title: string;
  /** 发行年 1900–2100 */
  year?: number;
  status: VideoStatus;
  /** 0–10 分、0.5 步进；undefined 表示未评分（不要用 0 表示未评分） */
  rating?: number;
  review?: string;
  /** 自定义标签 */
  tags: string[];
  /** 预设题材 key，见 lib/genres.ts */
  genres: string[];
  /** 观看日期 YYYY-MM-DD */
  watchedAt?: string;
  /** 仅剧集 */
  seasons?: SeasonProgress[];
  /** ISO 时间戳 */
  createdAt: string;
  /** ISO 时间戳 */
  updatedAt: string;
}

/** 海报，压缩后的 Blob 单独存表，一条记录最多一张。 */
export interface VideoPoster {
  id: string;
  videoId: string;
  blob: Blob;
  createdAt: string;
}

/** 本机设置项。 */
export interface SettingRecord {
  key: string;
  value: unknown;
}

/** 新建/编辑条目时提交的字段。 */
export interface VideoInput {
  type: VideoType;
  title: string;
  year?: number;
  status: VideoStatus;
  rating?: number;
  review?: string;
  tags: string[];
  genres: string[];
  watchedAt?: string;
  seasons?: SeasonProgress[];
}

/** 保存时对海报的处理：不动 / 换一张 / 删掉。 */
export type PosterChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; blob: Blob };

/** 片库筛选与排序条件。 */
export interface VideoFilter {
  keyword: string;
  type: 'all' | VideoType;
  status: 'all' | VideoStatus;
  genres: string[];
  tags: string[];
  /** null 表示不限年份 */
  year: number | null;
  sort: SortKey;
}

export const DEFAULT_FILTER: VideoFilter = {
  keyword: '',
  type: 'all',
  status: 'all',
  genres: [],
  tags: [],
  year: null,
  sort: 'recent',
};

/** 状态的中文文案，界面统一从这里取。 */
export const STATUS_LABELS: Record<VideoStatus, string> = {
  want: '想看',
  watching: '在看',
  done: '已看',
  dropped: '弃看',
};

export const TYPE_LABELS: Record<VideoType, string> = {
  movie: '电影',
  series: '剧集',
};

export const SORT_LABELS: Record<SortKey, string> = {
  recent: '最近观看',
  rating: '评分最高',
  title: '标题',
};

export const STATUS_ORDER: VideoStatus[] = ['want', 'watching', 'done', 'dropped'];

class VideoLogDatabase extends Dexie {
  videos!: Table<VideoItem, string>;
  posters!: Table<VideoPoster, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super('VideoLogDatabase');
    this.version(1).stores({
      videos: 'id, type, status, watchedAt, year, *tags, *genres, title, updatedAt',
      posters: 'id, videoId',
      settings: 'key',
    });
  }
}

export const db = new VideoLogDatabase();

/** 生成主键；非安全上下文下 crypto.randomUUID 不存在，做一次兜底。 */
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 0–10 分、0.5 步进的评分收敛；非法值返回 undefined（未评分）。 */
export function normalizeRating(value: number | undefined | null): number | undefined {
  if (value === undefined || value === null || !Number.isFinite(value)) return undefined;
  const clamped = Math.min(10, Math.max(0, value));
  return Math.round(clamped * 2) / 2;
}

/** 年份收敛：非整数或超出 1900–2100 返回 undefined（不写库）。 */
export function normalizeYear(value: number | undefined | null): number | undefined {
  if (value === undefined || value === null || !Number.isFinite(value)) return undefined;
  const year = Math.trunc(value);
  if (year < 1900 || year > 2100) return undefined;
  return year;
}

/**
 * 把表单输入整理成一条可直接入库的记录。
 * 整条重建而不是逐字段 update，是为了让「清空评分/短评/观看日期」真正删掉字段
 * （Dexie 的 update 会忽略 undefined）。
 */
function buildItem(
  id: string,
  input: VideoInput,
  createdAt: string,
  updatedAt: string,
): VideoItem {
  const item: VideoItem = {
    id,
    type: input.type,
    title: input.title.trim(),
    status: input.status,
    tags: [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))],
    genres: [...new Set(input.genres.filter(Boolean))],
    createdAt,
    updatedAt,
  };

  const year = normalizeYear(input.year);
  if (year !== undefined) item.year = year;

  const rating = normalizeRating(input.rating);
  if (rating !== undefined) item.rating = rating;

  const review = input.review?.trim();
  if (review) item.review = review;

  if (input.watchedAt) item.watchedAt = input.watchedAt;

  // 只有剧集才写季进度：电影条目下不会出现 seasons 字段
  if (input.type === 'series') {
    const { seasons } = normalizeSeasons(input.seasons ?? []);
    if (seasons.length > 0) item.seasons = seasons;
  }

  // 状态改为已看且没有观看日期时，自动填今天
  if (item.status === 'done' && !item.watchedAt) item.watchedAt = todayISO();

  return item;
}

async function writePoster(videoId: string, blob: Blob, now: string): Promise<void> {
  await db.posters.add({ id: newId(), videoId, blob, createdAt: now });
}

async function clearPosters(videoId: string): Promise<void> {
  await db.posters.where('videoId').equals(videoId).delete();
}

export async function createVideo(
  input: VideoInput,
  poster: PosterChange = { kind: 'keep' },
): Promise<string> {
  const id = newId();
  const now = new Date().toISOString();
  const item = buildItem(id, input, now, now);
  await db.transaction('rw', db.videos, db.posters, async () => {
    await db.videos.add(item);
    if (poster.kind === 'replace') await writePoster(id, poster.blob, now);
  });
  return id;
}

/** 整条覆盖写入，同时处理海报的新增/替换/删除。 */
export async function updateVideo(
  id: string,
  input: VideoInput,
  poster: PosterChange = { kind: 'keep' },
): Promise<void> {
  const existing = await db.videos.get(id);
  if (!existing) throw new Error('这条记录已不存在，可能已被删除');

  const now = new Date().toISOString();
  const item = buildItem(id, input, existing.createdAt, now);

  await db.transaction('rw', db.videos, db.posters, async () => {
    await db.videos.put(item);
    if (poster.kind === 'replace') {
      await clearPosters(id);
      await writePoster(id, poster.blob, now);
    } else if (poster.kind === 'remove') {
      await clearPosters(id);
    }
  });
}

/** 删除条目，并在同一事务内级联删除它的海报。 */
export async function deleteVideo(id: string): Promise<void> {
  await db.transaction('rw', db.videos, db.posters, async () => {
    await clearPosters(id);
    await db.videos.delete(id);
  });
}

export interface AdvanceResult {
  ok: boolean;
  /** 这一下之后所有季都看完了 */
  completed: boolean;
  message: string;
}

/**
 * 「下一集」：把季号最大的未看完的那一季 watched + 1。
 * 全部看完时状态自动置 done，并补上观看日期。
 */
export async function advanceEpisode(id: string): Promise<AdvanceResult> {
  const item = await db.videos.get(id);
  if (!item) return { ok: false, completed: false, message: '这条记录已不存在' };
  if (item.type !== 'series') {
    return { ok: false, completed: false, message: '只有剧集才有下一集' };
  }

  const seasons = sortSeasons(item.seasons);
  if (seasons.length === 0) {
    return { ok: false, completed: false, message: '先编辑这条剧集，补上每一季的集数' };
  }

  const target = nextSeasonToWatch(seasons);
  const now = new Date().toISOString();

  if (!target) {
    // 已经全部看完，只补齐状态与日期
    const next: VideoItem = {
      ...item,
      status: 'done',
      updatedAt: now,
      seasons,
    };
    if (!next.watchedAt) next.watchedAt = todayISO();
    await db.videos.put(next);
    return { ok: true, completed: true, message: '这部剧已经全部看完了' };
  }

  const nextSeasons = seasons.map((season) =>
    season.number === target.number ? { ...season, watched: season.watched + 1 } : season,
  );
  const allDone = nextSeasons.every(
    (season) => season.episodes > 0 && season.watched >= season.episodes,
  );

  const next: VideoItem = { ...item, seasons: nextSeasons, updatedAt: now };
  if (allDone) {
    next.status = 'done';
    if (!next.watchedAt) next.watchedAt = todayISO();
  } else if (next.status === 'want') {
    // 开始追剧了，顺手把「想看」推进到「在看」
    next.status = 'watching';
  }
  await db.videos.put(next);

  const where = `第 ${target.number} 季第 ${target.watched + 1} 集`;
  return {
    ok: true,
    completed: allDone,
    message: allDone ? `看完${where}，全剧完结` : `已记录${where}`,
  };
}

function sortVideos(rows: VideoItem[], sort: SortKey): VideoItem[] {
  const sorted = [...rows];
  if (sort === 'rating') {
    sorted.sort((a, b) => {
      // 未评分永远排在末尾
      if (a.rating === undefined && b.rating === undefined) {
        return a.title.localeCompare(b.title, 'zh-Hans-CN');
      }
      if (a.rating === undefined) return 1;
      if (b.rating === undefined) return -1;
      if (a.rating !== b.rating) return b.rating - a.rating;
      return a.title.localeCompare(b.title, 'zh-Hans-CN');
    });
    return sorted;
  }
  if (sort === 'title') {
    sorted.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'));
    return sorted;
  }
  // 最近观看：先比观看日期，没有观看日期时退到更新时间
  sorted.sort((a, b) => {
    const left = a.watchedAt ?? '';
    const right = b.watchedAt ?? '';
    if (left !== right) {
      if (!left) return 1;
      if (!right) return -1;
      return right.localeCompare(left);
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  return sorted;
}

/**
 * 按条件检索。个人片库规模在几千条以内，统一 toArray() 后内存过滤，
 * 索引只用于粗排序，省掉一堆复合索引的维护成本。
 */
export async function queryVideos(filter: VideoFilter): Promise<VideoItem[]> {
  const rows = await db.videos.toArray();
  const keyword = filter.keyword.trim().toLowerCase();

  const matched = rows.filter((item) => {
    if (filter.type !== 'all' && item.type !== filter.type) return false;
    if (filter.status !== 'all' && item.status !== filter.status) return false;
    if (filter.year !== null && item.year !== filter.year) return false;
    if (filter.genres.length > 0 && !filter.genres.every((key) => item.genres.includes(key))) {
      return false;
    }
    if (filter.tags.length > 0 && !filter.tags.every((tag) => item.tags.includes(tag))) {
      return false;
    }
    if (keyword) {
      const haystack = `${item.title}\n${item.review ?? ''}\n${item.tags.join(' ')}\n${item.genres.join(
        ' ',
      )}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });

  return sortVideos(matched, filter.sort);
}

/** 条目上填过的发行年，倒序。 */
export async function listYears(): Promise<number[]> {
  const years = await db.videos.orderBy('year').uniqueKeys();
  return (years as number[]).filter((year) => typeof year === 'number').sort((a, b) => b - a);
}

/** 有观看记录的年份，倒序；统计视图的年份选择用这个。 */
export async function listWatchedYears(): Promise<number[]> {
  const rows = await db.videos.toArray();
  const years = new Set<number>();
  for (const row of rows) {
    if (!row.watchedAt) continue;
    const year = Number(row.watchedAt.slice(0, 4));
    if (Number.isFinite(year)) years.add(year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

/** 全部用过的自定义标签。 */
export async function listAllTags(): Promise<string[]> {
  const rows = await db.videos.toArray();
  const tags = new Set<string>();
  for (const row of rows) {
    for (const tag of row.tags) tags.add(tag);
  }
  return Array.from(tags).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
}

/** 全部用过的题材 key。 */
export async function listAllGenres(): Promise<string[]> {
  const rows = await db.videos.toArray();
  const genres = new Set<string>();
  for (const row of rows) {
    for (const key of row.genres) genres.add(key);
  }
  return Array.from(genres);
}

/** videoId → 海报 Blob，列表一次性取回，缩略图按需创建 object URL。 */
export async function getPosterMap(): Promise<Map<string, Blob>> {
  const rows = await db.posters.toArray();
  const map = new Map<string, Blob>();
  for (const row of rows) map.set(row.videoId, row.blob);
  return map;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const record = await db.settings.get(key);
  return record === undefined ? fallback : (record.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}
