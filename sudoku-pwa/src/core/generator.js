// 数独题目生成器：确定性随机完整解 → 180° 旋转对称挖空 → 人类技巧难度评估。
// 同一 difficulty + seed 永远产出同一道题；零第三方依赖。

import { createRng, hashStringToSeed, shuffle } from './rng.js';
import { getDifficulty } from './difficulty.js';
import { parseGrid, countSolutions, isValidSolved, peersOf } from './sudoku.js';

const ALL_DIGITS = 0x1ff;

const POPCOUNT = new Uint8Array(512);
const BIT_TO_DIGIT = new Uint8Array(512);
for (let m = 1; m < 512; m++) POPCOUNT[m] = POPCOUNT[m >> 1] + (m & 1);
for (let d = 1; d <= 9; d++) BIT_TO_DIGIT[1 << (d - 1)] = d;

const ROW = new Int8Array(81);
const COL = new Int8Array(81);
const BOX = new Int8Array(81);
const PEERS = [];
for (let i = 0; i < 81; i++) {
  const r = Math.floor(i / 9);
  const c = i % 9;
  ROW[i] = r;
  COL[i] = c;
  BOX[i] = Math.floor(r / 3) * 3 + Math.floor(c / 3);
  PEERS.push(peersOf(i));
}

const BOX_CELLS = [];
for (let b = 0; b < 9; b++) {
  const br = Math.floor(b / 3) * 3;
  const bc = (b % 3) * 3;
  const cells = [];
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) cells.push((br + dr) * 9 + bc + dc);
  }
  BOX_CELLS.push(cells);
}

/** 27 个逻辑单元：行、列、宫。 */
const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) UNITS.push(BOX_CELLS[b]);

/* ---------- 随机种子 ---------- */

/** 把调用方传入的 seed 规范化为 uint32；未提供时用时间与随机数混合生成。 */
function normalizeSeed(seed) {
  if (seed === undefined || seed === null) {
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }
  if (typeof seed === 'number' && Number.isFinite(seed)) return Math.floor(seed) >>> 0;
  if (typeof seed === 'string' && seed.trim() !== '' && Number.isFinite(Number(seed))) {
    return Math.floor(Number(seed)) >>> 0;
  }
  return hashStringToSeed(String(seed)) >>> 0;
}

function normalizeSeedNumber(seed) {
  const value = seed === undefined || seed === null ? 0 : seed;
  return normalizeSeed(value);
}

/* ---------- 生成完整解 ---------- */

/**
 * 由 seed 确定性生成一个合法的完整数独解（number[81]）。
 */
export function generateSolved(seed = 0) {
  const rng = createRng(normalizeSeedNumber(seed));
  const grid = new Array(81).fill(0);
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);

  const fill = (pos) => {
    if (pos === 81) return true;
    const r = ROW[pos];
    const c = COL[pos];
    const b = BOX[pos];
    let mask = ALL_DIGITS & ~(rowMask[r] | colMask[c] | boxMask[b]);
    const bits = [];
    while (mask !== 0) {
      const bit = mask & -mask;
      mask ^= bit;
      bits.push(bit);
    }
    const ordered = shuffle(bits, rng);
    for (const bit of ordered) {
      grid[pos] = BIT_TO_DIGIT[bit];
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      if (fill(pos + 1)) return true;
      grid[pos] = 0;
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
    }
    return false;
  };

  if (!fill(0)) throw new Error('生成完整解失败');
  return grid;
}

/* ---------- 人类技巧难度评估 ---------- */

function emptyRating() {
  return {
    solved: false,
    contradiction: true,
    level: 'invalid',
    tier: 0,
    maxTier: 0,
    score: 0,
    totalSteps: 0,
    advancedSteps: 0,
    pairSteps: 0,
    steps: { nakedSingle: 0, hiddenSingle: 0, lockedCandidate: 0, nakedPair: 0, hiddenPair: 0, nakedTriple: 0 },
  };
}

/**
 * 用人类技巧（裸单、隐性唯一、锁定候选数、显性/隐性数对、显性三数组）模拟解题，
 * 评估题目所需技巧的最高层级与步骤数。不修改入参。
 */
