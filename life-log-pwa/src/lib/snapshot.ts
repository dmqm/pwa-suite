import { useLiveQuery } from 'dexie-react-hooks';
import { db as diaryDb, type DiaryEntry } from '../modules/diary/db/db';
import { db as thingsDb, type Item } from '../modules/things/db/db';
import { db as videoDb, STATUS_LABELS, type VideoItem } from '../modules/video/db/db';
import { db as healthDb, type Measurement, type MetricDef } from '../modules/health/db/db';
import { localTodayISO, formatShortDateTime } from './download';

export type ModuleKey = 'diary' | 'things' | 'video' | 'health';

export interface LifeSnapshot {
  degraded: boolean;
  diary: {
    total: number;
    today: number;
    photos: number;
    latest?: DiaryEntry;
  };
  things: {
    unique: number;
    total: number;
    expiring: number;
    expired: number;
    latest?: Item;
  };
  video: {
    total: number;
    watching: number;
    want: number;
    posters: number;
    latest?: VideoItem;
  };
  health: {
    measurements: number;
    measurementsToday: number;
    journals: number;
    digests: number;
    latestText?: string;
    latestStamp?: string;
  };
  activities: ActivityItem[];
}

export interface ActivityItem {
  id: string;
  module: ModuleKey;
  kind: string;
  href: string;
  detail: string;
  stamp: string;
}

const MODULE_META: Record<ModuleKey, { label: string; href: string; dot: string }> = {
  diary: { label: '日记', href: '#/daily/diary', dot: '#c45e3f' },
  things: { label: '物品', href: '#/collection/things', dot: '#2f6fa8' },
  video: { label: '影音', href: '#/collection/video', dot: '#6d4bba' },
  health: { label: '健康', href: '#/daily/health', dot: '#2e8b68' },
};

export function moduleMeta(module: ModuleKey) {
  return MODULE_META[module];
}

