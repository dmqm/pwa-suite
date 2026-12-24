/** 岁时记完整备份：把五个模块的既有备份结构合并进一个 JSON 文件。 */

import { db as healthDb } from '../modules/health/db/db';
import {
  buildBackupFile as buildHealthBackupFile,
  restoreBackup as restoreHealthBackup,
  validateBackup as validateHealthBackup,
  type BackupFile as HealthBackupFile,
  type ParsedBackup as ParsedHealthBackup,
  type RestoreResult as HealthRestoreResult,
} from '../modules/health/lib/backup';
import {
  buildBackup as buildDiaryBackup,
  mergeBackup as mergeDiaryBackup,
  validateBackup as validateDiaryBackup,
  type BackupFile as DiaryBackupFile,
  type ParsedBackup as ParsedDiaryBackup,
} from '../modules/diary/lib/backup';
import {
  buildThingsBackup,
  restoreThingsBackup,
  validateThingsBackup,
  type ThingsBackup,
} from '../modules/things/lib/backup';
import {
  buildVideoBackup,
  restoreVideoBackup,
  validateVideoBackup,
  type ParsedVideoBackup,
  type VideoBackupFile,
} from '../modules/video/lib/backup';
import { buildHabitBackup, validateHabitBackup } from '../modules/habit/lib/backup';
import { decryptLocal, wrapLocalEncryptedBackup } from '../modules/habit/lib/crypto';
import { habitStore, readHabitStorage } from '../modules/habit/lib/store';
import type { HabitBackup } from '../modules/habit/types';

export const FULL_BACKUP_FORMAT = 'life-log-pwa-backup';
export const FULL_BACKUP_VERSION = 1;

export interface FullBackupModules {
  diary: DiaryBackupFile;
  things: ThingsBackup;
  video: VideoBackupFile;
  health: HealthBackupFile;
  habit: HabitBackup;
}

export interface FullBackupFile {
  format: typeof FULL_BACKUP_FORMAT;
  version: typeof FULL_BACKUP_VERSION;
  exportedAt: string;
  modules: FullBackupModules;
}

export interface ParsedFullBackup {
  diary: ParsedDiaryBackup;
  things: ThingsBackup;
  video: ParsedVideoBackup;
  health: ParsedHealthBackup;
  habit: HabitBackup;
}

export interface FullRestoreResult {
  diary: { entries: number; photos: number };
  things: { items: number; categories: number; locations: number };
  video: { videos: number; posters: number };
  health: HealthRestoreResult;
  habit: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : '未知错误';
}

function validateSection<T>(label: string, validate: () => T): T {
  try {
    return validate();
  } catch (error) {
    throw new Error(`${label}：${messageOf(error)}`, { cause: error });
  }
}

async function buildHealthBackup(): Promise<HealthBackupFile> {
  const [metricDefs, measurements, journals, digests, settings] = await Promise.all([
    healthDb.metricDefs.toArray(),
    healthDb.measurements.toArray(),
    healthDb.journals.toArray(),
    healthDb.digests.toArray(),
    healthDb.settings.toArray(),
  ]);
  return buildHealthBackupFile({
    metricDefs,
    measurements,
    journals,
    digests,
    settings,
  });
}

/** 组装五个模块的完整备份对象。 */
export async function buildFullBackup(): Promise<FullBackupFile> {
  const [diary, things, video, health] = await Promise.all([
    buildDiaryBackup(),
    buildThingsBackup(),
    buildVideoBackup(),
    buildHealthBackup(),
  ]);
  const habit = buildHabitBackup(readHabitStorage().state);
  return {
    format: FULL_BACKUP_FORMAT,
    version: FULL_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    modules: { diary, things, video, health, habit },
  };
}

/** 生成完整备份文本；密码非空时用旧小日常兼容的本地加密外壳加密整份文件。 */
export async function buildFullBackupText(
  password?: string,
): Promise<{ text: string; encrypted: boolean; backup: FullBackupFile }> {
  const backup = await buildFullBackup();
  const json = JSON.stringify(backup, null, 2);
  const trimmed = password?.trim() ?? '';
  if (trimmed.length > 0) {
    const envelope = await wrapLocalEncryptedBackup(json, trimmed);
    return { text: JSON.stringify(envelope, null, 2), encrypted: true, backup };
  }
  return { text: json, encrypted: false, backup };
}

/** 解密本地加密备份外壳，返回其中的 JSON 对象。 */
export async function decryptBackupEnvelope(data: string, password: string): Promise<unknown> {
  const plaintext = await decryptLocal(data, password);
  try {
    return JSON.parse(plaintext);
  } catch {
    throw new Error('解密后的备份内容不是有效的 JSON');
  }
}

export function isFullBackupFormat(raw: unknown): boolean {
  return isRecord(raw) && raw.format === FULL_BACKUP_FORMAT;
}

/** 完整校验五个模块；任何一项不合格都在写入前抛出带模块名的中文错误。 */
export function validateFullBackup(input: unknown): ParsedFullBackup {
  if (!isRecord(input)) throw new Error('备份内容不是 JSON 对象');
  if (input.format !== FULL_BACKUP_FORMAT) throw new Error('这不是岁时记完整备份文件（format 不匹配）');
  if (input.version !== FULL_BACKUP_VERSION) {
    throw new Error(`不支持的完整备份版本：${String(input.version)}`);
  }
  if (!isRecord(input.modules)) throw new Error('完整备份缺少 modules 对象');
  const modules = input.modules;

  return {
    diary: validateSection('日记', () => validateDiaryBackup(modules.diary)),
    things: validateSection('物品', () => validateThingsBackup(modules.things)),
    video: validateSection('影音', () => validateVideoBackup(modules.video)),
    health: validateSection('健康', () => validateHealthBackup(modules.health)),
    habit: validateSection('打卡', () => validateHabitBackup(modules.habit)),
  };
}

/** 恢复五个模块：日记按 ID 合并，其余模块整体替换。 */
export async function restoreFullBackup(parsed: ParsedFullBackup): Promise<FullRestoreResult> {
  let diary: { entries: number; photos: number };
  try {
    diary = await mergeDiaryBackup(parsed.diary);
  } catch (error) {
    throw new Error(`恢复日记：${messageOf(error)}`, { cause: error });
  }
  try {
    await restoreThingsBackup(parsed.things);
  } catch (error) {
    throw new Error(`恢复物品：${messageOf(error)}`, { cause: error });
  }
  try {
    await restoreVideoBackup(parsed.video);
  } catch (error) {
    throw new Error(`恢复影音：${messageOf(error)}`, { cause: error });
  }
  let health: HealthRestoreResult;
  try {
    health = await restoreHealthBackup(healthDb, parsed.health);
  } catch (error) {
    throw new Error(`恢复健康：${messageOf(error)}`, { cause: error });
  }
  habitStore.replaceFromBackup(parsed.habit);
  return {
    diary,
    things: {
      items: parsed.things.items.length,
      categories: parsed.things.categories.length,
      locations: parsed.things.locations.length,
    },
    video: {
      videos: parsed.video.videos.length,
      posters: parsed.video.posters.length,
    },
    health,
    habit: parsed.habit.habits.length,
  };
}
