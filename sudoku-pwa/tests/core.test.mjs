// 核心逻辑单元测试：rng / difficulty / sudoku / generator / hints / game。
// 运行：在 sudoku-pwa 目录执行 node --test tests/core.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';

import { hashStringToSeed, createRng, shuffle } from '../src/core/rng.js';
import { DIFFICULTIES, DEFAULT_DIFFICULTY, difficultyIds, getDifficulty } from '../src/core/difficulty.js';
import {
  SIZE,
  BOX,
  rowOf,
  colOf,
  boxOf,
  peersOf,
  parseGrid,
  formatGrid,
  isValidSolved,
  getConflicts,
  countSolutions,
  solveGrid,
} from '../src/core/sudoku.js';
import { generatePuzzle, generateSolved, ratePuzzle } from '../src/core/generator.js';
import { findHint } from '../src/core/hints.js';
import {
  HISTORY_LIMIT,
  createGame,
  selectCell,
  moveSelection,
  toggleNotesMode,
  setPaused,
  inputDigit,
  eraseCell,
  undo,
  redo,
  applyHint,
  fillNotes,
  isComplete,
  serializeGame,
  restoreGame,
  getDigitCounts,
  getRemainingCounts,
} from '../src/core/game.js';

/* ---------- 测试夹具 ---------- */

const KNOWN_PUZZLE_STR = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const KNOWN_SOLUTION_STR = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const KNOWN_PUZZLE = parseGrid(KNOWN_PUZZLE_STR);
const KNOWN_SOLUTION = parseGrid(KNOWN_SOLUTION_STR);
const EMPTY_GRID = new Array(81).fill(0);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function digitBit(d) {
  return 1 << (d - 1);
}

function makeKnownData(overrides = {}) {
  return {
    puzzle: KNOWN_PUZZLE.slice(),
    solution: KNOWN_SOLUTION.slice(),
    difficulty: 'easy',
    id: 'known-test',
    seed: 123,
    ...overrides,
  };
}

function freshGame(options = {}) {
  return createGame(makeKnownData(), options);
}

/** 填入所有 solution 对应值直到完成，返回最终 state 与事件列表。 */
function solveWithInput(state) {
  let cur = state;
  const events = [];
  for (let i = 0; i < 81; i++) {
    if (cur.puzzle[i] !== 0) continue;
    cur = selectCell(cur, i);
    const result = inputDigit(cur, cur.solution[i]);
    events.push(result.event);
    cur = result.state;
  }
  return { state: cur, events };
}

/* ==========================================================================
 * rng
 * ========================================================================== */

test('rng：hashStringToSeed 稳定且返回 uint32', () => {
  const a = hashStringToSeed('九章数独');
  const b = hashStringToSeed('九章数独');
  assert.equal(a, b);
  assert.ok(Number.isInteger(a) && a >= 0 && a <= 0xffffffff);
  assert.notEqual(a, hashStringToSeed('九章数独!'));
  assert.equal(hashStringToSeed(''), hashStringToSeed(''));
  assert.equal(hashStringToSeed('abc'), hashStringToSeed('abc'));
  assert.notEqual(hashStringToSeed('abc'), hashStringToSeed('abd'));
  for (const s of ['', 'a', 'easy-1', 'medium-20261230', 'expert-987654321']) {
    const h = hashStringToSeed(s);
    assert.ok(Number.isInteger(h) && h >= 0 && h <= 0xffffffff, `哈希 ${s} 应为 uint32`);
  }
});

test('rng：createRng 同 seed 序列一致、值域 [0,1)、不同 seed 序列不同', () => {
  const r1 = createRng(20261230);
  const r2 = createRng(20261230);
  const seq1 = [];
  const seq2 = [];
  for (let i = 0; i < 50; i++) {
    seq1.push(r1());
    seq2.push(r2());
  }
  assert.deepEqual(seq1, seq2);
  for (const v of seq1) {
    assert.ok(typeof v === 'number' && v >= 0 && v < 1);
  }
  const r3 = createRng(20261231);
  const seq3 = Array.from({ length: 50 }, () => r3());
  assert.notDeepEqual(seq1, seq3);
  // 种子 0 也应有正常序列（不能退化成常量）
  const r0 = createRng(0);
  const seq0 = Array.from({ length: 10 }, () => r0());
  assert.ok(new Set(seq0).size > 5);
});

test('rng：shuffle 返回新数组、不改原数组、元素不变且确定性', () => {
  const original = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const before = original.slice();
  const out = shuffle(original, createRng(7));
  assert.deepEqual(original, before, '不应修改原数组');
  assert.notEqual(out, original);
  assert.deepEqual(out.slice().sort((a, b) => a - b), before.slice().sort((a, b) => a - b));
  assert.notDeepEqual(out, original, '固定种子下 9 个元素应被打乱');
  const out2 = shuffle(original, createRng(7));
  assert.deepEqual(out, out2);
  assert.deepEqual(shuffle([], createRng(1)), []);
  assert.deepEqual(shuffle(['a'], createRng(1)), ['a']);
});

/* ==========================================================================
 * difficulty
 * ========================================================================== */

test('difficulty：顺序、名称、描述、线索范围与目标用时符合约定', () => {
  assert.deepEqual(
    DIFFICULTIES.map((d) => d.id),
    ['easy', 'medium', 'hard', 'expert'],
  );
  assert.deepEqual(
    DIFFICULTIES.map((d) => d.name),
    ['入门', '进阶', '挑战', '大师'],
  );
  assert.deepEqual(
    DIFFICULTIES.map((d) => d.description),
    ['熟悉规则，轻松热身', '观察候选，稳步推进', '线索收紧，层层排除', '极简线索，纯逻辑推演'],
  );
  assert.deepEqual(
    DIFFICULTIES.map((d) => Array.from(d.clueRange)),
    [
      [38, 42],
      [32, 36],
      [27, 31],
      [23, 27],
    ],
  );
  assert.deepEqual(
    DIFFICULTIES.map((d) => d.bestTargetMs),
    [180000, 420000, 720000, 1200000],
  );
  // 线索数与目标用时单调
  for (let i = 1; i < DIFFICULTIES.length; i++) {
    const prev = DIFFICULTIES[i - 1];
    const cur = DIFFICULTIES[i];
    assert.ok(cur.clueRange[0] < prev.clueRange[0]);
    assert.ok(cur.clueRange[1] < prev.clueRange[1]);
    assert.ok(cur.bestTargetMs > prev.bestTargetMs);
  }
  assert.equal(DEFAULT_DIFFICULTY, 'easy');
  assert.deepEqual(difficultyIds(), ['easy', 'medium', 'hard', 'expert']);
  assert.equal(getDifficulty('medium').name, '进阶');
  assert.equal(getDifficulty('unknown-id').id, 'easy');
  assert.equal(getDifficulty(undefined).id, 'easy');
  const ids = difficultyIds();
  ids.push('extra');
  assert.deepEqual(difficultyIds(), ['easy', 'medium', 'hard', 'expert'], 'difficultyIds 应返回新数组');
});

/* ==========================================================================
 * sudoku
 * ========================================================================== */

test('sudoku：常量、坐标与 peersOf', () => {
  assert.equal(SIZE, 9);
  assert.equal(BOX, 3);
  assert.equal(rowOf(0), 0);
  assert.equal(colOf(0), 0);
  assert.equal(boxOf(0), 0);
  assert.equal(rowOf(80), 8);
  assert.equal(colOf(80), 8);
  assert.equal(boxOf(80), 8);
  assert.equal(rowOf(10), 1);
  assert.equal(colOf(10), 1);
  assert.equal(boxOf(10), 0);
  assert.equal(boxOf(40), 4);
  assert.equal(boxOf(20), 0);
  assert.equal(boxOf(24), 2);

  const peers = peersOf(0);
  assert.equal(peers.length, 20);
  assert.ok(!peers.includes(0));
  assert.equal(new Set(peers).size, 20);
  for (const expected of [1, 2, 3, 4, 5, 6, 7, 8, 9, 18, 27, 36, 45, 54, 63, 72, 10, 11, 19, 20]) {
    assert.ok(peers.includes(expected), `peersOf(0) 应包含 ${expected}`);
  }
  assert.ok(!peers.includes(81));
  const peers40 = peersOf(40);
  assert.equal(peers40.length, 20);
  assert.ok(!peers40.includes(40));
  assert.equal(peersOf(0).length, 20, '返回副本，可重复调用');
  const copy = peersOf(0);
  copy.push(999);
  assert.ok(!peersOf(0).includes(999));
  assert.deepEqual(peersOf(-1), []);
  assert.deepEqual(peersOf(81), []);
});

test('sudoku：parseGrid / formatGrid 正反往返，非法输入抛错', () => {
  assert.deepEqual(parseGrid(KNOWN_PUZZLE_STR), KNOWN_PUZZLE);
  const dotted = KNOWN_PUZZLE_STR.replace(/0/g, '.');
  assert.deepEqual(parseGrid(dotted), KNOWN_PUZZLE);
  assert.deepEqual(parseGrid(KNOWN_PUZZLE), KNOWN_PUZZLE);
  assert.notEqual(parseGrid(KNOWN_PUZZLE), KNOWN_PUZZLE, '应返回新数组');
  assert.deepEqual(parseGrid(KNOWN_PUZZLE_STR.split('')), KNOWN_PUZZLE, '应支持数字字符数组');
  assert.deepEqual(parseGrid(KNOWN_PUZZLE.map((v) => (v === 0 ? '.' : v))), KNOWN_PUZZLE);
  assert.deepEqual(parseGrid(EMPTY_GRID), EMPTY_GRID);
  assert.deepEqual(parseGrid('.'.repeat(81)), EMPTY_GRID);
  assert.equal(parseGrid(KNOWN_PUZZLE_STR)[2], 0);
  assert.equal(parseGrid('100000000'.padEnd(81, '0'))[0], 1);

  assert.equal(formatGrid(KNOWN_PUZZLE), KNOWN_PUZZLE_STR);
  assert.equal(formatGrid(KNOWN_SOLUTION), KNOWN_SOLUTION_STR);
  assert.equal(formatGrid(EMPTY_GRID), '0'.repeat(81));
  assert.equal(formatGrid(KNOWN_PUZZLE.map((v) => (v === 0 ? '.' : String(v)))), KNOWN_PUZZLE_STR);
  assert.equal(formatGrid(parseGrid(KNOWN_PUZZLE_STR)).length, 81);

  assert.throws(() => parseGrid('123'), Error);
  assert.throws(() => parseGrid(KNOWN_PUZZLE_STR.slice(0, 80)), Error);
  assert.throws(() => parseGrid(KNOWN_PUZZLE.slice(0, 80)), Error);
  assert.throws(() => parseGrid(KNOWN_PUZZLE_STR.slice(0, 80) + 'x'), Error);
  assert.throws(() => parseGrid(KNOWN_PUZZLE_STR.slice(0, 80) + 'a'), Error);
  const bad = KNOWN_PUZZLE.slice();
  bad[5] = 10;
  assert.throws(() => parseGrid(bad), Error);
  const bad2 = KNOWN_PUZZLE.slice();
  bad2[5] = -1;
  assert.throws(() => parseGrid(bad2), Error);
  const bad3 = KNOWN_PUZZLE.slice();
  bad3[5] = 1.5;
  assert.throws(() => parseGrid(bad3), Error);
  assert.throws(() => parseGrid(null), Error);
  assert.throws(() => parseGrid(123), Error);
  assert.throws(() => parseGrid({ length: 81 }), Error);
  assert.deepEqual(parseGrid(KNOWN_PUZZLE.map(() => '0')), EMPTY_GRID, '81 个 "0" 字符组成空盘');
});

