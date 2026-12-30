// 本地存储与备份：固定 key、容错读写、导入导出与整库恢复。
// 所有函数支持可选 storage 参数（默认取 globalThis.localStorage），
// 并容忍隐私模式、storage 抛错与损坏的 JSON。

import { restoreGame, serializeGame } from '../core/game.js';
import { defaultStats, normalizeStats } from './stats.js';

/** 固定存储键，任何地方都不要改名。 */
export const STORAGE_KEYS = Object.freeze({
  current: 'jiuzhang-sudoku.current.v1',
  settings: 'jiuzhang-sudoku.settings.v1',
  stats: 'jiuzhang-sudoku.stats.v1',
});

const BACKUP_APP = 'jiuzhang-sudoku';
const BACKUP_VERSION = 1;

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** 解析可用的 storage；显式传入 null/非法对象视为不可用。 */
function resolveStorage(storage) {
  if (storage !== undefined) {
    return storage && typeof storage.getItem === 'function' ? storage : null;
  }
  try {
    const ls = globalThis.localStorage;
    return ls && typeof ls.getItem === 'function' ? ls : null;
  } catch {
    return null;
  }
}

/** 安全读取字符串；不存在、不可用或抛错返回 null。 */
function safeGet(storage, key) {
  const s = resolveStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(key);
    return typeof raw === 'string' ? raw : null;
  } catch {
    return null;
  }
}

/** 安全写入；失败返回 false，不抛错。 */
function safeSet(storage, key, valueStr) {
  const s = resolveStorage(storage);
  if (!s) return false;
  try {
    if (typeof s.setItem !== 'function') return false;
    s.setItem(key, valueStr);
    return true;
  } catch {
    return false;
  }
}

/** 安全删除；失败返回 false，不抛错。 */
function safeRemove(storage, key) {
  const s = resolveStorage(storage);
  if (!s) return false;
  try {
    if (typeof s.removeItem !== 'function') return false;
    s.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 设置
// ---------------------------------------------------------------------------

/** 默认设置（每次返回新对象）。 */
export function defaultSettings() {
  return { theme: 'system', autoCheck: true, autoCleanNotes: true, sound: true, haptics: true };
}

/**
 * 清洗设置：theme 仅允许 system/light/dark，非法回退 system；
 * 布尔项非 boolean 时回退默认值。
 */
export function normalizeSettings(raw) {
  let source = raw;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  const defaults = defaultSettings();
  if (!isPlainObject(source)) return defaults;
  const theme =
    source.theme === 'light' || source.theme === 'dark' || source.theme === 'system'
      ? source.theme
      : defaults.theme;
  return {
    theme,
    autoCheck: typeof source.autoCheck === 'boolean' ? source.autoCheck : defaults.autoCheck,
    autoCleanNotes:
      typeof source.autoCleanNotes === 'boolean' ? source.autoCleanNotes : defaults.autoCleanNotes,
    sound: typeof source.sound === 'boolean' ? source.sound : defaults.sound,
    haptics: typeof source.haptics === 'boolean' ? source.haptics : defaults.haptics,
  };
}

/** 读取设置；缺失/损坏/存储不可用时返回默认设置。 */
export function loadSettings(storage) {
  const raw = safeGet(storage, STORAGE_KEYS.settings);
  if (raw === null) return defaultSettings();
  try {
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return defaultSettings();
  }
}

/** 保存设置（先清洗）；失败返回 false。 */
export function saveSettings(settings, storage) {
  const normalized = normalizeSettings(settings);
  let payload;
  try {
    payload = JSON.stringify(normalized);
  } catch {
    return false;
  }
  return safeSet(storage, STORAGE_KEYS.settings, payload);
}

// ---------------------------------------------------------------------------
// 进行中对局
// ---------------------------------------------------------------------------

/** 读取进行中对局，经 restoreGame 校验清洗；损坏或不可用返回 null。 */
export function loadCurrentGame(storage) {
  const raw = safeGet(storage, STORAGE_KEYS.current);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    const state = restoreGame(parsed);
    return state ?? null;
  } catch {
    return null;
  }
}

/** 保存进行中对局（不存运行时 DOM 等临时对象）；失败返回 false。 */
export function saveCurrentGame(state, storage) {
  if (!isPlainObject(state)) return false;
  let payload;
  try {
    const serialized = typeof serializeGame === 'function' ? serializeGame(state) : state;
    if (typeof serialized === 'string') {
      payload = serialized;
    } else if (isPlainObject(serialized)) {
      payload = JSON.stringify(serialized);
    } else {
      return false;
    }
  } catch {
    return false;
  }
  if (typeof payload !== 'string') return false;
  return safeSet(storage, STORAGE_KEYS.current, payload);
}

/** 清除进行中对局；失败返回 false。 */
export function clearCurrentGame(storage) {
  return safeRemove(storage, STORAGE_KEYS.current);
}

// ---------------------------------------------------------------------------
// 统计
// ---------------------------------------------------------------------------

/** 读取统计；缺失/损坏/不可用时返回默认统计。 */
export function loadStats(storage) {
  const raw = safeGet(storage, STORAGE_KEYS.stats);
  if (raw === null) return defaultStats();
  try {
    return normalizeStats(JSON.parse(raw));
  } catch {
    return defaultStats();
  }
}

/** 保存统计（先清洗）；失败返回 false。 */
export function saveStats(stats, storage) {
  const normalized = normalizeStats(stats);
  let payload;
  try {
    payload = JSON.stringify(normalized);
  } catch {
    return false;
  }
  return safeSet(storage, STORAGE_KEYS.stats, payload);
}

// ---------------------------------------------------------------------------
// 汇总读取 / 备份
// ---------------------------------------------------------------------------

/** 读取三个键对应的当前数据（容错，不抛错）。 */
export function readAllData(storage) {
  return {
    settings: loadSettings(storage),
    stats: loadStats(storage),
    current: loadCurrentGame(storage),
  };
}

/**
 * 构建备份对象。未传字段时从 storage（或默认 localStorage）读取当前数据。
 * 返回 { app:'jiuzhang-sudoku', version:1, exportedAt, data:{ settings, stats, current } }
 */
export function buildBackup(options = undefined, storage = undefined) {
  const opts = isPlainObject(options) ? options : {};
  const has = (key) => Object.prototype.hasOwnProperty.call(opts, key);
  const settings = has('settings') ? normalizeSettings(opts.settings) : loadSettings(storage);
  const stats = has('stats') ? normalizeStats(opts.stats) : loadStats(storage);
  const current = has('current')
    ? opts.current === null || opts.current === undefined
      ? null
      : opts.current
    : loadCurrentGame(storage);
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: { settings, stats, current },
  };
}

