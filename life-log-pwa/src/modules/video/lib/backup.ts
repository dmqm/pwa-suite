import {
  db,
  type SeasonProgress,
  type VideoItem,
  type VideoPoster,
  type VideoStatus,
  type VideoType,
} from '../db/db';

export const VIDEO_BACKUP_FORMAT = 'video-log-pwa-backup';
export const VIDEO_BACKUP_VERSION = 1;

const STATUSES: VideoStatus[] = ['want', 'watching', 'done', 'dropped'];
const TYPES: VideoType[] = ['movie', 'series'];

export interface VideoBackupPoster {
  id: string;
  videoId: string;
  dataUrl: string;
  createdAt: string;
}

export interface VideoBackupFile {
  format: typeof VIDEO_BACKUP_FORMAT;
  version: typeof VIDEO_BACKUP_VERSION;
  exportedAt: string;
  videos: VideoItem[];
  posters: VideoBackupPoster[];
}

export interface ParsedVideoBackup {
  videos: VideoItem[];
  posters: Array<VideoPoster & { blob: Blob }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`${label}缺失或不是文本`);
  return value;
}

function readTags(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) {
    throw new Error(`${label}的数组格式不正确`);
  }
  return value.map((tag) => String(tag).trim()).filter(Boolean);
}

function readOptionalNumber(value: unknown, label: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${label}不是有效数字`);
  return value;
}

function normalizeSeason(value: unknown, index: number): SeasonProgress {
  if (!isRecord(value)) throw new Error(`第 ${index + 1} 季不是有效对象`);
  const number = readOptionalNumber(value.number, `第 ${index + 1} 季的季号`);
  const episodes = readOptionalNumber(value.episodes, `第 ${index + 1} 季的集数`);
  const watched = readOptionalNumber(value.watched, `第 ${index + 1} 季的已看集数`);
  if (number === undefined || episodes === undefined || watched === undefined) {
    throw new Error(`第 ${index + 1} 季缺少季号或集数`);
  }
  return {
    number: Math.max(1, Math.trunc(number)),
    episodes: Math.max(0, Math.trunc(episodes)),
    watched: Math.max(0, Math.trunc(watched)),
  };
}

function normalizeVideo(value: unknown, index: number): VideoItem {
  const label = `第 ${index + 1} 条影视记录`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const type = value.type === 'series' ? 'series' : 'movie';
  const status = STATUSES.includes(value.status as VideoStatus) ? (value.status as VideoStatus) : 'want';
  const item: VideoItem = {
    id: readString(value.id, `${label}的 id`),
    type: TYPES.includes(type) ? type : 'movie',
    title: readString(value.title, `${label}的标题`),
    status,
    tags: readTags(value.tags ?? [], `${label}的标签`),
    genres: readTags(value.genres ?? [], `${label}的题材`),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
  const year = readOptionalNumber(value.year, `${label}的年份`);
  if (year !== undefined) item.year = Math.trunc(year);
  const rating = readOptionalNumber(value.rating, `${label}的评分`);
  if (rating !== undefined) item.rating = rating;
  if (typeof value.review === 'string' && value.review.trim()) item.review = value.review;
  if (typeof value.watchedAt === 'string' && value.watchedAt) item.watchedAt = value.watchedAt;
  if (Array.isArray(value.seasons)) {
    item.seasons = value.seasons.map((season, seasonIndex) => normalizeSeason(season, seasonIndex));
  }
  return item;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取海报数据失败'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+);base64,(.*)$/.exec(dataUrl);
  if (!match) throw new Error('海报数据不是合法的 base64 dataUrl');
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: match[1] });
}

export async function buildVideoBackup(): Promise<VideoBackupFile> {
  const [videos, posters] = await Promise.all([db.videos.toArray(), db.posters.toArray()]);
  const exportedPosters: VideoBackupPoster[] = [];
  for (const poster of posters) {
    exportedPosters.push({
      id: poster.id,
      videoId: poster.videoId,
      createdAt: poster.createdAt,
      dataUrl: await blobToDataUrl(poster.blob),
    });
  }
  return {
    format: VIDEO_BACKUP_FORMAT,
    version: VIDEO_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    videos,
    posters: exportedPosters,
  };
}

export function validateVideoBackup(input: unknown): ParsedVideoBackup {
  if (!isRecord(input)) throw new Error('备份内容不是 JSON 对象');
  if (input.format !== VIDEO_BACKUP_FORMAT) {
    throw new Error('这不是光影簿的备份文件（format 不匹配）');
  }
  if (input.version !== VIDEO_BACKUP_VERSION) {
    throw new Error(`不支持的光影簿备份版本：${String(input.version)}`);
  }
  if (!Array.isArray(input.videos) || !Array.isArray(input.posters)) {
    throw new Error('备份缺少 videos / posters 列表');
  }
  const videos = input.videos.map((value, index) => normalizeVideo(value, index));
  const posters = input.posters.map((value, index) => {
    const label = `第 ${index + 1} 张海报`;
    if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
    const dataUrl = readString(value.dataUrl, `${label}的数据`);
    if (!dataUrl.startsWith('data:image/')) throw new Error(`${label}的图片数据格式不正确`);
    return {
      id: readString(value.id, `${label}的 id`),
      videoId: readString(value.videoId, `${label}的影视 id`),
      createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
      blob: dataUrlToBlob(dataUrl),
    };
  });
  const videoIds = new Set(videos.map((video) => video.id));
  for (const poster of posters) {
    if (!videoIds.has(poster.videoId)) throw new Error('备份中存在找不到对应影视记录的海报，已取消导入');
  }
  return { videos, posters };
}

export async function restoreVideoBackup(parsed: ParsedVideoBackup): Promise<void> {
  await db.transaction('rw', db.videos, db.posters, async () => {
    await db.videos.clear();
    await db.posters.clear();
    await db.videos.bulkPut(parsed.videos);
    if (parsed.posters.length > 0) await db.posters.bulkPut(parsed.posters);
  });
}