export function ratePuzzle(puzzle) {
  let board;
  try {
    board = parseGrid(puzzle);
  } catch {
    return emptyRating();
  }

  const cand = new Int32Array(81);
  const rowUsed = new Int32Array(9);
  const colUsed = new Int32Array(9);
  const boxUsed = new Int32Array(9);
  let filled = 0;
  let contradiction = false;

  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (v === 0) continue;
    const bit = 1 << (v - 1);
    const r = ROW[i];
    const c = COL[i];
    const b = BOX[i];
    if ((rowUsed[r] | colUsed[c] | boxUsed[b]) & bit) contradiction = true;
    rowUsed[r] |= bit;
    colUsed[c] |= bit;
    boxUsed[b] |= bit;
    filled++;
  }

  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) {
      cand[i] = 0;
    } else {
      cand[i] = ALL_DIGITS & ~(rowUsed[ROW[i]] | colUsed[COL[i]] | boxUsed[BOX[i]]);
    }
  }

  const place = (i, d) => {
    const bit = 1 << (d - 1);
    board[i] = d;
    cand[i] = 0;
    rowUsed[ROW[i]] |= bit;
    colUsed[COL[i]] |= bit;
    boxUsed[BOX[i]] |= bit;
    for (const p of PEERS[i]) {
      if (board[p] === 0) cand[p] &= ~bit;
    }
    filled++;
  };

  // 锁定候选数：宫内区块（pointing）与行列区块（claiming），返回消除的候选数个数
  const applyLockedCandidates = () => {
    let changed = 0;
    // pointing：宫内某数字只出现在同一行 / 同一列 → 从该行 / 列宫外消除
    for (let b = 0; b < 9; b++) {
      const cells = BOX_CELLS[b];
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << (d - 1);
        let count = 0;
        let firstRow = -1;
        let firstCol = -1;
        let sameRow = true;
        let sameCol = true;
        for (const i of cells) {
          if (board[i] !== 0 || (cand[i] & bit) === 0) continue;
          const r = ROW[i];
          const c = COL[i];
          if (count === 0) {
            firstRow = r;
            firstCol = c;
          } else {
            if (r !== firstRow) sameRow = false;
            if (c !== firstCol) sameCol = false;
          }
          count++;
        }
        if (count < 2) continue;
        if (sameRow) {
          for (let c = 0; c < 9; c++) {
            const i = firstRow * 9 + c;
            if (BOX[i] === b) continue;
            if (board[i] === 0 && (cand[i] & bit)) {
              cand[i] &= ~bit;
              changed++;
            }
          }
        }
        if (sameCol) {
          for (let r = 0; r < 9; r++) {
            const i = r * 9 + firstCol;
            if (BOX[i] === b) continue;
            if (board[i] === 0 && (cand[i] & bit)) {
              cand[i] &= ~bit;
              changed++;
            }
          }
        }
      }
    }
    // claiming：某行 / 列中某数字只出现在同一个宫 → 从该宫其它格消除
    for (let r = 0; r < 9; r++) {
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << (d - 1);
        let count = 0;
        let firstBox = -1;
        let sameBox = true;
        for (let c = 0; c < 9; c++) {
          const i = r * 9 + c;
          if (board[i] !== 0 || (cand[i] & bit) === 0) continue;
          if (count === 0) firstBox = BOX[i];
          else if (BOX[i] !== firstBox) sameBox = false;
          count++;
        }
        if (count < 2 || !sameBox) continue;
        for (const j of BOX_CELLS[firstBox]) {
          if (ROW[j] === r) continue;
          if (board[j] === 0 && (cand[j] & bit)) {
            cand[j] &= ~bit;
            changed++;
          }
        }
      }
    }
    for (let c = 0; c < 9; c++) {
      for (let d = 1; d <= 9; d++) {
        const bit = 1 << (d - 1);
        let count = 0;
        let firstBox = -1;
        let sameBox = true;
        for (let r = 0; r < 9; r++) {
          const i = r * 9 + c;
          if (board[i] !== 0 || (cand[i] & bit) === 0) continue;
          if (count === 0) firstBox = BOX[i];
          else if (BOX[i] !== firstBox) sameBox = false;
          count++;
        }
        if (count < 2 || !sameBox) continue;
        for (const j of BOX_CELLS[firstBox]) {
          if (COL[j] === c) continue;
          if (board[j] === 0 && (cand[j] & bit)) {
            cand[j] &= ~bit;
            changed++;
          }
        }
      }
    }
    return changed;
  };

  // 显性数对：单元内两格候选完全相同且只有两个数字
  const applyNakedPair = () => {
    let changed = 0;
    for (const cells of UNITS) {
      const pairCells = [];
      for (const i of cells) {
        if (board[i] === 0 && POPCOUNT[cand[i]] === 2) pairCells.push(i);
      }
      for (let a = 0; a < pairCells.length; a++) {
        for (let b = a + 1; b < pairCells.length; b++) {
          const ia = pairCells[a];
          const ib = pairCells[b];
          if (cand[ia] !== cand[ib]) continue;
          const pairMask = cand[ia];
          if (pairMask === 0) continue;
          for (const k of cells) {
            if (k === ia || k === ib) continue;
            if (board[k] === 0 && (cand[k] & pairMask)) {
              cand[k] &= ~pairMask;
              changed++;
            }
          }
        }
      }
    }
    return changed;
  };

  // 隐性数对：单元内两个数字都只出现在同样的两格里
  const applyHiddenPair = () => {
    let changed = 0;
    for (const cells of UNITS) {
      const positions = Array.from({ length: 10 }, () => []);
      for (const i of cells) {
        if (board[i] !== 0) continue;
        const m = cand[i];
        for (let d = 1; d <= 9; d++) {
          if (m & (1 << (d - 1))) positions[d].push(i);
        }
      }
      for (let d1 = 1; d1 <= 9; d1++) {
        if (positions[d1].length !== 2) continue;
        for (let d2 = d1 + 1; d2 <= 9; d2++) {
          if (positions[d2].length !== 2) continue;
          if (positions[d1][0] !== positions[d2][0] || positions[d1][1] !== positions[d2][1]) continue;
          const pairMask = (1 << (d1 - 1)) | (1 << (d2 - 1));
          for (const i of positions[d1]) {
            if ((cand[i] & ~pairMask) !== 0) {
              cand[i] &= pairMask;
              changed++;
            }
          }
        }
      }
    }
    return changed;
  };

  // 显性三数组：单元内三格候选并集恰为三个数字
  const applyNakedTriple = () => {
    let changed = 0;
    for (const cells of UNITS) {
      const tripleCells = [];
      for (const i of cells) {
        if (board[i] === 0) {
          const pc = POPCOUNT[cand[i]];
          if (pc >= 2 && pc <= 3) tripleCells.push(i);
        }
      }
      const n = tripleCells.length;
      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) {
          for (let c = b + 1; c < n; c++) {
            const ia = tripleCells[a];
            const ib = tripleCells[b];
            const ic = tripleCells[c];
            const union = cand[ia] | cand[ib] | cand[ic];
            if (POPCOUNT[union] !== 3) continue;
            for (const k of cells) {
              if (k === ia || k === ib || k === ic) continue;
              if (board[k] === 0 && (cand[k] & union)) {
                cand[k] &= ~union;
                changed++;
              }
            }
          }
        }
      }
    }
    return changed;
  };

  const steps = { nakedSingle: 0, hiddenSingle: 0, lockedCandidate: 0, nakedPair: 0, hiddenPair: 0, nakedTriple: 0 };
  let maxTier = 0;

  if (!contradiction) {
    while (filled < 81) {
      // 1. 裸单
      let acted = false;
      for (let i = 0; i < 81; i++) {
        if (board[i] !== 0) continue;
        const m = cand[i];
        if (m === 0) {
          contradiction = true;
          break;
        }
        if (POPCOUNT[m] === 1) {
          place(i, BIT_TO_DIGIT[m]);
          steps.nakedSingle++;
          if (maxTier < 1) maxTier = 1;
          acted = true;
          break;
        }
      }
      if (contradiction) break;
      if (acted) continue;

      // 2. 隐性唯一
      let hiddenPos = -1;
      let hiddenDigit = 0;
      outer: for (const cells of UNITS) {
        let present = 0;
        for (const i of cells) {
          const v = board[i];
          if (v !== 0) present |= 1 << (v - 1);
        }
        for (let d = 1; d <= 9; d++) {
          const bit = 1 << (d - 1);
          if (present & bit) continue;
          let found = -1;
          let count = 0;
          for (const i of cells) {
            if (board[i] === 0 && (cand[i] & bit)) {
              found = i;
              count++;
              if (count > 1) break;
            }
          }
          if (count === 1) {
            hiddenPos = found;
            hiddenDigit = d;
            break outer;
          }
        }
      }
      if (hiddenPos !== -1) {
        place(hiddenPos, hiddenDigit);
        steps.hiddenSingle++;
        if (maxTier < 2) maxTier = 2;
        continue;
      }

      // 3. 锁定候选数
      if (applyLockedCandidates() > 0) {
        steps.lockedCandidate++;
        if (maxTier < 3) maxTier = 3;
        continue;
      }
      // 4. 显性数对
      if (applyNakedPair() > 0) {
        steps.nakedPair++;
        if (maxTier < 4) maxTier = 4;
        continue;
      }
      // 5. 隐性数对
      if (applyHiddenPair() > 0) {
        steps.hiddenPair++;
        if (maxTier < 4) maxTier = 4;
        continue;
      }
      // 6. 显性三数组
      if (applyNakedTriple() > 0) {
        steps.nakedTriple++;
        if (maxTier < 4) maxTier = 4;
        continue;
      }
      break; // 当前技巧集无法继续
    }
  }

  const solved = filled === 81 && !contradiction;
  const totalSteps = steps.nakedSingle + steps.hiddenSingle + steps.lockedCandidate + steps.nakedPair + steps.hiddenPair + steps.nakedTriple;
  const pairSteps = steps.nakedPair + steps.hiddenPair + steps.nakedTriple;
  const advancedSteps = steps.lockedCandidate + pairSteps;
  const score = steps.nakedSingle * 1 + steps.hiddenSingle * 3 + steps.lockedCandidate * 10 + steps.nakedPair * 18 + steps.hiddenPair * 24 + steps.nakedTriple * 20;
  let level;
  if (contradiction) level = 'invalid';
  else if (!solved) level = 'expert';
  else if (maxTier <= 1) level = 'easy';
  else if (maxTier === 2) level = 'medium';
  else if (maxTier === 3) level = 'hard';
  else level = 'expert';

  return {
    solved,
    contradiction,
    level,
    tier: maxTier,
    maxTier,
    score,
    totalSteps,
    advancedSteps,
    pairSteps,
    steps,
  };
}

