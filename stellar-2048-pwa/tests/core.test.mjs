import test from 'node:test';
import assert from 'node:assert/strict';

import { hashStringToSeed, createRng, shuffle } from '../src/core/rng.js';
import {
  TILE_RANKS,
  tileClassFor,
  getNextRank,
  rankProgress,
  formatRankName,
} from '../src/core/ranks.js';
import {
  SIZE,
  CELL_COUNT,
  TARGET,
  HISTORY_LIMIT,
  SPAWN_FOUR_RATE,
  DAILY_TILE_GOAL,
  randomSeed,
  createInitialState,
  spawnFor,
  move,
  acknowledgeWin,
  isGameOver,
  getAvailableMoves,
  getMaxTile,
  getEmptyIndices,
  indexToRC,
  rcToIndex,
  cloneState,
  serializeState,
  restoreGameState,
} from '../src/core/engine.js';

/* -------------------------------------------------------------------------- */
/* 测试辅助                                                                   */
/* -------------------------------------------------------------------------- */

const FIXED_SEED = 20260101;

/** 生成 16 格棋盘值数组，cells 为 { 下标: 数值 }。 */
function withCells(cells = {}) {
  const values = new Array(CELL_COUNT).fill(null);
  for (const [index, value] of Object.entries(cells)) {
    values[Number(index)] = value;
  }
  return values;
}

/** 由格子数值构造原始状态对象（未经 restore 校验）。id 按行优先从 1 递增。 */
function rawState(values, overrides = {}) {
  assert.equal(values.length, CELL_COUNT);
  let id = 1;
  const grid = values.map((v) => (v == null ? null : { id: id++, value: v }));
  return {
    size: SIZE,
    seed: FIXED_SEED,
    spawnCount: 2,
    nextId: id,
    grid,
    score: 0,
    moves: 0,
    maxTile: 0,
    won: false,
    winPending: false,
    keepPlaying: false,
    over: false,
    target: TARGET,
    ...overrides,
  };
}

/** 通过 restoreGameState 构造指定棋盘（确保 id/计数合法）。 */
function makeState(values, overrides = {}) {
  const state = restoreGameState(rawState(values, overrides));
  assert.ok(state, 'makeState 构造的棋盘应合法');
  return state;
}

function valuesOf(state) {
  return state.grid.map((cell) => (cell ? cell.value : null));
}

function countTiles(state) {
  return state.grid.filter(Boolean).length;
}

function fullBoard(rows) {
  return rows.flat();
}

/* -------------------------------------------------------------------------- */
/* rng.js                                                                     */
/* -------------------------------------------------------------------------- */

test('hashStringToSeed 稳定、非负且为 uint32', () => {
  const samples = ['', 'a', 'abc', 'stellar-2048-daily:2026-12-31', '星合 2048', '0'];
  const hashes = [];
  for (const text of samples) {
    const h1 = hashStringToSeed(text);
    const h2 = hashStringToSeed(text);
    assert.equal(h1, h2);
    assert.equal(Number.isInteger(h1), true);
    assert.ok(h1 >= 0 && h1 <= 0xffffffff);
    assert.equal(h1, h1 >>> 0);
    hashes.push(h1);
  }
  // 不同字符串散列结果不同
  assert.equal(new Set(hashes).size, samples.length);
  // 空串也有稳定值
  assert.equal(hashStringToSeed(''), hashStringToSeed(''));
});

test('createRng 同种子同序列、不同种子不同、值域 [0,1)', () => {
  const draw = (seed) => {
    const rng = createRng(seed);
    return Array.from({ length: 40 }, () => rng());
  };
  const a = draw(42);
  const b = draw(42);
  const c = draw(43);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (const value of a) {
    assert.ok(value >= 0 && value < 1);
  }
  // 非负 uint32 种子一致
  assert.deepEqual(draw(-1), draw(0xffffffff));
});

test('shuffle 不改原数组、保持排列、确定性', () => {
  const list = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const snapshot = list.slice();
  const out1 = shuffle(list, createRng(7));
  const out2 = shuffle(list, createRng(7));

  assert.deepEqual(list, snapshot, '原数组应保持不变');
  assert.notEqual(out1, list, '应返回新数组');
  assert.deepEqual(out1, out2, '同种子洗牌结果一致');
  assert.deepEqual(out1.slice().sort((x, y) => x - y), snapshot, '结果应为原数组的排列');
  assert.notDeepEqual(out1, snapshot, '该种子下顺序应发生变化');

  assert.deepEqual(shuffle([], createRng(1)), []);
  assert.deepEqual(shuffle([5], createRng(1)), [5]);
});

/* -------------------------------------------------------------------------- */
/* ranks.js                                                                   */
/* -------------------------------------------------------------------------- */

test('TILE_RANKS 为 2 到 4096 的 12 档', () => {
  assert.deepEqual([...TILE_RANKS], [
    2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096,
  ]);
});

test('tileClassFor 分档与 >=8192 归并', () => {
  for (const rank of TILE_RANKS) {
    assert.equal(tileClassFor(rank), `tile-v${rank}`);
  }
  assert.equal(tileClassFor(8192), 'tile-v8192');
  assert.equal(tileClassFor(16384), 'tile-v8192');
  assert.equal(tileClassFor(65536), 'tile-v8192');

  assert.equal(tileClassFor(1), 'tile-v2');
  assert.equal(tileClassFor(0), 'tile-v2');
  assert.equal(tileClassFor(3), 'tile-v2');
  assert.equal(tileClassFor(-4), 'tile-v2');
  assert.equal(tileClassFor(null), 'tile-v2');
  assert.equal(tileClassFor(undefined), 'tile-v2');
  assert.equal(tileClassFor(NaN), 'tile-v2');
});

test('getNextRank 返回严格大于当前值的下一档', () => {
  for (let i = 0; i < TILE_RANKS.length - 1; i++) {
    assert.equal(getNextRank(TILE_RANKS[i]), TILE_RANKS[i + 1]);
  }
  assert.equal(getNextRank(4096), null);
  assert.equal(getNextRank(8192), null);
  assert.equal(getNextRank(0), 2);
  assert.equal(getNextRank(1), 2);
  assert.equal(getNextRank(3), 4);
  assert.equal(getNextRank(1025), 2048);
  assert.equal(getNextRank(2048), 4096);
});

