import { test } from 'node:test';
import assert from 'node:assert/strict';

import { hashStringToSeed } from '../src/core/rng.js';
import {
  STORAGE_KEY,
  defaultSettings,
  normalizeSettings,
  defaultData,
  loadData,
  saveData,
  buildBackup,
  validateBackup,
  restoreBackup,
  clearAllData,
} from '../src/data/storage.js';
import {
  DAILY_GOAL,
  getDateKey,
  shiftDateKey,
  getDailySeed,
  getDailyMeta,
  getWeekdayLabel,
  formatDateLabel,
  isDailyCompleted,
  getDailyStreak,
  getLastNDays,
  recordDailyProgress,
} from '../src/data/daily.js';
import {
  defaultStats,
  normalizeStats,
  recordClassicStart,
  recordClassicProgress,
  recordClassicWin,
} from '../src/data/stats.js';
import { ACHIEVEMENTS, findNewAchievements } from '../src/data/achievements.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const calls = { getItem: 0, setItem: 0, removeItem: 0 };
  return {
    map,
    calls,
    getItem(key) {
      calls.getItem += 1;
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      calls.setItem += 1;
      map.set(key, String(value));
    },
    removeItem(key) {
      calls.removeItem += 1;
      map.delete(key);
    },
  };
}

function createThrowingStorage() {
  return {
    getItem() {
      throw new Error('read blocked');
    },
    setItem() {
      throw new Error('quota exceeded');
    },
    removeItem() {
      throw new Error('remove blocked');
    },
  };
}

function makeGrid(tiles = []) {
  const grid = Array.from({ length: 16 }, () => null);
  for (const [index, id, value] of tiles) grid[index] = { id, value };
  return grid;
}

function makeState(overrides = {}) {
  const grid = overrides.grid || makeGrid([[0, 1, 2], [1, 2, 2]]);
  return {
    size: 4,
    seed: 123456789,
    spawnCount: 2,
    nextId: 3,
    grid,
    score: 0,
    moves: 0,
    maxTile: 2,
    won: false,
    winPending: false,
    keepPlaying: false,
    over: false,
    target: 2048,
    ...overrides,
  };
}

function makeCompletedState(score = 1000, moves = 50) {
  return makeState({
    grid: makeGrid([[0, 1, 256]]),
    nextId: 2,
    spawnCount: 1,
    score,
    moves,
    maxTile: 256,
  });
}

function makeGameRecord(overrides = {}) {
  return {
    state: makeState(),
    history: [makeState({ score: 0 }), makeState({ score: 4, moves: 1 })],
    usedUndo: false,
    winCredited: false,
    savedAt: 1700000000000,
    ...overrides,
  };
}

function makeFullData() {
  const stats = recordClassicProgress(
    recordClassicStart(defaultStats(), 10),
    { state: { score: 120, maxTile: 64, moves: 5 }, merges: 3, combo: 2, now: 20 },
  );
  return {
    version: 1,
    settings: { theme: 'light', sound: false, haptics: true, effects: 'lite' },
    stats,
    achievements: { 'first-merge': 1700000000000, 'tile-128': 1700000000500 },
    classic: {
      state: makeCompletedState(300, 12),
      history: [makeState({ score: 10, moves: 1 }), makeState({ score: 50, moves: 4 })],
      usedUndo: true,
      winCredited: false,
      savedAt: 1700000000100,
    },
    daily: {
      dateKey: '2026-12-31',
      state: makeCompletedState(512, 30),
      history: [],
      usedUndo: false,
      winCredited: true,
      savedAt: 1700000000200,
    },
  };
}

// ---------------------------------------------------------------------------
// storage：设置与默认值
// ---------------------------------------------------------------------------

test('storage: defaultSettings 与 normalizeSettings 清洗非法设置', () => {
  assert.deepEqual(defaultSettings(), { theme: 'system', sound: true, haptics: true, effects: 'full' });
  assert.deepEqual(normalizeSettings(null), defaultSettings());
  assert.deepEqual(normalizeSettings('bad'), defaultSettings());
  assert.deepEqual(normalizeSettings([]), defaultSettings());
  assert.deepEqual(
    normalizeSettings({ theme: 'dark', sound: false, haptics: false, effects: 'lite' }),
    { theme: 'dark', sound: false, haptics: false, effects: 'lite' },
  );
  assert.deepEqual(
    normalizeSettings({ theme: 'light', sound: true, haptics: true, effects: 'full' }),
    { theme: 'light', sound: true, haptics: true, effects: 'full' },
  );
  assert.deepEqual(
    normalizeSettings({ theme: 'neon', sound: 'yes', haptics: 0, effects: 'ultra' }),
    defaultSettings(),
  );
});

test('storage: defaultData 结构固定且每次返回新对象', () => {
  const data = defaultData();
  assert.equal(data.version, 1);
  assert.deepEqual(data.settings, defaultSettings());
  assert.deepEqual(data.stats, defaultStats());
  assert.deepEqual(data.achievements, {});
  assert.equal(data.classic, null);
  assert.equal(data.daily, null);
  assert.notEqual(defaultData(), defaultData());
  assert.notEqual(defaultData().stats, defaultData().stats);
  assert.notEqual(defaultData().stats.classic, defaultData().stats.classic);
});

test('storage: STORAGE_KEY 为非空字符串', () => {
  assert.equal(typeof STORAGE_KEY, 'string');
  assert.ok(STORAGE_KEY.length > 0);
});

// ---------------------------------------------------------------------------
// storage：读写与清洗
// ---------------------------------------------------------------------------

test('storage: saveData 后 loadData 往返一致', () => {
  const storage = createMemoryStorage();
  const data = makeFullData();

  assert.equal(saveData(data, storage), true);
  assert.equal(storage.calls.setItem, 1);
  assert.equal(storage.map.has(STORAGE_KEY), true);

  const written = JSON.parse(storage.map.get(STORAGE_KEY));
  assert.equal(written.version, 1);

  const loaded = loadData(storage);
  assert.equal(loaded.version, 1);
  assert.deepEqual(loaded.settings, data.settings);
  assert.equal(loaded.stats.classic.bestScore, 120);
  assert.equal(loaded.stats.classic.bestTile, 64);
  assert.equal(loaded.stats.classic.gamesPlayed, 1);
  assert.equal(loaded.stats.classic.totalMoves, 1);
  assert.equal(loaded.stats.classic.totalMerges, 3);
  assert.equal(loaded.stats.classic.highestCombo, 2);
  assert.equal(loaded.stats.updatedAt, 20);
  assert.deepEqual(loaded.achievements, data.achievements);

  assert.equal(loaded.classic.state.score, 300);
  assert.equal(loaded.classic.state.maxTile, 256);
  assert.equal(loaded.classic.state.moves, 12);
  assert.equal(loaded.classic.usedUndo, true);
  assert.equal(loaded.classic.winCredited, false);
  assert.equal(loaded.classic.savedAt, 1700000000100);
  assert.equal(loaded.classic.history.length, 2);
  assert.equal(loaded.classic.history[0].score, 10);
  assert.equal(loaded.classic.history[1].score, 50);

  assert.equal(loaded.daily.dateKey, '2026-12-31');
  assert.equal(loaded.daily.state.score, 512);
  assert.equal(loaded.daily.state.maxTile, 256);
  assert.equal(loaded.daily.usedUndo, false);
  assert.equal(loaded.daily.winCredited, true);
  assert.equal(loaded.daily.savedAt, 1700000000200);
  assert.deepEqual(loaded.daily.history, []);
});

