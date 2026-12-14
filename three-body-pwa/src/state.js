/**
 * 本地存档：只写本机 localStorage。
 * 只存已完成场景、作答次数、已观察点、纪元抉择与已见结局，
 * 其余数据（观测值、档案、成就、进度）全部派生。
 * 坏数据或不可用存储一律回退初始状态，不抛错、不写回坏值。
 */

import { SCENES_BY_ID } from './data/chapters.js';

export const STORAGE_KEY = 'three-body-explorer.v1';
export const STATE_VERSION = 2;
const MAX_OBSERVED_PER_SCENE = 12;
const MAX_FLAGS = 24;
const MAX_ENDINGS_SEEN = 8;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function clampInt(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

export function defaultState() {
  return {
    version: STATE_VERSION,
    scenes: {},
    drafts: {},
    lastSceneId: null,
    updatedAt: null,
    observed: {},
    flags: {},
    endingsSeen: [],
  };
}

export function normalizeState(raw) {
  const source = isPlainObject(raw) ? raw : {};
  const scenes = {};

  if (isPlainObject(source.scenes)) {
    for (const [sceneId, record] of Object.entries(source.scenes)) {
      if (!SCENES_BY_ID.has(sceneId) || !isPlainObject(record)) continue;
      scenes[sceneId] = {
        attempts: clampInt(record.attempts, 1, 999, 1),
        firstTry: record.firstTry === true,
        completedAt: typeof record.completedAt === 'string' ? record.completedAt : null,
      };
    }
  }

  const drafts = {};
  if (isPlainObject(source.drafts)) {
    for (const [sceneId, count] of Object.entries(source.drafts)) {
      if (!SCENES_BY_ID.has(sceneId) || scenes[sceneId]) continue;
      const attempts = clampInt(count, 0, 999, 0);
      if (attempts > 0) drafts[sceneId] = attempts;
    }
  }

  const observed = {};
  if (isPlainObject(source.observed)) {
    for (const [sceneId, list] of Object.entries(source.observed)) {
      const scene = SCENES_BY_ID.get(sceneId);
      if (!scene || !Array.isArray(list) || !Array.isArray(scene.observations)) continue;
      const known = new Set(scene.observations.map((item) => item.id));
      const ids = [];
      for (const id of list) {
        if (typeof id !== 'string' || !known.has(id) || ids.includes(id)) continue;
        ids.push(id);
        if (ids.length >= MAX_OBSERVED_PER_SCENE) break;
      }
      if (ids.length > 0) observed[sceneId] = ids;
    }
  }

  const flags = {};
  if (isPlainObject(source.flags)) {
    let count = 0;
    for (const [key, value] of Object.entries(source.flags)) {
      if (count >= MAX_FLAGS) break;
      if (typeof key !== 'string' || !key || key.length > 40) continue;
      if (typeof value !== 'string' || !value || value.length > 60) continue;
      flags[key] = value;
      count += 1;
    }
  }

  const endingsSeen = [];
  if (Array.isArray(source.endingsSeen)) {
    for (const id of source.endingsSeen) {
      if (typeof id !== 'string' || !id || endingsSeen.includes(id)) continue;
      endingsSeen.push(id);
      if (endingsSeen.length >= MAX_ENDINGS_SEEN) break;
    }
  }

  const lastSceneId =
    typeof source.lastSceneId === 'string' && SCENES_BY_ID.has(source.lastSceneId)
      ? source.lastSceneId
      : null;

  return {
    version: STATE_VERSION,
    scenes,
    drafts,
    lastSceneId,
    updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : null,
    observed,
    flags,
    endingsSeen,
  };
}

function getStore() {
  try {
    const store = globalThis.localStorage;
    return store && typeof store.getItem === 'function' ? store : null;
  } catch {
    return null;
  }
}

export function loadState() {
  const store = getStore();
  if (!store) return { state: defaultState(), issue: 'storage-unavailable' };

  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { state: defaultState(), issue: 'storage-unavailable' };
  }

  if (!raw) return { state: defaultState(), issue: null };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { state: defaultState(), issue: 'corrupted' };
  }

  const issue =
    isPlainObject(parsed) && (parsed.version === 1 || parsed.version === STATE_VERSION)
      ? null
      : 'shape';
  return { state: normalizeState(parsed), issue };
}

export function saveState(state) {
  const store = getStore();
  if (!store) return false;
  try {
    const normalized = normalizeState(state);
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...normalized, updatedAt: new Date().toISOString() })
    );
    return true;
  } catch {
    return false;
  }
}

export function clearState() {
  const store = getStore();
  if (!store) return false;
  try {
    store.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function createStore(initial) {
  let state = normalizeState(initial);
  const listeners = new Set();

  return {
    get() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update(updater) {
      const next = updater(state);
      state = normalizeState(next);
      saveState(state);
      for (const listener of listeners) listener(state);
      return state;
    },
    reset() {
      state = defaultState();
      clearState();
      for (const listener of listeners) listener(state);
      return state;
    },
    flush() {
      saveState(state);
    },
  };
}
