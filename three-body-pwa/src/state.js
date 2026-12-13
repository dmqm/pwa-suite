/**
 * 本地存档：只写本机 localStorage。
 * 只存已完成场景与未完成场景的作答次数，其余数据（观测值、档案、进度）全部派生。
 * 坏数据或不可用存储一律回退初始状态，不抛错、不写回坏值。
 */

import { SCENES_BY_ID } from './data/chapters.js';

export const STORAGE_KEY = 'three-body-explorer.v1';
export const STATE_VERSION = 1;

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

  const issue = isPlainObject(parsed) && parsed.version === STATE_VERSION ? null : 'shape';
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