test('sudoku：isValidSolved 判定完整合法解', () => {
  assert.equal(isValidSolved(KNOWN_SOLUTION), true);
  assert.equal(isValidSolved(EMPTY_GRID), false);
  assert.equal(isValidSolved(KNOWN_PUZZLE), false);
  const dupRow = KNOWN_SOLUTION.slice();
  dupRow[1] = dupRow[0];
  assert.equal(isValidSolved(dupRow), false);
  const dupCol = KNOWN_SOLUTION.slice();
  dupCol[9] = dupCol[0];
  assert.equal(isValidSolved(dupCol), false);
  const dupBox = KNOWN_SOLUTION.slice();
  dupBox[10] = dupBox[0];
  assert.equal(isValidSolved(dupBox), false);
  const hasZero = KNOWN_SOLUTION.slice();
  hasZero[3] = 0;
  assert.equal(isValidSolved(hasZero), false);
  const outOfRange = KNOWN_SOLUTION.slice();
  outOfRange[3] = 10;
  assert.equal(isValidSolved(outOfRange), false);
  assert.equal(isValidSolved(KNOWN_SOLUTION.slice(0, 80)), false);
  assert.equal(isValidSolved(KNOWN_SOLUTION_STR), false);
  assert.equal(isValidSolved(null), false);
});

test('sudoku：getConflicts 找出行/列/宫重复格', () => {
  const clean = KNOWN_PUZZLE.slice();
  assert.equal(getConflicts(clean).size, 0);
  assert.equal(getConflicts(EMPTY_GRID).size, 0);
  assert.equal(getConflicts(KNOWN_SOLUTION).size, 0);

  const rowDup = KNOWN_PUZZLE.slice();
  rowDup[2] = 5; // 与 row0 col0 的 5 冲突
  let c = getConflicts(rowDup);
  assert.ok(c.has(0) && c.has(2));
  assert.equal(c.size, 2);

  const colDup = KNOWN_PUZZLE.slice();
  colDup[9] = 5; // (1,0)=6 改成 5，与 (0,0) 的 5 冲突（同列同宫）
  c = getConflicts(colDup);
  assert.ok(c.has(0) && c.has(9));

  const boxDup = KNOWN_PUZZLE.slice();
  boxDup[10] = 5; // (1,1)=0 改成 5，与 (0,0) 的 5 同宫冲突
  c = getConflicts(boxDup);
  assert.ok(c.has(0) && c.has(10));

  const triple = KNOWN_PUZZLE.slice();
  triple[2] = 5;
  triple[3] = 5; // 与 index0 同一行
  c = getConflicts(triple);
  for (const i of [0, 2, 3]) assert.ok(c.has(i), `三连同值都应标冲突：${i}`);
});

test('sudoku：solveGrid 解已知题与空盘，无解/冲突返回 null，且不修改入参', () => {
  const before = KNOWN_PUZZLE.slice();
  assert.deepEqual(solveGrid(KNOWN_PUZZLE), KNOWN_SOLUTION);
  assert.deepEqual(KNOWN_PUZZLE, before, '不应修改入参');
  assert.deepEqual(solveGrid(KNOWN_PUZZLE_STR), KNOWN_SOLUTION);

  const emptySolution = solveGrid(EMPTY_GRID);
  assert.ok(emptySolution);
  assert.equal(emptySolution.length, 81);
  assert.equal(isValidSolved(emptySolution), true);
  assert.deepEqual(EMPTY_GRID, new Array(81).fill(0));

  const conflict = KNOWN_PUZZLE.slice();
  conflict[2] = 5; // 行内重复
  assert.equal(solveGrid(conflict), null);

  const impossible = KNOWN_SOLUTION.slice();
  impossible[0] = impossible[1]; // 破坏完整解
  assert.equal(solveGrid(impossible), null);

  assert.equal(solveGrid(KNOWN_PUZZLE.slice(0, 80)), null);
  assert.equal(solveGrid('not-a-grid'), null);
});

test('sudoku：countSolutions 唯一解、多解与上限，空盘 limit=2 性能', () => {
  const before = KNOWN_PUZZLE.slice();
  assert.equal(countSolutions(KNOWN_PUZZLE), 1);
  assert.equal(countSolutions(KNOWN_PUZZLE, 1), 1);
  assert.equal(countSolutions(KNOWN_PUZZLE_STR, 2), 1);
  assert.deepEqual(KNOWN_PUZZLE, before, '不应修改入参');

  assert.equal(countSolutions(EMPTY_GRID, 2), 2);
  assert.equal(countSolutions(EMPTY_GRID, 3), 3);
  assert.equal(countSolutions(EMPTY_GRID, 5), 5);
  assert.equal(countSolutions(EMPTY_GRID, 1), 1);

  // 唯一解题去掉若干给定格后多解
  const loosened = KNOWN_PUZZLE.slice();
  for (let i = 0; i < 9; i++) loosened[i] = 0; // 清空第一行
  assert.equal(countSolutions(loosened, 2), 2);
  assert.equal(countSolutions(loosened, 1), 1);

  // 单个给定数字 → 至少 2 解
  const oneClue = new Array(81).fill(0);
  oneClue[0] = 5;
  assert.equal(countSolutions(oneClue, 2), 2);

  // 冲突 / 非法
  const conflict = KNOWN_PUZZLE.slice();
  conflict[2] = 5;
  assert.equal(countSolutions(conflict, 2), 0);
  assert.equal(countSolutions(KNOWN_PUZZLE.slice(0, 80), 2), 0);
  assert.equal(countSolutions(null, 2), 0);
  assert.equal(countSolutions(EMPTY_GRID, 0), 0);

  // 空盘 limit=2 必须很快（宽松上限，避免 CI 抖动）
  const t0 = performance.now();
  const n = countSolutions(EMPTY_GRID, 2);
  const elapsed = performance.now() - t0;
  assert.equal(n, 2);
  assert.ok(elapsed < 1000, `空盘 countSolutions(limit=2) 耗时 ${elapsed.toFixed(1)}ms，应远小于 1s`);
});

/* ==========================================================================
 * generator
 * ========================================================================== */

test('generator：generateSolved 确定性、合法且不同 seed 不同', () => {
  const a = generateSolved(42);
  const b = generateSolved(42);
  assert.deepEqual(a, b);
  assert.equal(isValidSolved(a), true);
  assert.equal(isValidSolved(generateSolved(0)), true);
  assert.equal(isValidSolved(generateSolved(0xffffffff)), true);
  assert.equal(isValidSolved(generateSolved('seed-string')), true);
  const c = generateSolved(43);
  assert.equal(isValidSolved(c), true);
  assert.notDeepEqual(a, c);
  assert.deepEqual(generateSolved(42), a, '调用 generatePuzzle 后仍可复现');
});

test('generator：ratePuzzle 返回结构化评估，非法输入不抛错', () => {
  const rating = ratePuzzle(KNOWN_PUZZLE);
  assert.equal(rating.solved, true);
  assert.equal(rating.contradiction, false);
  assert.equal(typeof rating.level, 'string');
  assert.equal(typeof rating.score, 'number');
  assert.equal(typeof rating.maxTier, 'number');
  assert.ok(rating.steps && typeof rating.steps.nakedSingle === 'number');
  for (const key of ['nakedSingle', 'hiddenSingle', 'lockedCandidate', 'nakedPair', 'hiddenPair', 'nakedTriple']) {
    assert.equal(typeof rating.steps[key], 'number');
    assert.ok(rating.steps[key] >= 0);
  }
  assert.equal(
    rating.steps.nakedSingle +
      rating.steps.hiddenSingle +
      rating.steps.lockedCandidate +
      rating.steps.nakedPair +
      rating.steps.hiddenPair +
      rating.steps.nakedTriple,
    rating.totalSteps,
  );
  const solvedRating = ratePuzzle(KNOWN_SOLUTION);
  assert.equal(solvedRating.solved, true);
  assert.equal(solvedRating.totalSteps, 0);
  assert.equal(solvedRating.maxTier, 0);
  const bad = ratePuzzle('bad');
  assert.equal(bad.solved, false);
  assert.equal(bad.contradiction, true);
  assert.equal(bad.level, 'invalid');
  const conflict = KNOWN_PUZZLE.slice();
  conflict[2] = 5;
  const conflictRating = ratePuzzle(conflict);
  assert.equal(conflictRating.solved, false);
  assert.equal(conflictRating.contradiction, true);
});

