/**
 * 星合 2048 规则引擎：纯逻辑状态机，不访问 DOM / 存储 / 网络。
 * 除 randomSeed() 外不使用 Math.random；所有随机性由 seed + spawnCount 确定性派生。
 */

import { createRng } from './rng.js';

export const SIZE = 4;
export const CELL_COUNT = SIZE * SIZE;
export const TARGET = 2048;
export const HISTORY_LIMIT = 20;
export const SPAWN_FOUR_RATE = 0.1;
export const DAILY_TILE_GOAL = 256;

const DIRECTIONS = Object.freeze(['left', 'right', 'up', 'down']);
const ALL_INDICES = Object.freeze(Array.from({ length: CELL_COUNT }, (_, i) => i));
const MAX_TILE_VALUE = 2 ** 30;

/* -------------------------------------------------------------------------- */
/* 基础工具                                                                   */
/* -------------------------------------------------------------------------- */

function toUint32(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.trunc(n) >>> 0;
}

function toNonNegInt(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidTileValue(value) {
  return (
    Number.isInteger(value) &&
    value >= 2 &&
    value <= MAX_TILE_VALUE &&
    (value & (value - 1)) === 0
  );
}

function resolveGrid(source) {
  if (Array.isArray(source)) return source;
  if (source && Array.isArray(source.grid)) return source.grid;
  return null;
}

function computeNextId(grid, candidate) {
  let maxId = 0;
  if (Array.isArray(grid)) {
    for (const cell of grid) {
      if (cell && Number.isInteger(cell.id) && cell.id > maxId) maxId = cell.id;
    }
  }
  const minNext = maxId + 1;
  if (Number.isInteger(candidate) && candidate >= minNext) return candidate;
  return minNext;
}

/* -------------------------------------------------------------------------- */
/* 坐标与状态辅助                                                             */
/* -------------------------------------------------------------------------- */

/**
 * 扁平下标转行列（行优先，index = row * 4 + col）。
 * @param {number} index
 * @returns {{ row: number, col: number }}
 */
export function indexToRC(index) {
  const i = Number.isFinite(Number(index)) ? Math.trunc(Number(index)) : 0;
  return { row: Math.floor(i / SIZE), col: ((i % SIZE) + SIZE) % SIZE };
}

/**
 * 行列转扁平下标。
 * @param {number} row
 * @param {number} col
 * @returns {number}
 */
export function rcToIndex(row, col) {
  return row * SIZE + col;
}

/**
 * 棋盘上的最高星块数值；空棋盘为 0。
 * @param {object} state
 * @returns {number}
 */
export function getMaxTile(state) {
  const grid = resolveGrid(state);
  let max = 0;
  if (!grid) return max;
  for (const cell of grid) {
    if (cell && typeof cell.value === 'number' && cell.value > max) max = cell.value;
  }
  return max;
}

/**
 * 当前空格下标（行优先）。
 * @param {object} state
 * @returns {number[]}
 */
export function getEmptyIndices(state) {
  const grid = resolveGrid(state);
  if (!grid) return [];
  const out = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] == null) out.push(i);
  }
  return out;
}

/**
 * 深拷贝状态，兼容 JSON 序列化。
 * @param {object} state
 * @returns {object}
 */
export function cloneState(state) {
  if (!isPlainObject(state)) return state;
  return {
    size: state.size,
    seed: state.seed,
    spawnCount: state.spawnCount,
    nextId: state.nextId,
    grid: Array.isArray(state.grid)
      ? state.grid.map((cell) =>
          cell && typeof cell === 'object' ? { id: cell.id, value: cell.value } : null,
        )
      : [],
    score: state.score,
    moves: state.moves,
    maxTile: state.maxTile,
    won: state.won,
    winPending: state.winPending,
    keepPlaying: state.keepPlaying,
    over: state.over,
    target: state.target,
  };
}

/**
 * 返回纯 JSON 副本（可安全 JSON.stringify / 持久化）。
 * @param {object} state
 * @returns {object | null}
 */
export function serializeState(state) {
  if (!isPlainObject(state)) return null;
  const cloned = cloneState(state);
  return JSON.parse(JSON.stringify(cloned));
}

/**
 * 判定是否无路可走：存在空格返回 false；否则检查所有相邻格是否存在等值。
 * @param {object} state
 * @returns {boolean}
 */
