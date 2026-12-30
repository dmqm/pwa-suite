// 成就定义与判定（纯函数，不直接读写存储）。
// 注意：本模块不导入 stats.js，避免循环依赖。

import { getDailyStreak } from './daily.js';

/**
 * 7 个固定成就，顺序即 UI 展示顺序。
 * 每项：{ id, name, description, glyph }
 */
export const ACHIEVEMENTS = Object.freeze([
  Object.freeze({
    id: 'first-solve',
    name: '初解',
    description: '首次完成一局数独',
    glyph: '初',
  }),
  Object.freeze({
    id: 'no-hint',
    name: '一气呵成',
    description: '不使用提示完成一局',
    glyph: '成',
  }),
  Object.freeze({
    id: 'flawless',
    name: '明察秋毫',
    description: '零失误且零提示完成一局',
    glyph: '明',
  }),
  Object.freeze({
    id: 'master-solve',
    name: '登峰造极',
    description: '完成一局大师难度',
    glyph: '峰',
  }),
  Object.freeze({
    id: 'daily-3',
    name: '日拱一卒',
    description: '每日一题连续完成 3 天',
    glyph: '恒',
  }),
  Object.freeze({
    id: 'daily-7',
    name: '七日常明',
    description: '每日一题连续完成 7 天',
    glyph: '耀',
  }),
  Object.freeze({
    id: 'ten-wins',
    name: '十局成章',
    description: '累计完成 10 局',
    glyph: '章',
  }),
]);

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));

/** 按 id 查找成就元数据，未找到返回 null。 */
export function getAchievement(id) {
  const found = ACHIEVEMENTS.find((a) => a.id === id);
  return found ? { ...found } : null;
}

export function isKnownAchievement(id) {
  return ACHIEVEMENT_IDS.has(id);
}

function toCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function readUnlocked(stats) {
  const out = new Set();
  const raw = stats && typeof stats === 'object' ? stats.achievements : null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of Object.keys(raw)) {
    if (!ACHIEVEMENT_IDS.has(id)) continue;
    const rec = raw[id];
    if (rec) out.add(id);
  }
  return out;
}

function readCompleted(stats) {
  const c = stats && typeof stats === 'object' ? stats.daily && stats.daily.completed : null;
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
}

/**
 * 返回「尚未解锁且当前满足条件」的成就 id 数组（按 ACHIEVEMENTS 顺序）。
 *
 * context = { result, daily, todayKey }
 * - result：本次完成的结果（与 recordGameResult 的 result 同构）
 * - daily：recordGameResult 返回的每日信息（含 streak）或直接给 { streak }
 * - todayKey：计算每日连胜的基准日期，默认取 result.date / daily.dateKey / 今天
 */
export function findNewAchievements(stats, context = {}) {
  if (!stats || typeof stats !== 'object') return [];
  const ctx = context && typeof context === 'object' ? context : {};
  const result = ctx.result && typeof ctx.result === 'object' ? ctx.result : null;
  const daily = ctx.daily && typeof ctx.daily === 'object' ? ctx.daily : null;
  const unlocked = readUnlocked(stats);

  const won = toCount(stats.games && stats.games.won);

  // 每日连胜：同时参考 stats.daily.completed 与 context.daily.streak，取较大值。
  const todayKey = ctx.todayKey || (daily && daily.dateKey) || (result && result.date) || undefined;
  const derived = getDailyStreak(readCompleted(stats), todayKey);
  let streakMax = Math.max(derived.current, derived.best);
  if (daily && daily.streak && typeof daily.streak === 'object') {
    streakMax = Math.max(streakMax, toCount(daily.streak.current), toCount(daily.streak.best));
  }

  const hintsUsed = result ? (result.hintsUsed === undefined ? 0 : toCount(result.hintsUsed)) : null;
  const mistakes = result ? (result.mistakes === undefined ? 0 : toCount(result.mistakes)) : null;

  const conditions = {
    'first-solve': () => won >= 1,
    'no-hint': () => !!result && hintsUsed === 0,
    flawless: () => !!result && mistakes === 0 && hintsUsed === 0,
    'master-solve': () => !!result && result.difficulty === 'expert',
    'daily-3': () => streakMax >= 3,
    'daily-7': () => streakMax >= 7,
    'ten-wins': () => won >= 10,
  };

  const ids = [];
  for (const achievement of ACHIEVEMENTS) {
    if (unlocked.has(achievement.id)) continue;
    const check = conditions[achievement.id];
    if (check && check()) ids.push(achievement.id);
  }
  return ids;
}