test('generator：四档难度生成多题，唯一解、合法、线索在范围内且总体递减', () => {
  const seedsByDifficulty = {
    easy: [1, 42],
    medium: [42, 20261230],
    hard: [42, 20261230],
    expert: [42, 20261230],
  };
  const generated = {};
  const clueSums = {};
  let totalMs = 0;
  let maxMs = 0;

  for (const diff of DIFFICULTIES) {
    generated[diff.id] = [];
    clueSums[diff.id] = 0;
    for (const seed of seedsByDifficulty[diff.id]) {
      const t0 = performance.now();
      const p = generatePuzzle({ difficulty: diff.id, seed });
      const dt = performance.now() - t0;
      totalMs += dt;
      maxMs = Math.max(maxMs, dt);
      generated[diff.id].push(p);

      // 性能：单次生成宽松上限，防止 CI 抖动误报
      assert.ok(dt < 5000, `${diff.id} seed=${seed} 生成耗时 ${dt.toFixed(1)}ms 过长`);

      // 形状
      assert.equal(typeof p.id, 'string');
      assert.ok(p.id.includes(diff.id));
      assert.equal(p.difficulty, diff.id);
      assert.equal(p.seed, seed);
      assert.equal(p.symmetry, 'rotational-180');
      assert.ok(p.puzzle instanceof Array);
      assert.ok(p.solution instanceof Array);
      assert.equal(p.puzzle.length, 81);
      assert.equal(p.solution.length, 81);

      // 合法完整解
      assert.equal(isValidSolved(p.solution), true, `${diff.id}/${seed} solution 应合法`);

      // puzzle 是 solution 子集，线索数正确
      let clues = 0;
      for (let i = 0; i < 81; i++) {
        const v = p.puzzle[i];
        assert.ok(Number.isInteger(v) && v >= 0 && v <= 9);
        if (v !== 0) {
          assert.equal(v, p.solution[i], `${diff.id}/${seed} 第 ${i} 格给定值应等于解`);
          clues++;
        }
      }
      assert.equal(p.clues, clues);
      assert.ok(clues >= diff.clueRange[0] && clues <= diff.clueRange[1], `${diff.id}/${seed} 线索数 ${clues} 应在 ${diff.clueRange} 内`);

      // 唯一解
      assert.equal(countSolutions(p.puzzle, 2), 1, `${diff.id}/${seed} 应唯一解`);

      // 180° 旋转对称
      for (let i = 0; i < 81; i++) {
        assert.equal(p.puzzle[i] === 0, p.puzzle[80 - i] === 0, `${diff.id}/${seed} 挖空应中心对称（第 ${i} 格）`);
      }

      // 评级对象与进阶技巧门槛
      assert.ok(p.rating && typeof p.rating === 'object');
      assert.equal(typeof p.rating.solved, 'boolean');
      assert.equal(typeof p.rating.maxTier, 'number');
      assert.equal(typeof p.rating.score, 'number');
      assert.equal(typeof p.rating.level, 'string');
      if (diff.id === 'easy') {
        assert.equal(p.rating.solved, true);
        assert.ok(p.rating.maxTier <= 2, `easy/${seed} 应只需单数技巧`);
      } else if (diff.id === 'medium') {
        assert.equal(p.rating.solved, true);
        assert.ok(p.rating.maxTier <= 3, `medium/${seed} 不应依赖数对`);
      } else if (diff.id === 'hard') {
        assert.ok(p.rating.maxTier >= 3, `hard/${seed} 应至少用到区块级推理`);

        assert.ok(p.rating.advancedSteps >= 1);
      } else {
        assert.ok(p.rating.maxTier >= 4, `expert/${seed} 应至少用到数对级推理`);
        assert.ok(p.rating.pairSteps >= 1 || p.rating.steps.hiddenPair >= 1 || p.rating.steps.nakedTriple >= 1);
      }

      clueSums[diff.id] += clues;
    }
  }

  // 四档平均线索数总体递减
  const avg = (id) => clueSums[id] / generated[id].length;
  assert.ok(avg('easy') > avg('medium'), `easy 平均 ${avg('easy')} 应大于 medium ${avg('medium')}`);
  assert.ok(avg('medium') > avg('hard'), `medium 平均 ${avg('medium')} 应大于 hard ${avg('hard')}`);
  assert.ok(avg('hard') > avg('expert'), `hard 平均 ${avg('hard')} 应大于 expert ${avg('expert')}`);

  // 不同 seed 不同题
  for (const diff of DIFFICULTIES) {
    const [a, b] = generated[diff.id];
    assert.notDeepEqual(a.puzzle, b.puzzle, `${diff.id} 不同 seed 应产生不同题`);
    assert.notEqual(a.id, b.id);
  }
  // 不同难度同 seed 不同题
  const sameSeed = DIFFICULTIES.map((d) => generatePuzzle({ difficulty: d.id, seed: 42 }));
  for (let i = 0; i < sameSeed.length; i++) {
    for (let j = i + 1; j < sameSeed.length; j++) {
      assert.notDeepEqual(sameSeed[i].puzzle, sameSeed[j].puzzle, `${sameSeed[i].difficulty} 与 ${sameSeed[j].difficulty} 同 seed 不应相同`);
    }
  }

  // 宽松总体耗时告警
  assert.ok(maxMs < 5000, `单次最长生成 ${maxMs.toFixed(1)}ms 过长`);
  assert.ok(totalMs < 20000, `全部样本生成总耗时 ${totalMs.toFixed(1)}ms 过长`);
});

test('generator：同 difficulty + seed 确定性复现，未知难度回退 easy，未传 seed 自动生成', () => {
  // 确定性（选取不同档位复验）
  for (const diff of ['easy', 'medium', 'hard', 'expert']) {
    const seed = diff === 'expert' ? 20261230 : 42;
    const a = generatePuzzle({ difficulty: diff, seed });
    const b = generatePuzzle({ difficulty: diff, seed });
    assert.deepEqual(a, b, `${diff}/${seed} 应确定性生成同一题`);
    assert.deepEqual(serializeable(a), serializeable(b));
  }

  // 未知难度回退 easy
  const fallback = generatePuzzle({ difficulty: 'nightmare', seed: 42 });
  const easy = generatePuzzle({ difficulty: 'easy', seed: 42 });
  assert.equal(fallback.difficulty, 'easy');
  assert.equal(fallback.id, easy.id);
  assert.deepEqual(fallback.puzzle, easy.puzzle);
  assert.deepEqual(fallback.solution, easy.solution);
  assert.equal(countSolutions(fallback.puzzle, 2), 1);

  // 默认参数（不传 difficulty，不传 seed）
  const autoA = generatePuzzle();
  assert.equal(autoA.difficulty, 'easy');
  assert.ok(Number.isInteger(autoA.seed) && autoA.seed >= 0 && autoA.seed <= 0xffffffff);
  assert.equal(autoA.id, `easy-${autoA.seed}`);
  assert.equal(isValidSolved(autoA.solution), true);
  assert.equal(countSolutions(autoA.puzzle, 2), 1);
  assert.ok(autoA.clues >= 38 && autoA.clues <= 42);
  assert.equal(autoA.symmetry, 'rotational-180');

  const autoB = generatePuzzle({ difficulty: 'easy' });
  assert.ok(Number.isInteger(autoB.seed) && autoB.seed >= 0 && autoB.seed <= 0xffffffff);

  // 字符串种子也能确定性复现
  const s1 = generatePuzzle({ difficulty: 'easy', seed: 'abc' });
  const s2 = generatePuzzle({ difficulty: 'easy', seed: 'abc' });
  assert.deepEqual(s1, s2);
  assert.ok(Number.isInteger(s1.seed) && s1.seed >= 0 && s1.seed <= 0xffffffff);
});

function serializeable(value) {
  return JSON.parse(JSON.stringify(value));
}

/* ==========================================================================
 * hints
 * ========================================================================== */

test('hints：已完成盘面返回 null', () => {
  assert.equal(findHint(KNOWN_SOLUTION.slice(), KNOWN_SOLUTION.slice()), null);
  const g = KNOWN_SOLUTION.slice();
  assert.equal(findHint(g, KNOWN_SOLUTION.slice()), null);
  // 不修改入参
  assert.deepEqual(g, KNOWN_SOLUTION);
});

test('hints：优先定位错误格并给出修正值与位置说明', () => {
  const board = KNOWN_PUZZLE.slice();
  const idx = 2; // 第 1 行第 3 列空格，解为 4
  assert.equal(board[idx], 0);
  assert.equal(KNOWN_SOLUTION[idx], 4);
  board[idx] = 9;
  const snapshot = board.slice();
  const hint = findHint(board, KNOWN_SOLUTION.slice());
  assert.ok(hint);
  assert.equal(hint.technique, 'fix-error');
  assert.equal(hint.title, '先修正这一格');
  assert.equal(hint.index, idx);
  assert.equal(hint.value, 4);
  assert.ok(hint.highlights.includes(idx));
  assert.ok(hint.explanation.includes('第 1 行第 3 列'));
  assert.ok(hint.explanation.includes('4'));
  assert.ok(hint.explanation.length > 0);
  assert.deepEqual(board, snapshot, '不应修改入参');
  // 覆盖错误值后再次求提示，不再报同一错误格
  board[idx] = hint.value;
  const next = findHint(board, KNOWN_SOLUTION.slice());
  assert.ok(next);
  assert.notEqual(next.technique, 'fix-error');
});

test('hints：裸单（唯一候选）给出正确值与 1-based 位置说明', () => {
  const board = KNOWN_SOLUTION.slice();
  const idx = 40; // 第 5 行第 5 列，解为 5
  assert.equal(KNOWN_SOLUTION[idx], 5);
  board[idx] = 0;
  const snapshot = board.slice();
  const hint = findHint(board, KNOWN_SOLUTION.slice());
  assert.ok(hint);
  assert.equal(hint.technique, 'naked-single');
  assert.equal(hint.index, idx);
  assert.equal(hint.value, 5);
  assert.equal(hint.value, KNOWN_SOLUTION[hint.index]);
  assert.ok(typeof hint.title === 'string' && hint.title.length > 0);
  assert.ok(hint.explanation.includes('第 5 行第 5 列'));
  assert.ok(hint.explanation.includes('5'));
  assert.ok(hint.highlights.includes(idx));
  for (const peer of peersOf(idx)) assert.ok(hint.highlights.includes(peer));
  assert.deepEqual(board, snapshot, '不应修改入参');
});