test('rankProgress 端点、区间与单调性', () => {
  assert.deepEqual(rankProgress(2), { prev: 0, next: 4, ratio: 0 });
  assert.deepEqual(rankProgress(4), { prev: 2, next: 8, ratio: 0.5 });
  assert.deepEqual(rankProgress(1024), { prev: 512, next: 2048, ratio: 0.5 });
  assert.deepEqual(rankProgress(2048), { prev: 1024, next: 4096, ratio: 0.5 });
  assert.deepEqual(rankProgress(4096), { prev: 2048, next: null, ratio: 1 });
  assert.deepEqual(rankProgress(8192), { prev: 4096, next: null, ratio: 1 });
  assert.deepEqual(rankProgress(16384), { prev: 4096, next: null, ratio: 1 });

  // 端点：最小档 ratio 0，大档 ratio 1；4..2048 档位处为区间中点 0.5
  for (const rank of TILE_RANKS) {
    const p = rankProgress(rank);
    if (rank === 2) assert.equal(p.ratio, 0);
    else if (rank === 4096) {
      assert.equal(p.ratio, 1);
      assert.equal(p.next, null);
    } else {
      assert.equal(p.ratio, 0.5);
      assert.ok(p.prev < rank && rank < p.next);
    }
  }

  // 每个档位区间内部随数值单调递增
  for (let i = 0; i < TILE_RANKS.length - 1; i++) {
    const prev = TILE_RANKS[i];
    const next = TILE_RANKS[i + 1];
    let last = -1;
    for (let k = 1; k <= 8; k++) {
      const value = prev + ((next - prev) * k) / 9;
      const p = rankProgress(value);
      assert.equal(p.prev, prev);
      assert.equal(p.next, next);
      assert.ok(p.ratio >= 0 && p.ratio <= 1);
      assert.ok(p.ratio > last, '区间内 ratio 应单调递增');
      last = p.ratio;
    }
  }

  // 任意有效星块值产出合法结构
  for (let value = 2; value <= 4096; value *= 2) {
    const p = rankProgress(value);
    assert.ok(p.ratio >= 0 && p.ratio <= 1);
    assert.ok(p.prev === 0 || TILE_RANKS.includes(p.prev));
    assert.ok(p.next === null || TILE_RANKS.includes(p.next));
  }
});

test('formatRankName 返回中文星阶名', () => {
  const expected = {
    2: '星尘',
    4: '微光',
    8: '萤火',
    16: '流光',
    32: '星屑',
    64: '星砂',
    128: '星辉',
    256: '星芒',
    512: '星环',
    1024: '星冕',
    2048: '星合',
    4096: '超新星',
  };
  for (const rank of TILE_RANKS) {
    assert.equal(formatRankName(rank), expected[rank]);
  }
  assert.equal(formatRankName(8192), '星穹');
  assert.equal(formatRankName(16384), '星穹');
});

/* -------------------------------------------------------------------------- */
/* 常量与坐标辅助                                                             */
/* -------------------------------------------------------------------------- */

test('引擎常量契约', () => {
  assert.equal(SIZE, 4);
  assert.equal(CELL_COUNT, 16);
  assert.equal(TARGET, 2048);
  assert.equal(HISTORY_LIMIT, 20);
  assert.equal(SPAWN_FOUR_RATE, 0.1);
  assert.equal(DAILY_TILE_GOAL, 256);
});

test('indexToRC / rcToIndex 往返一致', () => {
  for (let index = 0; index < CELL_COUNT; index++) {
    const { row, col } = indexToRC(index);
    assert.equal(row, Math.floor(index / SIZE));
    assert.equal(col, index % SIZE);
    assert.equal(rcToIndex(row, col), index);
  }
  assert.deepEqual(indexToRC(0), { row: 0, col: 0 });
  assert.deepEqual(indexToRC(15), { row: 3, col: 3 });
  assert.deepEqual(indexToRC(6), { row: 1, col: 2 });
});

test('getMaxTile 与 getEmptyIndices', () => {
  const state = makeState(withCells({ 0: 2, 5: 64, 10: 16, 15: 4 }));
  assert.equal(getMaxTile(state), 64);
  assert.deepEqual(getEmptyIndices(state), [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14]);

  const empty = makeState(new Array(CELL_COUNT).fill(null));
  assert.equal(getMaxTile(empty), 0);
  assert.equal(getEmptyIndices(empty).length, CELL_COUNT);
});

/* -------------------------------------------------------------------------- */
/* 初始状态与确定性生成                                                       */
/* -------------------------------------------------------------------------- */

test('createInitialState 生成 2 颗不重叠的 2/4 星块，计数为 0', () => {
  const seeds = [0, 1, 42, 123456, 0xffffffff];
  for (const seed of seeds) {
    const state = createInitialState({ seed });
    assert.equal(state.size, 4);
    assert.equal(state.seed, seed >>> 0);
    assert.equal(state.spawnCount, 2);
    assert.equal(state.nextId, 3);
    assert.equal(state.score, 0);
    assert.equal(state.moves, 0);
    assert.equal(state.won, false);
    assert.equal(state.winPending, false);
    assert.equal(state.keepPlaying, false);
    assert.equal(state.over, false);
    assert.equal(state.target, 2048);
    assert.equal(state.grid.length, 16);

    const tiles = state.grid
      .map((cell, index) => (cell ? { index, ...cell } : null))
      .filter(Boolean);
    assert.equal(tiles.length, 2);
    assert.notEqual(tiles[0].index, tiles[1].index);
    for (const tile of tiles) {
      assert.ok(tile.value === 2 || tile.value === 4);
      assert.ok(Number.isInteger(tile.id) && tile.id > 0);
    }
    assert.deepEqual(tiles.map((t) => t.id).sort((a, b) => a - b), [1, 2]);
    assert.equal(state.maxTile, Math.max(tiles[0].value, tiles[1].value));
    assert.equal(isGameOver(state), false);
  }
});

test('同一 seed 初始状态完全一致，不同 seed 有差异', () => {
  const a = createInitialState({ seed: 20261231 });
  const b = createInitialState({ seed: 20261231 });
  assert.deepEqual(a, b);
  assert.notEqual(a, b);

  const variants = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    variants.add(JSON.stringify(createInitialState({ seed }).grid));
  }
  assert.ok(variants.size > 1, '不同 seed 的初始棋盘应有差异');
});

