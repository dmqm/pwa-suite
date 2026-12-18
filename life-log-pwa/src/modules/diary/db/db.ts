import Dexie, { type Table } from 'dexie';

/** 一条日记。图片不放这里，避免列表加载时解码大字段。 */
export interface DiaryEntry {
  id: string;
  /** 日记所属日期 YYYY-MM-DD */
  date: string;
  content: string;
  /** 心情 key，见 lib/marks.ts */
  mood?: string;
  /** 天气 key，见 lib/marks.ts */
  weather?: string;
  tags: string[];
  /** ISO 时间戳 */
  createdAt: string;
  /** ISO 时间戳 */
  updatedAt: string;
}

/** 条目图片，压缩后的 Blob 单独存表。 */
export interface DiaryPhoto {
  id: string;
  entryId: string;
  blob: Blob;
  createdAt: string;
}

/** 本机设置项。 */
export interface SettingRecord {
  key: string;
  value: unknown;
}

/** 新建/编辑条目时提交的字段。 */
export interface EntryInput {
  date: string;
  content: string;
  mood?: string;
  weather?: string;
  tags: string[];
}

/** 列表检索条件。 */
export interface EntryFilter {
  keyword: string;
  tags: string[];
  dateFrom: string;
  dateTo: string;
}

class DiaryDatabase extends Dexie {
  entries!: Table<DiaryEntry, string>;
  photos!: Table<DiaryPhoto, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super('DiaryDatabase');
    this.version(1).stores({
      entries: 'id, date, *tags, updatedAt',
      photos: 'id, entryId',
      settings: 'key',
    });
  }
}

export const db = new DiaryDatabase();

/** 生成主键；非安全上下文下 crypto.randomUUID 不存在，做一次兜底。 */
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function createEntry(input: EntryInput): Promise<string> {
  const id = newId();
  const now = new Date().toISOString();
  const entry: DiaryEntry = {
    id,
    date: input.date,
    content: input.content,
    tags: input.tags,
    createdAt: now,
    updatedAt: now,
  };
  if (input.mood) entry.mood = input.mood;
  if (input.weather) entry.weather = input.weather;
  await db.entries.add(entry);
  return id;
}

/** 整条覆盖写入：这样清空心情/天气时字段会被真正删掉（update 会忽略 undefined）。 */
export async function updateEntry(id: string, input: EntryInput): Promise<void> {
  const existing = await db.entries.get(id);
  if (!existing) throw new Error('这条日记已不存在，可能已被删除');
  const next: DiaryEntry = {
    ...existing,
    date: input.date,
    content: input.content,
    tags: input.tags,
    updatedAt: new Date().toISOString(),
  };
  if (input.mood) next.mood = input.mood;
  else delete next.mood;
  if (input.weather) next.weather = input.weather;
  else delete next.weather;
  await db.entries.put(next);
}

/** 删除条目，并在同一事务内级联删除它的图片。 */
export async function deleteEntry(id: string): Promise<void> {
  await db.transaction('rw', db.entries, db.photos, async () => {
    await db.photos.where('entryId').equals(id).delete();
    await db.entries.delete(id);
  });
}

/** 给条目追加图片（已压缩的 Blob），同时刷新条目更新时间。 */
export async function addPhotos(entryId: string, blobs: Blob[]): Promise<void> {
  if (blobs.length === 0) return;
  const now = new Date().toISOString();
  await db.transaction('rw', db.entries, db.photos, async () => {
    await db.photos.bulkAdd(
      blobs.map((blob) => ({ id: newId(), entryId, blob, createdAt: now })),
    );
    await db.entries.update(entryId, { updatedAt: now });
  });
}

export async function removePhoto(photoId: string): Promise<void> {
  await db.photos.delete(photoId);
}

/** 按条件检索。标签走 multiEntry 索引、日期走 date 索引，其余在内存里过滤。 */
export async function queryEntries(filter: EntryFilter): Promise<DiaryEntry[]> {
  const keyword = filter.keyword.trim().toLowerCase();
  const hasDateRange = Boolean(filter.dateFrom || filter.dateTo);
  const from = filter.dateFrom || '0000-01-01';
  const to = filter.dateTo || '9999-12-31';

  let rows: DiaryEntry[];
  if (filter.tags.length > 0) {
    rows = await db.entries.where('tags').anyOf(filter.tags).toArray();
  } else if (hasDateRange) {
    rows = await db.entries.where('date').between(from, to, true, true).toArray();
  } else {
    rows = await db.entries.toArray();
  }

  const matched = rows.filter((entry) => {
    if (filter.tags.length > 0 && !filter.tags.every((tag) => entry.tags.includes(tag))) {
      return false;
    }
    if (hasDateRange && (entry.date < from || entry.date > to)) {
      return false;
    }
    if (keyword) {
      const haystack = `${entry.content}\n${entry.tags.join(' ')}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });

  matched.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });
  return matched;
}

/** 日历打点用：所有出现过日记的日期（去重，走 date 索引）。 */
export async function listEntryDates(): Promise<string[]> {
  return db.entries.orderBy('date').uniqueKeys() as Promise<string[]>;
}

/** 全部用过的标签，用于筛选与输入建议。 */
export async function listAllTags(): Promise<string[]> {
  const rows = await db.entries.toArray();
  const tags = new Set<string>();
  for (const row of rows) {
    for (const tag of row.tags) tags.add(tag);
  }
  return Array.from(tags).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const record = await db.settings.get(key);
  return record === undefined ? fallback : (record.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}