test('hints：隐性唯一（某数在行/列/宫只有唯一位置）', () => {
  // 用确定性生成的「大师」题模拟逐步提示：单数技巧耗尽后会出现隐性唯一
  const data = generatePuzzle({ difficulty: 'expert', seed: 42 });
  const board = data.puzzle.slice();
  let found = null;
  for (let guard = 0; guard < 100; guard++) {
    const hint = findHint(board, data.solution.slice());
    if (!hint) break;
    if (hint.technique === 'hidden-single') {
      found = { boardBefore: board.slice(), hint };
      break;
    }
    board[hint.index] = hint.value;
  }
  assert.ok(found, '逐步提示中应出现隐性唯一');
  const { boardBefore, hint } = found;
  assert.equal(boardBefore[hint.index], 0);
  assert.equal(hint.value, data.solution[hint.index]);
  assert.ok(typeof hint.title === 'string' && hint.title.length > 0);
  assert.ok(hint.explanation.length > 0);
  assert.ok(hint.explanation.includes(String(hint.value)));
  assert.ok(hint.explanation.includes('行') && hint.explanation.includes('列'));
  assert.ok(hint.highlights.includes(hint.index));
  assert.ok(hint.highlights.length >= 9, '应高亮整个相关单元');
  for (const i of hint.highlights) {
    assert.equal(
      i === hint.index || rowOf(i) === rowOf(hint.index) || colOf(i) === colOf(hint.index) || boxOf(i) === boxOf(hint.index),
      true,
    );
  }
  // 该盘面上确实没有任何空格只剩唯一候选（不是裸单）
  for (let i = 0; i < 81; i++) {
    if (boardBefore[i] !== 0) continue;
    const used = new Set();
    for (const p of peersOf(i)) if (boardBefore[p] !== 0) used.add(boardBefore[p]);
    let left = 0;
    for (let d = 1; d <= 9; d++) if (!used.has(d)) left++;
    assert.ok(left > 1, `隐性唯一步骤不应存在裸单（第 ${i} 格候选数为 ${left}）`);
  }
  // findHint 不修改入参
  const snapshot = boardBefore.slice();
  findHint(boardBefore, data.solution.slice());
  assert.deepEqual(boardBefore, snapshot);
});

test('hints：无单数技巧时回退 reveal，重复应用可一路解完', () => {
  // 大师题需要数对级推理，单数用尽后 findHint 会回退到直接揭示
  const data = generatePuzzle({ difficulty: 'expert', seed: 42 });
  const board = data.puzzle.slice();
  let reveal = null;
  for (let guard = 0; guard < 100; guard++) {
    const hint = findHint(board, data.solution.slice());
    if (!hint) break;
    if (hint.technique === 'reveal' && !reveal) reveal = { boardBefore: board.slice(), hint };
    assert.ok(['naked-single', 'hidden-single', 'reveal'].includes(hint.technique));
    assert.equal(hint.value, data.solution[hint.index]);
    board[hint.index] = hint.value;
  }
  assert.ok(reveal, '应能遇到需要直接揭示的盘面');
  assert.equal(reveal.boardBefore[reveal.hint.index], 0);
  assert.ok(reveal.hint.explanation.includes('直接揭示'));
  assert.ok(reveal.hint.explanation.includes('行') && reveal.hint.explanation.includes('列'));
  assert.ok(reveal.hint.highlights.includes(reveal.hint.index));
  assert.ok(typeof reveal.hint.title === 'string' && reveal.hint.title.length > 0);
  assert.deepEqual(board, data.solution, '一路应用提示应能解完整题');

  // 已知题连续提示同样能解完
  let knownBoard = KNOWN_PUZZLE.slice();
  let steps = 0;
  while (steps < 100) {
    const h = findHint(knownBoard, KNOWN_SOLUTION.slice());
    if (!h) break;
    assert.ok(h.index >= 0 && h.index < 81);
    assert.equal(knownBoard[h.index] === 0 || knownBoard[h.index] !== KNOWN_SOLUTION[h.index], true);
    assert.equal(h.value, KNOWN_SOLUTION[h.index]);
    knownBoard[h.index] = h.value;
    steps++;
  }
  assert.deepEqual(knownBoard, KNOWN_SOLUTION);
  assert.ok(steps >= 50 && steps < 100);
});

/* ==========================================================================
 * game：创建与校验
 * ========================================================================== */

test('game：createGame 初始状态与选项', () => {
  const data = makeKnownData();
  const state = createGame(data, { mode: 'classic', date: null });
  assert.deepEqual(state.puzzle, KNOWN_PUZZLE);
  assert.deepEqual(state.solution, KNOWN_SOLUTION);
  assert.deepEqual(state.board, KNOWN_PUZZLE);
  assert.notEqual(state.board, state.puzzle, 'board 应是副本');
  assert.equal(state.notes.length, 81);
  assert.ok(state.notes.every((n) => n === 0));
  assert.equal(state.difficulty, 'easy');
  assert.equal(state.mode, 'classic');
  assert.equal(state.date, null);
  assert.equal(state.puzzleId, 'known-test');
  assert.equal(state.seed, 123);
  assert.equal(state.clues, 30);
  assert.equal(state.selected, null);
  assert.equal(state.notesMode, false);
  assert.equal(state.mistakes, 0);
  assert.equal(state.hintsUsed, 0);
  assert.equal(state.elapsedMs, 0);
  assert.equal(state.paused, false);
  assert.equal(state.status, 'playing');
  assert.ok(typeof state.startedAt === 'number' && state.startedAt > 0);
  assert.equal(state.completedAt, null);
  assert.deepEqual(state.history, []);
  assert.deepEqual(state.future, []);
  assert.equal(state.lastAction, null);

  const daily = createGame(makeKnownData({ difficulty: 'medium' }), {
    mode: 'daily',
    date: '2026-12-30',
    elapsedMs: 1234.9,
    paused: true,
  });
  assert.equal(daily.difficulty, 'medium');
  assert.equal(daily.mode, 'daily');
  assert.equal(daily.date, '2026-12-30');
  assert.equal(daily.elapsedMs, 1234);
  assert.equal(daily.paused, true);

  // 无 id / seed / clues 的题目数据也能创建
  const minimal = createGame({ puzzle: KNOWN_PUZZLE.slice(), solution: KNOWN_SOLUTION.slice(), difficulty: 'hard' });
  assert.equal(minimal.puzzleId, null);
  assert.equal(minimal.seed, null);
  assert.equal(minimal.clues, 30);
  assert.equal(minimal.mode, 'classic');
  assert.equal(minimal.date, null);
  assert.equal(minimal.paused, false);

  // 题目本身就是完成态 → 初始即 won，paused 强制 false
  const solved = createGame(
    { puzzle: KNOWN_SOLUTION.slice(), solution: KNOWN_SOLUTION.slice(), difficulty: 'easy' },
    { paused: true },
  );
  assert.equal(solved.status, 'won');
  assert.equal(solved.paused, false);
  assert.ok(typeof solved.completedAt === 'number');

  // 未知难度回退 easy
  const unknown = createGame(makeKnownData({ difficulty: 'weird' }));
  assert.equal(unknown.difficulty, 'easy');

  // 不修改入参
  const puzzleCopy = KNOWN_PUZZLE.slice();
  const solutionCopy = KNOWN_SOLUTION.slice();
  const dataForCopy = { puzzle: puzzleCopy, solution: solutionCopy, difficulty: 'easy' };
  const s = createGame(dataForCopy);
  s.board[2] = 9;
  s.notes[2] = 1;
  assert.equal(puzzleCopy[2], 0);
  assert.equal(solutionCopy[2], 4);
});

test('game：createGame 校验 solution / puzzle 合法性', () => {
  assert.throws(() => createGame(null), Error);
  assert.throws(() => createGame(undefined), Error);
  assert.throws(() => createGame({}), Error);
  assert.throws(() => createGame({ puzzle: KNOWN_PUZZLE.slice(), solution: KNOWN_PUZZLE.slice(), difficulty: 'easy' }), Error, 'solution 不完整应拒绝');
  const dupSolution = KNOWN_SOLUTION.slice();
  dupSolution[1] = dupSolution[0];
  assert.throws(() => createGame({ puzzle: KNOWN_PUZZLE.slice(), solution: dupSolution, difficulty: 'easy' }), Error);
  const mismatchPuzzle = KNOWN_PUZZLE.slice();
  mismatchPuzzle[0] = 6; // given 5 vs solution 5
  assert.throws(() => createGame({ puzzle: mismatchPuzzle, solution: KNOWN_SOLUTION.slice(), difficulty: 'easy' }), Error);
  const badPuzzle = KNOWN_PUZZLE.slice();
  badPuzzle[2] = 4; // 空格填 4 与解一致但该格为给定 → 其实合法；改为不一致的值
  badPuzzle[2] = 7;
  assert.throws(() => createGame({ puzzle: badPuzzle, solution: KNOWN_SOLUTION.slice(), difficulty: 'easy' }), Error);
  assert.throws(() => createGame({ puzzle: KNOWN_PUZZLE.slice(0, 80), solution: KNOWN_SOLUTION.slice(), difficulty: 'easy' }), Error);
  assert.throws(() => createGame({ puzzle: KNOWN_PUZZLE.slice(), solution: KNOWN_SOLUTION.slice(0, 80), difficulty: 'easy' }), Error);
});

/* ==========================================================================
 * game：选中、移动、模式、暂停
 * ========================================================================== */

test('game：selectCell / moveSelection 与不可变性', () => {
  const base = freshGame();
  const before = clone(base);
  const sel = selectCell(base, 10);
  assert.equal(sel.selected, 10);
  assert.notEqual(sel, base);
  assert.deepEqual(base, before, 'selectCell 不修改入参');

  assert.equal(selectCell(base, -1), base);
  assert.equal(selectCell(base, 81), base);
  assert.equal(selectCell(base, 1.5), base);
  assert.equal(selectCell(base, '10'), base);
  assert.equal(selectCell(base, NaN), base);

  // 无选中时选最近的空格（已知题首个空格索引 2）
  const moved = moveSelection(base, 1, 1);
  assert.equal(moved.selected, 2);
  assert.notEqual(moved, base);

  // 移动与越界夹取（不环绕）
  let s = selectCell(base, 0);
  s = moveSelection(s, -1, -1);
  assert.equal(s.selected, 0);
  s = moveSelection(s, 0, 1);
  assert.equal(s.selected, 1);
  s = moveSelection(s, 1, 0);
  assert.equal(s.selected, 10);
  s = moveSelection(s, 0, -5);
  assert.equal(s.selected, 9);
  s = selectCell(base, 8);
  s = moveSelection(s, 0, 1);
  assert.equal(s.selected, 8, '最右列向右应夹取而非换行');
  s = selectCell(base, 0);
  s = moveSelection(s, -1, 0);
  assert.equal(s.selected, 0, '最上行向上应夹取，不环绕');
  s = selectCell(base, 72);
  s = moveSelection(s, -1, 0);
  assert.equal(s.selected, 63);
  s = selectCell(base, 9);
  s = moveSelection(s, 0, -1);
  assert.equal(s.selected, 9, '最左列向左应夹取，不环绕');
  s = selectCell(base, 9); // 第 2 行第 1 列（0-based row=1, col=0）
  s = moveSelection(s, -1, 0);
  assert.equal(s.selected, 0, '从第 2 行向上应到第 1 行同列 0');
  s = selectCell(base, 80);
  s = moveSelection(s, 3, 3);
  assert.equal(s.selected, 80);
  s = moveSelection(s, -1, -1);
  assert.equal(s.selected, 70);
  assert.equal(selectCell(base, 0).selected, 0, '原状态不变');

  // paused / won 时忽略
  const paused = setPaused(base, true);
  assert.equal(selectCell(paused, 10), paused);
  assert.equal(moveSelection(paused, 1, 0), paused);
});

