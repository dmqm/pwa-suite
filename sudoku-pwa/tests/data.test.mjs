// 数据与存档层测试（node:test，不依赖真实浏览器）
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORAGE_KEYS,
  defaultSettings,
  normalizeSettings,
  loadSettings,
  saveSettings,
  loadCurrentGame,
  saveCurrentGame,
  clearCurrentGame,
  loadStats,
  saveStats,
  readAllData,
  buildBackup,
  validateBackup,
  restoreBackup,
  clearAllData,
} from '../src/data/storage.js';
import {
  getDateKey,
  shiftDateKey,
  getDailyMeta,
  generateDailyPuzzle,
  getDailyRecord,
  getDailyStreak,
  getLastNDays,
} from '../src/data/daily.js';
import {
  defaultStats,
  normalizeStats,
  recordGameStart,
  recordGameResult,
  getWinRate,
  getBestMs,
  getTotalPlayed,
  getDailyRecord as getStatsDailyRecord,
} from '../src/data/stats.js';
import {
  ACHIEVEMENTS,
  getAchievement,
  findNewAchievements,
} from '../src/data/achievements.js';
import { generatePuzzle } from '../src/core/generator.js';
import { createGame } from '../src/core/game.js';

// ---------------------------------------------------------------------------
// 测试工具
// ---------------------------------------------------------------------------

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(String(key)) ? map.get(String(key)) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(String(key));
    },
    clear() {
      map.clear();
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    get length() {
      return map.size;
    },
    dump() {
      return Object.fromEntries(map);
    },
  };
}

function createThrowingStorage() {
  return {
    getItem() {
      throw new Error('storage denied');
    },
    setItem() {
      throw new Error('storage denied');
    },
    removeItem() {
      throw new Error('storage denied');
    },
    key() {
      throw new Error('storage denied');
    },
    get length() {
      throw new Error('storage denied');
    },
  };
}

/** 生成一局用于存档往返的合法游戏状态。 */
function makeGameState() {
  const puzzle = generatePuzzle({ difficulty: 'easy', seed: 20261230 });
  const state = createGame(puzzle, { mode: 'classic' });
  return state;
}

/** 只在测试里使用的数独解计数（验证每日题目唯一解）。 */
function countSolutions(puzzle, limit = 2) {
  const grid = Array.from(puzzle);
  let count = 0;
  function candidates(index) {
    const row = Math.floor(index / 9);
    const col = index % 9;
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    const used = new Set();
    for (let i = 0; i < 9; i += 1) {
      used.add(grid[row * 9 + i]);
      used.add(grid[i * 9 + col]);
    }
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) used.add(grid[(br + r) * 9 + bc + c]);
    }
    const out = [];
    for (let v = 1; v <= 9; v += 1) if (!used.has(v)) out.push(v);
    return out;
  }
  function solve() {
    if (count >= limit) return;
    // 选候选最少的空格（MRV）
    let best = -1;
    let bestCands = null;
    for (let i = 0; i < 81; i += 1) {
      if (grid[i] !== 0) continue;
      const cands = candidates(i);
      if (cands.length === 0) return;
      if (!bestCands || cands.length < bestCands.length) {
        best = i;
        bestCands = cands;
        if (cands.length === 1) break;
      }
    }
    if (best === -1) {
      count += 1;
      return;
    }
    for (const v of bestCands) {
      grid[best] = v;
      solve();
      grid[best] = 0;
      if (count >= limit) return;
    }
  }
  solve();
  return count;
}

function isValidSolvedGrid(solution) {
  if (!Array.isArray(solution) || solution.length !== 81) return false;
  for (let r = 0; r < 9; r += 1) {
    const row = new Set();
    const col = new Set();
    const box = new Set();
    for (let i = 0; i < 9; i += 1) {
      row.add(solution[r * 9 + i]);
      col.add(solution[i * 9 + r]);
      const br = Math.floor(r / 3) * 3 + Math.floor(i / 3);
      const bc = (r % 3) * 3 + (i % 3);
      box.add(solution[br * 9 + bc]);
    }
    if (row.size !== 9 || col.size !== 9 || box.size !== 9) return false;
  }
  return solution.every((v) => Number.isInteger(v) && v >= 1 && v <= 9);
}

// ---------------------------------------------------------------------------
// storage：设置
// ---------------------------------------------------------------------------

test('STORAGE_KEYS 固定且不被改名', () => {
  assert.equal(STORAGE_KEYS.current, 'jiuzhang-sudoku.current.v1');
  assert.equal(STORAGE_KEYS.settings, 'jiuzhang-sudoku.settings.v1');
  assert.equal(STORAGE_KEYS.stats, 'jiuzhang-sudoku.stats.v1');
  assert.ok(Object.isFrozen(STORAGE_KEYS));
});

test('defaultSettings 返回独立默认对象', () => {
  const a = defaultSettings();
  const b = defaultSettings();
  assert.deepEqual(a, {
    theme: 'system',
    autoCheck: true,
    autoCleanNotes: true,
    sound: true,
    haptics: true,
  });
  assert.notEqual(a, b);
  a.sound = false;
  assert.equal(b.sound, true);
});

test('normalizeSettings 清洗非法值并保持合法值', () => {
  assert.deepEqual(normalizeSettings(null), defaultSettings());
  assert.deepEqual(normalizeSettings('not-json'), defaultSettings());
  assert.deepEqual(normalizeSettings([]), defaultSettings());
  assert.deepEqual(normalizeSettings({ theme: 'neon', autoCheck: 'yes', sound: 1 }), defaultSettings());
  assert.deepEqual(
    normalizeSettings({ theme: 'dark', autoCheck: false, autoCleanNotes: false, sound: false, haptics: false }),
    { theme: 'dark', autoCheck: false, autoCleanNotes: false, sound: false, haptics: false }
  );
  assert.equal(normalizeSettings({ theme: 'light' }).theme, 'light');
  assert.equal(normalizeSettings({ theme: 'system', sound: false }).sound, false);
});

test('settings 保存→读取往返、损坏 JSON 回退默认、非法值清洗', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadSettings(storage), defaultSettings());
  const saved = { theme: 'dark', autoCheck: false, autoCleanNotes: true, sound: false, haptics: true };
  assert.equal(saveSettings(saved, storage), true);
  assert.deepEqual(loadSettings(storage), saved);

  storage.setItem(STORAGE_KEYS.settings, '{broken json');
  assert.deepEqual(loadSettings(storage), defaultSettings());

  storage.setItem(STORAGE_KEYS.settings, JSON.stringify({ theme: 'purple', sound: 'loud' }));
  assert.deepEqual(loadSettings(storage), defaultSettings());
});

