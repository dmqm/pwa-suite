/**
 * 本机存档：localStorage 读写、逐字段校验与整体回退。
 * 键名沿用「应用名.用途.v1」惯例。
 */

import type { ChallengeId, MissionId } from './missions/types.ts';
import { MISSIONS } from './missions/index.ts';

export const PROGRESS_KEY = 'spaceOdyssey.progress.v1';
export const SETTINGS_KEY = 'spaceOdyssey.settings.v1';

export type QualityPref = 'auto' | 'high' | 'low';

export interface MissionBest {
  score: number;
  stars: number;
  /** 记录时间戳（毫秒） */
  at: number;
}

export interface Progress {
  /** 已解锁关卡数 1..关卡总数 */
  unlocked: number;
  best: Partial<Record<MissionId, MissionBest>>;
  /** 每关已获得的挑战勋章；只保存已获得项 */
  medals: Partial<Record<MissionId, ChallengeId[]>>;
  updatedAt: number;
}

export interface Settings {
  quality: QualityPref;
  muted: boolean;
}

/** 供 Node 断言注入的最简存储接口 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 合法关卡集合与解锁上限跟随关卡注册表，新增关卡无需改这里 */
const MISSION_IDS: MissionId[] = MISSIONS.map((mission) => mission.id);
const MAX_UNLOCKED = Math.max(1, MISSIONS.length);
const CHALLENGE_IDS: ChallengeId[] = ['precision', 'decisive', 'special'];
const QUALITY_VALUES: QualityPref[] = ['auto', 'high', 'low'];

function starsFor(score: number, thresholds: [number, number]): number {
  if (score >= thresholds[1]) return 3;
  if (score >= thresholds[0]) return 2;
  return 1;
}

export function defaultProgress(): Progress {
  return { unlocked: 1, best: {}, medals: {}, updatedAt: 0 };
}

export function defaultSettings(): Settings {
  return { quality: 'auto', muted: false };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function decodeBest(value: unknown): MissionBest | null {
  if (!isRecord(value)) return null;
  const { score, stars, at } = value;
  if (!isFiniteNumber(score) || score < 0 || score > 100) return null;
  if (!isFiniteNumber(stars) || stars < 1 || stars > 3 || !Number.isInteger(stars)) return null;
  if (!isFiniteNumber(at) || at < 0) return null;
  return { score: Math.round(score), stars, at };
}

function decodeMedals(value: unknown): Progress['medals'] | null {
  if (!isRecord(value)) return null;
  const decoded: Progress['medals'] = {};
  for (const key of Object.keys(value)) {
    if (!MISSION_IDS.includes(key as MissionId)) return null;
    const list = value[key];
    if (!Array.isArray(list)) return null;
    const ids: ChallengeId[] = [];
    for (const item of list) {
      if (typeof item !== 'string' || !CHALLENGE_IDS.includes(item as ChallengeId)) return null;
      const id = item as ChallengeId;
      if (ids.includes(id)) return null;
      ids.push(id);
    }
    decoded[key as MissionId] = ids;
  }
  return decoded;
}

/** 解析进度；任何字段非法都整体回退默认值 */
export function decodeProgress(text: string | null | undefined): Progress {
  if (!text) return defaultProgress();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return defaultProgress();
  }
  if (!isRecord(parsed)) return defaultProgress();

  const { unlocked, best, medals, updatedAt } = parsed;
  if (
    !isFiniteNumber(unlocked) ||
    !Number.isInteger(unlocked) ||
    unlocked < 1 ||
    unlocked > MAX_UNLOCKED
  ) {
    return defaultProgress();
  }
  if (!isRecord(best)) return defaultProgress();
  if (!isFiniteNumber(updatedAt) || updatedAt < 0) return defaultProgress();
  const decodedMedals = medals === undefined ? {} : decodeMedals(medals);
  if (!decodedMedals) return defaultProgress();

  const decodedBest: Partial<Record<MissionId, MissionBest>> = {};
  for (const key of Object.keys(best)) {
    if (!MISSION_IDS.includes(key as MissionId)) continue; // 未知关卡忽略，不算非法
    const entry = decodeBest(best[key]);
    if (!entry) return defaultProgress();
    // 星级必须与分数落入同一阈值区间
    const mission = MISSIONS.find((m) => m.id === key);
    if (mission && entry.stars !== starsFor(entry.score, mission.starThresholds)) {
      return defaultProgress();
    }
    decodedBest[key as MissionId] = entry;
  }

  // 跨字段一致性：有最佳记录的关卡必须已解锁；解锁数不得超过「已通关数 + 1」
  let completed = 0;
  for (const key of Object.keys(decodedBest) as MissionId[]) {
    const mission = MISSIONS.find((m) => m.id === key);
    if (!mission) return defaultProgress();
    if (mission.order > unlocked) return defaultProgress();
    completed = Math.max(completed, mission.order);
  }
  if (unlocked > Math.min(MAX_UNLOCKED, completed + 1)) return defaultProgress();

  return { unlocked, best: decodedBest, medals: decodedMedals, updatedAt };
}