test('storage: 损坏 JSON 与非法整体结构回退默认且不回写', () => {
  for (const raw of ['{not json', '', 'null', '[]', '"text"', '42']) {
    const storage = createMemoryStorage({ [STORAGE_KEY]: raw });
    const loaded = loadData(storage);
    assert.deepEqual(loaded, defaultData());
    assert.equal(storage.calls.setItem, 0);
    assert.equal(storage.map.get(STORAGE_KEY), raw);
  }
});

test('storage: loadData 逐字段清洗设置、统计、成就并隔离坏对局', () => {
  const raw = {
    version: 99,
    settings: { theme: 'dark', sound: false, haptics: 'no', effects: 'lite' },
    stats: {
      classic: {
        bestScore: -5,
        bestTile: 64,
        gamesPlayed: 2.9,
        wins: 'x',
        totalMoves: 10,
        totalMerges: 5,
        highestCombo: 4,
      },
      daily: {
        bestScore: 1000,
        bestTile: 256,
        highestCombo: 3,
        bestStreak: 1,
        completedDates: ['2026-12-31', '2026-12-30', '2026-12-31', 'bad'],
        records: {
          '2026-12-31': { score: 1000, maxTile: 256, moves: 50 },
          'bad-key': { score: 1, maxTile: 1, moves: 1 },
        },
      },
      updatedAt: 123,
    },
    achievements: { 'first-merge': 111, 'tile-2048': -1, unknown: 999, 'tile-128': '123' },
    classic: {
      state: makeState({ score: 88, moves: 7 }),
      history: [makeState({ score: 4, moves: 1 }), { grid: [] }, null, 'oops'],
      usedUndo: 1,
      winCredited: 0,
      savedAt: 1700000000000,
    },
    daily: {
      dateKey: '2026/12/31',
      state: makeCompletedState(),
      history: [],
      usedUndo: false,
      winCredited: false,
      savedAt: 1700000000000,
    },
  };
  const storage = createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(raw) });
  const loaded = loadData(storage);

  assert.equal(storage.calls.setItem, 0);
  assert.equal(loaded.version, 1);
  assert.deepEqual(loaded.settings, { theme: 'dark', sound: false, haptics: true, effects: 'lite' });
  assert.equal(loaded.stats.classic.bestScore, 0);
  assert.equal(loaded.stats.classic.bestTile, 64);
  assert.equal(loaded.stats.classic.gamesPlayed, 2);
  assert.equal(loaded.stats.classic.wins, 0);
  assert.equal(loaded.stats.classic.totalMoves, 10);
  assert.equal(loaded.stats.classic.totalMerges, 5);
  assert.equal(loaded.stats.classic.highestCombo, 4);
  assert.deepEqual(loaded.stats.daily.completedDates, ['2026-12-30', '2026-12-31']);
  assert.equal(loaded.stats.daily.bestStreak, 2);
  assert.deepEqual(loaded.stats.daily.records, { '2026-12-31': { score: 1000, maxTile: 256, moves: 50 } });
  assert.deepEqual(loaded.achievements, { 'first-merge': 111 });

  assert.ok(loaded.classic);
  assert.equal(loaded.classic.state.score, 88);
  assert.equal(loaded.classic.state.moves, 7);
  assert.equal(loaded.classic.history.length, 1);
  assert.equal(loaded.classic.history[0].score, 4);
  assert.equal(loaded.classic.usedUndo, true);
  assert.equal(loaded.classic.winCredited, false);
  assert.equal(loaded.classic.savedAt, 1700000000000);
  assert.equal(loaded.daily, null);
});

test('storage: 坏经典对局置 null 不影响合法的每日对局与其它字段', () => {
  const raw = {
    version: 1,
    settings: { theme: 'light', sound: false, haptics: false, effects: 'full' },
    stats: { classic: { bestScore: 777, bestTile: 256 } },
    achievements: { 'tile-512': 1700000000000 },
    classic: { state: { grid: [null, null] }, history: [], usedUndo: false, winCredited: false, savedAt: 1 },
    daily: {
      dateKey: '2026-12-31',
      state: makeCompletedState(900, 20),
      history: [makeState({ score: 20, moves: 2 })],
      usedUndo: true,
      winCredited: true,
      savedAt: 1700000000555,
    },
  };
  const loaded = loadData(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(raw) }));

  assert.equal(loaded.classic, null);
  assert.ok(loaded.daily);
  assert.equal(loaded.daily.dateKey, '2026-12-31');
  assert.equal(loaded.daily.state.score, 900);
  assert.equal(loaded.daily.state.maxTile, 256);
  assert.equal(loaded.daily.history.length, 1);
  assert.equal(loaded.daily.history[0].score, 20);
  assert.equal(loaded.daily.usedUndo, true);
  assert.equal(loaded.daily.winCredited, true);
  assert.equal(loaded.daily.savedAt, 1700000000555);
  assert.deepEqual(loaded.settings, { theme: 'light', sound: false, haptics: false, effects: 'full' });
  assert.equal(loaded.stats.classic.bestScore, 777);
  assert.equal(loaded.stats.classic.bestTile, 256);
  assert.deepEqual(loaded.achievements, { 'tile-512': 1700000000000 });
});

test('storage: 每日对局缺少或非法 dateKey 置 null，不影响经典对局', () => {
  for (const daily of [
    { state: makeCompletedState(), history: [] },
    { dateKey: null, state: makeCompletedState(), history: [] },
    { dateKey: '2026-1-1', state: makeCompletedState(), history: [] },
    { dateKey: 20261231, state: makeCompletedState(), history: [] },
    { dateKey: '2026-12-31', state: { grid: [] }, history: [] },
  ]) {
    const raw = { classic: makeGameRecord(), daily, achievements: { 'first-merge': 1 } };
    const loaded = loadData(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(raw) }));
    assert.equal(loaded.daily, null);
    assert.ok(loaded.classic);
    assert.deepEqual(loaded.achievements, { 'first-merge': 1 });
  }
});