test('storage 抛错或不可用时读写不崩溃', () => {
  const bad = createThrowingStorage();
  assert.deepEqual(loadSettings(bad), defaultSettings());
  assert.equal(saveSettings({ theme: 'dark' }, bad), false);
  assert.equal(loadCurrentGame(bad), null);
  assert.equal(saveCurrentGame(makeGameState(), bad), false);
  assert.equal(clearCurrentGame(bad), false);
  assert.deepEqual(loadStats(bad), defaultStats());
  assert.equal(saveStats(defaultStats(), bad), false);
  assert.equal(clearAllData(bad), false);

  // 显式 null / 无 storage 对象也被安全处理
  assert.deepEqual(loadSettings(null), defaultSettings());
  assert.equal(saveSettings(defaultSettings(), null), false);
  assert.equal(loadCurrentGame(null), null);
  assert.equal(saveCurrentGame(makeGameState(), null), false);
  assert.equal(clearAllData(null), false);
});

test('默认从 globalThis.localStorage 读写；localStorage 抛错时安全降级', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = createMemoryStorage();
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: storage,
    });
    assert.equal(saveSettings({ theme: 'dark' }, undefined), true);
    assert.equal(loadSettings().theme, 'dark');
    assert.equal(storage.getItem(STORAGE_KEYS.settings).includes('"dark"'), true);

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    assert.deepEqual(loadSettings(), defaultSettings());
    assert.equal(saveSettings(defaultSettings()), false);
    assert.equal(loadCurrentGame(), null);
    assert.equal(loadStats().version, 1);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

// ---------------------------------------------------------------------------
// storage：当前对局
// ---------------------------------------------------------------------------

test('current 保存→读取往返，损坏 JSON 返回 null，clearCurrentGame 删除键', () => {
  const storage = createMemoryStorage();
  assert.equal(loadCurrentGame(storage), null);

  const state = makeGameState();
  assert.equal(saveCurrentGame(state, storage), true);
  assert.equal(typeof storage.getItem(STORAGE_KEYS.current), 'string');
  const loaded = loadCurrentGame(storage);
  assert.ok(loaded, '应能读回合法对局');
  assert.equal(typeof loaded, 'object');

  storage.setItem(STORAGE_KEYS.current, '{not json');
  assert.equal(loadCurrentGame(storage), null);

  storage.setItem(STORAGE_KEYS.current, JSON.stringify({ hello: 'world' }));
  assert.equal(loadCurrentGame(storage), null);

  storage.setItem(STORAGE_KEYS.current, 'null');
  assert.equal(loadCurrentGame(storage), null);

  assert.equal(saveCurrentGame(null, storage), false);
  assert.equal(clearCurrentGame(storage), true);
  assert.equal(storage.getItem(STORAGE_KEYS.current), null);
});

// ---------------------------------------------------------------------------
// storage：统计与备份
// ---------------------------------------------------------------------------

test('stats 保存→读取往返，损坏 JSON 回退默认', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadStats(storage), defaultStats());
  const stats = recordGameStart(defaultStats(), 'medium');
  assert.equal(saveStats(stats, storage), true);
  const loaded = loadStats(storage);
  assert.equal(loaded.games.played, 1);
  assert.equal(loaded.games.byDifficulty.medium.played, 1);

  storage.setItem(STORAGE_KEYS.stats, '>>broken');
  assert.deepEqual(loadStats(storage), defaultStats());
});

test('buildBackup → JSON → validateBackup/restoreBackup 往返一致', () => {
  const state = makeGameState();
  const settings = { theme: 'light', autoCheck: false, autoCleanNotes: true, sound: false, haptics: false };
  let stats = recordGameStart(defaultStats(), 'easy');
  stats = recordGameResult(stats, { difficulty: 'easy', mode: 'classic', timeMs: 50000, mistakes: 0, hintsUsed: 0 }).stats;

  const backup = buildBackup({ settings, stats, current: state });
  assert.equal(backup.app, 'jiuzhang-sudoku');
  assert.equal(backup.version, 1);
  assert.equal(typeof backup.exportedAt, 'string');
  assert.ok(!Number.isNaN(Date.parse(backup.exportedAt)));
  assert.deepEqual(backup.data.settings, settings);

  const json = JSON.stringify(backup);
  const validated = validateBackup(json);
  assert.equal(validated.ok, true);
  assert.deepEqual(validated.data.settings, settings);
  assert.equal(validated.data.stats.games.won, 1);
  assert.equal(validated.data.stats.games.byDifficulty.easy.bestMs, 50000);
  assert.ok(validated.data.current);

  const target = createMemoryStorage();
  const restored = restoreBackup(json, target);
  assert.equal(restored.ok, true);
  assert.deepEqual(loadSettings(target), settings);
  assert.equal(loadStats(target).games.won, 1);
  assert.ok(loadCurrentGame(target));

  // 备份没有 current 时，恢复应清除目标已有的当前对局
  const backupNoCurrent = buildBackup({ settings, stats, current: null });
  assert.equal(restoreBackup(JSON.stringify(backupNoCurrent), target).ok, true);
  assert.equal(loadCurrentGame(target), null);
  assert.equal(target.getItem(STORAGE_KEYS.current), null);
});

test('buildBackup 不传字段时从 storage 读取当前数据', () => {
  const storage = createMemoryStorage();
  saveSettings({ theme: 'dark' }, storage);
  saveStats(recordGameStart(defaultStats(), 'hard'), storage);
  assert.equal(saveCurrentGame(makeGameState(), storage), true);

  const backup = buildBackup(undefined, storage);
  assert.equal(backup.data.settings.theme, 'dark');
  assert.equal(backup.data.stats.games.played, 1);
  assert.ok(backup.data.current);
  assert.equal(validateBackup(backup).ok, true);

  // 默认参数（空对象）同样从 storage 读取
  const backup2 = buildBackup({}, storage);
  assert.equal(backup2.data.settings.theme, 'dark');
  assert.equal(backup2.data.stats.games.played, 1);
});