export function decodeSettings(text: string | null | undefined): Settings {
  if (!text) return defaultSettings();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return defaultSettings();
  }
  if (!isRecord(parsed)) return defaultSettings();

  const { quality, muted } = parsed;
  if (typeof quality !== 'string' || !QUALITY_VALUES.includes(quality as QualityPref)) {
    return defaultSettings();
  }
  if (typeof muted !== 'boolean') return defaultSettings();
  return { quality: quality as QualityPref, muted };
}

export function encodeProgress(progress: Progress): string {
  return JSON.stringify(progress);
}

export function encodeSettings(settings: Settings): string {
  return JSON.stringify(settings);
}

function safeStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadProgress(storage?: StorageLike | null): Progress {
  const store = safeStorage(storage);
  if (!store) return defaultProgress();
  try {
    return decodeProgress(store.getItem(PROGRESS_KEY));
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress: Progress, storage?: StorageLike | null): boolean {
  const store = safeStorage(storage);
  if (!store) return false;
  try {
    store.setItem(PROGRESS_KEY, encodeProgress(progress));
    return true;
  } catch {
    // 隐私模式/配额不足时不崩
    return false;
  }
}

export function loadSettings(storage?: StorageLike | null): Settings {
  const store = safeStorage(storage);
  if (!store) return defaultSettings();
  try {
    return decodeSettings(store.getItem(SETTINGS_KEY));
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: Settings, storage?: StorageLike | null): boolean {
  const store = safeStorage(storage);
  if (!store) return false;
  try {
    store.setItem(SETTINGS_KEY, encodeSettings(settings));
    return true;
  } catch {
    return false;
  }
}

/** 通关后写入：解锁下一关（最多到最后一关）、刷新最佳分与星级 */
export function recordMissionResult(
  progress: Progress,
  result: {
    missionId: MissionId;
    order: number;
    score: number;
    stars: number;
    at: number;
    medals?: ChallengeId[];
  }
): Progress {
  const unlocked = Math.max(progress.unlocked, Math.min(MAX_UNLOCKED, result.order + 1));
  const prev = progress.best[result.missionId];
  const stars = Math.min(3, Math.max(1, Math.round(result.stars)));
  const score = Math.min(100, Math.max(0, Math.round(result.score)));
  const improved = !prev || score > prev.score || stars > prev.stars;
  const best = { ...progress.best };
  if (improved) {
    best[result.missionId] = { score, stars, at: result.at };
  }
  const medals = { ...(progress.medals ?? {}) };
  if (result.medals && result.medals.length > 0) {
    const earned = new Set<ChallengeId>(medals[result.missionId] ?? []);
    for (const id of result.medals) {
      if (CHALLENGE_IDS.includes(id)) earned.add(id);
    }
    medals[result.missionId] = [...earned];
  }
  return { unlocked, best, medals, updatedAt: result.at };
}

export function isUnlocked(progress: Progress, order: number): boolean {
  return order <= progress.unlocked;
}
