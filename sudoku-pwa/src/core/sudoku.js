// 数独核心数据结构与求解器（纯 ESM，零依赖，浏览器与 Node 通用）。

export const SIZE = 9;
export const BOX = 3;

const ALL_DIGITS = 0x1ff;

/* ---------- 预计算索引与位掩码查表 ---------- */

const ROW = new Int8Array(81);
const COL = new Int8Array(81);
const BOX_INDEX = new Int8Array(81);
for (let i = 0; i < 81; i++) {
  const r = Math.floor(i / 9);
  const c = i % 9;
  ROW[i] = r;
  COL[i] = c;
  BOX_INDEX[i] = Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

const POPCOUNT = new Uint8Array(512);
const BIT_TO_DIGIT = new Uint8Array(512);
for (let m = 1; m < 512; m++) POPCOUNT[m] = POPCOUNT[m >> 1] + (m & 1);
for (let d = 1; d <= 9; d++) BIT_TO_DIGIT[1 << (d - 1)] = d;

/** 27 个逻辑单元：9 行、9 列、9 宫。 */
const UNITS = [];
for (let r = 0; r < 9; r++) {
  const cells = [];
  for (let c = 0; c < 9; c++) cells.push(r * 9 + c);
  UNITS.push(Object.freeze(cells));
}
for (let c = 0; c < 9; c++) {
  const cells = [];
  for (let r = 0; r < 9; r++) cells.push(r * 9 + c);
  UNITS.push(Object.freeze(cells));
}
for (let b = 0; b < 9; b++) {
  const br = Math.floor(b / 3) * 3;
  const bc = (b % 3) * 3;
  const cells = [];
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) cells.push((br + dr) * 9 + bc + dc);
  }
  UNITS.push(Object.freeze(cells));
}

/** 每格的 20 个相关格（同行、同列、同宫，不含自己）。 */
const PEER_LISTS = [];
for (let i = 0; i < 81; i++) {
  const peers = [];
  for (let j = 0; j < 81; j++) {
    if (j === i) continue;
    if (ROW[j] === ROW[i] || COL[j] === COL[i] || BOX_INDEX[j] === BOX_INDEX[i]) peers.push(j);
  }
  PEER_LISTS.push(Object.freeze(peers));
}

/* ---------- 坐标辅助 ---------- */

export function rowOf(i) {
  return Math.floor(i / 9);
}

export function colOf(i) {
  return i % 9;
}

export function boxOf(i) {
  const r = Math.floor(i / 9);
  const c = i % 9;
  return Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

/** 返回与第 i 格同行、同列或同宫的其它格索引（不含自己）。 */
export function peersOf(i) {
  if (!Number.isInteger(i) || i < 0 || i >= 81) return [];
  return PEER_LISTS[i].slice();
}

/* ---------- 解析与格式化 ---------- */

function parseCell(value, index) {
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 0 || value > 9) {
      throw new Error(`第 ${index + 1} 格的值 ${value} 不是 0–9 的整数`);
    }
    return value;
  }
  if (typeof value === 'string' && value.length === 1) {
    if (value === '0' || value === '.') return 0;
    const code = value.charCodeAt(0);
    if (code >= 49 && code <= 57) return code - 48;
  }
  throw new Error(`第 ${index + 1} 格的值 ${JSON.stringify(value)} 无效，应为 1–9、0 或 "."`);
}

/**
 * 把 81 长数组（数字或数字字符、0/'.' 为空）或 81 位字符串解析为 number[81]。
 * 非法长度或非法值抛 Error。
 */
export function parseGrid(input) {
  if (typeof input === 'string') {
    if (input.length !== 81) throw new Error(`网格字符串长度应为 81，实际为 ${input.length}`);
    const out = new Array(81);
    for (let i = 0; i < 81; i++) out[i] = parseCell(input[i], i);
    return out;
  }
  if (Array.isArray(input)) {
    if (input.length !== 81) throw new Error(`网格数组长度应为 81，实际为 ${input.length}`);
    const out = new Array(81);
    for (let i = 0; i < 81; i++) out[i] = parseCell(input[i], i);
    return out;
  }
  throw new Error('网格必须是 81 位的字符串或数组');
}