test('game：toggleNotesMode 与 setPaused 不入撤销栈；won 不可暂停', () => {
  const base = freshGame();
  const before = clone(base);
  const on = toggleNotesMode(base);
  assert.equal(on.notesMode, true);
  assert.equal(base.notesMode, false);
  assert.deepEqual(on.history, []);
  assert.deepEqual(on.future, []);
  assert.deepEqual(base, before);
  const off = toggleNotesMode(on);
  assert.equal(off.notesMode, false);

  const paused = setPaused(base, true);
  assert.equal(paused.paused, true);
  assert.deepEqual(paused.history, []);
  assert.notEqual(paused, base);
  const resumed = setPaused(paused, false);
  assert.equal(resumed.paused, false);

  const wonState = solveWithInput(base).state;
  assert.equal(wonState.status, 'won');
  const attemptPause = setPaused(wonState, true);
  assert.equal(attemptPause.paused, false);
  assert.equal(attemptPause.status, 'won');
  assert.equal(selectCell(wonState, 10), wonState);
  assert.equal(moveSelection(wonState, 1, 0), wonState);
});

/* ==========================================================================
 * game：inputDigit
 * ========================================================================== */

test('game：inputDigit 无效输入返回 ignored 且 state 不变', () => {
  const base = freshGame();
  const before = clone(base);

  // 无选中
  let r = inputDigit(base, 4);
  assert.equal(r.state, base);
  assert.equal(r.event.type, 'ignored');
  for (const k of ['mistake', 'completed', 'fullWrong']) assert.equal(typeof r.event[k], 'boolean');
  assert.equal(r.event.mistake, false);
  assert.equal(r.event.completed, false);
  assert.equal(r.event.fullWrong, false);

  // 给定格
  const onGiven = selectCell(base, 0);
  r = inputDigit(onGiven, 5);
  assert.equal(r.state, onGiven);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.event.index, 0);
  assert.equal(r.event.digit, 5);
  assert.equal(r.event.mistake, false);

  // 非法数字
  const onEmpty = selectCell(base, 2);
  for (const bad of [0, 10, -1, 1.5, '4', null, undefined, NaN]) {
    r = inputDigit(onEmpty, bad);
    assert.equal(r.event.type, 'ignored', `非法数字 ${String(bad)} 应忽略`);
    assert.equal(r.state, onEmpty);
    assert.equal(r.event.mistake, false);
    assert.equal(r.event.completed, false);
    assert.equal(r.event.fullWrong, false);
  }

  // 盘面与输入相同 → ignored
  const placed = inputDigit(onEmpty, 4);
  assert.equal(placed.event.type, 'placed');
  const again = inputDigit(placed.state, 4);
  assert.equal(again.event.type, 'ignored');
  assert.equal(again.state, placed.state);

  // 暂停 / 完成时忽略
  const paused = setPaused(onEmpty, true);
  r = inputDigit(paused, 4);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.state, paused);
  const won = solveWithInput(base).state;
  r = inputDigit(selectCell(won, 2), 4);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.state, selectCell(won, 2));

  assert.deepEqual(base, before, '所有 ignored 都应保持原状态不变');
});

test('game：笔记模式切换笔记位、不推进失误、入撤销栈、已填格拒绝笔记', () => {
  let state = freshGame();
  state = selectCell(state, 2);
  state = toggleNotesMode(state);

  let r = inputDigit(state, 4);
  assert.equal(r.event.type, 'note');
  assert.equal(r.event.index, 2);
  assert.equal(r.event.digit, 4);
  assert.equal(r.event.mistake, false);
  assert.equal(r.event.completed, false);
  assert.equal(r.event.fullWrong, false);
  assert.equal(r.event.noteOn, true);
  state = r.state;
  assert.equal(state.notes[2], digitBit(4));
  assert.equal(state.board[2], 0);
  assert.equal(state.mistakes, 0);
  assert.equal(state.status, 'playing');
  assert.equal(state.history.length, 1);
  assert.equal(state.future.length, 0);
  assert.deepEqual(state.lastAction, { type: 'note', index: 2, digit: 4 });

  r = inputDigit(state, 7);
  assert.equal(r.event.type, 'note');
  state = r.state;
  assert.equal(state.notes[2], digitBit(4) | digitBit(7));
  assert.equal(state.history.length, 2);

  // 再点一次取消该数字笔记
  r = inputDigit(state, 4);
  assert.equal(r.event.type, 'note');
  assert.equal(r.event.noteOn, false);
  state = r.state;
  assert.equal(state.notes[2], digitBit(7));

  // 撤销/重做笔记
  const undone = undo(state);
  assert.equal(undone.notes[2], digitBit(4) | digitBit(7));
  const redone = redo(undone);
  assert.equal(redone.notes[2], digitBit(7));

  // 已填数字的格不接受笔记
  let placed = inputDigit(selectCell(freshGame(), 3), KNOWN_SOLUTION[3]);
  assert.equal(placed.event.type, 'placed');
  let filledState = toggleNotesMode(placed.state);
  filledState = selectCell(filledState, 3);
  r = inputDigit(filledState, 5);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.state, filledState);
  assert.equal(r.state.notes[3], 0);
});

test('game：普通落子正确时清空本格笔记并清理 peer 笔记（可关闭）', () => {
  // 在 peer 格（同行的空格 3）记下数字 4 的笔记
  let state = freshGame();
  state = toggleNotesMode(selectCell(state, 3));
  state = inputDigit(state, 4).state; // notes[3] 含 4
  state = inputDigit(state, 7).state; // notes[3] 含 4 和 7
  assert.equal(state.notes[3], digitBit(4) | digitBit(7));
  state = toggleNotesMode(state); // 关闭笔记
  state = selectCell(state, 2);

  // 本格也先记一个候选
  let withOwnNote = toggleNotesMode(state);
  withOwnNote = inputDigit(withOwnNote, 8).state;
  withOwnNote = toggleNotesMode(withOwnNote);
  assert.equal(withOwnNote.notes[2], digitBit(8));

  let r = inputDigit(withOwnNote, 4); // 正确（solution[2] === 4）
  assert.equal(r.event.type, 'placed');
  const next = r.state;
  assert.equal(next.board[2], 4);
  assert.equal(next.notes[2], 0, '目标格笔记应清空');
  assert.equal(next.notes[3], digitBit(7), 'peer 中数字 4 的笔记应被清除');
  assert.equal(next.mistakes, 0);
  assert.equal(next.history.length, withOwnNote.history.length + 1);
  assert.equal(next.future.length, 0);
  assert.deepEqual(next.lastAction, { type: 'placed', index: 2, digit: 4 });
  assert.equal(withOwnNote.board[2], 0, '不修改入参');

  // 关闭 autoCleanNotes：peer 笔记保留，但本格笔记仍清空
  let keep = freshGame();
  keep = toggleNotesMode(selectCell(keep, 3));
  keep = inputDigit(keep, 4).state;
  keep = toggleNotesMode(keep);
  keep = selectCell(keep, 2);
  r = inputDigit(keep, 4, { autoCleanNotes: false });
  assert.equal(r.event.type, 'placed');
  assert.equal(r.state.board[2], 4);
  assert.equal(r.state.notes[3], digitBit(4), '关闭自动清理后 peer 笔记应保留');

  // 填错时不清理 peer 笔记
  let wrongState = freshGame();
  wrongState = toggleNotesMode(selectCell(wrongState, 3));
  wrongState = inputDigit(wrongState, 4).state;
  wrongState = toggleNotesMode(wrongState);
  wrongState = selectCell(wrongState, 2);
  r = inputDigit(wrongState, 9);
  assert.equal(r.event.type, 'wrong');
  assert.equal(r.state.notes[3], digitBit(4), '错误落子不应清理 peer 笔记');
});

test('game：错误判定的失误计数与 autoCheck 开关', () => {
  // autoCheck 默认 true
  let state = selectCell(freshGame(), 2);
  let r = inputDigit(state, 9);
  assert.equal(r.event.type, 'wrong');
  assert.equal(r.event.mistake, true);
  assert.equal(r.event.correct, false);
  assert.equal(r.event.completed, false);
  assert.equal(r.event.fullWrong, false);
  assert.equal(r.state.mistakes, 1);
  assert.equal(r.state.board[2], 9);
  assert.equal(r.state.status, 'playing');
  assert.deepEqual(r.state.lastAction, { type: 'wrong', index: 2, digit: 9 });

  // 再填另一个错值，失误累加
  r = inputDigit(r.state, 5);
  assert.equal(r.event.type, 'wrong');
  assert.equal(r.state.mistakes, 2);
  assert.equal(r.state.board[2], 5);

  // autoCheck false：不计失误，type 保留 placed，correct=false
  let off = selectCell(freshGame(), 2);
  r = inputDigit(off, 9, { autoCheck: false });
  assert.equal(r.event.type, 'placed');
  assert.equal(r.event.mistake, false);
  assert.equal(r.event.correct, false);
  assert.equal(r.event.completed, false);
  assert.equal(r.event.fullWrong, false);
  assert.equal(r.state.mistakes, 0);
  assert.equal(r.state.board[2], 9);
  assert.equal(r.state.status, 'playing');

  // 之后改填正确值仍可完成
  r = inputDigit(r.state, 4, { autoCheck: false });
  assert.equal(r.state.board[2], 4);
  assert.equal(r.state.mistakes, 0);
  assert.equal(r.event.mistake, false);
  assert.equal(r.event.correct, true);

  // 填满但未解出：autoCheck false → type 'placed' 且 fullWrong=true
  const oneEmpty = KNOWN_SOLUTION.slice();
  oneEmpty[2] = 0;
  const nearWon = createGame({ puzzle: oneEmpty, solution: KNOWN_SOLUTION.slice(), difficulty: 'easy' });
  let s = selectCell(nearWon, 2);
  r = inputDigit(s, 9, { autoCheck: false });
  assert.equal(r.event.type, 'placed');
  assert.equal(r.event.mistake, false);
  assert.equal(r.event.correct, false);
  assert.equal(r.event.completed, false);
  assert.equal(r.event.fullWrong, true);
  assert.equal(r.state.status, 'playing');
  assert.equal(r.state.mistakes, 0);
  assert.ok(r.state.board.every((v) => v !== 0));

  // autoCheck true 时最后空格填错 → type 'wrong'、mistake=true、超时/填满标记
  let s2 = selectCell(nearWon, 2);
  r = inputDigit(s2, 9);
  assert.equal(r.event.type, 'wrong');
  assert.equal(r.event.mistake, true);
  assert.equal(r.event.completed, false);
  assert.equal(r.event.fullWrong, true);
  assert.equal(r.state.status, 'playing');
  assert.equal(r.state.mistakes, 1);

  // 单空格题填对 → completed 与 won
  let r2 = inputDigit(s2, 4, { autoCheck: false });
  assert.equal(r2.event.type, 'completed');
  assert.equal(r2.event.completed, true);
  assert.equal(r2.event.mistake, false);
  assert.equal(r2.event.correct, true);
  assert.equal(r2.event.fullWrong, false);
  assert.equal(r2.state.status, 'won');
  assert.equal(r2.state.board[2], 4);
  assert.ok(typeof r2.state.completedAt === 'number');
  assert.deepEqual(r2.state.lastAction, { type: 'completed', index: 2, digit: 4 });
});