export function isGameOver(state) {
  const grid = resolveGrid(state);
  if (!Array.isArray(grid) || grid.length !== CELL_COUNT) return true;
  for (let i = 0; i < CELL_COUNT; i++) {
    if (!grid[i]) return false;
  }
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const value = grid[row * SIZE + col].value;
      if (col + 1 < SIZE && grid[row * SIZE + col + 1].value === value) return false;
      if (row + 1 < SIZE && grid[(row + 1) * SIZE + col].value === value) return false;
    }
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/* 随机种子与确定性生成                                                       */
/* -------------------------------------------------------------------------- */

/**
 * 生成 uint32 种子；仅开局使用，可依赖 Date.now() 与 Math.random()。
 * @returns {number}
 */
export function randomSeed() {
  const time = Date.now() >>> 0;
  const rand = Math.floor(Math.random() * 0x100000000) >>> 0;
  return (time ^ Math.imul(rand, 0x9e3779b1)) >>> 0;
}

/**
 * 将棋盘格子解析为空格下标列表。
 * 第三参可为 state（含 grid）、长度 16 的 grid 数组、空格下标数组；省略时视为全 16 格皆空。
 */
function resolveEmptyIndices(board) {
  if (board == null) return ALL_INDICES.slice();
  const grid = resolveGrid(board);
  if (!Array.isArray(grid)) return ALL_INDICES.slice();

  const looksLikeGrid =
    grid.length === CELL_COUNT &&
    grid.every((cell) => cell === null || (typeof cell === 'object' && cell !== null));
  if (looksLikeGrid) {
    const empties = [];
    for (let i = 0; i < CELL_COUNT; i++) {
      if (grid[i] == null) empties.push(i);
    }
    return empties;
  }

  const looksLikeIndices = grid.every(
    (n) => Number.isInteger(n) && n >= 0 && n < CELL_COUNT,
  );
  if (looksLikeIndices) {
    return Array.from(new Set(grid));
  }
  return ALL_INDICES.slice();
}

/**
 * 确定性生成：{ index, value }。
 * 随机流：createRng((seed ^ Math.imul(spawnCount + 1, 0x9E3779B1)) >>> 0)，
 * 第一次取数选空格下标 Math.floor(r() * empties.length)，第二次按 r() < 0.1 ? 4 : 2。
 * 第三参 board（契约扩展，用于提供空格集合）：可为 state、grid 或空格下标数组；
 * 省略时默认全部 16 格为空。
 * @param {number} seed
 * @param {number} spawnCount
 * @param {object | Array | null} [board]
 * @returns {{ index: number, value: number }}
 */
export function spawnFor(seed, spawnCount, board) {
  const seedU = toUint32(seed);
  const count = toNonNegInt(spawnCount);
  const rng = createRng((seedU ^ Math.imul(count + 1, 0x9e3779b1)) >>> 0);
  const empties = resolveEmptyIndices(board);
  const pick = rng();
  const value = rng() < SPAWN_FOUR_RATE ? 4 : 2;
  if (empties.length === 0) return { index: -1, value };
  const pos = Math.min(empties.length - 1, Math.max(0, Math.floor(pick * empties.length)));
  return { index: empties[pos], value };
}

/**
 * 创建初始状态：按 spawnFor(seed, 0/1) 依次生成 2 颗初始星块。
 * @param {{ seed?: number }} [options]
 * @returns {object}
 */
export function createInitialState({ seed = randomSeed() } = {}) {
  const seedU = toUint32(seed);
  const grid = new Array(CELL_COUNT).fill(null);
  let nextId = 1;
  let spawnCount = 0;

  for (let k = 0; k < 2; k++) {
    const pos = spawnFor(seedU, spawnCount, grid);
    if (pos.index >= 0) {
      grid[pos.index] = { id: nextId++, value: pos.value };
      spawnCount++;
    }
  }

  const state = {
    size: SIZE,
    seed: seedU,
    spawnCount,
    nextId,
    grid,
    score: 0,
    moves: 0,
    maxTile: 0,
    won: false,
    winPending: false,
    keepPlaying: false,
    over: false,
    target: TARGET,
  };
  state.maxTile = getMaxTile(state);
  return state;
}