/** 输出 81 位字符串，空格为 '0'。 */
export function formatGrid(grid) {
  return parseGrid(grid).join('');
}

/** 81 格均为 1–9 且每行、每列、每宫无重复时返回 true。 */
export function isValidSolved(grid) {
  if (!Array.isArray(grid) || grid.length !== 81) return false;
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (!Number.isInteger(v) || v < 1 || v > 9) return false;
    const bit = 1 << (v - 1);
    const r = ROW[i];
    const c = COL[i];
    const b = BOX_INDEX[i];
    if ((rowMask[r] | colMask[c] | boxMask[b]) & bit) return false;
    rowMask[r] |= bit;
    colMask[c] |= bit;
    boxMask[b] |= bit;
  }
  return true;
}

/** 返回所有在行、列、宫里有重复非零数字的格索引集合。 */
export function getConflicts(grid) {
  const conflicts = new Set();
  let g;
  try {
    g = parseGrid(grid);
  } catch {
    return conflicts;
  }
  for (const cells of UNITS) {
    const counts = new Int32Array(10);
    for (const i of cells) {
      const v = g[i];
      if (v !== 0) counts[v]++;
    }
    for (const i of cells) {
      const v = g[i];
      if (v !== 0 && counts[v] > 1) conflicts.add(i);
    }
  }
  return conflicts;
}

/* ---------- 位掩码回溯求解器（MRV：最少候选优先） ---------- */

function normalizeForSolver(input) {
  if (typeof input === 'string') {
    if (input.length !== 81) return null;
  } else if (Array.isArray(input)) {
    if (input.length !== 81) return null;
  } else {
    return null;
  }
  try {
    return parseGrid(input);
  } catch {
    return null;
  }
}

function search(input, limit) {
  const g = normalizeForSolver(input);
  if (!g) return { count: 0, solution: null };

  const maxCount = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 2;
  if (maxCount <= 0) return { count: 0, solution: null };

  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (v === 0) continue;
    const bit = 1 << (v - 1);
    const r = ROW[i];
    const c = COL[i];
    const b = BOX_INDEX[i];
    // 给定数字已冲突：无解
    if ((rowMask[r] | colMask[c] | boxMask[b]) & bit) return { count: 0, solution: null };
    rowMask[r] |= bit;
    colMask[c] |= bit;
    boxMask[b] |= bit;
  }

  const board = g;
  let count = 0;
  let firstSolution = null;

  const dfs = () => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (board[i] !== 0) continue;
      const mask = ALL_DIGITS & ~(rowMask[ROW[i]] | colMask[COL[i]] | boxMask[BOX_INDEX[i]]);
      const pc = POPCOUNT[mask];
      if (pc === 0) return;
      if (pc < bestCount) {
        bestCount = pc;
        best = i;
        bestMask = mask;
        if (pc === 1) break;
      }
    }
    if (best === -1) {
      count++;
      if (firstSolution === null) firstSolution = board.slice();
      return;
    }
    const r = ROW[best];
    const c = COL[best];
    const b = BOX_INDEX[best];
    let mask = bestMask;
    while (mask !== 0) {
      const bit = mask & -mask;
      mask ^= bit;
      board[best] = BIT_TO_DIGIT[bit];
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      dfs();
      board[best] = 0;
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
      if (count >= maxCount) return;
    }
  };

  dfs();
  return { count, solution: firstSolution };
}

/**
 * 计数解的数量，最多数到 limit（默认 2，用于唯一解判定）。不修改入参。
 * 非法输入或给定数字冲突时返回 0。
 */
export function countSolutions(grid, limit = 2) {
  return search(grid, limit).count;
}

/** 求任意一个解；无解（或输入非法）返回 null。不修改入参。 */
export function solveGrid(grid) {
  const { solution } = search(grid, 1);
  return solution ? solution.slice() : null;
}