test('storage: loadData 用 restoreGameState 清洗状态并自愈 maxTile/won/over', () => {
  const rawState = {
    size: 4,
    seed: 4294967297.9,
    spawnCount: -3,
    nextId: 1,
    grid: makeGrid([[0, 1, 2048], [15, 2, 2]]),
    score: 3000,
    moves: 200,
    maxTile: 2,
    won: false,
    winPending: false,
    keepPlaying: false,
    over: true,
    target: 4096,
  };
  const raw = {
    classic: { state: rawState, history: [], usedUndo: false, winCredited: false, savedAt: -10 },
  };
  const loaded = loadData(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(raw) }));

  assert.ok(loaded.classic);
  const state = loaded.classic.state;
  assert.equal(state.maxTile, 2048);
  assert.equal(state.won, true);
  assert.equal(state.over, false);
  assert.equal(state.target, 2048);
  assert.equal(state.spawnCount, 0);
  assert.equal(state.nextId >= 3, true);
  assert.equal(state.seed, 1);
  assert.equal(loaded.classic.savedAt, 0);
});

test('storage: classic/daily 的 history 逐条过滤并截断到最近 20 条', () => {
  const validStates = Array.from({ length: 25 }, (_, index) => makeState({ score: index, moves: index }));
  const raw = {
    classic: {
      state: makeState(),
      history: [null, ...validStates, { bad: true }],
      usedUndo: false,
      winCredited: false,
      savedAt: 1,
    },
  };
  const loaded = loadData(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(raw) }));

  assert.equal(loaded.classic.history.length, 20);
  assert.equal(loaded.classic.history[0].score, 5);
  assert.equal(loaded.classic.history[19].score, 24);
});

test('storage: saveData 写入前清洗数据', () => {
  const storage = createMemoryStorage();
  const dirty = {
    settings: { theme: 'mars', sound: 'true', effects: 'ultra' },
    stats: { classic: { bestScore: -3, totalMoves: 7.8 } },
    achievements: { nope: 5, 'first-merge': 20, 'tile-128': -1 },
    classic: { state: { grid: [] }, history: [], usedUndo: false, winCredited: false, savedAt: 1 },
    daily: { dateKey: 'oops', state: makeState(), history: [] },
  };
  assert.equal(saveData(dirty, storage), true);
  const written = JSON.parse(storage.map.get(STORAGE_KEY));
  assert.equal(written.version, 1);
  assert.deepEqual(written.settings, defaultSettings());
  assert.equal(written.stats.classic.bestScore, 0);
  assert.equal(written.stats.classic.totalMoves, 7);
  assert.deepEqual(written.achievements, { 'first-merge': 20 });
  assert.equal(written.classic, null);
  assert.equal(written.daily, null);
});

// ---------------------------------------------------------------------------
// storage：不可用存储降级
// ---------------------------------------------------------------------------

test('storage: null 与抛错存储静默降级', () => {
  assert.deepEqual(loadData(null), defaultData());
  assert.deepEqual(loadData(undefined), defaultData());
  assert.deepEqual(loadData(createThrowingStorage()), defaultData());
  assert.deepEqual(loadData({}), defaultData());

  assert.equal(saveData(defaultData(), null), false);
  assert.equal(saveData(defaultData(), createThrowingStorage()), false);
  assert.equal(saveData(defaultData(), { getItem() {} }), false);

  assert.deepEqual(clearAllData(createThrowingStorage()), defaultData());
  assert.deepEqual(clearAllData(null), defaultData());
});

// ---------------------------------------------------------------------------
// storage：备份
// ---------------------------------------------------------------------------

test('storage: buildBackup 输出固定结构与深拷贝数据', () => {
  const now = Date.UTC(2026, 11, 31, 12, 0, 0);
  const data = makeFullData();
  const backup = buildBackup(data, now);

  assert.equal(backup.app, 'stellar-2048');
  assert.equal(backup.version, 1);
  assert.equal(backup.exportedAt, new Date(now).toISOString());
  assert.equal(backup.data.version, 1);
  assert.deepEqual(backup.data.settings, data.settings);
  assert.deepEqual(backup.data.achievements, data.achievements);
  assert.equal(backup.data.classic.state.score, 300);
  assert.equal(backup.data.daily.dateKey, '2026-12-31');

  backup.data.achievements['first-merge'] = 1;
  backup.data.classic.state.score = 999;
  backup.data.stats.classic.bestScore = 888;
  assert.equal(data.achievements['first-merge'], 1700000000000);
  assert.equal(data.classic.state.score, 300);
  assert.equal(data.stats.classic.bestScore, 120);
});

test('storage: validateBackup 接受合法与字段空缺的备份', () => {
  const valid = buildBackup(makeFullData(), 1234567890);
  const checked = validateBackup(valid);
  assert.equal(checked.ok, true);
  assert.equal(checked.error, undefined);
  assert.equal(checked.data.version, 1);
  assert.deepEqual(checked.data.achievements, { 'first-merge': 1700000000000, 'tile-128': 1700000000500 });
  assert.equal(checked.data.classic.state.score, 300);
  assert.equal(checked.data.classic.usedUndo, true);
  assert.equal(checked.data.daily.dateKey, '2026-12-31');
  assert.equal(checked.data.daily.winCredited, true);

  const minimal = validateBackup({
    app: 'stellar-2048',
    version: 1,
    data: { settings: { theme: 'dark' }, stats: {}, achievements: {} },
  });
  assert.equal(minimal.ok, true);
  assert.equal(minimal.data.settings.theme, 'dark');
  assert.equal(minimal.data.settings.sound, true);
  assert.equal(minimal.data.classic, null);
  assert.equal(minimal.data.daily, null);
  assert.equal(minimal.data.stats.classic.gamesPlayed, 0);

  const emptyData = validateBackup({ app: 'stellar-2048', version: 1, data: {} });
  assert.equal(emptyData.ok, true);
  assert.deepEqual(emptyData.data, defaultData());
});