/* -------------------------------------------------------------------------- */
/* 移动核心                                                                   */
/* -------------------------------------------------------------------------- */

/** 返回四条扫描线，每条按“靠目标边缘 → 远端”的格子下标顺序排列。 */
function getLineIndices(direction) {
  const lines = [];
  if (direction === 'left' || direction === 'right') {
    for (let row = 0; row < SIZE; row++) {
      const line = [];
      for (let k = 0; k < SIZE; k++) {
        const col = direction === 'left' ? k : SIZE - 1 - k;
        line.push(row * SIZE + col);
      }
      lines.push(line);
    }
  } else {
    for (let col = 0; col < SIZE; col++) {
      const line = [];
      for (let k = 0; k < SIZE; k++) {
        const row = direction === 'up' ? k : SIZE - 1 - k;
        line.push(row * SIZE + col);
      }
      lines.push(line);
    }
  }
  return lines;
}

/**
 * 纯模拟一次移动（不生成新块、不修改任何输入）。
 * @returns {{ moved: boolean, grid: (object|null)[], slides: object[], merges: object[], gained: number, nextId: number }}
 */
function computeMove(grid, direction, startNextId) {
  const lines = getLineIndices(direction);
  const newGrid = new Array(CELL_COUNT).fill(null);
  const slides = [];
  const merges = [];
  let gained = 0;
  let nextId = startNextId;

  for (const line of lines) {
    const items = [];
    for (let pos = 0; pos < line.length; pos++) {
      const cellIndex = line[pos];
      const tile = grid[cellIndex];
      if (tile) items.push({ id: tile.id, value: tile.value, from: cellIndex });
    }

    let outPos = 0;
    let i = 0;
    while (i < items.length) {
      const cur = items[i];
      const partner = items[i + 1];
      if (partner && partner.value === cur.value) {
        const value = cur.value * 2;
        const dest = line[outPos];
        const newId = nextId++;
        newGrid[dest] = { id: newId, value };
        merges.push({ id: newId, value, index: dest });
        gained += value;
        slides.push({
          id: cur.id,
          value: cur.value,
          from: cur.from,
          to: dest,
          merged: true,
        });
        slides.push({
          id: partner.id,
          value: partner.value,
          from: partner.from,
          to: dest,
          merged: true,
        });
        outPos++;
        i += 2;
      } else {
        const dest = line[outPos];
        newGrid[dest] = { id: cur.id, value: cur.value };
        if (cur.from !== dest) {
          slides.push({
            id: cur.id,
            value: cur.value,
            from: cur.from,
            to: dest,
            merged: false,
          });
        }
        outPos++;
        i += 1;
      }
    }
  }

  slides.sort((a, b) => a.from - b.from);
  const moved = slides.length > 0 || merges.length > 0;
  return { moved, grid: newGrid, slides, merges, gained, nextId };
}

function noMoveResult(state) {
  return { state, moved: false, gained: 0, merges: [], slides: [], spawned: null };
}

/**
 * 执行一次移动。
 * 无效移动 / over / winPending / 非法方向时原样返回 state 且不推进任何计数。
 * @param {object} state
 * @param {'left'|'right'|'up'|'down'} direction
 * @returns {{ state: object, moved: boolean, gained: number, merges: object[], slides: object[], spawned: object | null }}
 */
export function move(state, direction) {
  if (!isPlainObject(state)) return noMoveResult(state);
  if (state.over || state.winPending) return noMoveResult(state);
  if (!DIRECTIONS.includes(direction)) return noMoveResult(state);

  const grid = resolveGrid(state);
  if (!Array.isArray(grid) || grid.length !== CELL_COUNT) return noMoveResult(state);

  const plan = computeMove(grid, direction, computeNextId(grid, state.nextId));
  if (!plan.moved) return noMoveResult(state);

  const seed = toUint32(state.seed);
  const prevSpawnCount = toNonNegInt(state.spawnCount);
  const target =
    Number.isFinite(state.target) && state.target > 0 ? state.target : TARGET;
  const newGrid = plan.grid;
  let nextId = plan.nextId;
  let spawned = null;

  const pos = spawnFor(seed, prevSpawnCount, newGrid);
  if (pos.index >= 0) {
    const id = nextId++;
    newGrid[pos.index] = { id, value: pos.value };
    spawned = { id, value: pos.value, index: pos.index };
  }

  const next = {
    size: SIZE,
    seed,
    spawnCount: spawned ? prevSpawnCount + 1 : prevSpawnCount,
    nextId,
    grid: newGrid,
    score: toNonNegInt(state.score) + plan.gained,
    moves: toNonNegInt(state.moves) + 1,
    maxTile: 0,
    won: Boolean(state.won),
    winPending: false,
    keepPlaying: Boolean(state.keepPlaying),
    over: false,
    target,
  };
  next.maxTile = getMaxTile(next);
  if (!next.won && next.maxTile >= target) {
    next.won = true;
    next.winPending = true;
  }
  next.over = isGameOver(next);

  return {
    state: next,
    moved: true,
    gained: plan.gained,
    merges: plan.merges,
    slides: plan.slides,
    spawned,
  };
}