test('validateBackup 对非法 app/版本/JSON/结构返回 ok:false 与中文错误', () => {
  const cases = [
    ['{bad json', 'JSON'],
    ['', '空'],
    [null, '格式'],
    [[], '格式'],
    ['[]', '格式'],
    [42, '格式'],
  ];
  for (const [raw, keyword] of cases) {
    const res = validateBackup(raw);
    assert.equal(res.ok, false);
    assert.equal(typeof res.error, 'string');
    assert.ok(res.error.includes(keyword), `错误信息应包含「${keyword}」：${res.error}`);
  }
  const base = {
    app: 'jiuzhang-sudoku',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { settings: defaultSettings(), stats: defaultStats(), current: null },
  };
  assert.equal(validateBackup({ ...base, app: 'other-app' }).ok, false);
  assert.equal(validateBackup({ ...base, version: 2 }).ok, false);
  assert.equal(validateBackup({ ...base, data: null }).ok, false);
  assert.equal(validateBackup({ ...base, data: [] }).ok, false);
  assert.equal(validateBackup({ ...base, data: { stats: defaultStats(), current: null } }).ok, false);
  assert.equal(validateBackup({ ...base, data: { settings: defaultSettings(), current: null } }).ok, false);
  assert.equal(validateBackup({ ...base, data: { settings: defaultSettings(), stats: defaultStats(), current: { broken: true } } }).ok, false);
});

test('restoreBackup 校验失败时不改动现有数据', () => {
  const storage = createMemoryStorage();
  saveSettings({ theme: 'dark' }, storage);
  saveStats(recordGameStart(defaultStats(), 'easy'), storage);
  assert.equal(saveCurrentGame(makeGameState(), storage), true);
  const before = storage.dump();

  const badBackup = JSON.stringify({
    app: 'another-app',
    version: 1,
    data: { settings: { theme: 'light' }, stats: defaultStats(), current: null },
  });
  const res = restoreBackup(badBackup, storage);
  assert.equal(res.ok, false);
  assert.equal(typeof res.error, 'string');
  assert.deepEqual(storage.dump(), before);

  const res2 = restoreBackup('{oops', storage);
  assert.equal(res2.ok, false);
  assert.deepEqual(storage.dump(), before);

  // 存储不可用时不改动且返回失败
  const res3 = restoreBackup(
    buildBackup({ settings: { theme: 'light' }, stats: defaultStats(), current: null }),
    createThrowingStorage()
  );
  assert.equal(res3.ok, false);
});

test('restoreBackup 在写入失败时尽力回滚旧数据', () => {
  const inner = createMemoryStorage();
  saveSettings({ theme: 'dark' }, inner);
  saveStats(recordGameStart(defaultStats(), 'hard'), inner);
  const before = inner.dump();
  let writes = 0;
  const flaky = {
    getItem: (k) => inner.getItem(k),
    removeItem: (k) => inner.removeItem(k),
    setItem(k, v) {
      writes += 1;
      if (writes === 2) throw new Error('quota exceeded');
      inner.setItem(k, v);
    },
  };
  const backup = buildBackup({
    settings: { theme: 'light' },
    stats: defaultStats(),
    current: null,
  });
  const res = restoreBackup(backup, flaky);
  assert.equal(res.ok, false);
  assert.deepEqual(inner.dump(), before);
});

test('readAllData 汇总读取三项，clearAllData 只删自己的三个 key', () => {
  const storage = createMemoryStorage();
  storage.setItem('portal.other', 'keep-me');
  storage.setItem('other-app.key', 'keep-too');
  saveSettings({ theme: 'dark' }, storage);
  saveStats(recordGameStart(defaultStats(), 'easy'), storage);
  saveCurrentGame(makeGameState(), storage);

  const all = readAllData(storage);
  assert.equal(all.settings.theme, 'dark');
  assert.equal(all.stats.games.played, 1);
  assert.ok(all.current);

  assert.equal(clearAllData(storage), true);
  assert.equal(storage.getItem(STORAGE_KEYS.settings), null);
  assert.equal(storage.getItem(STORAGE_KEYS.stats), null);
  assert.equal(storage.getItem(STORAGE_KEYS.current), null);
  assert.equal(storage.getItem('portal.other'), 'keep-me');
  assert.equal(storage.getItem('other-app.key'), 'keep-too');
  assert.deepEqual(readAllData(storage), {
    settings: defaultSettings(),
    stats: defaultStats(),
    current: null,
  });
});

// ---------------------------------------------------------------------------
// daily：日期与每日一题
// ---------------------------------------------------------------------------