/* ---------- 挖空 ---------- */

function pickTargetClues(diff, rng) {
  const [lo, hi] = diff.clueRange;
  let target;
  if (diff.id === 'easy') {
    // 偏向上界：线索多、只需基础技巧
    target = hi - Math.floor(rng() * 3);
  } else if (diff.id === 'medium') {
    target = hi - 2 + Math.floor(rng() * 3);
  } else if (diff.id === 'hard') {
    target = lo + 1 + Math.floor(rng() * 2);
  } else {
    target = lo + Math.floor(rng() * 3);
  }
  return Math.min(hi, Math.max(lo, target));
}

/**
 * 180° 旋转对称挖空：每次删除镜像格对（中心格单独一格），
 * 删除后若解不再唯一则立即还原。返回 { puzzle, clues }。
 */
function digPuzzle(solution, rng, diff) {
  const puzzle = solution.slice();
  const [lo] = diff.clueRange;
  const target = pickTargetClues(diff, rng);

  // 40 组镜像格对 + 中心格（索引 40）
  const ops = [];
  for (let i = 0; i < 40; i++) ops.push([i, 80 - i]);
  ops.push([40]);
  const order = shuffle(ops, rng);

  let clues = 81;
  for (const op of order) {
    if (clues <= target) break;
    if (clues - op.length < lo) continue;
    for (const i of op) puzzle[i] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      clues -= op.length;
    } else {
      for (const i of op) puzzle[i] = solution[i];
    }
  }
  return { puzzle, clues };
}