test('初始两颗星块按 spawnFor(seed, 0/1) 的确定性公式生成', () => {
  const seed = 987654321;
  const state = createInitialState({ seed });

  const grid = new Array(CELL_COUNT).fill(null);
  const first = spawnFor(seed, 0, grid);
  grid[first.index] = { id: 1, value: first.value };
  const second = spawnFor(seed, 1, grid);
  grid[second.index] = { id: 2, value: second.value };

  assert.deepEqual(state.grid, grid);
});

test('randomSeed 返回 uint32 整数', () => {
  for (let i = 0; i < 20; i++) {
    const seed = randomSeed();
    assert.equal(Number.isInteger(seed), true);
    assert.ok(seed >= 0 && seed <= 0xffffffff);
    assert.equal(seed, seed >>> 0);
  }
});

test('spawnFor 按设计公式确定性生成 { index, value }', () => {
  const seed = 13579;
  const count = 4;
  const empties = [2, 5, 7, 9, 14];

  // 按设计手工复算两次取数
  const rng = createRng((seed ^ Math.imul(count + 1, 0x9e3779b1)) >>> 0);
  const pick = Math.floor(rng() * empties.length);
  const value = rng() < 0.1 ? 4 : 2;
  const expected = { index: empties[pick], value };

  assert.deepEqual(spawnFor(seed, count, empties), expected);
  assert.deepEqual(spawnFor(seed, count, empties), expected, '同参数应完全复现');

  // 也接受 state / grid 作为第三参，结果与空格下标列表一致
  const grid = new Array(CELL_COUNT).fill(null);
  for (let i = 0; i < CELL_COUNT; i++) {
    if (!empties.includes(i)) grid[i] = { id: i + 1, value: 2 };
  }
  const stateLike = { grid };
  assert.deepEqual(spawnFor(seed, count, grid), expected);
  assert.deepEqual(spawnFor(seed, count, stateLike), expected);

  // 省略第三参：视为全 16 格皆空
  const fallback = spawnFor(seed, count);
  assert.ok(Number.isInteger(fallback.index) && fallback.index >= 0 && fallback.index < 16);
  assert.ok(fallback.value === 2 || fallback.value === 4);

  // 生成值只会落在空格中、且只会是 2 或 4
  for (let i = 0; i < 50; i++) {
    const got = spawnFor(seed + i, i, empties);
    assert.ok(empties.includes(got.index));
    assert.ok(got.value === 2 || got.value === 4);
  }
});

test('spawnFor 空格占满时返回 -1 下标但仍给出合法值', () => {
  const full = new Array(CELL_COUNT).fill(null).map((_, i) => ({ id: i + 1, value: 2 }));
  const got = spawnFor(123, 9, full);
  assert.equal(got.index, -1);
  assert.ok(got.value === 2 || got.value === 4);
});

test('spawnFor 的 4 占比约 10%，两种值都会出现', () => {
  let total = 0;
  let fours = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (let count = 0; count < 20; count++) {
      const { value } = spawnFor(seed, count);
      total++;
      if (value === 4) fours++;
    }
  }
  assert.equal(total, 6000);
  const ratio = fours / total;
  assert.ok(fours > 0 && fours < total, '两种值都应出现');
  assert.ok(ratio > 0.05 && ratio < 0.16, `4 的占比应接近 10%，实际为 ${ratio}`);
});

/* -------------------------------------------------------------------------- */
/* 四向移动：滑动、合并、不移动                                               */
/* -------------------------------------------------------------------------- */

test('向左移动：合并与滑动，返回字段一致', () => {
  // 第 0 行 [null, 2, null, 2] → [4, null, null, null]
  const state = makeState(withCells({ 1: 2, 3: 2 }));
  const result = move(state, 'left');

  assert.equal(result.moved, true);
  assert.equal(result.gained, 4);
  assert.deepEqual(result.merges, [{ id: 3, value: 4, index: 0 }]);
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 1, to: 0, merged: true },
    { id: 2, value: 2, from: 3, to: 0, merged: true },
  ]);

  const next = result.state;
  assert.deepEqual(next.grid[0], { id: 3, value: 4 });
  assert.equal(next.score, 4);
  assert.equal(next.moves, 1);
  assert.equal(next.spawnCount, 3);
  assert.equal(next.maxTile, 4);

  assert.ok(result.spawned);
  assert.equal(result.spawned.index >= 0 && result.spawned.index < 16, true);
  assert.deepEqual(next.grid[result.spawned.index], {
    id: result.spawned.id,
    value: result.spawned.value,
  });
  assert.ok(result.spawned.value === 2 || result.spawned.value === 4);
  assert.equal(result.spawned.id, 4);
  assert.equal(next.nextId, 5);
  assert.equal(countTiles(next), 2, '两颗合并为一颗再生成一颗');
});

test('向左移动：仅滑动不合并', () => {
  // 第 0 行 [null, null, 2, 4] → [2, 4, null, null]
  const state = makeState(withCells({ 2: 2, 3: 4 }));
  const result = move(state, 'left');

  assert.equal(result.moved, true);
  assert.equal(result.gained, 0);
  assert.deepEqual(result.merges, []);
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 2, to: 0, merged: false },
    { id: 2, value: 4, from: 3, to: 1, merged: false },
  ]);
  assert.deepEqual(result.state.grid[0], { id: 1, value: 2 });
  assert.deepEqual(result.state.grid[1], { id: 2, value: 4 });
  assert.equal(result.state.score, 0);
  assert.equal(result.spawned.id, 3);
  assert.equal(result.state.nextId, 4);
});

test('向右移动：紧贴右边缘并合并', () => {
  // 第 0 行 [2, 2, null, null] → [null, null, null, 4]
  const state = makeState(withCells({ 0: 2, 1: 2 }));
  const result = move(state, 'right');

  assert.equal(result.moved, true);
  assert.equal(result.gained, 4);
  assert.deepEqual(result.merges, [{ id: 3, value: 4, index: 3 }]);
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 0, to: 3, merged: true },
    { id: 2, value: 2, from: 1, to: 3, merged: true },
  ]);
  assert.deepEqual(result.state.grid[3], { id: 3, value: 4 });
  assert.notEqual(result.spawned.index, 3);
});

