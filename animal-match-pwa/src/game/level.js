/**
 * 关卡纯逻辑：种子 PRNG、关卡参数推导、无初始三连生成、可解性检测、死局洗牌。
 * 参数只依赖关卡号，同一关在任何设备上一致；棋盘布局本身是随机的。
 */

import { CELLS, SIZE, createBoard, findMatches, indexOf, swapCells } from './board.js';

export const MAX_KINDS = 6;
export const BASE_TARGET = 1000;
export const TARGET_GROWTH = 1.1;
export const MAX_MOVES = 20;
export const MIN_MOVES = 12;

/** mulberry32：小而稳的种子 PRNG，返回 [0, 1) */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 关卡参数：目标分、步数上限、品种数，均由关卡号确定性推导 */
export function levelParams(level) {
  const lv = Math.max(1, Math.floor(Number(level)) || 1);
  const target = Math.round((BASE_TARGET * TARGET_GROWTH ** (lv - 1)) / 10) * 10;
  const moves = Math.min(MAX_MOVES, Math.max(MIN_MOVES, MAX_MOVES - Math.floor((lv - 1) / 5)));
  const kinds = lv <= 10 ? 5 : 6;
  return { level: lv, target, moves, kinds, seed: (lv * 2654435761) >>> 0 };
}

/** 按可用品种数取随机索引 */
function randomKind(rng, kinds) {
  const kind = Math.floor(rng() * kinds) % kinds;
  return kind < 0 ? 0 : kind;
}

/** 逐格随机，跳过会立刻形成三连的品种，因此天然满足「无初始三连」 */
function buildCandidate(kinds, rng) {
  const board = createBoard();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const banned = new Set();
      if (c >= 2 && board[indexOf(r, c - 1)] === board[indexOf(r, c - 2)]) {
        banned.add(board[indexOf(r, c - 1)]);
      }
      if (r >= 2 && board[indexOf(r - 1, c)] === board[indexOf(r - 2, c)]) {
        banned.add(board[indexOf(r - 1, c)]);
      }
      let kind = randomKind(rng, kinds);
      if (banned.has(kind) && banned.size < kinds) {
        for (let step = 1; step <= kinds; step += 1) {
          const candidate = (kind + step) % kinds;
          if (!banned.has(candidate)) {
            kind = candidate;
            break;
          }
        }
      }
      board[indexOf(r, c)] = kind;
    }
  }
  return board;
}

/** 无三连的兜底棋盘：斜纹填充，任何方向都不会出现 3 连 */
function buildStripedBoard(kinds) {
  const board = createBoard();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      board[indexOf(r, c)] = (r + c) % kinds;
    }
  }
  return board;
}

/** 交换后是否会产生三连（交换完立刻换回，不改变棋盘） */
export function swapCreatesMatch(board, a, b) {
  swapCells(board, a, b);
  const found = findMatches(board).length > 0;
  swapCells(board, a, b);
  return found;
}

/** 是否至少存在一步能产生消除的合法交换 */
export function hasMove(board) {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const i = indexOf(r, c);
      if (c + 1 < SIZE && swapCreatesMatch(board, i, i + 1)) return true;
      if (r + 1 < SIZE && swapCreatesMatch(board, i, i + SIZE)) return true;
    }
  }
  return false;
}

/** 保留各品种数量随机重排，直到「无三连且至少一步可行」 */
function shuffleUntilSolvable(board, kinds, rng, attempts = 200) {
  const values = Array.from(board);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    for (let i = values.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = values[i];
      values[i] = values[j];
      values[j] = tmp;
    }
    const next = Uint8Array.from(values);
    if (findMatches(next).length === 0 && hasMove(next)) return next;
  }
  return buildStripedBoard(kinds);
}

/** 生成一关的初始棋盘：无初始三连，且至少存在一步可行交换 */
export function generateBoard(kinds, rng = Math.random) {
  const count = Math.max(2, Math.min(MAX_KINDS, Math.floor(kinds) || MAX_KINDS));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const board = buildCandidate(count, rng);
    if (hasMove(board)) return board;
  }
  return shuffleUntilSolvable(buildStripedBoard(count), count, rng);
}

/** 死局洗牌：保留品种数量重排，仍满足无三连且至少一步可行 */
export function shuffleBoard(board, kinds, rng = Math.random) {
  if (board.length !== CELLS) throw new Error(`棋盘长度必须是 ${CELLS}`);
  const count = Math.max(2, Math.min(MAX_KINDS, Math.floor(kinds) || MAX_KINDS));
  return shuffleUntilSolvable(board, count, rng);
}
