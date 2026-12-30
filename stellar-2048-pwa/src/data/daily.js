import { hashStringToSeed } from '../core/rng.js';

export const DAILY_GOAL = 256;
export const DAILY_SEED_PREFIX = 'stellar-2048-daily:';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad2(value) {
  return String(value).padStart(2, '0');
}

function normalizeDateKey(dateKey) {
  if (typeof dateKey !== 'string') return '';
  const value = dateKey.trim();
  return DATE_KEY_RE.test(value) ? value : '';
}

function toNonNegInt(value, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.floor(value);
  return fallback;
}

export function getDateKey(date = new Date()) {
  if (typeof date === 'string') return normalizeDateKey(date);
  let target;
  if (date instanceof Date) target = date;
  else if (typeof date === 'number' && Number.isFinite(date)) target = new Date(date);
  else target = new Date();
  if (Number.isNaN(target.getTime())) return '';
  return `${target.getFullYear()}-${pad2(target.getMonth() + 1)}-${pad2(target.getDate())}`;
}

export function shiftDateKey(dateKey, delta = 0) {
  const key = normalizeDateKey(dateKey);
  if (!key) return '';
  const [year, month, day] = key.split('-').map(Number);
  const days = Math.trunc(Number(delta) || 0);
  const shifted = new Date(Date.UTC(year, month - 1, day, 12, 0, 0) + days * 86400000);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

export function getDailySeed(dateKey) {
  return hashStringToSeed(DAILY_SEED_PREFIX + normalizeDateKey(dateKey));
}

export function getWeekdayLabel(dateKey) {
  const key = normalizeDateKey(dateKey);
  if (!key) return '';
  const [year, month, day] = key.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
  return WEEKDAY_LABELS[weekday] || '';
}

export function formatDateLabel(dateKey) {
  const key = normalizeDateKey(dateKey);
  if (!key) return '';
  const [, month, day] = key.split('-').map(Number);
  return `${month}月${day}日`;
}

export function getDailyMeta(dateKey, todayKey = getDateKey()) {
  const key = normalizeDateKey(dateKey);
  const today = normalizeDateKey(todayKey);
  const weekdayLabel = getWeekdayLabel(key);
  const displayDate = formatDateLabel(key);
  return {
    dateKey: key,
    seed: getDailySeed(key),
    goal: DAILY_GOAL,
    isToday: Boolean(key) && key === today,
    weekdayLabel,
    displayDate,
    fullLabel: key ? `${displayDate} · ${weekdayLabel}` : '',
  };
}

export function isDailyCompleted(state) {
  return Boolean(state && typeof state === 'object' && state.maxTile >= DAILY_GOAL);
}

function normalizeCompletedSet(completedDates) {
  const set = new Set();
  if (!Array.isArray(completedDates)) return set;
  for (const item of completedDates) {
    const key = normalizeDateKey(item);
    if (key) set.add(key);
  }
  return set;
}

export function getDailyStreak(completedDates, todayKey = getDateKey()) {
  const dates = normalizeCompletedSet(completedDates);
  const sorted = Array.from(dates).sort();

  let best = 0;
  let run = 0;
  let previous = null;
  for (const key of sorted) {
    if (previous !== null && shiftDateKey(previous, 1) === key) run += 1;
    else run = 1;
    if (run > best) best = run;
    previous = key;
  }

  const today = normalizeDateKey(todayKey);
  let current = 0;
  let anchor = '';
  if (today) {
    if (dates.has(today)) anchor = today;
    else {
      const yesterday = shiftDateKey(today, -1);
      if (dates.has(yesterday)) anchor = yesterday;
    }
  }
  if (anchor) {
    let cursor = anchor;
    while (dates.has(cursor)) {
      current += 1;
      cursor = shiftDateKey(cursor, -1);
    }
  }

  return { current, best };
}

export function getLastNDays(completedDates, todayKey = getDateKey(), n = 7) {
  const today = normalizeDateKey(todayKey) || getDateKey();
  const count = Number.isFinite(n) ? Math.max(0, Math.min(3660, Math.floor(n))) : 7;
  const dates = normalizeCompletedSet(completedDates);
  const days = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const dateKey = shiftDateKey(today, -offset);
    const [, , day] = dateKey.split('-').map(Number);
    days.push({
      dateKey,
      weekdayLabel: getWeekdayLabel(dateKey),
      dayNumber: day,
      done: dates.has(dateKey),
      isToday: dateKey === today,
    });
  }
  return days;
}

function cloneStatsForUpdate(stats) {
  const source = stats && typeof stats === 'object' && !Array.isArray(stats) ? stats : {};
  const classicSource =
    source.classic && typeof source.classic === 'object' && !Array.isArray(source.classic) ? source.classic : {};
  const dailySource = source.daily && typeof source.daily === 'object' && !Array.isArray(source.daily) ? source.daily : {};

  const completed = new Set();
  if (Array.isArray(dailySource.completedDates)) {
    for (const item of dailySource.completedDates) {
      const key = normalizeDateKey(item);
      if (key) completed.add(key);
    }
  }

  const records = {};
  if (dailySource.records && typeof dailySource.records === 'object' && !Array.isArray(dailySource.records)) {
    for (const [key, value] of Object.entries(dailySource.records)) {
      if (!DATE_KEY_RE.test(key) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
      records[key] = {
        score: toNonNegInt(value.score),
        maxTile: toNonNegInt(value.maxTile),
        moves: toNonNegInt(value.moves),
      };
    }
  }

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
      bestStreak: toNonNegInt(dailySource.bestStreak),
      completedDates: Array.from(completed).sort(),
      records,
    },
    updatedAt: toNonNegInt(source.updatedAt),
  };
}

function isBetterRecord(candidate, existing) {
  if (!existing) return true;
  if (candidate.score !== existing.score) return candidate.score > existing.score;
  if (candidate.maxTile !== existing.maxTile) return candidate.maxTile > existing.maxTile;
  return candidate.moves < existing.moves;
}

export function recordDailyProgress(
  stats,
  dateKey,
  state,
  { merges = 0, combo = 0, todayKey = getDateKey(), now = Date.now() } = {},
) {
  void merges;
  const next = cloneStatsForUpdate(stats);
  const daily = next.daily;
  const score = toNonNegInt(state && state.score);
  const maxTile = toNonNegInt(state && state.maxTile);
  const moves = toNonNegInt(state && state.moves);
  const comboValue = toNonNegInt(combo);

  daily.bestScore = Math.max(daily.bestScore, score);
  daily.bestTile = Math.max(daily.bestTile, maxTile);
  daily.highestCombo = Math.max(daily.highestCombo, comboValue);

  if (isDailyCompleted(state)) {
    const key = normalizeDateKey(dateKey);
    if (key) {
      const dates = new Set(daily.completedDates);
      dates.add(key);
      daily.completedDates = Array.from(dates).sort();
      const candidate = { score, maxTile, moves };
      if (isBetterRecord(candidate, daily.records[key])) {
        daily.records[key] = candidate;
      }
      const { best } = getDailyStreak(daily.completedDates, todayKey);
      daily.bestStreak = Math.max(daily.bestStreak, best);
    }
  }

  next.updatedAt = toNonNegInt(now, Date.now());
  return next;
}