/* ---------- 难度验收与候选排序 ---------- */

function meetsDifficulty(diffId, clues, rating, range, attempt) {
  if (clues < range[0] || clues > range[1]) return false;
  if (diffId === 'easy') return rating.solved && !rating.contradiction && rating.maxTier <= 2;
  if (diffId === 'medium') return rating.solved && !rating.contradiction && rating.maxTier <= 3;
  // hard：至少需要区块/数对级推理；先要求整题能被技巧集解出，重试多次后放宽为“确实用到进阶技巧”
  if (diffId === 'hard') {
    if (rating.contradiction || rating.maxTier < 3) return false;
    return attempt >= 96 ? true : rating.solved;
  }
  // expert：至少需要数对/三数组级推理；前 128 次要求完整可解，之后允许“超出技巧集但已用到数对级技巧”
  if (rating.contradiction || rating.maxTier < 4) return false;
  return attempt >= 128 ? true : rating.solved;
}

function candidateRank(diffId, candidate, range) {
  const { clues, rating } = candidate;
  const inRange = clues >= range[0] && clues <= range[1];
  const distance = clues < range[0] ? range[0] - clues : clues > range[1] ? clues - range[1] : 0;
  const solved = rating.solved && !rating.contradiction ? 1 : 0;
  let tierOk = 0;
  if (diffId === 'easy') tierOk = rating.maxTier <= 2 ? 1 : 0;
  else if (diffId === 'medium') tierOk = rating.maxTier <= 3 ? 1 : 0;
  else if (diffId === 'hard') tierOk = rating.maxTier >= 3 ? 1 : 0;
  else tierOk = rating.maxTier >= 4 ? 1 : 0;
  return [inRange ? 1 : 0, solved, tierOk, -distance, rating.score];
}

