/**
 * 本地存档：animalMatch.progress.v1 / animalMatch.settings.v1。
 * 只写本机 localStorage；坏数据或不可用存储一律回退到初始状态，不抛错、不回写坏值。
 * progress 里的 difficulty 缺失或非法时回退默认（轻松）档，旧存档无需迁移。
 */

import { DEFAULT_DIFFICULTY, difficultyIds } from './game/difficulty.js';

export const PROGRESS_KEY = 'animalMatch.progress.v1';
export const SETTINGS_KEY = 'animalMatch.settings.v1';

export function defaultProgress() {
  return {
    theme: null,
    level: 1,
    bestScore: 0,
    cleared: 0,
    difficulty: DEFAULT_DIFFICULTY,
    updatedAt: null,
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

/** 把任意输入清洗成合法存档；theme 必须是注册表里存在的 id，难度必须是已知档位 */
export function normalizeProgress(raw, themeIds) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const ids = Array.isArray(themeIds) ? themeIds : [];
  const theme = typeof source.theme === 'string' && ids.includes(source.theme) ? source.theme : null;
  const level =
    Number.isFinite(source.level) && source.level >= 1 ? Math.min(9999, Math.floor(source.level)) : 1;
  const bestScore =
    Number.isFinite(source.bestScore) && source.bestScore >= 0 ? Math.floor(source.bestScore) : 0;
  const cleared =
    Number.isFinite(source.cleared) && source.cleared >= 0 ? Math.floor(source.cleared) : 0;
  const difficulty = difficultyIds().includes(source.difficulty) ? source.difficulty : DEFAULT_DIFFICULTY;
  const updatedAt = typeof source.updatedAt === 'string' ? source.updatedAt : null;
  return { theme, level, bestScore, cleared, difficulty, updatedAt };
}

export function loadProgress(themeIds) {
  const store = getStore();
  if (!store) return defaultProgress();
  try {
    const raw = store.getItem(PROGRESS_KEY);
    if (!raw) return defaultProgress();
    return normalizeProgress(JSON.parse(raw), themeIds);
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress) {
  const store = getStore();
  if (!store) return false;
  try {
    const normalized = normalizeProgress(progress, null);
    const payload = {
      theme: progress?.theme ?? null,
      level: progress?.level ?? 1,
      bestScore: progress?.bestScore ?? 0,
      cleared: progress?.cleared ?? 0,
      difficulty: normalized.difficulty,
      updatedAt: new Date().toISOString(),
    };
    store.setItem(PROGRESS_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function normalizeSettings(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return { sound: source.sound !== false };
}

export function loadSettings() {
  const store = getStore();
  if (!store) return normalizeSettings(null);
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return normalizeSettings(null);
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return normalizeSettings(null);
  }
}

export function saveSettings(settings) {
  const store = getStore();
  if (!store) return false;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}