test('storage: validateBackup 拒绝非法格式、app、version 与缺失 data', () => {
  for (const bad of [null, undefined, 'text', 42, [], {}, { app: 'stellar-2048', version: 1 }]) {
    const result = validateBackup(bad);
    assert.equal(result.ok, false);
    assert.equal(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  }
  const base = { app: 'stellar-2048', version: 1, data: {} };
  assert.equal(validateBackup({ ...base, app: 'other' }).ok, false);
  assert.equal(validateBackup({ ...base, version: 2 }).ok, false);
  assert.equal(validateBackup({ ...base, version: '1' }).ok, false);
  assert.equal(validateBackup({ ...base, data: null }).ok, false);
  assert.equal(validateBackup({ ...base, data: 'oops' }).ok, false);
  assert.equal(validateBackup({ ...base, data: [] }).ok, false);
});

test('storage: validateBackup 拒绝坏对局与坏 history', () => {
  const wrap = (data) => ({ app: 'stellar-2048', version: 1, data });

  const badState = validateBackup(wrap({ classic: { state: { grid: [null] }, history: [] } }));
  assert.equal(badState.ok, false);
  assert.match(badState.error, /对局数据无效/);

  const duplicateIdGrid = makeGrid([[0, 1, 2], [1, 1, 4]]);
  const duplicateId = validateBackup(
    wrap({ classic: { state: makeState({ grid: duplicateIdGrid }), history: [] } }),
  );
  assert.equal(duplicateId.ok, false);

  const badTileValue = validateBackup(
    wrap({ classic: { state: makeState({ grid: makeGrid([[0, 1, 3]]) }), history: [] } }),
  );
  assert.equal(badTileValue.ok, false);

  const badHistory = validateBackup(
    wrap({ classic: { state: makeState(), history: [makeState(), { grid: [] }] } }),
  );
  assert.equal(badHistory.ok, false);
  assert.match(badHistory.error, /对局数据无效/);

  const historyNotArray = validateBackup(wrap({ classic: { state: makeState(), history: 'nope' } }));
  assert.equal(historyNotArray.ok, false);

  const dailyBadDate = validateBackup(
    wrap({ daily: { dateKey: '2026/12/31', state: makeState(), history: [] } }),
  );
  assert.equal(dailyBadDate.ok, false);
  assert.match(dailyBadDate.error, /对局数据无效/);

  const dailyMissingDate = validateBackup(wrap({ daily: { state: makeState(), history: [] } }));
  assert.equal(dailyMissingDate.ok, false);

  const dailyBadState = validateBackup(
    wrap({ daily: { dateKey: '2026-12-31', state: { grid: [] }, history: [] } }),
  );
  assert.equal(dailyBadState.ok, false);

  const classicNotObject = validateBackup(wrap({ classic: 'oops' }));
  assert.equal(classicNotObject.ok, false);

  const dailyNotObject = validateBackup(wrap({ daily: 123 }));
  assert.equal(dailyNotObject.ok, false);

  // classic/daily 为 null 且 history 缺省时仍合法
  const nullable = validateBackup(
    wrap({ classic: null, daily: null, achievements: {}, stats: {}, settings: {} }),
  );
  assert.equal(nullable.ok, true);
  const missingHistory = validateBackup(wrap({ classic: { state: makeState() } }));
  assert.equal(missingHistory.ok, true);
  assert.deepEqual(missingHistory.data.classic.history, []);
});

test('storage: restoreBackup 成功写存储、失败不写存储', () => {
  const backup = buildBackup(makeFullData(), 1000);
  const storage = createMemoryStorage();
  const restored = restoreBackup(backup, storage);
  assert.equal(restored.ok, true);
  assert.equal(storage.calls.setItem, 1);
  assert.equal(storage.map.has(STORAGE_KEY), true);

  const loaded = loadData(storage);
  assert.equal(loaded.daily.dateKey, '2026-12-31');
  assert.equal(loaded.daily.state.score, 512);
  assert.equal(loaded.classic.state.maxTile, 256);
  assert.deepEqual(loaded.achievements, { 'first-merge': 1700000000000, 'tile-128': 1700000000500 });
  assert.equal(loaded.settings.theme, 'light');
  assert.deepEqual(restored.data, loaded);

  const existing = JSON.stringify(defaultData());
  const guarded = createMemoryStorage({ [STORAGE_KEY]: existing });
  const invalidInputs = [
    null,
    'text',
    { app: 'wrong', version: 1, data: {} },
    { app: 'stellar-2048', version: 2, data: {} },
    { app: 'stellar-2048', version: 1 },
    { app: 'stellar-2048', version: 1, data: { classic: { state: { grid: [] }, history: [] } } },
    { app: 'stellar-2048', version: 1, data: { classic: { state: makeState(), history: [{ bad: true }] } } },
  ];
  for (const bad of invalidInputs) {
    const result = restoreBackup(bad, guarded);
    assert.equal(result.ok, false);
    assert.equal(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  }
  assert.equal(guarded.calls.setItem, 0);
  assert.equal(guarded.map.get(STORAGE_KEY), existing);

  const writeFail = restoreBackup(backup, createThrowingStorage());
  assert.equal(writeFail.ok, false);
  assert.equal(writeFail.error, '写入本地存储失败');

  const nullFail = restoreBackup(backup, null);
  assert.equal(nullFail.ok, false);
  assert.equal(nullFail.error, '写入本地存储失败');
});

test('storage: clearAllData 只删除存档键并返回默认数据', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify(makeFullData()),
    'other-key': 'keep',
  });
  const cleared = clearAllData(storage);
  assert.deepEqual(cleared, defaultData());
  assert.equal(storage.map.has(STORAGE_KEY), false);
  assert.equal(storage.map.get('other-key'), 'keep');
  assert.equal(storage.calls.removeItem, 1);
});

// ---------------------------------------------------------------------------
// daily：日期与种子
// ---------------------------------------------------------------------------

test('daily: getDateKey 按本地时区格式化为 YYYY-MM-DD', () => {
  assert.equal(DAILY_GOAL, 256);
  // 本地日期口径：即使 UTC 日期不同，也取本地年月日
  assert.equal(getDateKey(new Date(2026, 0, 1, 0, 30, 0)), '2026-01-01');
  assert.equal(getDateKey(new Date(2026, 6, 1, 0, 5, 0)), '2026-07-01');
  assert.equal(getDateKey(new Date(2026, 6, 1, 23, 55, 0)), '2026-07-01');
  assert.equal(getDateKey(new Date(2026, 8, 9, 12, 0, 0)), '2026-09-09');
  assert.equal(getDateKey(new Date(2026, 11, 31, 12, 0, 0)), '2026-12-31');
  assert.equal(getDateKey('2026-12-31'), '2026-12-31');
  assert.equal(getDateKey(' 2026-07-04 '), '2026-07-04');
  assert.equal(getDateKey('bad'), '');
});