function compareRank(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

const MAX_ATTEMPTS = { easy: 24, medium: 32, hard: 128, expert: 320 };

/* ---------- 对外入口 ---------- */

/**
 * 生成一道数独题。
 * 返回 { id, difficulty, seed, puzzle, solution, clues, symmetry, rating }。
 * 同 difficulty + seed 确定性生成同一题；未传 seed 时自动生成 uint32 并在返回值中给出。
 */
export function generatePuzzle({ difficulty = 'easy', seed } = {}) {
  const diff = getDifficulty(difficulty);
  const seedValue = normalizeSeed(seed);
  const maxAttempts = MAX_ATTEMPTS[diff.id] || 32;

  let best = null;
  let bestRank = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const solutionSeed = hashStringToSeed(`jiuzhang-solution|${diff.id}|${seedValue}|${attempt}`);
    const solution = generateSolved(solutionSeed);

    const digRng = createRng(hashStringToSeed(`jiuzhang-dig|${diff.id}|${seedValue}|${attempt}`));
    const { puzzle, clues } = digPuzzle(solution, digRng, diff);

    const rating = ratePuzzle(puzzle);
    const candidate = { solution, puzzle, clues, rating };
    const rank = candidateRank(diff.id, candidate, diff.clueRange);

    if (!best || compareRank(rank, bestRank) > 0) {
      best = candidate;
      bestRank = rank;
    }
    if (meetsDifficulty(diff.id, clues, rating, diff.clueRange, attempt)) {
      best = candidate;
      bestRank = rank;
      break;
    }
  }

  // 双重保险：唯一解校验（正常生成的候选必然满足）
  if (countSolutions(best.puzzle, 2) !== 1 || !isValidSolved(best.solution)) {
    throw new Error('生成题目失败：未能产出唯一解的合法题目');
  }

  return {
    id: `${diff.id}-${seedValue}`,
    difficulty: diff.id,
    seed: seedValue,
    puzzle: best.puzzle,
    solution: best.solution,
    clues: best.clues,
    symmetry: 'rotational-180',
    rating: best.rating,
  };
}