/**
 * 玩家在胜利弹层选择「继续挑战」：关闭 winPending 并标记 keepPlaying。
 * @param {object} state
 * @returns {object}
 */
export function acknowledgeWin(state) {
  if (!isPlainObject(state)) return state;
  const next = cloneState(state);
  next.winPending = false;
  next.keepPlaying = true;
  if (isGameOver(next)) next.over = true;
  return next;
}

/**
 * 当前可产生变化的合法方向（顺序 left/right/up/down）；over 或 winPending 时为空。
 * @param {object} state
 * @returns {string[]}
 */
export function getAvailableMoves(state) {
  if (!isPlainObject(state)) return [];
  if (state.over || state.winPending) return [];
  const grid = resolveGrid(state);
  if (!Array.isArray(grid) || grid.length !== CELL_COUNT) return [];
  const available = [];
  for (const dir of DIRECTIONS) {
    if (computeMove(grid, dir, 1).moved) available.push(dir);
  }
  return available;
}

/* -------------------------------------------------------------------------- */
/* 恢复与校验                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * 健壮校验并清洗状态；非法返回 null，不抛错。
 * 自愈：seed -> uint32；spawnCount/moves/score -> 非负整数；nextId >= 最大 id + 1；
 * maxTile 由棋盘重算；target 固定 2048；won = Boolean(raw.won) || maxTile >= 2048；
 * winPending = Boolean(raw.winPending) && won；over = isGameOver(state) 重算。
 * @param {*} raw
 * @returns {object | null}
 */
export function restoreGameState(raw) {
  try {
    if (!isPlainObject(raw)) return null;

    if (!Array.isArray(raw.grid) || raw.grid.length !== CELL_COUNT) return null;
    if (typeof raw.seed !== 'number' || !Number.isFinite(raw.seed)) return null;

    for (const key of ['spawnCount', 'moves', 'score']) {
      if (typeof raw[key] !== 'number' || !Number.isFinite(raw[key])) return null;
    }

    const grid = new Array(CELL_COUNT);
    const seenIds = new Set();
    let maxId = 0;

    for (let i = 0; i < CELL_COUNT; i++) {
      const cell = raw.grid[i];
      if (cell === null) {
        grid[i] = null;
        continue;
      }
      if (!isPlainObject(cell)) return null;
      if (!Number.isInteger(cell.id) || cell.id <= 0) return null;
      if (!isValidTileValue(cell.value)) return null;
      if (seenIds.has(cell.id)) return null;
      seenIds.add(cell.id);
      if (cell.id > maxId) maxId = cell.id;
      grid[i] = { id: cell.id, value: cell.value };
    }

    const state = {
      size: SIZE,
      seed: toUint32(raw.seed),
      spawnCount: toNonNegInt(raw.spawnCount),
      nextId: maxId + 1,
      grid,
      score: toNonNegInt(raw.score),
      moves: toNonNegInt(raw.moves),
      maxTile: 0,
      won: false,
      winPending: false,
      keepPlaying: Boolean(raw.keepPlaying),
      over: false,
      target: TARGET,
    };

    if (Number.isInteger(raw.nextId) && raw.nextId >= state.nextId) {
      state.nextId = raw.nextId;
    }

    state.maxTile = getMaxTile(state);
    state.won = Boolean(raw.won) || state.maxTile >= TARGET;
    state.winPending = Boolean(raw.winPending) && state.won;
    state.over = isGameOver(state);

    return state;
  } catch {
    return null;
  }
}
