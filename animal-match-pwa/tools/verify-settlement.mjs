/**
 * 结算一致性断言（第三轮）：模拟（applySwap）与生产（planSwap + 逐层计分）必须完全相等，
 * 且层数上限只有一个来源（board.js 的 MAX_CASCADE_LAYERS）。
 *
 * 用法：node verify-settlement.mjs
 */
import {
  MAX_CASCADE_LAYERS,
  applySwap,
  cloneBoard,
  findMatches,
  planSwap,
} from '../src/game/board.js';
import { generateBoard, hasMove, mulberry32, shuffleBoard } from '../src/game/level.js';
import { chainScore, layerScore } from '../src/game/scoring.js';
import { MAX_CASCADE_LAYERS as FROM_DIFFICULTY } from '../src/game/difficulty.js';

let failures = 0;
const check = (cond, msg, extra = '') => {
  if (!cond) failures += 1;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}${extra ? ` — ${extra}` : ''}`);
};

check(MAX_CASCADE_LAYERS === 40, 'board.js 的层数上限是 40', String(MAX_CASCADE_LAYERS));
check(FROM_DIFFICULTY === MAX_CASCADE_LAYERS, 'difficulty.js 引用的上限与 board.js 同源（不是另写一份数字）');

/* 1. 退化的固定补货序列（rng 恒为 0）：旧版模拟 32 层 11380 分 / 生产 40 层 14580 分 */
const kinds = 5;
const base = generateBoard(kinds, mulberry32(1));
const swap = (() => {
  for (let a = 0; a < 64; a += 1) {
    for (const b of [a % 8 < 7 ? a + 1 : -1, a + 8 < 64 ? a + 8 : -1]) {
      if (b < 0) continue;
      const copy = cloneBoard(base);
      const res = applySwap(copy, a, b, kinds, () => 0);
      if (res.ok && res.layers.length >= MAX_CASCADE_LAYERS) return [a, b];
    }
  }
  return null;
})();

if (!swap) {
  check(false, '找不到能触到 40 层上限的退化交换');
} else {
  // 模拟口径：calibrate 用的 applySwap + chainScore
  const simBoard = cloneBoard(base);
  const sim = applySwap(simBoard, swap[0], swap[1], kinds, () => 0);
  const simScore = chainScore(sim.layers);

  // 生产口径：main.js 播放的 planSwap 结果，逐层 layerScore 累加
  const plan = planSwap(base, swap[0], swap[1], kinds, () => 0);
  let prodScore = 0;
  let index = 1;
  for (const step of plan.layers) {
    prodScore += layerScore(step.removed.length, index);
    index += 1;
  }

  check(plan.layers.length === MAX_CASCADE_LAYERS, `退化序列层数 = 上限 ${MAX_CASCADE_LAYERS}`, String(plan.layers.length));
  check(sim.layers.length === plan.layers.length, '模拟与生产层数相等', `${sim.layers.length} vs ${plan.layers.length}`);
  check(simScore === prodScore, '模拟与生产总分完全相等', `${simScore} vs ${prodScore}`);
  check(simScore === 14580, '退化序列总分 = 14580（旧版模拟只有 11380）', String(simScore));
  check(plan.leftover > 0, '触到上限时棋盘仍有残余三连（说明是被上限截断）', String(plan.leftover));
  check([...simBoard].join(',') === [...plan.board].join(','), '模拟落盘后的棋盘与生产一致');
}

/* 2. 普通随机序列：1000 个局面 × 随机合法交换，逐个比较两种口径 */
let mismatches = 0;
let compared = 0;
for (let i = 0; i < 200; i += 1) {
  const rng = mulberry32((i * 2654435761 + 7) >>> 0);
  const board = generateBoard(kinds, rng);
  const candidates = [];
  for (let a = 0; a < 64; a += 1) {
    for (const b of [a % 8 < 7 ? a + 1 : -1, a + 8 < 64 ? a + 8 : -1]) {
      if (b < 0) continue;
      const copy = cloneBoard(board);
      if (applySwap(copy, a, b, kinds, () => 0.5).ok) candidates.push([a, b]);
    }
  }
  for (const [a, b] of candidates.slice(0, 5)) {
    const seed = (i * 7919 + a * 31 + b * 17) >>> 0;
    const simBoard = cloneBoard(board);
    const sim = applySwap(simBoard, a, b, kinds, mulberry32(seed));
    const plan = planSwap(board, a, b, kinds, mulberry32(seed));
    compared += 1;
    if (!sim.ok || !plan.ok) {
      mismatches += 1;
      continue;
    }
    let prodScore = 0;
    plan.layers.forEach((step, idx) => {
      prodScore += layerScore(step.removed.length, idx + 1);
    });
    if (chainScore(sim.layers) !== prodScore) mismatches += 1;
    if ([...simBoard].join(',') !== [...plan.board].join(',')) mismatches += 1;
  }
}
check(compared > 0, `普通序列对照样本数 > 0（${compared} 次）`);
check(mismatches === 0, '普通序列下模拟与生产 100% 一致', `不一致 ${mismatches}`);

/* 3. 生产与模拟都不留残余三连（未触上限时） */
let residual = 0;
for (let i = 0; i < 200; i += 1) {
  const board = generateBoard(kinds, mulberry32((i * 104729 + 3) >>> 0));
  if (!hasMove(board)) shuffleBoard(board, kinds, mulberry32(i + 1));
  const plan = planSwap(board, 0, 1, kinds, mulberry32((i * 31 + 5) >>> 0));
  if (plan.ok && plan.layers.length < MAX_CASCADE_LAYERS && findMatches(plan.board).length > 0) residual += 1;
}
check(residual === 0, '未触上限时结算后棋盘无残余三连', `残余 ${residual}`);

console.log(failures === 0 ? 'RESULT: PASS' : `RESULT: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