test('向右移动：仅滑动', () => {
  // 第 0 行 [2, null, 4, null] → [null, 4, null, 2]？实际右对齐为 [null, null, 2, 4]
  const state = makeState(withCells({ 0: 2, 2: 4 }));
  const result = move(state, 'right');
  assert.equal(result.moved, true);
  assert.equal(result.gained, 0);
  assert.deepEqual(result.state.grid[2], { id: 1, value: 2 });
  assert.deepEqual(result.state.grid[3], { id: 2, value: 4 });
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 0, to: 2, merged: false },
    { id: 2, value: 4, from: 2, to: 3, merged: false },
  ]);
});

test('向上移动：列紧贴与合并', () => {
  // 第 0 列 [2, 2, null, null] → [4, null, null, null]
  const state = makeState(withCells({ 0: 2, 4: 2 }));
  const result = move(state, 'up');

  assert.equal(result.moved, true);
  assert.equal(result.gained, 4);
  assert.deepEqual(result.merges, [{ id: 3, value: 4, index: 0 }]);
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 0, to: 0, merged: true },
    { id: 2, value: 2, from: 4, to: 0, merged: true },
  ]);
  assert.deepEqual(result.state.grid[0], { id: 3, value: 4 });

  // 仅滑动：底部单块上移
  const slideState = makeState(withCells({ 12: 2 }));
  const slide = move(slideState, 'up');
  assert.equal(slide.moved, true);
  assert.equal(slide.gained, 0);
  assert.deepEqual(slide.slides, [{ id: 1, value: 2, from: 12, to: 0, merged: false }]);
  assert.deepEqual(slide.state.grid[0], { id: 1, value: 2 });
});

test('向下移动：列紧贴与合并', () => {
  // 第 2 列 [2, 2, null, null] → [null, null, null, 4]
  const state = makeState(withCells({ 2: 2, 6: 2 }));
  const result = move(state, 'down');

  assert.equal(result.moved, true);
  assert.equal(result.gained, 4);
  assert.deepEqual(result.merges, [{ id: 3, value: 4, index: 14 }]);
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 2, to: 14, merged: true },
    { id: 2, value: 2, from: 6, to: 14, merged: true },
  ]);
  assert.deepEqual(result.state.grid[14], { id: 3, value: 4 });

  // 仅滑动：顶部单块下移
  const slideState = makeState(withCells({ 1: 2 }));
  const slide = move(slideState, 'down');
  assert.equal(slide.moved, true);
  assert.equal(slide.gained, 0);
  assert.deepEqual(slide.slides, [{ id: 1, value: 2, from: 1, to: 13, merged: false }]);
  assert.deepEqual(slide.state.grid[13], { id: 1, value: 2 });
});

test('四个方向均已紧贴且无合并时返回 moved:false，无任何副作用', () => {
  const cases = [
    ['left', fullBoard([[2, 4, 8, 16], [null, null, null, null], [null, null, null, null], [null, null, null, null]])],
    ['right', fullBoard([[16, 8, 4, 2], [null, null, null, null], [null, null, null, null], [null, null, null, null]])],
    ['up', fullBoard([[2, null, null, null], [4, null, null, null], [8, null, null, null], [16, null, null, null]])],
    ['down', fullBoard([[16, null, null, null], [8, null, null, null], [4, null, null, null], [2, null, null, null]])],
  ];
  for (const [direction, values] of cases) {
    const state = makeState(values, { score: 77, moves: 9, spawnCount: 11 });
    const snapshot = JSON.stringify(state);
    const before = cloneState(state);
    const result = move(state, direction);

    assert.equal(result.moved, false, `${direction} 应无变化`);
    assert.strictEqual(result.state, state, '应原样返回传入 state');
    assert.equal(result.gained, 0);
    assert.deepEqual(result.merges, []);
    assert.deepEqual(result.slides, []);
    assert.equal(result.spawned, null);
    assert.equal(JSON.stringify(state), snapshot, '状态对象不应被修改');
    assert.deepEqual(state, before);
    assert.equal(state.score, 77);
    assert.equal(state.moves, 9);
    assert.equal(state.spawnCount, 11);
  }
});

test('非法方向返回 moved:false 且状态原样', () => {
  const state = makeState(withCells({ 0: 2, 1: 2 }));
  for (const direction of ['', 'up-left', 'LEFT', null, undefined, 1]) {
    const result = move(state, direction);
    assert.equal(result.moved, false);
    assert.strictEqual(result.state, state);
    assert.deepEqual(result, {
      state,
      moved: false,
      gained: 0,
      merges: [],
      slides: [],
      spawned: null,
    });
  }
});

/* -------------------------------------------------------------------------- */
/* 合并规则                                                                   */
/* -------------------------------------------------------------------------- */

test('一次移动只合一次：[2,2,2,2] 向左 → [4,4]，得分 8', () => {
  const state = makeState(withCells({ 0: 2, 1: 2, 2: 2, 3: 2 }));
  const result = move(state, 'left');

  assert.equal(result.moved, true);
  assert.equal(result.gained, 8);
  assert.deepEqual(result.merges, [
    { id: 5, value: 4, index: 0 },
    { id: 6, value: 4, index: 1 },
  ]);
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 0, to: 0, merged: true },
    { id: 2, value: 2, from: 1, to: 0, merged: true },
    { id: 3, value: 2, from: 2, to: 1, merged: true },
    { id: 4, value: 2, from: 3, to: 1, merged: true },
  ]);
  assert.deepEqual(result.state.grid[0], { id: 5, value: 4 });
  assert.deepEqual(result.state.grid[1], { id: 6, value: 4 });
  assert.equal(result.state.score, 8);
  assert.equal(result.state.moves, 1);
  assert.equal(result.state.grid.some((c) => c && c.value === 8), false, '不应继续合成出 8');
  assert.equal(countTiles(result.state), 3, '4 颗合为 2 颗，再生成 1 颗');
  assert.equal(result.spawned.id, 7);
  assert.equal(result.state.nextId, 8);
});

