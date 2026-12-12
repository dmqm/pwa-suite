/**
 * 本地存档：localStorage 单键读写 + 状态校验降级
 *
 * 存档结构：
 * {
 *   schemaVersion: 1,
 *   records: { [spotId]: { status: 'want' | 'visited', visitDate, rating, note } },
 *   achievements: { [achievementId]: 'ISO 解锁时间' },
 *   dataVersion: '2024-12'
 * }
 */

export const STORAGE_KEY = 'travelSpots.state.v1';
export const SCHEMA_VERSION = 1;

const MAX_NOTE = 200;

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** 生成空存档 */
export function emptyState(dataVersion = '') {
  return { schemaVersion: SCHEMA_VERSION, records: {}, achievements: {}, dataVersion };
}

/** 校验并清洗单条景点记录；返回 null 表示该条无效 */
function sanitizeRecord(raw) {
  if (!isPlainObject(raw)) return null;
  const status = raw.status === 'visited' ? 'visited' : raw.status === 'want' ? 'want' : raw.status === 'todo' ? 'todo' : null;
  if (!status) return null;
  const record = { status };
  if (typeof raw.visitDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.visitDate)) {
    record.visitDate = raw.visitDate;
  }
  const rating = Number(raw.rating);
  if (Number.isInteger(rating) && rating >= 1 && rating <= 5) record.rating = rating;
  if (typeof raw.note === 'string' && raw.note.trim()) record.note = raw.note.slice(0, MAX_NOTE);
  return record;
}

/**
 * 清洗存档：结构不对时返回空存档并标记 issue
 * issue: null | 'corrupted' | 'shape'
 */
export function sanitizeState(raw, dataVersion) {
  if (!isPlainObject(raw)) return { state: emptyState(dataVersion), issue: 'corrupted' };
  if (!isPlainObject(raw.records) || !isPlainObject(raw.achievements)) {
    return { state: emptyState(dataVersion), issue: 'shape' };
  }

  const records = {};
  for (const [id, value] of Object.entries(raw.records)) {
    const clean = sanitizeRecord(value);
    if (clean) records[id] = clean;
  }

  const achievements = {};
  for (const [id, value] of Object.entries(raw.achievements)) {
    if (typeof value === 'string' && value) achievements[id] = value;
  }

  return {
    state: {
      schemaVersion: SCHEMA_VERSION,
      records,
      achievements,
      dataVersion: typeof raw.dataVersion === 'string' ? raw.dataVersion : dataVersion,
    },
    issue: null,
  };
}

/** 从 localStorage 读取存档；解析失败降级为空存档 */
export function loadState(dataVersion) {
  let text = null;
  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { state: emptyState(dataVersion), issue: 'storage-unavailable' };
  }
  if (!text) return { state: emptyState(dataVersion), issue: null };
  try {
    const parsed = JSON.parse(text);
    return sanitizeState(parsed, dataVersion);
  } catch {
    return { state: emptyState(dataVersion), issue: 'corrupted' };
  }
}

/** 到访记录校验：返回错误文案数组 */
export function validateVisit({ visitDate, rating, note }) {
  const errors = [];
  if (visitDate) {
    const parsed = new Date(`${visitDate}T00:00:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || Number.isNaN(parsed.getTime())) {
      errors.push('到访日期格式应为 YYYY-MM-DD');
    }
  }
  if (rating !== '' && rating !== null && rating !== undefined) {
    const value = Number(rating);
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      errors.push('评分只能填 1–5 星，或留空');
    }
  }
  if (note) {
    const length = [...note].length;
    if (length > MAX_NOTE) errors.push(`笔记最多 ${MAX_NOTE} 字（当前 ${length} 字）`);
  }
  return errors;
}

export const NOTE_LIMIT = MAX_NOTE;

export function todayString() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 景点状态：无记录即「未去」 */
export function statusOf(state, spotId) {
  const record = state.records[spotId];
  if (!record) return 'todo';
  return record.status === 'visited' ? 'visited' : record.status === 'want' ? 'want' : 'todo';
}

/** 创建状态容器：负责变更、持久化与订阅 */
export function createStore(dataVersion, initialState) {
  let state = initialState;
  const listeners = new Set();
  let saveTimer = null;

  function persist() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (err) {
        console.warn('[storage] 保存失败', err);
      }
    }, 120);
  }

  function emit() {
    for (const listener of listeners) listener(state);
  }

  function commit(next) {
    state = next;
    persist();
    emit();
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** 切换状态；记录字段随状态保留，切回「去过」时到访信息可恢复 */
    setStatus(spotId, status) {
      const records = { ...state.records };
      const prev = records[spotId] || {};
      const next = { status };
      if (prev.visitDate) next.visitDate = prev.visitDate;
      if (prev.rating) next.rating = prev.rating;
      if (prev.note) next.note = prev.note;
      if (status === 'visited' && !next.visitDate) next.visitDate = todayString();
      records[spotId] = next;
      commit({ ...state, records });
    },

    /** 保存到访记录（日期 / 评分 / 笔记），调用前需通过 validateVisit */
    saveVisit(spotId, { visitDate, rating, note }) {
      const records = { ...state.records };
      const prev = records[spotId] || { status: 'visited' };
      const next = { status: 'visited' };
      if (visitDate) next.visitDate = visitDate;
      const ratingValue = Number(rating);
      if (Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5) next.rating = ratingValue;
      const noteText = (note || '').trim();
      if (noteText) next.note = noteText;
      records[spotId] = { ...next };
      if (prev.visitDate && !visitDate) records[spotId].visitDate = prev.visitDate;
      commit({ ...state, records });
    },

    /** 解锁成就：取并集，返回本次新增的成就 ID */
    unlock(ids) {
      const achievements = { ...state.achievements };
      const unlockedAt = new Date().toISOString();
      const fresh = [];
      for (const id of ids) {
        if (!achievements[id]) {
          achievements[id] = unlockedAt;
          fresh.push(id);
        }
      }
      if (fresh.length) commit({ ...state, achievements });
      return fresh;
    },

    /** 导入备份：整份覆盖记录与成就 */
    replace({ records, achievements }) {
      commit({ ...state, records, achievements });
    },

    flush() {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (err) {
        console.warn('[storage] 保存失败', err);
      }
    },
  };
}