test('daily: shiftDateKey 跨月、跨年、闰年与夏令时安全', () => {
  assert.equal(shiftDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDateKey('2027-01-01', -1), '2026-12-31');
  assert.equal(shiftDateKey('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDateKey('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDateKey('2024-02-28', 1), '2024-02-29');
  assert.equal(shiftDateKey('2026-01-31', 1), '2026-02-01');
  assert.equal(shiftDateKey('2025-12-31', 31), '2026-01-31');
  assert.equal(shiftDateKey('2026-12-31', -364), '2026-01-01');
  assert.equal(shiftDateKey('2026-12-31', 0), '2026-12-31');
  assert.equal(shiftDateKey('bad', 1), '');
});

test('daily: getDailySeed 由日期键确定性派生', () => {
  const seed = getDailySeed('2026-12-31');
  assert.equal(seed, getDailySeed('2026-12-31'));
  assert.equal(seed, hashStringToSeed('stellar-2048-daily:2026-12-31'));
  assert.equal(Number.isInteger(seed), true);
  assert.ok(seed >= 0 && seed <= 0xffffffff);

  const seeds = new Set();
  for (let i = 0; i < 7; i += 1) {
    seeds.add(getDailySeed(shiftDateKey('2026-12-31', -i)));
  }
  assert.equal(seeds.size, 7);
});

test('daily: 星期与中文日期标签', () => {
  assert.equal(getWeekdayLabel('2025-12-31'), '周三');
  assert.equal(getWeekdayLabel('2026-01-01'), '周四');
  assert.equal(getWeekdayLabel('2026-01-05'), '周一');
  assert.equal(getWeekdayLabel('2026-12-31'), '周四');
  assert.equal(formatDateLabel('2025-12-31'), '12月31日');
  assert.equal(formatDateLabel('2026-01-05'), '1月5日');
  assert.equal(formatDateLabel('2026-09-09'), '9月9日');
});

test('daily: getDailyMeta 返回完整元信息', () => {
  const meta = getDailyMeta('2025-12-31', '2026-12-31');
  assert.deepEqual(meta, {
    dateKey: '2025-12-31',
    seed: getDailySeed('2025-12-31'),
    goal: 256,
    isToday: false,
    weekdayLabel: '周三',
    displayDate: '12月31日',
    fullLabel: '12月31日 · 周三',
  });

  const todayMeta = getDailyMeta('2026-12-31', '2026-12-31');
  assert.equal(todayMeta.isToday, true);
  assert.equal(todayMeta.weekdayLabel, '周四');
  assert.equal(todayMeta.fullLabel, '12月31日 · 周四');
  assert.equal(todayMeta.goal, DAILY_GOAL);
  assert.equal(todayMeta.seed, getDailySeed('2026-12-31'));
});

test('daily: isDailyCompleted 依据 maxTile 是否达到 256', () => {
  assert.equal(isDailyCompleted(null), false);
  assert.equal(isDailyCompleted(undefined), false);
  assert.equal(isDailyCompleted({}), false);
  assert.equal(isDailyCompleted({ maxTile: 128 }), false);
  assert.equal(isDailyCompleted({ maxTile: 255 }), false);
  assert.equal(isDailyCompleted({ maxTile: 256 }), true);
  assert.equal(isDailyCompleted({ maxTile: 512 }), true);
  assert.equal(isDailyCompleted(makeCompletedState()), true);
});

// ---------------------------------------------------------------------------
// daily：连胜与近 7 天
// ---------------------------------------------------------------------------

test('daily: getDailyStreak 今天已完成从今天向前计数', () => {
  const today = '2026-12-31';
  assert.deepEqual(getDailyStreak(['2026-12-29', '2026-12-30', today], today), { current: 3, best: 3 });
  assert.deepEqual(getDailyStreak([today], today), { current: 1, best: 1 });
});

test('daily: getDailyStreak 今天未完成但昨天已完成时延续昨天', () => {
  const today = '2026-12-31';
  assert.deepEqual(getDailyStreak(['2026-12-29', '2026-12-30'], today), { current: 2, best: 2 });
  assert.deepEqual(getDailyStreak(['2026-12-30'], today), { current: 1, best: 1 });
});

test('daily: getDailyStreak 断签、无记录与历史最长连胜', () => {
  const today = '2026-12-31';
  assert.deepEqual(getDailyStreak(['2026-12-20', '2026-12-21', '2026-12-22'], today), { current: 0, best: 3 });
  assert.deepEqual(
    getDailyStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-30'], today),
    { current: 1, best: 4 },
  );
  assert.deepEqual(getDailyStreak([], today), { current: 0, best: 0 });
  assert.deepEqual(getDailyStreak(null, today), { current: 0, best: 0 });
  assert.deepEqual(getDailyStreak(undefined, today), { current: 0, best: 0 });
});

test('daily: getDailyStreak 去重、容错非法项并跨年', () => {
  assert.deepEqual(
    getDailyStreak(['2026-12-30', '2026-12-30', 'oops', null, 42, '2026-12-31'], '2026-12-31'),
    { current: 2, best: 2 },
  );
  assert.deepEqual(getDailyStreak(['2025-12-31', '2026-01-01'], '2026-01-01'), { current: 2, best: 2 });
  assert.deepEqual(getDailyStreak(['2025-12-30', '2025-12-31', '2026-01-01'], '2026-01-03'), { current: 0, best: 3 });
});

test('daily: getLastNDays 升序返回近 7 天并标记今日', () => {
  const days = getLastNDays(['2026-12-30', '2026-12-31'], '2026-12-31');
  assert.equal(days.length, 7);
  assert.equal(days[0].dateKey, '2026-12-25');
  assert.equal(days[0].weekdayLabel, '周五');
  assert.equal(days[0].dayNumber, 25);
  assert.equal(days[0].done, false);
  assert.equal(days[0].isToday, false);
  assert.equal(days[5].dateKey, '2026-12-30');
  assert.equal(days[5].done, true);
  assert.equal(days[5].isToday, false);
  assert.equal(days[6].dateKey, '2026-12-31');
  assert.equal(days[6].weekdayLabel, '周四');
  assert.equal(days[6].dayNumber, 31);
  assert.equal(days[6].done, true);
  assert.equal(days[6].isToday, true);
  for (let i = 1; i < days.length; i += 1) {
    assert.ok(days[i - 1].dateKey < days[i].dateKey);
  }
});

test('daily: getLastNDays 支持跨月、自定义 n 与缺省参数', () => {
  const crossMonth = getLastNDays([], '2026-01-03', 5);
  assert.deepEqual(
    crossMonth.map((item) => item.dateKey),
    ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03'],
  );
  assert.equal(crossMonth[4].isToday, true);
  assert.equal(crossMonth[3].dayNumber, 2);
  assert.ok(crossMonth.every((item) => item.done === false));

  const oneDay = getLastNDays(['2026-12-31'], '2026-12-31', 1);
  assert.equal(oneDay.length, 1);
  assert.equal(oneDay[0].dateKey, '2026-12-31');
  assert.equal(oneDay[0].done, true);

  const defaulted = getLastNDays(undefined, '2026-12-31');
  assert.equal(defaulted.length, 7);
  assert.equal(defaulted[6].dateKey, '2026-12-31');
  assert.ok(defaulted.every((item) => item.done === false && item.isToday === (item.dateKey === '2026-12-31')));
});

// ---------------------------------------------------------------------------
// daily：recordDailyProgress
// ---------------------------------------------------------------------------

test('daily: recordDailyProgress 未点亮时只刷新最佳分/星块/连合', () => {
  const base = defaultStats();
  const snapshot = JSON.parse(JSON.stringify(base));
  const partial = recordDailyProgress(
    base,
    '2026-12-31',
    { score: 120, maxTile: 128, moves: 12 },
    { combo: 2, todayKey: '2026-12-31', now: 5000 },
  );

  assert.deepEqual(base, snapshot);
  assert.equal(partial.daily.bestScore, 120);
  assert.equal(partial.daily.bestTile, 128);
  assert.equal(partial.daily.highestCombo, 2);
  assert.deepEqual(partial.daily.completedDates, []);
  assert.deepEqual(partial.daily.records, {});
  assert.equal(partial.daily.bestStreak, 0);
  assert.equal(partial.updatedAt, 5000);
  assert.equal(partial.classic.gamesPlayed, 0);
});

test('daily: recordDailyProgress 点亮后记录完成日期与最佳记录', () => {
  const base = defaultStats();
  const done = recordDailyProgress(
    base,
    '2026-12-31',
    { score: 600, maxTile: 256, moves: 40 },
    { combo: 3, todayKey: '2026-12-31', now: 6000 },
  );

  assert.deepEqual(done.daily.completedDates, ['2026-12-31']);
  assert.deepEqual(done.daily.records['2026-12-31'], { score: 600, maxTile: 256, moves: 40 });
  assert.equal(done.daily.bestScore, 600);
  assert.equal(done.daily.bestTile, 256);
  assert.equal(done.daily.highestCombo, 3);
  assert.equal(done.daily.bestStreak, 1);
  assert.equal(done.updatedAt, 6000);
  assert.deepEqual(base.daily.completedDates, []);
  assert.deepEqual(base.daily.records, {});
});

test('daily: recordDailyProgress 最佳记录只增不减（分数/星块/步数规则）', () => {
  const first = recordDailyProgress(
    defaultStats(),
    '2026-12-31',
    { score: 600, maxTile: 256, moves: 40 },
    { todayKey: '2026-12-31', now: 1000 },
  );

  const lowerScore = recordDailyProgress(
    first,
    '2026-12-31',
    { score: 400, maxTile: 256, moves: 99 },
    { todayKey: '2026-12-31', now: 1100 },
  );
  assert.deepEqual(lowerScore.daily.records['2026-12-31'], { score: 600, maxTile: 256, moves: 40 });
  assert.equal(lowerScore.daily.bestScore, 600);
  assert.equal(lowerScore.daily.bestTile, 256);
  assert.deepEqual(lowerScore.daily.completedDates, ['2026-12-31']);

  const higherTile = recordDailyProgress(
    lowerScore,
    '2026-12-31',
    { score: 600, maxTile: 512, moves: 60 },
    { todayKey: '2026-12-31', now: 1200 },
  );
  assert.deepEqual(higherTile.daily.records['2026-12-31'], { score: 600, maxTile: 512, moves: 60 });
  assert.equal(higherTile.daily.bestTile, 512);

  const fewerMoves = recordDailyProgress(
    higherTile,
    '2026-12-31',
    { score: 600, maxTile: 512, moves: 55 },
    { todayKey: '2026-12-31', now: 1300 },
  );
  assert.deepEqual(fewerMoves.daily.records['2026-12-31'], { score: 600, maxTile: 512, moves: 55 });

  const moreMoves = recordDailyProgress(
    fewerMoves,
    '2026-12-31',
    { score: 600, maxTile: 512, moves: 70 },
    { todayKey: '2026-12-31', now: 1400 },
  );
  assert.deepEqual(moreMoves.daily.records['2026-12-31'], { score: 600, maxTile: 512, moves: 55 });

  const higherScore = recordDailyProgress(
    moreMoves,
    '2026-12-31',
    { score: 700, maxTile: 512, moves: 80 },
    { todayKey: '2026-12-31', now: 1500 },
  );
  assert.deepEqual(higherScore.daily.records['2026-12-31'], { score: 700, maxTile: 512, moves: 80 });
  assert.equal(higherScore.daily.bestScore, 700);
  assert.equal(higherScore.updatedAt, 1500);
});

test('daily: recordDailyProgress 连续 7 天与重复完成不重复计数', () => {
  const keys = [
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
  ];
  let stats = defaultStats();
  keys.forEach((key, index) => {
    stats = recordDailyProgress(
      stats,
      key,
      { score: 300 + index * 10, maxTile: 256, moves: 30 + index },
      { combo: index, todayKey: key, now: 8000 + index },
    );
  });
  assert.equal(stats.daily.bestStreak, 7);
  assert.deepEqual(stats.daily.completedDates, keys);
  assert.equal(stats.daily.records['2026-12-31'].score, 360);
  assert.deepEqual(getDailyStreak(stats.daily.completedDates, '2026-12-31'), { current: 7, best: 7 });

  // 同一天重开再完成：日期不重复、最佳记录与连胜不下降
  const repeat = recordDailyProgress(
    stats,
    '2026-12-31',
    { score: 100, maxTile: 256, moves: 5 },
    { todayKey: '2026-12-31', now: 9000 },
  );
  assert.equal(repeat.daily.completedDates.length, 7);
  assert.deepEqual(repeat.daily.completedDates, keys);
  assert.deepEqual(repeat.daily.records['2026-12-31'], { score: 360, maxTile: 256, moves: 36 });
  assert.equal(repeat.daily.bestStreak, 7);
  assert.equal(repeat.daily.bestScore, 360);
  assert.equal(repeat.daily.bestTile, 256);

  // 已点亮日期之后传入未达标的临时状态：不抹除完成日期与记录
  const regress = recordDailyProgress(
    stats,
    '2026-12-31',
    { score: 0, maxTile: 128, moves: 1 },
    { combo: 0, todayKey: '2026-12-31', now: 9500 },
  );
  assert.deepEqual(regress.daily.completedDates, keys);
  assert.deepEqual(regress.daily.records['2026-12-31'], { score: 360, maxTile: 256, moves: 36 });
  assert.equal(regress.daily.bestStreak, 7);
});

// ---------------------------------------------------------------------------
// stats：默认值、清洗与累计
// ---------------------------------------------------------------------------

test('stats: defaultStats 结构完整', () => {
  assert.deepEqual(defaultStats(), {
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
  });
});

test('stats: normalizeStats 清洗非负整数、日期、记录与推导最长连胜', () => {
  const raw = {
    classic: {
      bestScore: -10,
      bestTile: 32.9,
      gamesPlayed: 2,
      wins: '3',
      totalMoves: 10,
      totalMerges: 4.5,
      highestCombo: 2,
    },
    daily: {
      bestScore: 100,
      bestTile: 256,
      highestCombo: 4,
      bestStreak: 1,
      completedDates: ['2026-12-31', '2026-12-29', '2026-12-30', '2026-12-30', 'bad', 7],
      records: {
        '2026-12-30': { score: 300, maxTile: 256, moves: -2 },
        'bad-key': { score: 1, maxTile: 1, moves: 1 },
        '2026-12-29': 'nope',
      },
    },
    updatedAt: 12345,
  };
  const normalized = normalizeStats(raw);
  assert.equal(normalized.classic.bestScore, 0);
  assert.equal(normalized.classic.bestTile, 32);
  assert.equal(normalized.classic.gamesPlayed, 2);
  assert.equal(normalized.classic.wins, 0);
  assert.equal(normalized.classic.totalMoves, 10);
  assert.equal(normalized.classic.totalMerges, 4);
  assert.equal(normalized.classic.highestCombo, 2);
  assert.deepEqual(normalized.daily.completedDates, ['2026-12-29', '2026-12-30', '2026-12-31']);
  assert.equal(normalized.daily.bestStreak, 3);
  assert.deepEqual(normalized.daily.records, { '2026-12-30': { score: 300, maxTile: 256, moves: 0 } });
  assert.equal(normalized.daily.bestScore, 100);
  assert.equal(normalized.daily.bestTile, 256);
  assert.equal(normalized.daily.highestCombo, 4);
  assert.equal(normalized.updatedAt, 12345);

  assert.deepEqual(normalizeStats(null), defaultStats());
  assert.deepEqual(normalizeStats('bad'), defaultStats());
  assert.deepEqual(normalizeStats([]), defaultStats());
  assert.equal(
    normalizeStats({ daily: { bestStreak: 10, completedDates: ['2026-12-31'] } }).daily.bestStreak,
    10,
  );
  assert.equal(normalizeStats(raw).daily.bestStreak, 3);
});

test('stats: 经典开局、进度与胜利累计且不修改入参', () => {
  const base = defaultStats();
  const baseSnapshot = JSON.parse(JSON.stringify(base));

  const started = recordClassicStart(base, 111);
  assert.equal(started.classic.gamesPlayed, 1);
  assert.equal(started.updatedAt, 111);
  assert.deepEqual(base, baseSnapshot);

  const progressed = recordClassicProgress(started, {
    state: { score: 500, maxTile: 128, moves: 10 },
    merges: 3,
    combo: 2,
    now: 222,
  });
  assert.equal(progressed.classic.bestScore, 500);
  assert.equal(progressed.classic.bestTile, 128);
  assert.equal(progressed.classic.totalMoves, 1);
  assert.equal(progressed.classic.totalMerges, 3);
  assert.equal(progressed.classic.highestCombo, 2);
  assert.equal(progressed.classic.gamesPlayed, 1);
  assert.equal(progressed.classic.wins, 0);
  assert.equal(progressed.updatedAt, 222);
  assert.equal(started.classic.totalMoves, 0);
  assert.equal(started.classic.bestScore, 0);

  const lower = recordClassicProgress(progressed, {
    state: { score: 100, maxTile: 64, moves: 2 },
    merges: 1,
    combo: 1,
    now: 333,
  });
  assert.equal(lower.classic.bestScore, 500);
  assert.equal(lower.classic.bestTile, 128);
  assert.equal(lower.classic.totalMoves, 2);
  assert.equal(lower.classic.totalMerges, 4);
  assert.equal(lower.classic.highestCombo, 2);
  assert.equal(lower.updatedAt, 333);
  assert.equal(progressed.classic.totalMoves, 1);
  assert.equal(progressed.classic.totalMerges, 3);

  const won = recordClassicWin(lower, 444);
  assert.equal(won.classic.wins, 1);
  assert.equal(won.updatedAt, 444);
  assert.equal(lower.classic.wins, 0);

  const wonTwice = recordClassicWin(won, 555);
  assert.equal(wonTwice.classic.wins, 2);

  const emptyProgress = recordClassicProgress(defaultStats(), {});
  assert.equal(emptyProgress.classic.totalMoves, 1);
  assert.equal(emptyProgress.classic.bestScore, 0);
  assert.equal(emptyProgress.classic.bestTile, 0);
  assert.equal(emptyProgress.classic.highestCombo, 0);

  const startedFromEmpty = recordClassicStart(undefined, 10);
  assert.equal(startedFromEmpty.classic.gamesPlayed, 1);
  assert.equal(startedFromEmpty.updatedAt, 10);
});

// ---------------------------------------------------------------------------
// achievements
// ---------------------------------------------------------------------------

test('achievements: 12 项定义、顺序、名称、说明与 glyph 符合契约', () => {
  assert.equal(ACHIEVEMENTS.length, 12);
  const ids = ACHIEVEMENTS.map((item) => item.id);
  assert.deepEqual(ids, [
    'first-merge',
    'tile-128',
    'tile-512',
    'tile-1024',
    'tile-2048',
    'tile-4096',
    'combo-3',
    'steps-200',
    'score-10000',
    'daily-first',
    'daily-7',
    'no-undo-2048',
  ]);
  assert.equal(new Set(ids).size, 12);

  const expected = {
    'first-merge': ['初合星光', '完成第一次星块合成', '合'],
    'tile-128': ['星辉初绽', '合成 128 星块', '辉'],
    'tile-512': ['星环成形', '合成 512 星块', '环'],
    'tile-1024': ['星冕加身', '合成 1024 星块', '冕'],
    'tile-2048': ['星合 2048', '合成 2048 星块', '星'],
    'tile-4096': ['超新星', '合成 4096 星块', '超'],
    'combo-3': ['连锁星轨', '单步合成 3 次及以上', '链'],
    'steps-200': ['步步生星', '单局走满 200 步', '步'],
    'score-10000': ['万分星图', '单局分数达到 10000', '万'],
    'daily-first': ['每日星标', '首次点亮每日星图', '标'],
    'daily-7': ['七日星轨', '每日星图连续 7 天', '轨'],
    'no-undo-2048': ['无损登星', '不使用撤销合成 2048', '净'],
  };
  for (const item of ACHIEVEMENTS) {
    assert.deepEqual([item.name, item.description, item.glyph], expected[item.id]);
    assert.equal([...item.glyph].length, 1);
  }
});

function unlockedAllExcept(exceptIds = []) {
  const skip = new Set(exceptIds);
  const unlocked = {};
  for (const item of ACHIEVEMENTS) {
    if (!skip.has(item.id)) unlocked[item.id] = 1700000000000;
  }
  return unlocked;
}

test('achievements: first-merge / steps-200 / score-10000 依赖当前局状态', () => {
  const only = (id) => unlockedAllExcept([id]);

  assert.deepEqual(findNewAchievements(defaultStats(), only('first-merge'), { state: { maxTile: 2 } }), []);
  // 初始星块可能随机为 4；未发生合成（merges=0）时不应解锁初合星光
  assert.deepEqual(findNewAchievements(defaultStats(), only('first-merge'), { state: { maxTile: 4 } }), []);
  assert.deepEqual(findNewAchievements(defaultStats(), only('first-merge'), { state: { maxTile: 4 }, merges: 0 }), []);
  assert.deepEqual(findNewAchievements(defaultStats(), only('first-merge'), { state: { maxTile: 4 }, merges: 1 }), [
    'first-merge',
  ]);
  assert.deepEqual(findNewAchievements(defaultStats(), only('first-merge'), { state: { maxTile: 4 }, combo: 0 }), []);
  assert.deepEqual(findNewAchievements(defaultStats(), only('steps-200'), { state: { moves: 199 } }), []);
  assert.deepEqual(findNewAchievements(defaultStats(), only('steps-200'), { state: { moves: 200 } }), [
    'steps-200',
  ]);
  assert.deepEqual(findNewAchievements(defaultStats(), only('score-10000'), { state: { score: 9999 } }), []);
  assert.deepEqual(findNewAchievements(defaultStats(), only('score-10000'), { state: { score: 10000 } }), [
    'score-10000',
  ]);
});

test('achievements: 星块成就按跨模式最高星块与当前局判定', () => {
  const thresholds = [
    ['tile-128', 128],
    ['tile-512', 512],
    ['tile-1024', 1024],
    ['tile-2048', 2048],
    ['tile-4096', 4096],
  ];
  for (const [id, value] of thresholds) {
    const unlocked = unlockedAllExcept([id]);

    const viaClassic = defaultStats();
    viaClassic.classic.bestTile = value;
    assert.deepEqual(findNewAchievements(viaClassic, unlocked, {}), [id]);

    const viaDaily = defaultStats();
    viaDaily.daily.bestTile = value;
    assert.deepEqual(findNewAchievements(viaDaily, unlocked, {}), [id]);

    const viaState = defaultStats();
    assert.deepEqual(findNewAchievements(viaState, unlocked, { state: { maxTile: value } }), [id]);

    const below = defaultStats();
    below.classic.bestTile = value / 2;
    below.daily.bestTile = value / 2;
    assert.deepEqual(findNewAchievements(below, unlocked, { state: { maxTile: value / 2 } }), []);
  }

  // 跨模式最高星块取 classic / daily / 当前局三者最大值
  const crossed = defaultStats();
  crossed.classic.bestTile = 128;
  crossed.daily.bestTile = 512;
  assert.deepEqual(findNewAchievements(crossed, {}, {}), ['tile-128', 'tile-512']);
});

test('achievements: combo-3 取经典、每日与当前步连合最大值', () => {
  const unlocked = unlockedAllExcept(['combo-3']);

  const classicCombo = defaultStats();
  classicCombo.classic.highestCombo = 3;
  assert.deepEqual(findNewAchievements(classicCombo, unlocked, {}), ['combo-3']);

  const dailyCombo = defaultStats();
  dailyCombo.daily.highestCombo = 4;
  assert.deepEqual(findNewAchievements(dailyCombo, unlocked, {}), ['combo-3']);

  assert.deepEqual(findNewAchievements(defaultStats(), unlocked, { combo: 3 }), ['combo-3']);
  assert.deepEqual(findNewAchievements(defaultStats(), unlocked, { combo: 2 }), []);
});

test('achievements: daily-first 与 daily-7 依赖每日统计', () => {
  const onlyFirst = unlockedAllExcept(['daily-first']);
  const statsWithDate = defaultStats();
  statsWithDate.daily.completedDates = ['2026-12-31'];
  assert.deepEqual(findNewAchievements(statsWithDate, onlyFirst, {}), ['daily-first']);
  assert.deepEqual(findNewAchievements(defaultStats(), onlyFirst, {}), []);

  const onlySeven = unlockedAllExcept(['daily-7']);
  const streakStats = defaultStats();
  streakStats.daily.bestStreak = 7;
  assert.deepEqual(findNewAchievements(streakStats, onlySeven, {}), ['daily-7']);
  const shortStats = defaultStats();
  shortStats.daily.bestStreak = 6;
  assert.deepEqual(findNewAchievements(shortStats, onlySeven, {}), []);
});

test('achievements: no-undo-2048 依赖 usedUndo 与当前局 2048', () => {
  const onlyNoUndo = unlockedAllExcept(['no-undo-2048']);

  assert.deepEqual(
    findNewAchievements(defaultStats(), onlyNoUndo, { state: { maxTile: 2048 }, usedUndo: false }),
    ['no-undo-2048'],
  );
  assert.deepEqual(
    findNewAchievements(defaultStats(), onlyNoUndo, { state: { maxTile: 2048 }, usedUndo: true }),
    [],
  );
  assert.deepEqual(findNewAchievements(defaultStats(), onlyNoUndo, { state: { maxTile: 2048 } }), [
    'no-undo-2048',
  ]);
  assert.deepEqual(
    findNewAchievements(defaultStats(), onlyNoUndo, { state: { maxTile: 1024 }, usedUndo: false }),
    [],
  );
  // 历史最佳星块达到 2048 但当前局未达到，不解锁无损登星
  const historyStats = defaultStats();
  historyStats.classic.bestTile = 2048;
  const unlockedRest = unlockedAllExcept(['no-undo-2048']);
  assert.deepEqual(findNewAchievements(historyStats, unlockedRest, { state: { maxTile: 1024 } }), []);
  // usedUndo 为真时即使最高星块更高也不解锁
  assert.deepEqual(
    findNewAchievements(defaultStats(), onlyNoUndo, { state: { maxTile: 4096 }, usedUndo: true }),
    [],
  );
});

test('achievements: 已解锁跳过、返回顺序与多项同时解锁', () => {
  const allUnlocked = unlockedAllExcept([]);
  const bigState = { maxTile: 2048, score: 10000, moves: 200 };
  assert.deepEqual(findNewAchievements(defaultStats(), allUnlocked, { state: bigState, combo: 5 }), []);

  const result = findNewAchievements(
    defaultStats(),
    { 'tile-2048': 1700000000000 },
    { state: bigState, combo: 5, merges: 3 },
  );
  assert.deepEqual(result, [
    'first-merge',
    'tile-128',
    'tile-512',
    'tile-1024',
    'combo-3',
    'steps-200',
    'score-10000',
    'no-undo-2048',
  ]);
  assert.equal(result.includes('tile-2048'), false);
});

test('achievements: 不修改入参并稳健处理缺省 context/state/unlocked', () => {
  const stats = defaultStats();
  stats.classic.bestTile = 4096;
  const unlocked = { 'first-merge': 123 };
  const context = {
    state: { maxTile: 4, score: 10000, moves: 200 },
    combo: 3,
    merges: 2,
    usedUndo: false,
  };
  const statsSnapshot = JSON.parse(JSON.stringify(stats));
  const unlockedSnapshot = JSON.parse(JSON.stringify(unlocked));
  const contextSnapshot = JSON.parse(JSON.stringify(context));

  const result = findNewAchievements(stats, unlocked, context);
  assert.ok(result.includes('tile-4096'));
  assert.ok(result.includes('score-10000'));
  assert.ok(result.includes('steps-200'));
  assert.ok(result.includes('combo-3'));
  assert.equal(result.includes('first-merge'), false);
  assert.deepEqual(stats, statsSnapshot);
  assert.deepEqual(unlocked, unlockedSnapshot);
  assert.deepEqual(context, contextSnapshot);

  assert.deepEqual(findNewAchievements(defaultStats(), {}, {}), []);
  assert.deepEqual(findNewAchievements(undefined, undefined), []);
  assert.deepEqual(findNewAchievements({}, {}, {}), []);
  assert.deepEqual(findNewAchievements(defaultStats(), null, { state: null }), []);
  assert.deepEqual(findNewAchievements(null, {}, { state: { maxTile: 4 } }), []);
  assert.deepEqual(findNewAchievements(null, {}, { state: { maxTile: 4 }, merges: 1 }), ['first-merge']);
  assert.deepEqual(
    findNewAchievements(defaultStats(), {}, { state: { maxTile: 4, score: 0, moves: 0 }, merges: 1 }),
    ['first-merge'],
  );
});