test('不链式合并：[2,2,4] 向左 → [4,4]', () => {
  const state = makeState(withCells({ 0: 2, 1: 2, 2: 4 }));
  const result = move(state, 'left');

  assert.deepEqual(result.merges, [{ id: 4, value: 4, index: 0 }]);
  assert.equal(result.gained, 4);
  assert.deepEqual(result.state.grid[0], { id: 4, value: 4 });
  assert.deepEqual(result.state.grid[1], { id: 3, value: 4 }, '原有 4 保留 id');
  assert.deepEqual(result.slides, [
    { id: 1, value: 2, from: 0, to: 0, merged: true },
    { id: 2, value: 2, from: 1, to: 0, merged: true },
    { id: 3, value: 4, from: 2, to: 1, merged: false },
  ]);
  assert.equal(result.state.grid.some((c) => c && c.value === 8), false);
});

test('不链式合并：[4,4,8] 向左 → [8,8]', () => {
  const state = makeState(withCells({ 0: 4, 1: 4, 2: 8 }));
  const result = move(state, 'left');

  assert.deepEqual(result.merges, [{ id: 4, value: 8, index: 0 }]);
  assert.equal(result.gained, 8);
  assert.deepEqual(result.state.grid[0], { id: 4, value: 8 });
  assert.deepEqual(result.state.grid[1], { id: 3, value: 8 });
  assert.equal(result.state.grid.some((c) => c && c.value === 16), false);
});

test('不连续等值不合并：[2,4,2,2] 向左 → [2,4,4]', () => {
  const state = makeState(withCells({ 0: 2, 1: 4, 2: 2, 3: 2 }));
  const result = move(state, 'left');

  assert.deepEqual(result.merges, [{ id: 5, value: 4, index: 2 }]);
  assert.equal(result.gained, 4);
  assert.deepEqual(result.state.grid[0], { id: 1, value: 2 });
  assert.deepEqual(result.state.grid[1], { id: 2, value: 4 });
  assert.deepEqual(result.state.grid[2], { id: 5, value: 4 });
  assert.deepEqual(result.slides, [
    { id: 3, value: 2, from: 2, to: 2, merged: true },
    { id: 4, value: 2, from: 3, to: 2, merged: true },
  ]);
});

test('纵向 [2,2,2,2] 向上/向下同样只合一次', () => {
  const colState = () => makeState(withCells({ 0: 2, 4: 2, 8: 2, 12: 2 }));

  const up = move(colState(), 'up');
  assert.equal(up.gained, 8);
  assert.deepEqual(up.merges, [
    { id: 5, value: 4, index: 0 },
    { id: 6, value: 4, index: 4 },
  ]);
  assert.deepEqual(up.state.grid[0], { id: 5, value: 4 });
  assert.deepEqual(up.state.grid[4], { id: 6, value: 4 });
  assert.equal(up.state.grid.some((c) => c && c.value === 8), false);

  const down = move(colState(), 'down');
  assert.equal(down.gained, 8);
  assert.deepEqual(down.merges, [
    { id: 5, value: 4, index: 12 },
    { id: 6, value: 4, index: 8 },
  ]);
  assert.deepEqual(down.state.grid[12], { id: 5, value: 4 });
  assert.deepEqual(down.state.grid[8], { id: 6, value: 4 });
  assert.equal(down.state.grid.some((c) => c && c.value === 8), false);
});

test('多组同时合并按行/列扫描顺序产出 merges，得分累加正确', () => {
  const state = makeState(withCells({ 0: 2, 1: 2, 2: 4, 3: 4 }), { score: 100 });
  const result = move(state, 'left');

  assert.equal(result.gained, 12);
  assert.equal(result.state.score, 112);
  assert.deepEqual(result.merges, [
    { id: 5, value: 4, index: 0 },
    { id: 6, value: 8, index: 1 },
  ]);
  assert.deepEqual(result.state.grid[0], { id: 5, value: 4 });
  assert.deepEqual(result.state.grid[1], { id: 6, value: 8 });
  assert.equal(result.state.maxTile, 8);
});

test('多行同时合并按行优先扫描顺序编号', () => {
  const state = makeState(withCells({ 0: 2, 1: 2, 4: 4, 5: 4 }));
  const result = move(state, 'left');
  assert.deepEqual(result.merges, [
    { id: 5, value: 4, index: 0 },
    { id: 6, value: 8, index: 4 },
  ]);
  assert.equal(result.gained, 12);
});

/* -------------------------------------------------------------------------- */
/* 生成、不变量、可复现与状态纯净                                             */
/* -------------------------------------------------------------------------- */

test('每次有效移动只生成 1 颗新块，落在空格并推进 spawnCount / nextId', () => {
  const state = makeState(withCells({ 0: 2, 1: 2, 3: 2 }), {
    spawnCount: 5,
    nextId: 4,
    moves: 3,
    score: 20,
  });
  const beforeTiles = countTiles(state);
  const beforeIds = new Set(state.grid.filter(Boolean).map((c) => c.id));
  const result = move(state, 'left');

  assert.equal(result.moved, true);
  assert.equal(result.merges.length, 1);
  assert.equal(result.merges[0].id, 4, '合并新 id 从 nextId=4 开始');
  assert.equal(result.spawned.id, 5, '生成新 id 紧随合并 id');
  assert.equal(result.state.nextId, 6);
  assert.equal(result.state.spawnCount, 6);
  assert.equal(result.state.moves, 4);
  assert.equal(result.state.score, 20 + result.gained);

  assert.equal(countTiles(result.state), beforeTiles - result.merges.length + 1);
  assert.deepEqual(result.state.grid[result.spawned.index], {
    id: result.spawned.id,
    value: result.spawned.value,
  });
  assert.ok(result.spawned.value === 2 || result.spawned.value === 4);
  // 新生成 id 不在旧 id 中（除合并新 id 外只有 spawned 一颗新块）
  const mergedIds = new Set(result.merges.map((m) => m.id));
  const newIds = result.state.grid
    .filter(Boolean)
    .map((c) => c.id)
    .filter((id) => !beforeIds.has(id) && !mergedIds.has(id));
  assert.deepEqual(newIds, [result.spawned.id]);
});

