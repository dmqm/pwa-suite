import { shiftDateKey } from './daily.js';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function toNonNegInt(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.floor(value);
  return 0;
}

function pickNow(now) {
  if (typeof now === 'number' && Number.isFinite(now) && now >= 0) return Math.floor(now);
  return Date.now();
}

function normalizeCompletedDates(raw) {
  if (!Array.isArray(raw)) return [];
  const set = new Set();
  for (const item of raw) {
    if (typeof item === 'string' && DATE_KEY_RE.test(item)) set.add(item);
  }
  return Array.from(set).sort();
}

function longestStreak(dates) {
  let best = 0;
  let run = 0;
  let previous = null;
  for (const key of dates) {
    if (previous !== null && shiftDateKey(previous, 1) === key) run += 1;
    else run = 1;
    if (run > best) best = run;
    previous = key;
  }
  return best;
}

function normalizeRecords(raw) {
  const records = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return records;
  for (const [key, value] of Object.entries(raw)) {
    if (!DATE_KEY_RE.test(key)) continue;
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    records[key] = {
      score: toNonNegInt(value.score),
      maxTile: toNonNegInt(value.maxTile),
      moves: toNonNegInt(value.moves),
    };
  }
  return records;
}

export function defaultStats() {
  return {
    classic: {
      bestScore: 0,
      bestTile: 0,
      gamesPlayed: 0,
      wins: 0,
      totalMoves: 0,
      totalMerges: 0,
      highestCombo: 0,
    },
    daily: {
      bestScore: 0,
      bestTile: 0,
      highestCombo: 0,
      bestStreak: 0,
      completedDates: [],
      records: {},
    },
    updatedAt: 0,
  };
}

export function normalizeStats(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const classicSource =
    source.classic && typeof source.classic === 'object' && !Array.isArray(source.classic) ? source.classic : {};
  const dailySource = source.daily && typeof source.daily === 'object' && !Array.isArray(source.daily) ? source.daily : {};
  const completedDates = normalizeCompletedDates(dailySource.completedDates);
  const derivedBestStreak = longestStreak(completedDates);
  return {
    classic: {
      bestScore: toNonNegInt(classicSource.bestScore),
      bestTile: toNonNegInt(classicSource.bestTile),
      gamesPlayed: toNonNegInt(classicSource.gamesPlayed),
      wins: toNonNegInt(classicSource.wins),
      totalMoves: toNonNegInt(classicSource.totalMoves),
      totalMerges: toNonNegInt(classicSource.totalMerges),
      highestCombo: toNonNegInt(classicSource.highestCombo),
    },
    daily: {
      bestScore: toNonNegInt(dailySource.bestScore),
      bestTile: toNonNegInt(dailySource.bestTile),
      highestCombo: toNonNegInt(dailySource.highestCombo),
      bestStreak: Math.max(toNonNegInt(dailySource.bestStreak), derivedBestStreak),
      completedDates,
      records: normalizeRecords(dailySource.records),
    },
    updatedAt: toNonNegInt(source.updatedAt),
  };
}

export function recordClassicStart(stats, now = Date.now()) {
  const next = normalizeStats(stats);
  next.classic.gamesPlayed += 1;
  next.updatedAt = pickNow(now);
  return next;
}

export function recordClassicProgress(stats, { state, merges = 0, combo = 0, now = Date.now() } = {}) {
  const next = normalizeStats(stats);
  const score = toNonNegInt(state && state.score);
  const maxTile = toNonNegInt(state && state.maxTile);
  const mergeCount = toNonNegInt(merges);
  const comboValue = toNonNegInt(combo);
  next.classic.bestScore = Math.max(next.classic.bestScore, score);
  next.classic.bestTile = Math.max(next.classic.bestTile, maxTile);
  next.classic.totalMoves += 1;
  next.classic.totalMerges += mergeCount;
  next.classic.highestCombo = Math.max(next.classic.highestCombo, comboValue);
  next.updatedAt = pickNow(now);
  return next;
}

export function recordClassicWin(stats, now = Date.now()) {
  const next = normalizeStats(stats);
  next.classic.wins += 1;
  next.updatedAt = pickNow(now);
  return next;
}
