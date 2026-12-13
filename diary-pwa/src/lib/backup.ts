import { db, type DiaryEntry } from '../db/db';
import { isValidISODate } from './date';
import { MOODS, WEATHERS, findMark } from './marks';

export const BACKUP_FORMAT = 'diary-pwa-backup';
export const BACKUP_VERSION = 1;

export interface BackupPhoto {
  id: string;
  entryId: string;
  dataUrl: string;
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  entries: DiaryEntry[];
  photos: BackupPhoto[];
}

export interface ParsedPhoto {
  id: string;
  entryId: string;
  blob: Blob;
}

export interface ParsedBackup {
  entries: DiaryEntry[];
  photos: ParsedPhoto[];
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片数据失败'));
    reader.readAsDataURL(blob);
  });
}

/** data:image/...;base64,... → Blob，纯本地解码，不经过 fetch。 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+);base64,(.*)$/.exec(dataUrl);
  if (!match) throw new Error('图片数据不是 base64 dataUrl');
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function buildBackup(): Promise<BackupFile> {
  const [entries, photos] = await Promise.all([
    db.entries.toArray(),
    db.photos.toArray(),
  ]);
  const exportedPhotos: BackupPhoto[] = [];
  for (const photo of photos) {
    exportedPhotos.push({
      id: photo.id,
      entryId: photo.entryId,
      dataUrl: await blobToDataUrl(photo.blob),
    });
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    entries,
    photos: exportedPhotos,
  };
}

/** 纯文本 Markdown 导出：按日期升序，每条一个二级标题。 */
export function backupToMarkdown(backup: BackupFile): string {
  const entries = [...backup.entries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.createdAt.localeCompare(b.createdAt);
  });

  const lines: string[] = [
    '# 一页日记导出',
    '',
    `> 导出时间：${new Date(backup.exportedAt).toLocaleString('zh-CN')}，共 ${entries.length} 条`,
    '',
  ];

  for (const entry of entries) {
    lines.push(`## ${entry.date}`);
    const meta: string[] = [];
    const mood = findMark(MOODS, entry.mood);
    if (mood) meta.push(`心情：${mood.emoji} ${mood.label}`);
    const weather = findMark(WEATHERS, entry.weather);
    if (weather) meta.push(`天气：${weather.emoji} ${weather.label}`);
    if (entry.tags.length > 0) {
      meta.push(`标签：${entry.tags.map((tag) => `#${tag}`).join(' ')}`);
    }
    if (meta.length > 0) {
      lines.push('', `> ${meta.join(' · ')}`);
    }
    lines.push('', entry.content, '');
  }

  return lines.join('\n');
}

export function downloadFile(filename: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseEntry(value: unknown, index: number): DiaryEntry {
  const label = `第 ${index + 1} 条日记`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);

  const { id, date, content, tags, createdAt, updatedAt, mood, weather } = value;
  if (typeof id !== 'string' || id.length === 0) throw new Error(`${label}缺少 id`);
  if (typeof date !== 'string' || !isValidISODate(date)) throw new Error(`${label}的日期格式不正确`);
  if (typeof content !== 'string') throw new Error(`${label}缺少正文`);
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new Error(`${label}的标签格式不正确`);
  }
  if (typeof createdAt !== 'string' || typeof updatedAt !== 'string') {
    throw new Error(`${label}缺少创建/更新时间`);
  }
  if (mood !== undefined && typeof mood !== 'string') throw new Error(`${label}的心情字段格式不正确`);
  if (weather !== undefined && typeof weather !== 'string') {
    throw new Error(`${label}的天气字段格式不正确`);
  }

  const entry: DiaryEntry = {
    id,
    date,
    content,
    tags: tags.map((tag) => tag.trim()).filter(Boolean),
    createdAt,
    updatedAt,
  };
  if (typeof mood === 'string' && mood) entry.mood = mood;
  if (typeof weather === 'string' && weather) entry.weather = weather;
  return entry;
}

function parsePhoto(value: unknown, index: number): ParsedPhoto {
  const label = `第 ${index + 1} 张图片`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const { id, entryId, dataUrl } = value;
  if (typeof id !== 'string' || id.length === 0) throw new Error(`${label}缺少 id`);
  if (typeof entryId !== 'string' || entryId.length === 0) throw new Error(`${label}缺少 entryId`);
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw new Error(`${label}的图片数据格式不正确`);
  }
  return { id, entryId, blob: dataUrlToBlob(dataUrl) };
}

/** 完整校验备份结构；任何一项不合格都在写入前抛出，数据库不受影响。 */
export function validateBackup(input: unknown): ParsedBackup {
  if (!isRecord(input)) throw new Error('备份内容不是 JSON 对象');
  if (input.format !== BACKUP_FORMAT) throw new Error('这不是一页日记的备份文件（format 不匹配）');
  if (input.version !== BACKUP_VERSION) throw new Error(`不支持的备份版本：${String(input.version)}`);
  if (!Array.isArray(input.entries)) throw new Error('备份缺少 entries 列表');
  if (!Array.isArray(input.photos)) throw new Error('备份缺少 photos 列表');

  const entries = input.entries.map((item, index) => parseEntry(item, index));
  const photos = input.photos.map((item, index) => parsePhoto(item, index));
  return { entries, photos };
}

/** 按 id 合并写入；单个事务，任一步失败整体回滚。 */
export async function mergeBackup(parsed: ParsedBackup): Promise<{ entries: number; photos: number }> {
  return db.transaction('rw', db.entries, db.photos, async () => {
    const incomingEntryIds = new Set(parsed.entries.map((entry) => entry.id));
    const referencedEntryIds = new Set(parsed.photos.map((photo) => photo.entryId));

    const missing: string[] = [];
    for (const entryId of referencedEntryIds) {
      if (incomingEntryIds.has(entryId)) continue;
      const existing = await db.entries.get(entryId);
      if (!existing) missing.push(entryId);
    }
    if (missing.length > 0) {
      throw new Error(`有 ${missing.length} 张图片找不到对应日记，已取消导入`);
    }

    await db.entries.bulkPut(parsed.entries);
    if (parsed.photos.length > 0) {
      const now = new Date().toISOString();
      await db.photos.bulkPut(
        parsed.photos.map((photo) => ({
          id: photo.id,
          entryId: photo.entryId,
          blob: photo.blob,
          createdAt: now,
        })),
      );
    }
    return { entries: parsed.entries.length, photos: parsed.photos.length };
  });
}