test('move 不修改传入状态，返回新状态', () => {
  const state = makeState(withCells({ 0: 2, 1: 2, 5: 8 }));
  const snapshot = JSON.stringify(state);
  const result = move(state, 'left');
  assert.equal(JSON.stringify(state), snapshot);
  assert.notEqual(result.state, state);
  assert.equal(result.moved, true);
});

test('相同 seed 与相同方向序列完全可复现（含序列化后继续）', () => {
  const directions = ['left', 'down', 'right', 'up', 'left', 'left', 'down', 'right'];
  const run = (initial) => {
    let state = initial;
    const trail = [];
    for (const dir of directions) {
      const result = move(state, dir);
      state = result.state;
      trail.push({ moved: result.moved, gained: result.gained, state: serializeState(state) });
    }
    return trail;
  };
  const a = run(createInitialState({ seed: 20260101 }));
  const b = run(createInitialState({ seed: 20260101 }));
  assert.deepEqual(a, b);

  // 中途保存为 JSON 再恢复，继续同样序列结果一致
  let restored = createInitialState({ seed: 20260101 });
  let plain = createInitialState({ seed: 20260101 });
  for (let i = 0; i < directions.length; i++) {
    const r1 = move(restored, directions[i]);
    const r2 = move(plain, directions[i]);
    assert.deepEqual(r1.state, r2.state);
    restored = restoreGameState(JSON.parse(JSON.stringify(r1.state)));
    assert.ok(restored);
    assert.deepEqual(restored, r2.state);
    plain = r2.state;
  }
});

test('连续模拟：id 唯一、nextId/maxTile/步数/分数/星块数不变量始终成立', () => {
  let state = createInitialState({ seed: 31415926 });
  let rngState = 12345;
  const nextDir = () => {
    rngState = (Math.imul(rngState, 1103515245) + 12345) >>> 0;
    return ['left', 'right', 'up', 'down'][rngState % 4];
  };

  let validMoves = 0;
  for (let step = 0; step < 300; step++) {
    if (state.over || state.winPending) break;
    const before = cloneState(state);
    const dir = nextDir();
    const result = move(state, dir);

    assert.deepEqual(state, before, '输入状态不可被修改');
    if (!result.moved) {
      assert.strictEqual(result.state, state);
      assert.equal(result.gained, 0);
      assert.equal(result.spawned, null);
      continue;
    }
    validMoves++;
    const next = result.state;
    assert.equal(next.moves, before.moves + 1);
    assert.equal(next.score, before.score + result.gained);
    assert.equal(next.spawnCount, before.spawnCount + 1);
    assert.equal(next.maxTile, getMaxTile(next));
    assert.equal(next.won, before.won || next.maxTile >= TARGET);
    assert.equal(next.target, TARGET);
    assert.equal(next.size, SIZE);
    assert.equal(next.grid.length, CELL_COUNT);
    assert.equal(result.gained, result.merges.reduce((sum, m) => sum + m.value, 0));

    const ids = next.grid.filter(Boolean).map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, '棋盘上 id 应唯一');
    assert.ok(next.nextId > Math.max(0, ...ids), 'nextId 应大于最大 id');
    assert.equal(countTiles(next), countTiles(before) - result.merges.length + 1);
    for (const tile of next.grid.filter(Boolean)) {
      assert.ok(tile.value >= 2 && (tile.value & (tile.value - 1)) === 0);
    }
    // 每个生成的新块 id 唯一且大于旧 nextId
    assert.equal(result.spawned.id, next.nextId - 1);
    state = next;
  }
  assert.ok(validMoves > 0, '模拟应至少产生一次有效移动');
});

test('getAvailableMoves 按 left/right/up/down 顺序返回', () => {
  // 单块在中间：四个方向皆可移动
  const center = makeState(withCells({ 5: 2 }));
  assert.deepEqual(getAvailableMoves(center), ['left', 'right', 'up', 'down']);

  // 单块在左上角：只能向右、向下
  const topLeft = makeState(withCells({ 0: 2 }));
  assert.deepEqual(getAvailableMoves(topLeft), ['right', 'down']);

  // 满盘仅横向可合并：左右两端移动都会改变棋盘
  const almost = makeState(
    fullBoard([
      [2, 2, 4, 8],
      [4, 8, 16, 32],
      [8, 16, 32, 64],
      [16, 32, 64, 128],
    ]),
  );
  assert.deepEqual(getAvailableMoves(almost), ['left', 'right']);
});

/* -------------------------------------------------------------------------- */
/* 胜利、继续挑战与结束                                                       */
/* -------------------------------------------------------------------------- */

test('首次合成 2048：won / winPending 置真、moves+1、分数增加', () => {
  const state = makeState(withCells({ 0: 1024, 1: 1024 }), { score: 50, moves: 7 });
  assert.equal(state.won, false);
  assert.equal(state.winPending, false);

  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.gained, 2048);
  assert.deepEqual(result.merges, [{ id: 3, value: 2048, index: 0 }]);
  assert.equal(result.state.maxTile, 2048);
  assert.equal(result.state.won, true);
  assert.equal(result.state.winPending, true);
  assert.equal(result.state.keepPlaying, false);
  assert.equal(result.state.moves, 8);
  assert.equal(result.state.score, 2098);
  assert.equal(result.state.over, false);
});

test('winPending 时 move 无效、getAvailableMoves 为空', () => {
  const winState = move(makeState(withCells({ 0: 1024, 1: 1024 })), 'left').state;
  assert.equal(winState.winPending, true);

  for (const dir of ['left', 'right', 'up', 'down']) {
    const r = move(winState, dir);
    assert.equal(r.moved, false);
    assert.strictEqual(r.state, winState);
    assert.deepEqual(r.merges, []);
    assert.deepEqual(r.slides, []);
    assert.equal(r.spawned, null);
    assert.equal(r.gained, 0);
  }
  assert.equal(winState.moves, 1);
  assert.equal(winState.spawnCount, 3);
  assert.deepEqual(getAvailableMoves(winState), []);
});

