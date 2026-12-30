// 每日一题：日期计算、每日元信息、每日题目生成与连胜统计。
// 所有日期均按本地时区处理，禁止用 toISOString() 直接截取日期。

import { generatePuzzle } from '../core/generator.js';
import { hashStringToSeed } from '../core/rng.js';

const DAILY_DIFFICULTY = 'medium';
const DAILY_SEED_PREFIX = 'jiuzhang-daily:';
const WEEKDAY_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
// getLastNDays 固定使用单字星期：周日为「日」，周一至周六为「一」…「六」。
const WEEKDAY_SINGLE = ['日', '一', '二', '三', '四', '五', '六'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * 将 Date 格式化为本地 YYYY-MM-DD。
 * 入参非法时回退到当前日期。
 */
export function getDateKey(date = new Date()) {
  let d = date;
  if (!(d instanceof Date)) {
    if (typeof d === 'number' || typeof d === 'string') {
      d = new Date(d);
    } else {
      d = new Date();
    }
  }
  if (Number.isNaN(d.getTime())) d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * 解析 YYYY-MM-DD 为本地正午的 Date（正午可避免夏令时切换导致的日期偏移）。
 * 非法日期或不存在的日期（如 2026-02-30）返回 null。
 */
function parseDateKey(dateKey) {
  if (typeof dateKey !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

function isValidDateKey(dateKey) {
  return parseDateKey(dateKey) !== null;
}

/**
 * 在本地日历上安全加减天数（跨月、跨年、闰年、夏令时均正确）。
 * dateKey 非法时返回 null；deltaDays 会被截断为整数。
 */
export function shiftDateKey(dateKey, deltaDays) {
  const d = parseDateKey(dateKey);
  if (!d) return null;
  const delta = Number.isFinite(Number(deltaDays)) ? Math.trunc(Number(deltaDays)) : 0;
  d.setDate(d.getDate() + delta);
  return getDateKey(d);
}

function partsFromKey(dateKey) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  return { year, month, day, date: d };
}

function normalizeDateKey(dateKey) {
  return isValidDateKey(dateKey) ? dateKey.trim() : getDateKey();
}

/**
 * 每日一题的元信息：
 * { dateKey, seed, difficulty: 'medium', weekday: '周三', displayDate: '12月30日' }
 */
export function getDailyMeta(dateKey = getDateKey()) {
  const key = normalizeDateKey(dateKey);
  const { month, day, date } = partsFromKey(key);
  const seed = hashStringToSeed(`${DAILY_SEED_PREFIX}${key}`);
  return {
    dateKey: key,
    seed,
    difficulty: DAILY_DIFFICULTY,
    weekday: WEEKDAY_FULL[date.getDay()],
    displayDate: `${month}月${day}日`,
  };
}

/**
 * 生成指定日期的每日一题。
 * 返回 generatePuzzle 的完整结果并附加 date（YYYY-MM-DD）。
 * 同一日期永远生成同一道题；不同日期 seed 不同。
 */
export function generateDailyPuzzle(dateKey = getDateKey()) {
  const meta = getDailyMeta(dateKey);
  const puzzleData = generatePuzzle({
    difficulty: DAILY_DIFFICULTY,
    seed: meta.seed,
  });
  return { ...puzzleData, date: meta.dateKey };
}

/**
 * 读取 stats.daily.completed 中某天的记录，不存在返回 null。
 */
export function getDailyRecord(stats, dateKey) {
  if (!stats || typeof stats !== 'object') return null;
  const completed = stats.daily && stats.daily.completed;
  if (!completed || typeof completed !== 'object' || Array.isArray(completed)) return null;
  if (typeof dateKey !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(completed, dateKey)) return null;
  const rec = completed[dateKey];
  return rec && typeof rec === 'object' ? rec : null;
}

function safeCompletedMap(completed) {
  if (!completed || typeof completed !== 'object' || Array.isArray(completed)) return new Map();
  const map = new Map();
  for (const key of Object.keys(completed)) {
    if (!isValidDateKey(key)) continue;
    const value = completed[key];
    if (!value) continue;
    map.set(key.trim(), value);
  }
  return map;
}

/**
 * 计算每日一题连续完成情况。
 * - todayDone：今天是否已完成
 * - current：今天已完成则从今天往前连续；今天未完成但昨天已完成则从昨天往前连续；否则 0
 * - best：历史上最长的连续自然日天数
 * 不修改入参，容忍 completed 缺失或非法。
 */
export function getDailyStreak(completed, todayKey = getDateKey()) {
  const key = normalizeDateKey(todayKey);
  const map = safeCompletedMap(completed);
  const todayDone = map.has(key);

  let current = 0;
  let cursor = todayDone ? key : shiftDateKey(key, -1);
  while (cursor && map.has(cursor)) {
    current += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // 最长连续天数：按日期升序扫描，相邻两天连续则累加。
  const sorted = [...map.keys()].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of sorted) {
    if (prev !== null && shiftDateKey(prev, 1) === k) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = k;
  }

  return { current, best, todayDone };
}

/**
 * 返回最近 count 天（含今天）的完成轨迹，按时间升序。
 * 每项：{ dateKey, weekday: '一'..'日', dayNumber, displayDate, done, isToday }
 */
export function getLastNDays(completed, todayKey = getDateKey(), count = 7) {
  const key = normalizeDateKey(todayKey);
  const map = safeCompletedMap(completed);
  let n = count === null || count === undefined ? 7 : Number.isFinite(Number(count)) ? Math.trunc(Number(count)) : 7;
  if (n <= 0) return [];
  // 防止 UI 误传极大值导致卡顿
  if (n > 400) n = 400;

  const result = [];
  for (let offset = n - 1; offset >= 0; offset -= 1) {
    const dateKey = shiftDateKey(key, -offset);
    if (!dateKey) continue;
    const { month, day, date } = partsFromKey(dateKey);
    result.push({
      dateKey,
      weekday: WEEKDAY_SINGLE[date.getDay()],
      dayNumber: day,
      displayDate: `${month}月${day}日`,
      done: map.has(dateKey),
      isToday: dateKey === key,
    });
  }
  return result;
}