test('game：完整填满触发 completed / won，之后操作与撤销均 no-op', () => {
  const base = freshGame();
  const { state: wonState, events } = solveWithInput(base);
  assert.equal(events.length, 51, '已知题 30 个线索，51 个空格');
  for (let i = 0; i < events.length - 1; i++) {
    assert.equal(events[i].type, 'placed');
    assert.equal(events[i].completed, false);
  }
  const last = events[events.length - 1];
  assert.equal(last.type, 'completed');
  assert.equal(last.completed, true);
  assert.equal(last.mistake, false);
  assert.equal(last.fullWrong, false);
  assert.equal(wonState.status, 'won');
  assert.ok(typeof wonState.completedAt === 'number');
  assert.equal(wonState.mistakes, 0);
  assert.deepEqual(wonState.board, KNOWN_SOLUTION);
  assert.equal(isComplete(wonState.board, KNOWN_SOLUTION), true);
  assert.equal(isComplete(wonState.board, KNOWN_PUZZLE), false);
  assert.equal(isComplete(wonState.board.slice(0, 80), KNOWN_SOLUTION), false);
  assert.equal(base.status, 'playing', '原状态不受影响');

  const wonSnapshot = clone(wonState);
  const sel = selectCell(wonState, 2);
  assert.equal(sel, wonState);
  assert.equal(moveSelection(wonState, 1, 0), wonState);
  assert.equal(undo(wonState), wonState);
  assert.equal(redo(wonState), wonState);
  assert.equal(setPaused(wonState, true).paused, false);
  const hintRes = applyHint(wonState);
  assert.equal(hintRes.state, wonState);
  assert.equal(hintRes.hint, null);
  assert.equal(eraseCell(wonState).event.type, 'ignored');
  const fillRes = fillNotes(wonState);
  assert.equal(fillRes.event.type, 'ignored');
  const r = inputDigit(wonState, 4);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.state, wonState);
  const u = undo(wonState);
  assert.equal(u, wonState);
  assert.deepEqual(wonState, wonSnapshot, 'won 状态不应被后续操作改变');
});

/* ==========================================================================
 * game：eraseCell
 * ========================================================================== */

test('game：eraseCell 清空用户数字/笔记并支持撤销；给定格与空格忽略', () => {
  const base = freshGame();
  // 无选中
  let r = eraseCell(base);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.event.index, null);
  assert.equal(r.state, base);

  // 空格
  const onEmpty = selectCell(base, 2);
  r = eraseCell(onEmpty);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.event.index, 2);
  assert.equal(r.state, onEmpty);

  // 给定格
  const onGiven = selectCell(base, 0);
  r = eraseCell(onGiven);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.event.index, 0);
  assert.equal(r.state, onGiven);

  // 填入数字后擦除
  let s = inputDigit(onEmpty, 4).state;
  const beforeErase = clone(s);
  r = eraseCell(s);
  assert.equal(r.event.type, 'erased');
  assert.equal(r.event.index, 2);
  assert.equal(r.state.board[2], 0);
  assert.equal(r.state.notes[2], 0);
  assert.equal(r.state.history.length, s.history.length + 1);
  assert.equal(r.state.future.length, 0);
  assert.deepEqual(s, beforeErase, '不修改入参');
  // 撤销恢复数字，重做再擦除
  const undone = undo(r.state);
  assert.equal(undone.board[2], 4);
  assert.equal(undone.notes[2], 0);
  assert.equal(redo(undone).board[2], 0);

  // 仅有笔记的格也能擦除
  let n = toggleNotesMode(selectCell(base, 2));
  n = inputDigit(n, 8).state;
  assert.equal(n.notes[2], digitBit(8));
  n = toggleNotesMode(n);
  r = eraseCell(n);
  assert.equal(r.event.type, 'erased');
  assert.equal(r.state.notes[2], 0);
  assert.equal(undo(r.state).notes[2], digitBit(8));

  // 已填数字的格在笔记模式下的笔记为 0，擦除会清空数字
  let filled = inputDigit(onEmpty, 4).state;
  r = eraseCell(filled);
  assert.equal(r.state.board[2], 0);

  // paused 时忽略
  const paused = setPaused(s, true);
  r = eraseCell(paused);
  assert.equal(r.event.type, 'ignored');
  assert.equal(r.state, paused);
});

/* ==========================================================================
 * game：undo / redo 与历史栈
 * ========================================================================== */

test('game：undo / redo 还原 board / notes / mistakes / hintsUsed，新动作清空 future', () => {
  const base = freshGame();
  const s0 = selectCell(base, 2);
  const r1 = inputDigit(s0, 4); // 正确
  const s1 = r1.state;
  assert.equal(s1.history.length, 1);
  const r2 = inputDigit(selectCell(s1, 3), 9); // 错误，solution[3]=6
  const s2 = r2.state;
  assert.equal(s2.mistakes, 1);
  assert.equal(s2.history.length, 2);
  assert.equal(s2.future.length, 0);

  let u = undo(s2);
  assert.equal(u.board[3], 0);
  assert.equal(u.mistakes, 0);
  assert.equal(u.board[2], 4);
  assert.equal(u.history.length, 1);
  assert.equal(u.future.length, 1);
  assert.notEqual(u, s2);
  assert.equal(s2.board[3], 9, '不修改入参');

  u = undo(u);
  assert.equal(u.board[2], 0);
  assert.equal(u.mistakes, 0);
  assert.equal(u.history.length, 0);
  assert.equal(u.future.length, 2);
  // 不能再撤销 → 原样返回
  assert.equal(undo(u), u);

  let rd = redo(u);
  assert.equal(rd.board[2], 4);
  assert.equal(rd.mistakes, 0);
  assert.equal(rd.history.length, 1);
  assert.equal(rd.future.length, 1);
  rd = redo(rd);
  assert.equal(rd.board[3], 9);
  assert.equal(rd.mistakes, 1);
  assert.equal(rd.history.length, 2);
  assert.equal(rd.future.length, 0);
  assert.equal(redo(rd), rd, '不能再重做应原样返回');

  // 新动作清空 future
  const back = undo(rd);
  assert.equal(back.future.length, 1);
  const branched = inputDigit(selectCell(back, 5), KNOWN_SOLUTION[5]).state;
  assert.equal(branched.future.length, 0);
  assert.equal(redo(branched), branched);

  // paused 时 undo/redo no-op
  const paused = setPaused(rd, true);
  assert.equal(undo(paused), paused);
  assert.equal(redo(paused), paused);
});

test('game：历史栈限制为 HISTORY_LIMIT，撤销可还原 hintsUsed', () => {
  let state = freshGame();
  state = selectCell(state, 2);
  for (let i = 0; i < HISTORY_LIMIT + 10; i++) {
    if (i % 2 === 0) {
      state = inputDigit(state, 4).state; // 填正确值
    } else {
      state = inputDigit(state, 9).state; // 填错值（每次不同? 9 与上一次 4 不同即可）
      state = eraseCell(state).state;
    }
  }
  assert.ok(state.history.length <= HISTORY_LIMIT, `history 长度 ${state.history.length} 应不超过 ${HISTORY_LIMIT}`);
  assert.equal(state.history.length, HISTORY_LIMIT);

  // undo 能一路回退到最旧保留快照，且不再变化
  let u = state;
  let steps = 0;
  while (u.history.length > 0 && steps < HISTORY_LIMIT + 50) {
    const next = undo(u);
    assert.notEqual(next, u);
    u = next;
    steps++;
  }
  assert.equal(u.history.length, 0);
  assert.ok(steps > 0 && steps <= HISTORY_LIMIT);
  assert.equal(undo(u), u);

  // hintsUsed 还原
  let h = freshGame();
  h = selectCell(h, 2);
  const applied = applyHint(h);
  assert.ok(applied.hint);
  assert.equal(applied.state.hintsUsed, 1);
  const back = undo(applied.state);
  assert.equal(back.hintsUsed, 0);
  assert.deepEqual(back.board, KNOWN_PUZZLE);
  const forward = redo(back);
  assert.equal(forward.hintsUsed, 1);
  assert.deepEqual(forward.board, applied.state.board);
});

/* ==========================================================================
 * game：applyHint
 * ========================================================================== */