test('acknowledgeWin 后可继续，won 保持 true 且 4096 不再触发 pending', () => {
  const winState = move(makeState(withCells({ 0: 1024, 1: 1024 })), 'left').state;
  const ack = acknowledgeWin(winState);

  assert.notEqual(ack, winState);
  assert.equal(ack.won, true);
  assert.equal(ack.winPending, false);
  assert.equal(ack.keepPlaying, true);
  assert.equal(ack.over, false);
  assert.equal(winState.winPending, true, '原状态不应被修改');
  assert.ok(getAvailableMoves(ack).length > 0);

  // 继续移动正常工作
  const afterMove = move(ack, 'right');
  assert.equal(afterMove.moved, true);
  assert.equal(afterMove.state.won, true);
  assert.equal(afterMove.state.winPending, false);
  assert.equal(afterMove.state.keepPlaying, true);
  assert.equal(afterMove.state.moves, ack.moves + 1);

  // 合成 4096：不重复触发胜利待确认
  const two2048 = makeState(withCells({ 0: 2048, 1: 2048 }), { keepPlaying: true });
  assert.equal(two2048.won, true);
  assert.equal(two2048.winPending, false);
  const to4096 = move(two2048, 'left');
  assert.equal(to4096.moved, true);
  assert.equal(to4096.gained, 4096);
  assert.equal(to4096.state.maxTile, 4096);
  assert.equal(to4096.state.won, true);
  assert.equal(to4096.state.winPending, false);
  assert.equal(to4096.state.keepPlaying, true);
});

test('acknowledgeWin 在棋盘无路可走时置 over=true', () => {
  const fullNoMoves = fullBoard([
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ]);
  const base = makeState(fullNoMoves, { won: true, winPending: true });
  assert.equal(base.over, true, 'restore 重算 over');

  // 构造 over 尚未刷新但棋盘实际无路的对象，验证 acknowledgeWin 会补置 over
  const forged = { ...cloneState(base), over: false, winPending: true, keepPlaying: false };
  const ack = acknowledgeWin(forged);
  assert.equal(ack.won, true);
  assert.equal(ack.winPending, false);
  assert.equal(ack.keepPlaying, true);
  assert.equal(ack.over, true);

  // 有路可走时 acknowledgeWin 不误置 over
  const winState = move(makeState(withCells({ 0: 1024, 1: 1024 })), 'left').state;
  const ack2 = acknowledgeWin(winState);
  assert.equal(ack2.over, false);
});

test('满盘无可合成：isGameOver/over 为 true，无可用方向，move 无效', () => {
  const values = fullBoard([
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ]);
  const state = makeState(values);
  assert.equal(isGameOver(state), true);
  assert.equal(state.over, true);
  assert.deepEqual(getAvailableMoves(state), []);
  assert.equal(getEmptyIndices(state).length, 0);

  for (const dir of ['left', 'right', 'up', 'down']) {
    const result = move(state, dir);
    assert.equal(result.moved, false);
    assert.strictEqual(result.state, state);
    assert.equal(result.spawned, null);
    assert.equal(result.gained, 0);
  }
});

test('满盘但可合成：over 为 false，可继续移动', () => {
  const values = fullBoard([
    [2, 2, 4, 8],
    [4, 8, 16, 32],
    [8, 16, 32, 64],
    [16, 32, 64, 128],
  ]);
  const state = makeState(values);
  assert.equal(isGameOver(state), false);
  assert.equal(state.over, false);
  assert.deepEqual(getAvailableMoves(state), ['left', 'right']);

  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.state.over, false);
  assert.equal(isGameOver(result.state), false);
  assert.equal(countTiles(result.state), 16);
});

test('有效移动后满盘且无可合成时置 over=true', () => {
  const values = fullBoard([
    [2, 4, 8, 16],
    [4, 8, 16, 32],
    [8, 16, 32, 64],
    [16, 32, 4, 4],
  ]);
  const state = makeState(values, { moves: 5, score: 10 });
  assert.equal(state.over, false);
  assert.ok(getAvailableMoves(state).includes('left'));

  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.gained, 8);
  assert.equal(result.spawned.index, 15, '唯一空格由新块填满');
  assert.equal(result.state.moves, 6);
  assert.equal(result.state.score, 18);
  assert.equal(countTiles(result.state), 16);
  assert.equal(result.state.over, true);
  assert.equal(isGameOver(result.state), true);
  assert.deepEqual(getAvailableMoves(result.state), []);

  const again = move(result.state, 'left');
  assert.equal(again.moved, false);
  assert.strictEqual(again.state, result.state);
});

/* -------------------------------------------------------------------------- */
/* 恢复、序列化与自愈                                                         */
/* -------------------------------------------------------------------------- */

test('合法状态经 serializeState / restoreGameState 往返一致，cloneState 深拷贝', () => {
  let state = createInitialState({ seed: 424242 });
  state = move(state, 'left').state;
  state = move(state, 'down').state;

  const serialized = serializeState(state);
  assert.deepEqual(serialized, state);
  assert.notEqual(serialized, state);
  assert.notEqual(serialized.grid, state.grid);

  const restored = restoreGameState(JSON.parse(JSON.stringify(serialized)));
  assert.deepEqual(restored, state);

  const cloned = cloneState(state);
  assert.deepEqual(cloned, state);
  assert.notEqual(cloned, state);
  cloned.grid[0] = { id: 999, value: 4096 };
  cloned.score = 123456;
  assert.deepEqual(state, restored, '修改克隆不应影响原状态');
});