/**
 * 校验并清洗备份内容（接受对象或 JSON 字符串），不抛错。
 * 成功：{ ok:true, data:{ settings, stats, current } }
 * 失败：{ ok:false, error:'中文错误原因' }
 */
export function validateBackup(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    if (raw.trim() === '') return { ok: false, error: '备份内容为空' };
    try {
      obj = JSON.parse(raw);
    } catch {
      return { ok: false, error: '备份内容不是有效的 JSON' };
    }
  }
  if (!isPlainObject(obj)) {
    return { ok: false, error: '备份内容格式不正确，应为 JSON 对象' };
  }
  if (obj.app !== BACKUP_APP) {
    return { ok: false, error: '不是九章数独的备份文件（app 标识不匹配）' };
  }
  if (obj.version !== BACKUP_VERSION) {
    return { ok: false, error: `不支持的备份版本：${String(obj.version)}` };
  }
  const data = obj.data;
  if (!isPlainObject(data)) {
    return { ok: false, error: '备份缺少 data 数据' };
  }
  if (!isPlainObject(data.settings)) {
    return { ok: false, error: '备份数据缺少有效的 settings 设置' };
  }
  if (!isPlainObject(data.stats)) {
    return { ok: false, error: '备份数据缺少有效的 stats 统计' };
  }

  let current = null;
  if (data.current !== null && data.current !== undefined) {
    if (!isPlainObject(data.current)) {
      return { ok: false, error: '备份中的 current 对局数据格式不正确' };
    }
    try {
      current = restoreGame(data.current);
    } catch {
      current = null;
    }
    if (!current) {
      return { ok: false, error: '备份中的当前对局数据已损坏，无法恢复' };
    }
  }

  return {
    ok: true,
    data: {
      settings: normalizeSettings(data.settings),
      stats: normalizeStats(data.stats),
      current,
    },
  };
}

/**
 * 恢复备份：先校验；校验失败不改动现有数据。
 * 校验通过后完整写入 settings/stats，current 有则写入、没有则清除当前对局。
 * 任一写入失败会尽力回滚旧数据并返回 { ok:false, error }。
 */
export function restoreBackup(raw, storage) {
  const checked = validateBackup(raw);
  if (!checked.ok) return checked;
  const s = resolveStorage(storage);
  if (!s || typeof s.setItem !== 'function') {
    return { ok: false, error: '本地存储不可用，备份未能写入' };
  }

  const { settings, stats, current } = checked.data;
  const keys = [STORAGE_KEYS.settings, STORAGE_KEYS.stats, STORAGE_KEYS.current];
  // 记录旧值用于失败回滚
  const previous = keys.map((key) => {
    try {
      const value = s.getItem(key);
      return typeof value === 'string' ? value : null;
    } catch {
      return null;
    }
  });

  let ok = true;
  const writeJson = (key, value) => {
    try {
      if (value === null || value === undefined) {
        if (typeof s.removeItem !== 'function') return false;
        s.removeItem(key);
      } else {
        s.setItem(key, JSON.stringify(value));
      }
      return true;
    } catch {
      return false;
    }
  };
  if (ok) ok = writeJson(STORAGE_KEYS.settings, settings);
  if (ok) ok = writeJson(STORAGE_KEYS.stats, stats);
  if (ok) ok = writeJson(STORAGE_KEYS.current, current);

  if (!ok) {
    // 尽力回滚
    keys.forEach((key, i) => {
      try {
        if (previous[i] === null) {
          if (typeof s.removeItem === 'function') s.removeItem(key);
        } else if (typeof s.setItem === 'function') {
          s.setItem(key, previous[i]);
        }
      } catch {
        // 忽略回滚失败
      }
    });
    return { ok: false, error: '写入本地存储失败，备份未能恢复' };
  }

  return { ok: true, data: checked.data };
}

/** 删除九章数独自己的三个存储键，不影响其它应用或门户的 key。 */
export function clearAllData(storage) {
  const s = resolveStorage(storage);
  if (!s || typeof s.removeItem !== 'function') return false;
  let ok = true;
  for (const key of Object.values(STORAGE_KEYS)) {
    if (!safeRemove(storage, key)) ok = false;
  }
  return ok;
}
