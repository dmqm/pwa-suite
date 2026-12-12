/** JSON 备份：导出结构与导入校验 */

import { SCHEMA_VERSION } from './store.js';

export const BACKUP_APP = 'travel-spots';

export function buildBackup(state) {
  return {
    app: BACKUP_APP,
    schemaVersion: SCHEMA_VERSION,
    dataVersion: state.dataVersion,
    exportedAt: new Date().toISOString(),
    records: state.records,
    achievements: state.achievements,
  };
}

export function backupFileName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `travel-spots-backup-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}.json`;
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 校验导入文本
 * @returns {{ok: true, records: object, achievements: object, dataVersion: string, counts: object} | {ok: false, error: string}}
 */
export function parseBackup(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: '文件不是合法的 JSON' };
  }
  if (!isPlainObject(raw)) return { ok: false, error: '文件内容不是 JSON 对象' };
  if (raw.app !== BACKUP_APP) return { ok: false, error: '不是本应用的备份文件（app 字段应为 travel-spots）' };
  if (typeof raw.schemaVersion !== 'number') return { ok: false, error: '缺少 schemaVersion 字段' };
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, error: `备份格式版本 ${raw.schemaVersion} 与当前版本 ${SCHEMA_VERSION} 不一致` };
  }
  if (!isPlainObject(raw.records)) return { ok: false, error: 'records 字段缺失或不是对象' };
  if (!isPlainObject(raw.achievements)) return { ok: false, error: 'achievements 字段缺失或不是对象' };

  const records = {};
  for (const [id, value] of Object.entries(raw.records)) {
    if (!isPlainObject(value)) return { ok: false, error: `records.${id} 不是对象` };
    if (value.status !== 'want' && value.status !== 'visited' && value.status !== 'todo') {
      return { ok: false, error: `records.${id}.status 只能是 todo / want / visited` };
    }
    if (value.visitDate !== undefined && typeof value.visitDate !== 'string') {
      return { ok: false, error: `records.${id}.visitDate 应为字符串` };
    }
    if (value.rating !== undefined && (typeof value.rating !== 'number' || value.rating < 1 || value.rating > 5)) {
      return { ok: false, error: `records.${id}.rating 应为 1–5 的数字` };
    }
    if (value.note !== undefined && typeof value.note !== 'string') {
      return { ok: false, error: `records.${id}.note 应为字符串` };
    }
    records[id] = { ...value };
  }

  const achievements = {};
  for (const [id, value] of Object.entries(raw.achievements)) {
    if (typeof value !== 'string' || !value) {
      return { ok: false, error: `achievements.${id} 应为解锁时间字符串` };
    }
    achievements[id] = value;
  }

  return {
    ok: true,
    records,
    achievements,
    dataVersion: typeof raw.dataVersion === 'string' ? raw.dataVersion : '',
    counts: { records: Object.keys(records).length, achievements: Object.keys(achievements).length },
  };
}