test('restoreGameState 对非法输入返回 null 且不抛错', () => {
  const validValues = withCells({ 0: 2, 5: 4 });

  const badInputs = [
    null,
    undefined,
    0,
    42,
    'state',
    [],
    {},
    // 缺 grid / 长度错误 / 非数组
    { ...rawState(validValues), grid: undefined },
    { ...rawState(validValues), grid: null },
    { ...rawState(validValues), grid: new Array(15).fill(null) },
    { ...rawState(validValues), grid: new Array(17).fill(null) },
    { ...rawState(validValues), grid: 'grid' },
    // 空洞 / 非对象单元格
    (() => {
      const raw = rawState(validValues);
      delete raw.grid[0];
      return raw;
    })(),
    (() => {
      const raw = rawState(validValues);
      raw.grid[0] = 2;
      return raw;
    })(),
    (() => {
      const raw = rawState(validValues);
      raw.grid[0] = true;
      return raw;
    })(),
    // 缺字段
    { ...rawState(validValues), seed: undefined },
    { ...rawState(validValues), spawnCount: undefined },
    { ...rawState(validValues), moves: undefined },
    { ...rawState(validValues), score: undefined },
    // 非数值字段
    { ...rawState(validValues), seed: '123' },
    { ...rawState(validValues), seed: NaN },
    { ...rawState(validValues), seed: Infinity },
    { ...rawState(validValues), spawnCount: '2' },
    { ...rawState(validValues), moves: null },
    { ...rawState(validValues), score: NaN },
  ];

  // 坏星块数值 / id / 重复 id
  const badCells = [
    { id: 1, value: 3 },
    { id: 1, value: 1 },
    { id: 1, value: 0 },
    { id: 1, value: -2 },
    { id: 1, value: 6 },
    { id: 1, value: '2' },
    { id: 1, value: NaN },
    { id: 1, value: 2 ** 31 },
    { id: 1, value: 2.5 },
    { id: 0, value: 2 },
    { id: -1, value: 2 },
    { id: 1.5, value: 2 },
    { id: '1', value: 2 },
    { value: 2 },
    { id: 1 },
  ];
  for (const cell of badCells) {
    const raw = rawState(validValues);
    raw.grid[0] = cell;
    badInputs.push(raw);
  }

  const dup = rawState(validValues);
  dup.grid[5].id = dup.grid[0].id;
  badInputs.push(dup);

  for (const bad of badInputs) {
    let result;
    assert.doesNotThrow(() => {
      result = restoreGameState(bad);
    });
    assert.equal(result, null, `应拒绝：${JSON.stringify(bad)}`);
  }
});

test('restoreGameState 接受合法的大星块（8192、2^30）', () => {
  const high = makeState(withCells({ 0: 8192 }));
  assert.equal(high.maxTile, 8192);
  assert.equal(high.won, true);

  const max = makeState(withCells({ 0: 2 ** 30 }));
  assert.equal(max.maxTile, 2 ** 30);
  assert.equal(max.won, true);
});

test('restoreGameState 自愈 seed / 计数 / nextId / maxTile / over / target', () => {
  const raw = rawState(withCells({ 0: 4 }));
  raw.seed = -1;
  raw.spawnCount = -3;
  raw.moves = 2.9;
  raw.score = -10;
  raw.nextId = 1;
  raw.maxTile = 9999;
  raw.over = true;
  raw.target = 1024;
  raw.size = 5;

  const state = restoreGameState(raw);
  assert.ok(state);
  assert.equal(state.seed, 4294967295);
  assert.equal(state.spawnCount, 0);
  assert.equal(state.moves, 2);
  assert.equal(state.score, 0);
  assert.equal(state.nextId, 2, 'nextId 至少为最大 id + 1');
  assert.equal(state.maxTile, 4, 'maxTile 由棋盘重算');
  assert.equal(state.over, false, '有空格时 over 重算为 false');
  assert.equal(state.target, 2048);
  assert.equal(state.size, 4);

  // seed 超过 uint32 截断为 uint32；nextId 足够大时保留
  const raw2 = rawState(withCells({ 0: 4 }));
  raw2.seed = 4294967301;
  raw2.nextId = 50;
  const state2 = restoreGameState(raw2);
  assert.ok(state2);
  assert.equal(state2.seed, 5);
  assert.equal(state2.nextId, 50);

  // 缺失 nextId 时自愈为最大 id + 1
  const raw3 = rawState(withCells({ 0: 4 }));
  raw3.seed = 4294967301;
  delete raw3.nextId;
  const state3 = restoreGameState(raw3);
  assert.ok(state3);
  assert.equal(state3.seed, 5);
  assert.equal(state3.nextId, 2, '缺失 nextId 时自愈为最大 id + 1');
});

test('restoreGameState 的 won / winPending / keepPlaying 与 over 规则', () => {
  // 最高 4 且 raw.won 为假、raw.winPending 为真 → winPending 被清零
  const low = restoreGameState(
    rawState(withCells({ 0: 4 }), {
      won: false,
      winPending: true,
      keepPlaying: true,
    }),
  );
  assert.equal(low.maxTile, 4);
  assert.equal(low.won, false);
  assert.equal(low.winPending, false);
  assert.equal(low.keepPlaying, true);

  // 棋盘已有 2048 但 raw.won 为假 → won 自愈为真
  const high = restoreGameState(
    rawState(withCells({ 0: 2048 }), { won: false, winPending: false }),
  );
  assert.equal(high.maxTile, 2048);
  assert.equal(high.won, true);
  assert.equal(high.winPending, false);
  assert.equal(high.keepPlaying, false);

  // 2048 + raw.winPending → winPending 保留
  const highPending = restoreGameState(
    rawState(withCells({ 0: 2048 }), { won: false, winPending: true }),
  );
  assert.equal(highPending.won, true);
  assert.equal(highPending.winPending, true);

  // raw.won 为真时即使星块小也保留 won；winPending 同步为真
  const wonLow = restoreGameState(
    rawState(withCells({ 0: 4 }), { won: true, winPending: true }),
  );
  assert.equal(wonLow.won, true);
  assert.equal(wonLow.winPending, true);

  // over 忽略 raw.over 按棋盘重算：可动棋盘 raw.over=true → false
  const movable = restoreGameState(rawState(withCells({ 0: 2, 1: 2 }), { over: true }));
  assert.equal(movable.over, false);

  // 满盘无路 raw.over=false → true
  const stuckValues = fullBoard([
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ]);
  const stuck = restoreGameState(rawState(stuckValues, { over: false }));
  assert.equal(stuck.over, true);
  assert.equal(stuck.maxTile, 4);
});

test('restoreGameState 忽略多余字段并重建纯状态对象', () => {
  const raw = rawState(withCells({ 3: 8 }));
  raw.extra = { hack: true };
  raw.grid[3].extra = 'ignored';
  const state = restoreGameState(raw);
  assert.ok(state);
  assert.equal('extra' in state, false);
  assert.deepEqual(Object.keys(state).sort(), [
    'grid',
    'keepPlaying',
    'maxTile',
    'moves',
    'nextId',
    'over',
    'score',
    'seed',
    'size',
    'spawnCount',
    'target',
    'winPending',
    'won',
  ]);
  assert.deepEqual(state.grid[3], { id: 1, value: 8 });
});