test('game：applyHint 填入正确值、计次、清理 peer 笔记、选中目标格', () => {
  const base = freshGame();
  const before = clone(base);
  const expected = findHint(base.board, base.solution);
  assert.ok(expected);
  const result = applyHint(base);
  assert.ok(result.hint);
  assert.equal(result.hint.index, expected.index);
  assert.equal(result.hint.value, expected.value);
  assert.equal(result.hint.technique, expected.technique);
  assert.equal(result.hint.completed, false);
  assert.equal(result.state.board[expected.index], expected.value);
  assert.equal(result.state.board[expected.index], KNOWN_SOLUTION[expected.index]);
  assert.equal(result.state.hintsUsed, base.hintsUsed + 1);
  assert.equal(result.state.selected, expected.index);
  assert.equal(result.state.mistakes, 0);
  assert.equal(result.state.history.length, 1);
  assert.equal(result.state.future.length, 0);
  assert.equal(result.state.notes[expected.index], 0);
  assert.deepEqual(result.state.lastAction, { type: 'hint', index: expected.index, digit: expected.value });
  assert.deepEqual(base, before, '不修改入参');

  // 重复应用直到完成
  let state = freshGame();
  let applied = 0;
  let lastHint = null;
  for (let guard = 0; guard < 120; guard++) {
    const res = applyHint(state);
    if (!res.hint) break;
    applied++;
    lastHint = res.hint;
    assert.equal(res.state.board[res.hint.index], res.hint.value);
    assert.equal(res.hint.value, KNOWN_SOLUTION[res.hint.index]);
    assert.equal(res.state.hintsUsed, applied);
    state = res.state;
    if (state.status === 'won') break;
  }
  assert.equal(state.status, 'won');
  assert.equal(applied, 51);
  assert.equal(state.hintsUsed, 51);
  assert.equal(lastHint.completed, true);
  assert.ok(typeof state.completedAt === 'number');
  assert.deepEqual(state.board, KNOWN_SOLUTION);
  assert.equal(applyHint(state).hint, null);

  // paused 时无提示
  const paused = setPaused(base, true);
  const pausedRes = applyHint(paused);
  assert.equal(pausedRes.state, paused);
  assert.equal(pausedRes.hint, null);
});

test('game：applyHint 可修正错误格，autoCleanNotes 控制 peer 笔记清理', () => {
  // 先填一个错值
  let state = selectCell(freshGame(), 2);
  state = inputDigit(state, 9).state;
  assert.equal(state.mistakes, 1);
  const fixed = applyHint(state);
  assert.equal(fixed.hint.technique, 'fix-error');
  assert.equal(fixed.hint.index, 2);
  assert.equal(fixed.hint.value, 4);
  assert.equal(fixed.state.board[2], 4);
  assert.equal(fixed.state.mistakes, 1, '修正不改变失误计数');
  assert.equal(fixed.state.hintsUsed, 1);
  assert.equal(fixed.state.history.length, state.history.length + 1);

  // 找初始提示，在它的一个空格 peer 上记下同数字笔记
  const base = freshGame();
  const hint = findHint(base.board, base.solution);
  assert.ok(hint);
  const emptyPeer = peersOf(hint.index).find((p) => base.board[p] === 0 && p !== hint.index);
  assert.ok(emptyPeer !== undefined, '应有空格 peer 用于验证笔记清理');
  let noted = selectCell(base, emptyPeer);
  noted = toggleNotesMode(noted);
  noted = inputDigit(noted, hint.value).state;
  noted = toggleNotesMode(noted);
  assert.equal(noted.notes[emptyPeer], digitBit(hint.value));

  const cleaned = applyHint(noted, { autoCleanNotes: true });
  assert.equal(cleaned.hint.index, hint.index);
  assert.equal(cleaned.state.notes[emptyPeer], 0, 'autoCleanNotes=true 应清理 peer 笔记');

  const kept = applyHint(noted, { autoCleanNotes: false });
  assert.equal(kept.state.notes[emptyPeer], digitBit(hint.value), 'autoCleanNotes=false 应保留 peer 笔记');
});

/* ==========================================================================
 * game：fillNotes
 * ========================================================================== */

test('game：fillNotes 为所有空格写入合法候选，重复调用无变化，可撤销', () => {
  const base = freshGame();
  const before = clone(base);
  const res = fillNotes(base);
  assert.equal(res.event.type, 'notes-filled');
  assert.ok(res.event.updated > 0);
  const next = res.state;
  assert.notEqual(next, base);
  assert.deepEqual(next.board, base.board);
  assert.equal(next.status, 'playing');
  assert.equal(next.history.length, 1);
  assert.equal(next.future.length, 0);
  assert.deepEqual(base, before, '不修改入参');

  const validateNotes = (state) => {
    for (let i = 0; i < 81; i++) {
      if (state.board[i] !== 0) {
        assert.equal(state.notes[i], 0, `已填格 ${i} 不应有笔记`);
        continue;
      }
      const used = new Set();
      for (const p of peersOf(i)) if (state.board[p] !== 0) used.add(state.board[p]);
      let expected = 0;
      for (let d = 1; d <= 9; d++) if (!used.has(d)) expected |= digitBit(d);
      assert.equal(state.notes[i], expected, `空格 ${i} 候选掩码应符合行/列/宫排除`);
    }
  };
  validateNotes(next);
  // 空格 2（第 1 行第 3 列）：同行有 5,3,7，同列有 8,6，同宫有 5,3,6,9,8 → 只剩 1,2,4
  assert.equal(next.notes[2], digitBit(1) | digitBit(2) | digitBit(4));

  // 再次调用：无变化 ignored
  const again = fillNotes(next);
  assert.equal(again.event.type, 'ignored');
  assert.equal(again.event.updated, 0);
  assert.equal(again.state, next);

  // 撤销恢复全 0
  const undone = undo(next);
  assert.ok(undone.notes.every((n) => n === 0));

  // 盘面已有错误数字时，候选按当前盘面排除（错误数字也参与排除）
  let wrong = selectCell(freshGame(), 2);
  wrong = inputDigit(wrong, 9).state;
  const wf = fillNotes(wrong).state;
  const peer3 = wf.notes[3];
  assert.equal(peer3 & digitBit(9), 0, 'peer 格候选不应包含已填入的错误数字 9');
  validateNotes(wf);

  // paused / won 时忽略
  const paused = setPaused(base, true);
  assert.equal(fillNotes(paused).event.type, 'ignored');
  assert.equal(fillNotes(paused).state, paused);
});

/* ==========================================================================
 * game：serializeGame / restoreGame
 * ========================================================================== */

test('game：serializeGame / restoreGame 往返一致（含笔记、历史、提示、暂停）', () => {
  let state = freshGame({ mode: 'daily', date: '2026-12-30' });
  state = toggleNotesMode(selectCell(state, 3));
  state = inputDigit(state, 4).state;
  state = toggleNotesMode(state);
  state = selectCell(state, 2);
  state = inputDigit(state, 4).state; // 正确
  state = inputDigit(selectCell(state, 3), 9).state; // 第 1 行第 4 列（空格，解为 6）填错，mistakes=1
  state = selectCell(state, 2);
  state = undo(state); // 撤回错误，留下 future
  state = applyHint(state).state; // hintsUsed=1
  state = fillNotes(state).state;
  state = selectCell(state, 10);

  const serialized = serializeGame(state);
  assert.notEqual(serialized, state);
  assert.notEqual(serialized.board, state.board);
  assert.notEqual(serialized.history, state.history);
  assert.notEqual(serialized.history[0].board, state.history[0].board);
  assert.deepEqual(serialized, state);
  // 修改序列化副本不影响原状态
  serialized.board[2] = 9;
  serialized.history[0].board[2] = 9;
  assert.equal(state.board[2], 4);
  assert.equal(state.history[0].board[2], 0);

  const json = JSON.stringify(state);
  const parsed = JSON.parse(json);
  const restored = restoreGame(parsed);
  assert.ok(restored);
  assert.deepEqual(restored, state, 'JSON 往返后应与原状态一致');
  assert.equal(restored.paused, false);
  assert.equal(restored.selected, 10);
  assert.equal(restored.hintsUsed, 1);
  assert.deepEqual(restored.future, state.future);
  // 也能直接接收 JSON 字符串
  assert.deepEqual(restoreGame(json), state);

  // 恢复后继续操作：undo/redo 与落子可用
  const afterUndo = undo(restored);
  assert.notEqual(afterUndo, restored);
  assert.ok(Array.isArray(afterUndo.board));

  // 暂停状态序列化后恢复 → paused 必须为 false
  const paused = setPaused(state, true);
  assert.equal(paused.paused, true);
  const restoredPaused = restoreGame(JSON.parse(JSON.stringify(paused)));
  assert.ok(restoredPaused);
  assert.equal(restoredPaused.paused, false);
  assert.equal(restoredPaused.status, 'playing');
  assert.deepEqual(restoredPaused.board, paused.board);
});

test('game：restoreGame 对损坏/非法输入返回 null 不抛错', () => {
  const valid = serializeGame(freshGame());
  const badInputs = [
    null,
    undefined,
    0,
    42,
    'not json',
    '{oops',
    '[]',
    'null',
    '{}',
    {},
    [],
    true,
    { hello: 'world' },
  ];
  for (const raw of badInputs) {
    assert.doesNotThrow(() => restoreGame(raw));
    assert.equal(restoreGame(raw), null, `输入 ${JSON.stringify(raw)} 应返回 null`);
  }
  // 缺 board
  const noBoard = { ...valid };
  delete noBoard.board;
  assert.equal(restoreGame(noBoard), null);
  // board 长度/值域非法
  for (const badBoard of [
    valid.board.slice(0, 80),
    [...valid.board, 0],
    valid.board.map((v, i) => (i === 2 ? 10 : v)),
    valid.board.map((v, i) => (i === 2 ? -1 : v)),
    valid.board.map((v, i) => (i === 2 ? 1.5 : v)),
    valid.board.map((v, i) => (i === 2 ? '4' : v)),
    valid.board.map((v, i) => (i === 2 ? NaN : v)),
    'x'.repeat(81),
  ]) {
    assert.equal(restoreGame({ ...valid, board: badBoard }), null);
  }
  // solution 非法
  const dupSolution = KNOWN_SOLUTION.slice();
  dupSolution[1] = dupSolution[0];
  assert.equal(restoreGame({ ...valid, solution: dupSolution }), null);
  const shortSolution = KNOWN_SOLUTION.slice(0, 80);
  assert.equal(restoreGame({ ...valid, solution: shortSolution }), null);
  const zeroSolution = KNOWN_SOLUTION.slice();
  zeroSolution[2] = 0;
  assert.equal(restoreGame({ ...valid, solution: zeroSolution }), null);
  // puzzle 非法 / 不是 solution 子集
  assert.equal(restoreGame({ ...valid, puzzle: KNOWN_PUZZLE.slice(0, 80) }), null);
  const badPuzzle = valid.puzzle.slice();
  badPuzzle[2] = 7; // 空位可放任意值？该格非给定（0→7），但 7 !== solution[2]=4 → 非子集
  assert.equal(restoreGame({ ...valid, puzzle: badPuzzle }), null);
  // board 缺失或非法
  assert.equal(restoreGame({ ...valid, board: null }), null);
  assert.equal(restoreGame({ ...valid, board: 'nope' }), null);

  // 合法的最小输入（字符串形式 puzzle/solution 也能恢复）
  const minimal = restoreGame({
    puzzle: KNOWN_PUZZLE_STR,
    solution: KNOWN_SOLUTION_STR,
    board: KNOWN_PUZZLE.slice(),
  });
  assert.ok(minimal);
  assert.equal(minimal.status, 'playing');
  assert.equal(minimal.paused, false);
  assert.equal(minimal.difficulty, 'easy');
  assert.equal(minimal.mode, 'classic');
  assert.equal(minimal.date, null);
  assert.equal(minimal.puzzleId, null);
  assert.equal(minimal.seed, null);
  assert.equal(minimal.selected, null);
  assert.equal(minimal.notesMode, false);
  assert.equal(minimal.mistakes, 0);
  assert.equal(minimal.hintsUsed, 0);
  assert.equal(minimal.elapsedMs, 0);
  assert.deepEqual(minimal.history, []);
  assert.deepEqual(minimal.future, []);
  assert.equal(minimal.lastAction, null);
  assert.ok(typeof minimal.startedAt === 'number');
});