test('getDateKey 使用本地时区，shiftDateKey 跨月/跨年/闰年安全', () => {
  assert.equal(getDateKey(new Date(2026, 11, 30, 0, 5)), '2026-12-30');
  assert.equal(getDateKey(new Date(2026, 0, 1, 23, 55)), '2026-01-01');
  assert.equal(getDateKey(new Date(NaN)), getDateKey());

  assert.equal(shiftDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDateKey('2026-01-01', -1), '2025-12-31');
  assert.equal(shiftDateKey('2024-02-28', 1), '2024-02-29');
  assert.equal(shiftDateKey('2024-02-29', 1), '2024-03-01');
  assert.equal(shiftDateKey('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDateKey('2025-02-28', 1), '2025-03-01');
  assert.equal(shiftDateKey('2026-12-30', 0), '2026-12-30');
  assert.equal(shiftDateKey('2026-12-30', 365), '2027-12-30');
  assert.equal(shiftDateKey('bad', 1), null);
  assert.equal(shiftDateKey('2026-02-30', 1), null);
});

test('getDailyMeta 同日确定、不同日不同且字段正确', () => {
  const a = getDailyMeta('2026-12-30');
  assert.equal(a.dateKey, '2026-12-30');
  assert.equal(a.difficulty, 'medium');
  assert.equal(a.weekday, '周三');
  assert.equal(a.displayDate, '12月30日');
  assert.ok(Number.isFinite(a.seed));
  assert.deepEqual(getDailyMeta('2026-12-30'), a);

  const b = getDailyMeta('2026-12-31');
  assert.equal(b.weekday, '周四');
  assert.equal(b.displayDate, '12月31日');
  assert.notEqual(a.seed, b.seed);
  assert.notEqual(getDailyMeta('2025-12-30').seed, a.seed);
  assert.notEqual(getDailyMeta('2027-12-30').seed, a.seed);
});

test('generateDailyPuzzle 同日期同题、合法且唯一解', () => {
  const p1 = generateDailyPuzzle('2026-12-30');
  const p2 = generateDailyPuzzle('2026-12-30');
  assert.deepEqual(p1, p2);
  assert.equal(p1.date, '2026-12-30');
  assert.equal(p1.difficulty, 'medium');
  assert.equal(p1.seed, getDailyMeta('2026-12-30').seed);
  assert.equal(p1.puzzle.length, 81);
  assert.equal(p1.solution.length, 81);
  assert.ok(isValidSolvedGrid(p1.solution));
  const givens = p1.puzzle.filter((v) => v !== 0).length;
  assert.equal(givens, p1.clues);
  for (let i = 0; i < 81; i += 1) {
    if (p1.puzzle[i] !== 0) assert.equal(p1.puzzle[i], p1.solution[i]);
  }
  assert.equal(countSolutions(p1.puzzle, 2), 1, '每日一题必须唯一解');

  const p3 = generateDailyPuzzle('2026-12-31');
  assert.notEqual(p3.date, p1.date);
  assert.notDeepEqual(p3.puzzle, p1.puzzle);
});

test('getDailyRecord 读取 stats.daily.completed 记录，容错缺失', () => {
  const stats = { daily: { completed: { '2026-12-30': { timeMs: 1000 } } } };
  assert.deepEqual(getDailyRecord(stats, '2026-12-30'), { timeMs: 1000 });
  assert.equal(getDailyRecord(stats, '2026-12-29'), null);
  assert.equal(getDailyRecord(null, '2026-12-30'), null);
  assert.equal(getDailyRecord({}, '2026-12-30'), null);
  assert.equal(getDailyRecord({ daily: { completed: [] } }, '2026-12-30'), null);
  assert.deepEqual(getStatsDailyRecord(stats, '2026-12-30'), { timeMs: 1000 });
});

function makeCompleted(dates) {
  const out = {};
  for (const d of dates) out[d] = { timeMs: 60000, mistakes: 0, hintsUsed: 0 };
  return out;
}

test('getDailyStreak：连续 3 天、今天未完成但昨天完成、断档', () => {
  assert.deepEqual(getDailyStreak({}, '2026-12-30'), {
    current: 0,
    best: 0,
    todayDone: false,
  });
  assert.deepEqual(getDailyStreak(null, '2026-12-30'), {
    current: 0,
    best: 0,
    todayDone: false,
  });
  assert.deepEqual(getDailyStreak([], '2026-12-30'), {
    current: 0,
    best: 0,
    todayDone: false,
  });

  // 连续 3 天且今天已完成
  const completed3 = makeCompleted(['2026-12-28', '2026-12-29', '2026-12-30']);
  const inputSnapshot = JSON.stringify(completed3);
  assert.deepEqual(getDailyStreak(completed3, '2026-12-30'), {
    current: 3,
    best: 3,
    todayDone: true,
  });
  assert.equal(JSON.stringify(completed3), inputSnapshot, '不应修改入参');

  // 今天未完成但昨天完成：尚未中断的连续天数
  assert.deepEqual(getDailyStreak(completed3, '2026-12-31'), {
    current: 3,
    best: 3,
    todayDone: false,
  });

  // 断档：昨天和今天都没有完成，当前归零但最长保留
  const gap = makeCompleted(['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-30']);
  assert.deepEqual(getDailyStreak(gap, '2026-12-31'), {
    current: 1,
    best: 3,
    todayDone: false,
  });
  assert.deepEqual(getDailyStreak(gap, '2027-01-02'), {
    current: 0,
    best: 3,
    todayDone: false,
  });

  // 今天完成但昨天断了：current 只有 1
  const broken = makeCompleted(['2026-12-27', '2026-12-28', '2026-12-30']);
  assert.deepEqual(getDailyStreak(broken, '2026-12-30'), {
    current: 1,
    best: 2,
    todayDone: true,
  });

  // 非法 key 被忽略
  const withJunk = { ...completed3, 'not-a-date': {}, '2026-02-30': {} };
  assert.equal(getDailyStreak(withJunk, '2026-12-30').best, 3);
});

test('getDailyStreak：跨月、跨年、闰年连续正确', () => {
  // 跨年 2025-12-30 → 2026-01-01
  const crossYear = makeCompleted(['2025-12-30', '2025-12-31', '2026-01-01']);
  assert.deepEqual(getDailyStreak(crossYear, '2026-01-01'), {
    current: 3,
    best: 3,
    todayDone: true,
  });
  // 跨月 2026-01-30 → 2026-02-01
  const crossMonth = makeCompleted(['2026-01-30', '2026-01-31', '2026-02-01']);
  assert.equal(getDailyStreak(crossMonth, '2026-02-01').current, 3);
  // 闰年 2024-02-28、29、03-01
  const leap = makeCompleted(['2024-02-28', '2024-02-29', '2024-03-01']);
  assert.deepEqual(getDailyStreak(leap, '2024-03-01'), {
    current: 3,
    best: 3,
    todayDone: true,
  });
  // 非闰年 2025-02-28 → 03-01 只有 2 天
  const nonLeap = makeCompleted(['2025-02-28', '2025-03-01']);
  assert.equal(getDailyStreak(nonLeap, '2025-03-01').current, 2);
});

test('getLastNDays 按时间升序返回 7 天，字段完整且跨月正确', () => {
  const completed = makeCompleted(['2026-12-24', '2026-12-26', '2026-12-30']);
  const days = getLastNDays(completed, '2026-12-30', 7);
  assert.equal(days.length, 7);
  assert.deepEqual(
    days.map((d) => d.dateKey),
    [
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
    ]
  );
  assert.deepEqual(
    days.map((d) => d.done),
    [true, false, true, false, false, false, true]
  );
  assert.deepEqual(
    days.map((d) => d.isToday),
    [false, false, false, false, false, false, true]
  );
  assert.equal(days[0].weekday, '四');
  assert.equal(days[6].weekday, '三');
  assert.equal(days[6].dayNumber, 30);
  assert.equal(days[6].displayDate, '12月30日');
  for (const d of days) {
    assert.ok(['一', '二', '三', '四', '五', '六', '日'].includes(d.weekday));
  }

  const crossMonth = getLastNDays({}, '2027-01-02', 7);
  assert.deepEqual(
    crossMonth.map((d) => d.dateKey),
    [
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]
  );
  assert.equal(crossMonth[0].displayDate, '12月27日');
  assert.equal(crossMonth[6].displayDate, '1月2日');
  assert.equal(crossMonth[6].weekday, '六');

  // 默认参数今天与 7 天
  const defaults = getLastNDays(completed);
  assert.equal(defaults.length, 7);
  assert.equal(defaults[6].dateKey, getDateKey());
  assert.equal(defaults[6].isToday, true);
  assert.deepEqual(getLastNDays(completed, '2026-12-30', 0), []);
  assert.deepEqual(getLastNDays(null, '2026-12-30', 1).map((d) => d.isToday), [true]);
});

// ---------------------------------------------------------------------------
// stats：清洗与更新
// ---------------------------------------------------------------------------

test('defaultStats 与 normalizeStats 容错补全', () => {
  const d = defaultStats();
  assert.equal(d.version, 1);
  assert.deepEqual(d.games.byDifficulty.easy, { played: 0, won: 0, bestMs: null, totalMs: 0 });
  assert.deepEqual(Object.keys(d.games.byDifficulty), ['easy', 'medium', 'hard', 'expert']);
  assert.deepEqual(d.daily.completed, {});
  assert.deepEqual(d.achievements, {});
  assert.equal(d.updatedAt, null);

  assert.deepEqual(normalizeStats(null), defaultStats());
  assert.deepEqual(normalizeStats('broken'), defaultStats());
  assert.deepEqual(normalizeStats([]), defaultStats());
  assert.deepEqual(normalizeStats('{bad'), defaultStats());

  const raw = {
    games: {
      played: -5,
      won: '3',
      totalMs: 1234.9,
      byDifficulty: {
        easy: { played: 4, won: 2, bestMs: 5000.8, totalMs: 20000 },
        medium: { played: -1, won: 'x', bestMs: -100, totalMs: 'abc' },
        hard: null,
        unknown: { played: 99, won: 99, bestMs: 1, totalMs: 1 },
        expert: { bestMs: 0 },
      },
    },
    daily: {
      completed: {
        '2026-12-30': { difficulty: 'medium', timeMs: 60000.7, mistakes: 1, hintsUsed: 2, completedAt: '2026-12-30T01:00:00.000Z' },
        '2026-12-29': { timeMs: -3 }, // 缺 completedAt 也补全
        'bad-key': { timeMs: 10 },
        '2026-02-30': { timeMs: 10 },
        '2026-12-28': 'not-object',
      },
    },
    achievements: {
      'first-solve': { unlockedAt: '2026-12-30T01:00:00.000Z' },
      'no-hint': true,
      'unknown-ach': { unlockedAt: '2026-12-30T01:00:00.000Z' },
      'daily-3': { unlockedAt: 123 },
    },
    updatedAt: '2026-12-30T01:00:00.000Z',
  };
  const snapshot = JSON.stringify(raw);
  const n = normalizeStats(raw);
  assert.equal(JSON.stringify(raw), snapshot, '不应修改入参');
  assert.equal(n.version, 1);
  assert.equal(n.games.played, 0); // 负值清洗为 0
  assert.equal(n.games.won, 3);
  assert.equal(n.games.totalMs, 1234);
  assert.equal(n.games.byDifficulty.easy.played, 4);
  assert.equal(n.games.byDifficulty.easy.bestMs, 5000);
  assert.equal(n.games.byDifficulty.medium.played, 0);
  assert.equal(n.games.byDifficulty.medium.won, 0);
  assert.equal(n.games.byDifficulty.medium.bestMs, null);
  assert.equal(n.games.byDifficulty.medium.totalMs, 0);
  assert.equal(n.games.byDifficulty.hard.played, 0);
  assert.equal(n.games.byDifficulty.expert.bestMs, 0);
  assert.equal('unknown' in n.games.byDifficulty, false);
  assert.deepEqual(Object.keys(n.daily.completed).sort(), ['2026-12-29', '2026-12-30']);
  assert.equal(n.daily.completed['2026-12-30'].timeMs, 60000);
  assert.equal(n.daily.completed['2026-12-30'].completedAt, '2026-12-30T01:00:00.000Z');
  assert.equal(n.daily.completed['2026-12-30'].difficulty, 'medium');
  assert.equal(typeof n.daily.completed['2026-12-29'].completedAt, 'string');
  assert.deepEqual(Object.keys(n.achievements).sort(), ['daily-3', 'first-solve', 'no-hint']);
  assert.equal(n.achievements['first-solve'].unlockedAt, '2026-12-30T01:00:00.000Z');
  assert.equal(typeof n.achievements['daily-3'].unlockedAt, 'string');
  assert.equal(n.updatedAt, '2026-12-30T01:00:00.000Z');

  // 顶层的 played 缺失时按各难度合计兜底
  const summed = normalizeStats({
    games: {
      byDifficulty: {
        easy: { played: 2, won: 1, totalMs: 100, bestMs: 50 },
        hard: { played: 1, won: 1, totalMs: 200, bestMs: 200 },
      },
    },
  });
  assert.equal(summed.games.played, 3);
  assert.equal(summed.games.won, 2);
  assert.equal(summed.games.totalMs, 300);
});

test('recordGameStart 是纯函数，正确累计并忽略未知难度', () => {
  const base = defaultStats();
  const snapshot = JSON.stringify(base);
  const next = recordGameStart(base, 'medium', { now: '2026-12-30T00:00:00.000Z' });
  assert.equal(JSON.stringify(base), snapshot, '不修改入参');
  assert.equal(next.games.played, 1);
  assert.equal(next.games.byDifficulty.medium.played, 1);
  assert.equal(next.games.byDifficulty.easy.played, 0);
  assert.equal(next.updatedAt, '2026-12-30T00:00:00.000Z');

  const again = recordGameStart(next, 'medium');
  assert.equal(again.games.played, 2);
  assert.equal(again.games.byDifficulty.medium.played, 2);
  assert.equal(next.games.played, 1);

  const unknown = recordGameStart(next, 'nightmare');
  assert.equal(unknown.games.played, 1);
  assert.equal(unknown.games.byDifficulty.medium.played, 1);
  assert.equal(JSON.stringify(unknown), JSON.stringify(next));
});

test('recordGameResult 经典模式：累计、最佳时间、完成率与首次成就', () => {
  const base = defaultStats();
  const snapshot = JSON.stringify(base);
  const r1 = recordGameResult(
    base,
    { difficulty: 'easy', mode: 'classic', timeMs: 65000, mistakes: 0, hintsUsed: 0 },
    { now: '2026-12-30T01:00:00.000Z' }
  );
  assert.equal(JSON.stringify(base), snapshot, '不修改入参');
  assert.equal(r1.stats.games.won, 1);
  assert.equal(r1.stats.games.totalMs, 65000);
  assert.equal(r1.stats.games.byDifficulty.easy.won, 1);
  assert.equal(r1.stats.games.byDifficulty.easy.totalMs, 65000);
  assert.equal(r1.stats.games.byDifficulty.easy.bestMs, 65000);
  assert.equal(r1.stats.games.byDifficulty.medium.won, 0);
  assert.equal(r1.isBest, true);
  assert.equal(r1.daily, null);
  assert.deepEqual(r1.newAchievements, ['first-solve', 'no-hint', 'flawless']);
  assert.equal(r1.stats.achievements['first-solve'].unlockedAt, '2026-12-30T01:00:00.000Z');
  assert.equal(Object.keys(r1.stats.achievements).length, 3);
  assert.equal(r1.stats.updatedAt, '2026-12-30T01:00:00.000Z');

  // 更慢：不刷新最佳，不重复解锁成就
  const r2 = recordGameResult(r1.stats, {
    difficulty: 'easy',
    mode: 'classic',
    timeMs: 70000,
    mistakes: 3,
    hintsUsed: 2,
  });
  assert.equal(r2.isBest, false);
  assert.equal(r2.stats.games.won, 2);
  assert.equal(r2.stats.games.totalMs, 135000);
  assert.equal(r2.stats.games.byDifficulty.easy.bestMs, 65000);
  assert.deepEqual(r2.newAchievements, []);

  // 更快：刷新最佳
  const r3 = recordGameResult(r2.stats, {
    difficulty: 'easy',
    mode: 'classic',
    timeMs: 50000,
    mistakes: 0,
    hintsUsed: 0,
  });
  assert.equal(r3.isBest, true);
  assert.equal(r3.stats.games.byDifficulty.easy.bestMs, 50000);
  assert.equal(r3.stats.games.won, 3);
  assert.equal(r3.stats.games.byDifficulty.easy.won, 3);
  assert.equal(r3.stats.games.totalMs, 185000);
  assert.equal(r3.stats.games.byDifficulty.easy.totalMs, 185000);
  assert.deepEqual(r3.newAchievements, []);

  // 完成率：3 胜 / 5 局 = 60（另记录 5 次开局）
  let started = r3.stats;
  for (const d of ['easy', 'medium', 'hard', 'medium', 'medium']) {
    started = recordGameStart(started, d);
  }
  assert.equal(getTotalPlayed(started), 5);
  assert.equal(getWinRate(started), 60);
  assert.equal(getBestMs(started, 'easy'), 50000);
  assert.equal(getBestMs(started, 'medium'), null);
  assert.equal(getBestMs(started, 'unknown'), null);
  assert.equal(getWinRate(defaultStats()), null);
  assert.equal(getWinRate({ games: { played: 0, won: 0 } }), null);
  assert.equal(getWinRate(null), null);
});

test('recordGameResult：提示/失误不满足时不误解锁成就，难度与次数条件正确', () => {
  // 用提示：只解锁 first-solve
  const withHint = recordGameResult(defaultStats(), {
    difficulty: 'medium',
    timeMs: 90000,
    mistakes: 0,
    hintsUsed: 2,
  });
  assert.deepEqual(withHint.newAchievements, ['first-solve']);

  // 有失误但零提示：解锁 no-hint，不解锁 flawless
  const withMistake = recordGameResult(defaultStats(), {
    difficulty: 'medium',
    timeMs: 90000,
    mistakes: 1,
    hintsUsed: 0,
  });
  assert.deepEqual(withMistake.newAchievements, ['first-solve', 'no-hint']);

  // 大师难度：解锁 master-solve
  const expert = recordGameResult(defaultStats(), {
    difficulty: 'expert',
    timeMs: 600000,
    mistakes: 0,
    hintsUsed: 0,
  });
  assert.deepEqual(expert.newAchievements, ['first-solve', 'no-hint', 'flawless', 'master-solve']);
  assert.equal(getBestMs(expert.stats, 'expert'), 600000);
  assert.equal(expert.stats.games.byDifficulty.easy.won, 0);

  // 十局：第 10 次才解锁 ten-wins
  let stats = defaultStats();
  const unlockedAt = [];
  for (let i = 1; i <= 10; i += 1) {
    const res = recordGameResult(
      stats,
      { difficulty: 'easy', timeMs: 100000 + i, mistakes: 1, hintsUsed: 1 },
      { now: new Date(Date.UTC(2026, 11, 30, 0, 0, i)).toISOString() }
    );
    stats = res.stats;
    for (const id of res.newAchievements) unlockedAt.push(`${i}:${id}`);
  }
  assert.deepEqual(unlockedAt, ['1:first-solve', '10:ten-wins']);
  assert.equal(stats.games.won, 10);
  assert.equal(stats.achievements['ten-wins'].unlockedAt, '2026-12-30T00:00:10.000Z');

  // 未知难度忽略
  const unknown = recordGameResult(defaultStats(), { difficulty: 'insane', timeMs: 1000 });
  assert.equal(unknown.stats.games.won, 0);
  assert.equal(unknown.isBest, false);
  assert.deepEqual(unknown.newAchievements, []);
  assert.equal(unknown.daily, null);

  // 非法 timeMs 统一清洗
  const weird = recordGameResult(defaultStats(), {
    difficulty: 'easy',
    timeMs: -999,
    mistakes: -2,
    hintsUsed: NaN,
  });
  assert.equal(weird.stats.games.totalMs, 0);
  assert.equal(weird.stats.games.byDifficulty.easy.bestMs, 0);
  assert.equal(weird.isBest, true);
  const weird2 = recordGameResult(weird.stats, {
    difficulty: 'easy',
    timeMs: Infinity,
  });
  assert.equal(weird2.stats.games.totalMs, 0);
  assert.equal(weird2.isBest, false);
});

test('recordGameResult 每日模式：每天只保留更优记录，重玩不重复计 streak', () => {
  let stats = defaultStats();
  const day = '2026-12-30';

  const r1 = recordGameResult(
    stats,
    { difficulty: 'medium', mode: 'daily', date: day, timeMs: 60000, mistakes: 2, hintsUsed: 1 },
    { now: '2026-12-30T10:00:00.000Z' }
  );
  assert.equal(r1.daily.dateKey, day);
  assert.equal(r1.daily.firstToday, true);
  assert.equal(r1.daily.improved, true);
  assert.deepEqual(r1.daily.streak, { current: 1, best: 1, todayDone: true });
  assert.equal(r1.isBest, true);
  assert.equal(r1.stats.daily.completed[day].timeMs, 60000);
  assert.equal(r1.stats.daily.completed[day].mistakes, 2);
  assert.equal(r1.stats.daily.completed[day].hintsUsed, 1);
  assert.equal(r1.stats.daily.completed[day].completedAt, '2026-12-30T10:00:00.000Z');
  assert.deepEqual(r1.newAchievements, ['first-solve']);
  stats = r1.stats;

  // 重玩更慢：每日记录不变，置换不重复累加连续天数
  const r2 = recordGameResult(
    stats,
    { difficulty: 'medium', mode: 'daily', date: day, timeMs: 80000, mistakes: 1, hintsUsed: 1 },
    { now: '2026-12-30T11:00:00.000Z' }
  );
  assert.equal(r2.daily.firstToday, false);
  assert.equal(r2.daily.improved, false);
  assert.deepEqual(r2.daily.streak, { current: 1, best: 1, todayDone: true });
  assert.equal(r2.stats.daily.completed[day].timeMs, 60000);
  assert.equal(r2.stats.daily.completed[day].completedAt, '2026-12-30T10:00:00.000Z');
  assert.equal(Object.keys(r2.stats.daily.completed).length, 1);
  assert.equal(r2.isBest, false);
  assert.equal(r2.stats.games.won, 2);
  assert.equal(r2.stats.games.totalMs, 140000);
  assert.equal(r2.stats.games.byDifficulty.medium.bestMs, 60000);
  // 每日模式同样看难度最佳：更慢不算
  assert.equal(r2.newAchievements.length, 0);

  // 重玩更快：刷新每日记录与最佳时间
  const r3 = recordGameResult(
    r2.stats,
    { difficulty: 'medium', mode: 'daily', date: day, timeMs: 50000, mistakes: 2, hintsUsed: 1 },
    { now: '2026-12-30T12:00:00.000Z' }
  );
  assert.equal(r3.daily.firstToday, false);
  assert.equal(r3.daily.improved, true);
  assert.equal(r3.isBest, true);
  assert.equal(r3.stats.daily.completed[day].timeMs, 50000);
  assert.equal(r3.stats.daily.completed[day].completedAt, '2026-12-30T12:00:00.000Z');
  assert.equal(r3.stats.games.byDifficulty.medium.bestMs, 50000);
  assert.deepEqual(r3.daily.streak, { current: 1, best: 1, todayDone: true });
  stats = r3.stats;

  // 时间相同但失误更少：视为更优
  const r4 = recordGameResult(
    stats,
    { difficulty: 'medium', mode: 'daily', date: day, timeMs: 50000, mistakes: 0, hintsUsed: 1 },
    { now: '2026-12-30T13:00:00.000Z' }
  );
  assert.equal(r4.daily.improved, true);
  assert.equal(r4.stats.daily.completed[day].mistakes, 0);
  assert.equal(r4.isBest, false);
  assert.equal(r4.stats.daily.completed[day].completedAt, '2026-12-30T13:00:00.000Z');
  stats = r4.stats;

  // 时间与失误相同但提示更少：视为更优
  const r5 = recordGameResult(
    stats,
    { difficulty: 'medium', mode: 'daily', date: day, timeMs: 50000, mistakes: 0, hintsUsed: 0 },
    { now: '2026-12-30T14:00:00.000Z' }
  );
  assert.equal(r5.daily.improved, true);
  assert.equal(r5.stats.daily.completed[day].hintsUsed, 0);
  stats = r5.stats;

  // 完全相同的记录：不再刷新
  const r6 = recordGameResult(stats, {
    difficulty: 'medium',
    mode: 'daily',
    date: day,
    timeMs: 50000,
    mistakes: 0,
    hintsUsed: 0,
  });
  assert.equal(r6.daily.improved, false);
  assert.equal(r6.stats.daily.completed[day].completedAt, '2026-12-30T14:00:00.000Z');
});

test('每日连胜通过 recordGameResult 触发 daily-3 / daily-7，跨天正确', () => {
  let stats = defaultStats();
  const dates = [
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
  ];
  const unlocked = [];
  dates.forEach((date, i) => {
    const res = recordGameResult(
      stats,
      { difficulty: 'medium', mode: 'daily', date, timeMs: 60000 + i * 1000, mistakes: 1, hintsUsed: 1 },
      { now: new Date(Date.UTC(2026, 11, 30, 0, 0, i)).toISOString() }
    );
    stats = res.stats;
    unlocked.push(res.newAchievements);
    assert.equal(res.daily.streak.current, i + 1);
    assert.equal(res.daily.streak.best, i + 1);
    assert.equal(res.daily.firstToday, true);
  });
  assert.deepEqual(unlocked[0], ['first-solve']);
  assert.deepEqual(unlocked[1], []);
  assert.deepEqual(unlocked[2], ['daily-3']);
  assert.deepEqual(unlocked[3], []);
  assert.deepEqual(unlocked[4], []);
  assert.deepEqual(unlocked[5], []);
  assert.deepEqual(unlocked[6], ['daily-7']);
  assert.deepEqual(Object.keys(stats.daily.completed).sort(), dates);
  assert.equal(stats.games.won, 7);
  assert.equal(stats.achievements['daily-3'].unlockedAt, '2026-12-30T00:00:02.000Z');
  assert.equal(stats.achievements['daily-7'].unlockedAt, '2026-12-30T00:00:06.000Z');
  assert.equal(getWinRate(stats), null, '未记录开局时胜率为 null');
});

test('非每日对局不影响每日记录，classic 的 date 字段被忽略', () => {
  const r = recordGameResult(defaultStats(), {
    difficulty: 'easy',
    mode: 'classic',
    date: '2026-12-30',
    timeMs: 10000,
    mistakes: 0,
    hintsUsed: 0,
  });
  assert.equal(r.daily, null);
  assert.deepEqual(r.stats.daily.completed, {});
  const d = recordGameResult(defaultStats(), {
    difficulty: 'medium',
    mode: 'daily',
    date: null,
    timeMs: 10000,
  });
  assert.equal(d.daily, null);
  assert.deepEqual(d.stats.daily.completed, {});
});

// ---------------------------------------------------------------------------
// achievements
// ---------------------------------------------------------------------------

test('ACHIEVEMENTS 元数据固定顺序与内容', () => {
  assert.equal(ACHIEVEMENTS.length, 7);
  assert.deepEqual(
    ACHIEVEMENTS.map((a) => a.id),
    ['first-solve', 'no-hint', 'flawless', 'master-solve', 'daily-3', 'daily-7', 'ten-wins']
  );
  assert.deepEqual(
    ACHIEVEMENTS.map((a) => a.name),
    ['初解', '一气呵成', '明察秋毫', '登峰造极', '日拱一卒', '七日常明', '十局成章']
  );
  assert.deepEqual(
    ACHIEVEMENTS.map((a) => a.glyph),
    ['初', '成', '明', '峰', '恒', '耀', '章']
  );
  for (const a of ACHIEVEMENTS) {
    assert.match(a.id, /^[a-z]+(-[a-z0-9]+)*$/);
    assert.equal(typeof a.description, 'string');
    assert.ok(a.description.length > 0);
    assert.equal(a.glyph.length, 1);
    assert.equal(getAchievement(a.id).name, a.name);
  }
  assert.equal(getAchievement('not-exist'), null);
});

test('findNewAchievements 各条件判定与已解锁排除', () => {
  const stats = (won, completed = {}) => ({
    version: 1,
    games: { played: won, won, totalMs: 0, byDifficulty: {} },
    daily: { completed },
    achievements: {},
    updatedAt: null,
  });

  // 未传 result 时不应把 no-hint/flawless 解锁
  assert.deepEqual(findNewAchievements(stats(0), {}), []);

  // 首次经典、无提示零失误
  assert.deepEqual(
    findNewAchievements(stats(1), {
      result: { difficulty: 'easy', hintsUsed: 0, mistakes: 0 },
    }),
    ['first-solve', 'no-hint', 'flawless']
  );

  // 未知难度不触发 master-solve
  assert.deepEqual(
    findNewAchievements(stats(1), {
      result: { difficulty: 'easy', hintsUsed: 1, mistakes: 1 },
    }),
    ['first-solve']
  );

  // 大师难度
  assert.deepEqual(
    findNewAchievements(stats(1), {
      result: { difficulty: 'expert', hintsUsed: 0, mistakes: 1 },
    }),
    ['first-solve', 'no-hint', 'master-solve']
  );

  // 十局：未解锁时首次完成与十局成章同时满足
  assert.deepEqual(findNewAchievements(stats(10), {}), ['first-solve', 'ten-wins']);
  assert.deepEqual(findNewAchievements(stats(9), {}), ['first-solve']);

  // 已解锁的排除
  const unlocked = stats(10);
  unlocked.achievements = {
    'first-solve': { unlockedAt: 'x' },
    'no-hint': { unlockedAt: 'x' },
    'flawless': { unlockedAt: 'x' },
    'ten-wins': { unlockedAt: 'x' },
  };
  assert.deepEqual(
    findNewAchievements(unlocked, {
      result: { difficulty: 'easy', hintsUsed: 0, mistakes: 0 },
    }),
    []
  );
});

test('findNewAchievements：每日连胜来自 stats 或 context.daily，且不修改入参', () => {
  const dates3 = ['2026-12-28', '2026-12-29', '2026-12-30'];
  const completed3 = makeCompleted(dates3);
  const stats3 = {
    version: 1,
    games: { played: 3, won: 3, totalMs: 0, byDifficulty: {} },
    daily: { completed: completed3 },
    achievements: {},
    updatedAt: null,
  };
  const snapshot = JSON.stringify(stats3);
  assert.deepEqual(
    findNewAchievements(stats3, { todayKey: '2026-12-30' }).filter((id) => id.startsWith('daily-')),
    ['daily-3']
  );
  assert.equal(JSON.stringify(stats3), snapshot, '不应修改入参');

  // 7 天连击：daily-3 与 daily-7 都解锁
  const dates7 = [
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
  ];
  const stats7 = {
    version: 1,
    games: { played: 7, won: 7, totalMs: 0, byDifficulty: {} },
    daily: { completed: makeCompleted(dates7) },
    achievements: {},
    updatedAt: null,
  };
  assert.deepEqual(
    findNewAchievements(stats7, { todayKey: '2026-12-31' }).filter((id) => id.startsWith('daily-')),
    ['daily-3', 'daily-7']
  );

  // 仅提供 context.daily.streak（stats 中没有 completed）也能判定
  const emptyStats = {
    version: 1,
    games: { played: 7, won: 7, totalMs: 0, byDifficulty: {} },
    daily: { completed: {} },
    achievements: {},
    updatedAt: null,
  };
  assert.deepEqual(
    findNewAchievements(emptyStats, {
      daily: { dateKey: '2026-12-31', streak: { current: 7, best: 7, todayDone: true } },
    }).filter((id) => id.startsWith('daily-')),
    ['daily-3', 'daily-7']
  );

  // 连击中断后最长仍有 3：daily-3 仍可解锁；只有 2 天则不解锁
  const broken = makeCompleted(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-30']);
  const statsBroken = {
    ...emptyStats,
    games: { played: 4, won: 4, totalMs: 0, byDifficulty: {} },
    daily: { completed: broken },
  };
  assert.deepEqual(
    findNewAchievements(statsBroken, { todayKey: '2026-12-30' }).filter((id) => id.startsWith('daily-')),
    ['daily-3']
  );
  const pair = makeCompleted(['2026-12-29', '2026-12-30']);
  assert.deepEqual(
    findNewAchievements({ ...emptyStats, daily: { completed: pair } }, { todayKey: '2026-12-30' }).filter((id) =>
      id.startsWith('daily-')
    ),
    []
  );
});
