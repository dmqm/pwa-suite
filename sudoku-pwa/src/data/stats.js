// 成绩、每日记录与成就持久化的数据模型与纯函数更新逻辑。
// 所有更新函数均不修改入参，返回新的 stats 对象。

import { getDailyStreak } from './daily.js';
import { findNewAchievements, isKnownAchievement } from './achievements.js';

export const DIFFICULTY_IDS = Object.freeze(['easy', 'medium', 'hard', 'expert']);
const EPOCH_ISO = '1970-01-01T00:00:00.000Z';

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isValidDateKey(dateKey) {
  if (typeof dateKey !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, mo - 1, d, 12, 0, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

function toNonNegativeInt(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return 0;
}

function toBestMs(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  }
  return null;
}

function emptyDifficultyStats() {
  return { played: 0, won: 0, bestMs: null, totalMs: 0 };
}

/** 全新的默认成绩结构。每次调用返回独立对象。 */
export function defaultStats() {
  return {
    version: 1,
    games: {
      played: 0,
      won: 0,
      totalMs: 0,
      byDifficulty: {
        easy: emptyDifficultyStats(),
        medium: emptyDifficultyStats(),
        hard: emptyDifficultyStats(),
        expert: emptyDifficultyStats(),
      },
    },
    daily: { completed: {} },
    achievements: {},
    updatedAt: null,
  };
}

/**
 * 容错清洗：补全缺失字段、丢弃非法值与未知难度/未知成就，
 * 保留合法的每日记录、成就与各难度成绩。
 */
export function normalizeStats(raw) {
  let source = raw;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  const result = defaultStats();
  if (!isPlainObject(source)) return result;

  // games
  const rawGames = isPlainObject(source.games) ? source.games : {};
  const rawById = isPlainObject(rawGames.byDifficulty) ? rawGames.byDifficulty : {};
  let playedSum = 0;
  let wonSum = 0;
  let totalSum = 0;
  for (const id of DIFFICULTY_IDS) {
    const entry = isPlainObject(rawById[id]) ? rawById[id] : {};
    const played = toNonNegativeInt(entry.played);
    const won = toNonNegativeInt(entry.won);
    const totalMs = toNonNegativeInt(entry.totalMs);
    result.games.byDifficulty[id] = {
      played,
      won,
      bestMs: toBestMs(entry.bestMs),
      totalMs,
    };
    playedSum += played;
    wonSum += won;
    totalSum += totalMs;
  }
  // 顶层汇总若缺失/非法，则用各难度合计兜底；未知难度不进入模型。
  result.games.played = rawGames.played === undefined ? playedSum : toNonNegativeInt(rawGames.played);
  result.games.won = rawGames.won === undefined ? wonSum : toNonNegativeInt(rawGames.won);
  result.games.totalMs = rawGames.totalMs === undefined ? totalSum : toNonNegativeInt(rawGames.totalMs);

  // daily.completed
  const rawCompleted =
    isPlainObject(source.daily) && isPlainObject(source.daily.completed)
      ? source.daily.completed
      : {};
  for (const key of Object.keys(rawCompleted)) {
    if (!isValidDateKey(key)) continue;
    const rec = rawCompleted[key];
    if (!isPlainObject(rec)) continue;
    result.daily.completed[key] = {
      difficulty: 'medium',
      timeMs: toNonNegativeInt(rec.timeMs),
      mistakes: toNonNegativeInt(rec.mistakes),
      hintsUsed: toNonNegativeInt(rec.hintsUsed),
      completedAt:
        typeof rec.completedAt === 'string' && rec.completedAt.trim() !== ''
          ? rec.completedAt
          : EPOCH_ISO,
    };
  }

  // achievements：只保留已知成就
  const rawAch = isPlainObject(source.achievements) ? source.achievements : {};
  for (const id of Object.keys(rawAch)) {
    if (!isKnownAchievement(id)) continue;
    const rec = rawAch[id];
    if (rec === undefined || rec === null || rec === false) continue;
    let unlockedAt = EPOCH_ISO;
    if (typeof rec === 'string' && rec.trim() !== '') {
      unlockedAt = rec;
    } else if (isPlainObject(rec) && typeof rec.unlockedAt === 'string' && rec.unlockedAt.trim() !== '') {
      unlockedAt = rec.unlockedAt;
    }
    result.achievements[id] = { unlockedAt };
  }

  result.updatedAt =
    typeof source.updatedAt === 'string' && source.updatedAt.trim() !== ''
      ? source.updatedAt
      : null;

  return result;
}

function nowIso(options) {
  const now = options && typeof options === 'object' ? options.now : undefined;
  if (typeof now === 'string' && now.trim() !== '') return now;
  if (typeof now === 'number' && Number.isFinite(now)) return new Date(now).toISOString();
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString();
  return new Date().toISOString();
}

function isKnownDifficulty(difficulty) {
  return typeof difficulty === 'string' && DIFFICULTY_IDS.includes(difficulty);
}

/**
 * 记录一局开始：played += 1。纯函数。
 * 未知难度忽略，不做任何计数改动。
 *
 * options 可选：{ now: ISO 字符串 | Date | 毫秒时间戳 }
 */
export function recordGameStart(stats, difficulty, options = {}) {
  const next = normalizeStats(stats);
  if (!isKnownDifficulty(difficulty)) return next;
  next.games.played += 1;
  next.games.byDifficulty[difficulty].played += 1;
  next.updatedAt = nowIso(options);
  return next;
}

function isBetterDailyRecord(candidate, existing) {
  if (candidate.timeMs !== existing.timeMs) return candidate.timeMs < existing.timeMs;
  if (candidate.mistakes !== existing.mistakes) return candidate.mistakes < existing.mistakes;
  if (candidate.hintsUsed !== existing.hintsUsed) return candidate.hintsUsed < existing.hintsUsed;
  return false;
}

/**
 * 记录一局完成结果。纯函数。
 *
 * result：{ difficulty, mode='classic', date=null, timeMs, mistakes=0, hintsUsed=0 }
 * options 可选：{ now: ISO 字符串 | Date | 毫秒时间戳, todayKey }
 *
 * 返回：{ stats, isBest, newAchievements, daily }
 * - isBest：本次是否刷新该难度最佳时间（经典与每日统一口径，首次完成也算）
 * - daily：非每日模式为 null；每日模式为 { dateKey, firstToday, improved, streak }
 */
export function recordGameResult(stats, result, options = {}) {
  const next = normalizeStats(stats);
  const input = isPlainObject(result) ? result : {};
  const difficulty = input.difficulty;
  if (!isKnownDifficulty(difficulty)) {
    return { stats: next, isBest: false, newAchievements: [], daily: null };
  }

  const stamp = nowIso(options);
  const timeMs = toNonNegativeInt(input.timeMs);
  const mistakes = toNonNegativeInt(input.mistakes);
  const hintsUsed = toNonNegativeInt(input.hintsUsed);
  const mode = input.mode === 'daily' ? 'daily' : 'classic';
  const date = isValidDateKey(input.date) ? input.date : null;

  // 全局与该难度累计
  next.games.won += 1;
  next.games.totalMs += timeMs;
  const diffStats = next.games.byDifficulty[difficulty];
  diffStats.won += 1;
  diffStats.totalMs += timeMs;

  // 最佳时间（经典/每日统一）
  let isBest = false;
  if (diffStats.bestMs === null || timeMs < diffStats.bestMs) {
    diffStats.bestMs = timeMs;
    isBest = true;
  }

  // 每日模式记录（每天只保留一条最优记录）
  let dailyInfo = null;
  if (mode === 'daily' && date) {
    const candidate = {
      difficulty: 'medium',
      timeMs,
      mistakes,
      hintsUsed,
      completedAt: stamp,
    };
    const existing = next.daily.completed[date];
    let firstToday = false;
    let improved = false;
    if (!existing) {
      next.daily.completed[date] = candidate;
      firstToday = true;
      improved = true;
    } else if (isBetterDailyRecord(candidate, existing)) {
      next.daily.completed[date] = candidate;
      improved = true;
    }
    const todayKey = typeof options.todayKey === 'string' && isValidDateKey(options.todayKey)
      ? options.todayKey
      : date;
    const streak = getDailyStreak(next.daily.completed, todayKey);
    dailyInfo = { dateKey: date, firstToday, improved, streak };
  }

  next.updatedAt = stamp;

  // 成就判定：基于更新后的 stats + 本次 result / daily
  const achievementContext = {
    result: { difficulty, mode, date, timeMs, mistakes, hintsUsed },
    daily: dailyInfo,
    todayKey:
      (typeof options.todayKey === 'string' && isValidDateKey(options.todayKey) && options.todayKey) ||
      date ||
      undefined,
  };
  const newAchievements = findNewAchievements(next, achievementContext);
  for (const id of newAchievements) {
    next.achievements[id] = { unlockedAt: stamp };
  }

  return { stats: next, isBest, newAchievements, daily: dailyInfo };
}

/** 胜率（百分比原始数值 0–100）；played 为 0 时返回 null（UI 显示「—」）。 */
export function getWinRate(stats) {
  const games = stats && typeof stats === 'object' ? stats.games : null;
  if (!games || typeof games !== 'object') return null;
  const played = toNonNegativeInt(games.played);
  if (played <= 0) return null;
  const won = toNonNegativeInt(games.won);
  const rate = (won / played) * 100;
  return Math.max(0, Math.min(100, rate));
}

/** 某难度的最佳完成时间（毫秒），无记录返回 null。 */
export function getBestMs(stats, difficulty) {
  if (!stats || typeof stats !== 'object') return null;
  const games = stats.games;
  if (!games || typeof games !== 'object') return null;
  const by = games.byDifficulty;
  if (!by || typeof by !== 'object') return null;
  if (!isKnownDifficulty(difficulty)) return null;
  return toBestMs(by[difficulty] && by[difficulty].bestMs);
}

/** 累计开始局数。 */
export function getTotalPlayed(stats) {
  const games = stats && typeof stats === 'object' ? stats.games : null;
  if (!games || typeof games !== 'object') return 0;
  return toNonNegativeInt(games.played);
}

/** 读取某天每日一题记录，不存在返回 null。 */
export function getDailyRecord(stats, dateKey) {
  if (!stats || typeof stats !== 'object') return null;
  const completed = stats.daily && stats.daily.completed;
  if (!isPlainObject(completed) || typeof dateKey !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(completed, dateKey)) return null;
  const rec = completed[dateKey];
  return isPlainObject(rec) ? rec : null;
}

export function getTotalWon(stats) {
  const games = stats && typeof stats === 'object' ? stats.games : null;
  if (!games || typeof games !== 'object') return 0;
  return toNonNegativeInt(games.won);
}
