import { restoreGameState } from '../core/engine.js';
import { ACHIEVEMENTS } from './achievements.js';
import { defaultStats, normalizeStats } from './stats.js';

export const STORAGE_KEY = 'stellar-2048.v1';

const DATA_VERSION = 1;
const BACKUP_APP = 'stellar-2048';
const BACKUP_VERSION = 1;
const MAX_HISTORY = 20;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((item) => item.id));

function cloneJSON(value) {
  return JSON.parse(JSON.stringify(value));
}

export function defaultStorage() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch {
    // 访问 localStorage 可能抛错（隐私模式等），静默降级为 null
  }
  return null;
}

export function defaultSettings() {
  return { theme: 'system', sound: true, haptics: true, effects: 'full' };
}

export function normalizeSettings(raw) {
  const base = defaultSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const theme = raw.theme === 'system' || raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : base.theme;
  const sound = typeof raw.sound === 'boolean' ? raw.sound : base.sound;
  const haptics = typeof raw.haptics === 'boolean' ? raw.haptics : base.haptics;
  const effects = raw.effects === 'full' || raw.effects === 'lite' ? raw.effects : base.effects;
  return { theme, sound, haptics, effects };
}

export function defaultData() {
  return {
    version: DATA_VERSION,
    settings: defaultSettings(),
    stats: defaultStats(),
    achievements: {},
    classic: null,
    daily: null,
  };
}

function normalizeAchievements(raw) {
  const result = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  for (const id of ACHIEVEMENT_IDS) {
    if (!Object.prototype.hasOwnProperty.call(raw, id)) continue;
    const value = raw[id];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      result[id] = Math.floor(value);
    }
  }
  return result;
}

function normalizeSavedAt(raw) {
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 0;
}

function normalizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  const history = [];
  for (const item of rawHistory) {
    const restored = restoreGameState(item);
    if (restored) history.push(cloneJSON(restored));
  }
  return history.length > MAX_HISTORY ? history.slice(-MAX_HISTORY) : history;
}

function normalizeGameRecord(raw, { requireDateKey = false } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  let dateKey;
  if (requireDateKey) {
    if (typeof raw.dateKey !== 'string' || !DATE_KEY_RE.test(raw.dateKey)) return null;
    dateKey = raw.dateKey;
  }
  const restored = restoreGameState(raw.state);
  if (!restored) return null;
  const base = requireDateKey ? { dateKey } : {};
  return {
    ...base,
    state: cloneJSON(restored),
    history: normalizeHistory(raw.history),
    usedUndo: Boolean(raw.usedUndo),
    winCredited: Boolean(raw.winCredited),
    savedAt: normalizeSavedAt(raw.savedAt),
  };
}

function normalizeData(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    version: DATA_VERSION,
    settings: normalizeSettings(source.settings),
    stats: normalizeStats(source.stats),
    achievements: normalizeAchievements(source.achievements),
    classic: normalizeGameRecord(source.classic),
    daily: normalizeGameRecord(source.daily, { requireDateKey: true }),
  };
}

export function loadData(storage = defaultStorage()) {
  const fallback = defaultData();
  try {
    if (!storage || typeof storage.getItem !== 'function') return fallback;
    const raw = storage.getItem(STORAGE_KEY);
    if (typeof raw !== 'string' || raw.length === 0) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    return normalizeData(parsed);
  } catch {
    return fallback;
  }
}

export function saveData(data, storage = defaultStorage()) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    const normalized = normalizeData(data);
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function buildBackup(data, now = Date.now()) {
  const timestamp = typeof now === 'number' && Number.isFinite(now) ? now : Date.now();
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date(timestamp).toISOString(),
    data: normalizeData(data),
  };
}

function isValidBackupGameRecord(raw, { requireDateKey = false } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  if (requireDateKey) {
    if (typeof raw.dateKey !== 'string' || !DATE_KEY_RE.test(raw.dateKey)) return false;
  }
  if (!restoreGameState(raw.state)) return false;
  if (raw.history !== undefined && raw.history !== null) {
    if (!Array.isArray(raw.history)) return false;
    for (const item of raw.history) {
      if (!restoreGameState(item)) return false;
    }
  }
  return true;
}

export function validateBackup(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '备份文件格式不正确' };
  }
  if (raw.app !== BACKUP_APP) {
    return { ok: false, error: '不是星合 2048 的备份文件' };
  }
  if (raw.version !== BACKUP_VERSION) {
    return { ok: false, error: '备份文件版本不受支持' };
  }
  const data = raw.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: '备份文件缺少数据' };
  }
  if (data.classic !== undefined && data.classic !== null) {
    if (!isValidBackupGameRecord(data.classic)) {
      return { ok: false, error: '备份中的对局数据无效' };
    }
  }
  if (data.daily !== undefined && data.daily !== null) {
    if (!isValidBackupGameRecord(data.daily, { requireDateKey: true })) {
      return { ok: false, error: '备份中的对局数据无效' };
    }
  }
  return { ok: true, data: normalizeData(data) };
}

export function restoreBackup(raw, storage = defaultStorage()) {
  const checked = validateBackup(raw);
  if (!checked.ok) return checked;
  if (!saveData(checked.data, storage)) {
    return { ok: false, error: '写入本地存储失败' };
  }
  return { ok: true, data: checked.data };
}

export function clearAllData(storage = defaultStorage()) {
  try {
    if (storage && typeof storage.removeItem === 'function') storage.removeItem(STORAGE_KEY);
  } catch {
    // 删除失败静默降级
  }
  return defaultData();
}