function excerpt(text: string, max = 42): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function dateFromISO(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function loadSnapshot(): Promise<LifeSnapshot> {
  const today = localTodayISO();
  const in30 = new Date();
  in30.setDate(in30.getDate() + 30);
  const in30ISO = localTodayISO(in30);
  let degraded = false;
  const safeRead = async <T,>(promise: Promise<T>, fallback: T): Promise<T> => {
    try {
      return await promise;
    } catch (error) {
      degraded = true;
      console.error('读取本地生活簿数据失败:', error);
      return fallback;
    }
  };

  const [
    diaryEntries,
    diaryPhotos,
    items,
    videos,
    posters,
    metricDefs,
    measurements,
    journals,
    digests,
  ] = await Promise.all([
    safeRead<DiaryEntry[]>(diaryDb.entries.toArray(), []),
    safeRead(diaryDb.photos.count(), 0),
    safeRead<Item[]>(thingsDb.items.toArray(), []),
    safeRead<VideoItem[]>(videoDb.videos.toArray(), []),
    safeRead(videoDb.posters.count(), 0),
    safeRead<MetricDef[]>(healthDb.metricDefs.toArray(), []),
    safeRead<Measurement[]>(healthDb.measurements.toArray(), []),
    safeRead(healthDb.journals.toArray(), []),
    safeRead(healthDb.digests.count(), 0),
  ]);

  const latestDiary = [...diaryEntries].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0];

  const expiring = items.filter(
    (item) => item.expiryDate && item.expiryDate >= today && item.expiryDate <= in30ISO,
  ).length;
  const expired = items.filter((item) => item.expiryDate && item.expiryDate < today).length;
  const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const latestThing = [...items].sort((a, b) => (b.id ?? 0) - (a.id ?? 0))[0];

  const latestVideo = [...videos].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0];

  const metricMap = new Map<string, MetricDef>(metricDefs.map((def) => [def.id, def]));
  const todayMeasurements = measurements.filter((row) => {
    const date = dateFromISO(row.measuredAt);
    return date !== null && localTodayISO(date) === today;
  }).length;
  const latestMeasurement = [...measurements].sort((a, b) =>
    b.measuredAt.localeCompare(a.measuredAt),
  )[0];
  const latestJournal = [...journals].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0];

  let healthLatestText = '';
  let healthLatestStamp = '';
  if (latestMeasurement && (!latestJournal || latestMeasurement.measuredAt >= latestJournal.createdAt)) {
    healthLatestText = formatMeasurement(latestMeasurement, metricMap);
    healthLatestStamp = latestMeasurement.measuredAt;
  } else if (latestJournal) {
    healthLatestText = excerpt(latestJournal.content);
    healthLatestStamp = latestJournal.createdAt;
  }

  const activities: ActivityItem[] = [];
  if (latestDiary) {
    activities.push({
      id: `diary-${latestDiary.id}`,
      module: 'diary',
      kind: '日记',
      href: '#/daily/diary',
      detail: `${latestDiary.date} · ${excerpt(latestDiary.content)}`,
      stamp: latestDiary.updatedAt,
    });
  }
  if (latestThing) {
    activities.push({
      id: `things-${latestThing.id ?? latestThing.name}`,
      module: 'things',
      kind: '物品',
      href: '#/collection/things',
      detail: `${latestThing.name} · ${latestThing.quantity || 1} 件${
        latestThing.expiryDate ? ` · 保质至 ${latestThing.expiryDate}` : ''
      }`,
      stamp: '',
    });
  }
  if (latestVideo) {
    activities.push({
      id: `video-${latestVideo.id}`,
      module: 'video',
      kind: '影音',
      href: '#/collection/video',
      detail: `${latestVideo.title} · ${STATUS_LABELS[latestVideo.status]}${
        latestVideo.year ? ` · ${latestVideo.year}` : ''
      }`,
      stamp: latestVideo.updatedAt,
    });
  }
  if (healthLatestText) {
    activities.push({
      id: 'health-latest',
      module: 'health',
      kind: '健康',
      href: '#/daily/health',
      detail: healthLatestText,
      stamp: healthLatestStamp,
    });
  }
  activities.sort((a, b) => {
    if (!a.stamp && !b.stamp) return 0;
    if (!a.stamp) return 1;
    if (!b.stamp) return -1;
    return b.stamp.localeCompare(a.stamp);
  });

  return {
    degraded,
    diary: {
      total: diaryEntries.length,
      today: diaryEntries.filter((entry) => entry.date === today).length,
      photos: diaryPhotos,
      latest: latestDiary,
    },
    things: {
      unique: items.length,
      total: totalQuantity,
      expiring,
      expired,
      latest: latestThing,
    },
    video: {
      total: videos.length,
      watching: videos.filter((video) => video.status === 'watching').length,
      want: videos.filter((video) => video.status === 'want').length,
      posters,
      latest: latestVideo,
    },
    health: {
      measurements: measurements.length,
      measurementsToday: todayMeasurements,
      journals: journals.length,
      digests,
      latestText: healthLatestText || undefined,
      latestStamp: healthLatestStamp || undefined,
    },
    activities,
  };
}

function formatMeasurement(row: Measurement, defs: Map<string, MetricDef>): string {
  const def = defs.get(row.metricId);
  const unit = def?.unit ? ` ${def.unit}` : '';
  const pair = row.value2 !== undefined ? `/${row.value2}` : '';
  return `${def?.name ?? '健康指标'} ${row.value}${pair}${unit} · ${formatShortDateTime(row.measuredAt)}`;
}

const EMPTY_SNAPSHOT: LifeSnapshot = {
  degraded: false,
  diary: { total: 0, today: 0, photos: 0 },
  things: { unique: 0, total: 0, expiring: 0, expired: 0 },
  video: { total: 0, watching: 0, want: 0, posters: 0 },
  health: { measurements: 0, measurementsToday: 0, journals: 0, digests: 0 },
  activities: [],
};

export function useLifeSnapshot(): LifeSnapshot {
  return useLiveQuery(loadSnapshot, [], EMPTY_SNAPSHOT);
}

export function formatActivityTime(stamp: string | undefined): string {
  if (!stamp) return '最近添加';
  return formatShortDateTime(stamp);
}

export function recentDiarySummary(entry: DiaryEntry | undefined): string {
  return entry ? excerpt(entry.content) : '';
}

export function formatTodayGreeting(): string {
  return '今天，留下一点记录';
}