test('game：restoreGame 清洗字段（给定格、笔记、历史/未来栈、状态与完成时间）', () => {
  const base = serializeGame(freshGame());

  // 给定格被篡改：强制对齐 puzzle
  const tampered = clone(base);
  tampered.board[0] = 9;
  tampered.board[1] = 0;
  const fixed = restoreGame(tampered);
  assert.ok(fixed);
  assert.equal(fixed.board[0], 5, '给定格应强制恢复为题目数字');
  assert.equal(fixed.board[1], KNOWN_PUZZLE[1]);
  assert.equal(fixed.board[2], 0, '非给定空格保持为空');

  // 笔记清洗：越界/非数字清 0，已填格强制 0，合法掩码保留
  const noted = clone(base);
  noted.notes[2] = 511;
  noted.notes[3] = 999;
  noted.notes[4] = -3;
  noted.notes[5] = 1.5;
  noted.notes[6] = '8';
  noted.notes[7] = null;
  noted.board[8] = KNOWN_SOLUTION[8]; // solution[8]=2? 用户填入正确值
  noted.notes[8] = 511;
  const fixedNotes = restoreGame(noted);
  assert.ok(fixedNotes);
  assert.equal(fixedNotes.notes[2], 511);
  assert.equal(fixedNotes.notes[3], 0);
  assert.equal(fixedNotes.notes[4], 0);
  assert.equal(fixedNotes.notes[5], 0);
  assert.equal(fixedNotes.notes[6], 0);
  assert.equal(fixedNotes.notes[7], 0);
  assert.equal(fixedNotes.notes[8], 0, '已填格笔记强制清零');
  assert.equal(fixedNotes.board[8], KNOWN_SOLUTION[8]);
  const badNotes = restoreGame({ ...base, notes: 'oops' });
  assert.ok(badNotes);
  assert.ok(badNotes.notes.every((n) => n === 0));
  const shortNotes = restoreGame({ ...base, notes: [1, 2, 3] });
  assert.ok(shortNotes);
  assert.equal(shortNotes.notes.length, 81);
  assert.equal(shortNotes.notes[0], 0);
  assert.equal(shortNotes.notes[3], 0);

  // history / future 损坏：丢弃坏项保留好项，不整局作废
  const snapA = { board: KNOWN_PUZZLE.slice(), notes: new Array(81).fill(0), mistakes: 0, hintsUsed: 0 };
  const snapB = (() => {
    const b = KNOWN_PUZZLE.slice();
    b[2] = 4;
    const n = new Array(81).fill(0);
    n[3] = digitBit(4);
    return { board: b, notes: n, mistakes: 2, hintsUsed: 1 };
  })();
  const messy = {
    ...base,
    history: [snapA, null, 'bad', { board: [1, 2, 3] }, { board: KNOWN_PUZZLE.map(() => 99), notes: [] }, snapB],
    future: [{ nope: true }, snapA, 123, { ...snapB, notes: 'x', mistakes: 'oops', hintsUsed: -5 }],
  };
  const cleaned = restoreGame(messy);
  assert.ok(cleaned);
  assert.equal(cleaned.history.length, 2);
  assert.deepEqual(cleaned.history[0], snapA);
  assert.deepEqual(cleaned.history[1], snapB);
  assert.equal(cleaned.future.length, 2);
  assert.deepEqual(cleaned.future[0], snapA);
  assert.deepEqual(cleaned.future[1].board, snapB.board);
  assert.ok(cleaned.future[1].notes.every((n) => n === 0), '非法 notes 应清 0');
  assert.equal(cleaned.future[1].mistakes, 0);
  assert.equal(cleaned.future[1].hintsUsed, 0);
  // history 非数组 → 空数组
  const noHist = restoreGame({ ...base, history: 'broken', future: { a: 1 } });
  assert.ok(noHist);
  assert.deepEqual(noHist.history, []);
  assert.deepEqual(noHist.future, []);

  // 非法的数值/枚举字段被清洗
  const dirty = restoreGame({
    ...base,
    selected: 999,
    notesMode: 'yes',
    mistakes: -3,
    hintsUsed: 'many',
    elapsedMs: -100,
    startedAt: 'yesterday',
    difficulty: 'unknown-diff',
    mode: '',
    seed: 123.5,
    puzzleId: { bad: true },
    lastAction: { type: 'placed', index: 200, digit: 0 },
  });
  assert.ok(dirty);
  assert.equal(dirty.selected, null);
  assert.equal(dirty.notesMode, false);
  assert.equal(dirty.mistakes, 0);
  assert.equal(dirty.hintsUsed, 0);
  assert.equal(dirty.elapsedMs, 0);
  assert.ok(typeof dirty.startedAt === 'number');
  assert.equal(dirty.difficulty, 'easy');
  assert.equal(dirty.mode, 'classic');
  assert.equal(dirty.seed, null);
  assert.equal(dirty.puzzleId, null);
  assert.deepEqual(dirty.lastAction, { type: 'placed', index: null, digit: null });

  // 原始 status='won' 但盘面未完成 → playing、completedAt=null
  const fakeWon = restoreGame({ ...base, status: 'won', completedAt: 12345, paused: true });
  assert.ok(fakeWon);
  assert.equal(fakeWon.status, 'playing');
  assert.equal(fakeWon.completedAt, null);
  assert.equal(fakeWon.paused, false);

  // 盘面已等于 solution → 恢复为 won，保留或补齐 completedAt
  const solvedState = serializeGame(solveWithInput(freshGame()).state);
  const solvedRestored = restoreGame({ ...solvedState, paused: true });
  assert.ok(solvedRestored);
  assert.equal(solvedRestored.status, 'won');
  assert.equal(solvedRestored.paused, false);
  assert.equal(solvedRestored.completedAt, solvedState.completedAt);
  const solvedNoTime = { ...solvedState, completedAt: null, paused: true };
  const repaired = restoreGame(solvedNoTime);
  assert.ok(repaired);
  assert.equal(repaired.status, 'won');
  assert.equal(repaired.paused, false);
  assert.ok(typeof repaired.completedAt === 'number' && repaired.completedAt > 0);
  // 未被信任的原始 status=playing 但盘面完成，也恢复为 won
  const solvedAsPlaying = restoreGame({ ...solvedState, status: 'playing', completedAt: null });
  assert.ok(solvedAsPlaying);
  assert.equal(solvedAsPlaying.status, 'won');
  assert.ok(typeof solvedAsPlaying.completedAt === 'number');
});

/* ==========================================================================
 * game：统计辅助
 * ========================================================================== */

test('game：getDigitCounts 统计盘面数字，getRemainingCounts 按正确落子计算剩余', () => {
  const state = freshGame();
  const counts = getDigitCounts(state.board);
  assert.deepEqual(Object.keys(counts).sort(), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  const expected = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (const v of KNOWN_PUZZLE) if (v !== 0) expected[v]++;
  assert.deepEqual(counts, expected);
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 30);

  // 正确落子：盘面计数 +1，剩余 -1
  const placed = inputDigit(selectCell(state, 2), 4).state;
  const counts2 = getDigitCounts(placed.board);
  assert.equal(counts2[4], expected[4] + 1);
  const remBefore = getRemainingCounts(state);
  const remAfter = getRemainingCounts(placed);
  assert.equal(remBefore[4], 9 - expected[4]);
  assert.equal(remAfter[4], 9 - expected[4] - 1);
  for (let d = 1; d <= 9; d++) {
    if (d !== 4) assert.equal(remAfter[d], remBefore[d]);
  }

  // 填错数字：getDigitCounts 计入错误值（透明语义），getRemainingCounts(state) 不把错误值算作已完成
  const wrongState = inputDigit(selectCell(state, 2), 9).state;
  const countsWrong = getDigitCounts(wrongState.board);
  assert.equal(countsWrong[9], expected[9] + 1);
  assert.equal(countsWrong[4], expected[4]);
  const remWrong = getRemainingCounts(wrongState);
  assert.deepEqual(remWrong, remBefore, '错误落子不应减少剩余数');

  // 只传 board（无 solution）时退化为 9 - getDigitCounts
  const remBoardOnly = getRemainingCounts(KNOWN_PUZZLE);
  for (let d = 1; d <= 9; d++) assert.equal(remBoardOnly[d], 9 - expected[d]);
  assert.deepEqual(getRemainingCounts(KNOWN_PUZZLE.slice(), KNOWN_SOLUTION.slice()), remBoardOnly);

  // 非法输入安全退化
  assert.deepEqual(getDigitCounts(null), { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 });
  assert.equal(getRemainingCounts(null)[1], 9);

  // 完成整局后所有剩余为 0
  const won = solveWithInput(state).state;
  const remWon = getRemainingCounts(won);
  for (let d = 1; d <= 9; d++) assert.equal(remWon[d], 0);
});
