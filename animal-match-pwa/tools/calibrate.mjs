/**
 * 关卡曲线校准（仅开发用，不进构建、不参与运行时）。
 *
 * 结算完全复用生产代码：`src/game/board.js` 的 `planSwap` / `applySwap` 与 `MAX_CASCADE_LAYERS`，
 * `src/main.js` 播放的也是同一个 planSwap 的结果，所以同一初始棋盘 + 同一补货随机序列下，
 * 模拟与实跑的层数与总分必然相等（tools/verify-settlement.mjs 里有对照断言）。
 *
 * 策略：期望值贪心 —— 每步先列出所有「能产生消除」的合法相邻交换，对每个候选独立抽样
 * SAMPLE_COUNT 次结算（每次用一支独立的 mulberry32 流，与实战结算的随机流分离），
 * 取「期望得分」最高的一个；再用实战随机流真正结算这一步。
 * 单次预演的得分方差极大（抽样噪声能盖过真实差异），所以必须取期望，否则标定出来的
 * 曲线只描述「噪声驱动的策略」，与真正按期望行事的玩家不对应。
 *
 * 随机数全部按「关卡号 + 局号（+ 步号 + 候选号 + 抽样号）」定种子，同一版常数可完全复现。
 *
 * 每格跑满步数拿终局总分分布，再按「总分 ≥ 目标分」算过关率（游戏内达到目标即停，
 * 得分只增不减，两种算法等价）。
 *
 * 用法：
 *   node tools/calibrate.mjs                       # 三档 × 第 1/10/20/304 关各 200 局，对照验收带 + 封顶检查
 *   node tools/calibrate.mjs --repeat 4            # 四组独立种子重复验收
 *   node tools/calibrate.mjs --games 60            # 改每格局数
 *   node tools/calibrate.mjs --policy single       # 用旧的单次预演策略跑（对照用）
 *   node tools/calibrate.mjs --dump cells.json     # 只导出各格总分分布（离线调参用）
 *   node tools/calibrate.mjs --eval-check          # 检查「预演期望」与「真实期望」的差距
 *
 * 退出码：验收带全部落带、且高关卡不越理论天花板 → 0；否则 1。
 */

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { MAX_CASCADE_LAYERS, SIZE, applySwap, cloneBoard, indexOf, swapCells } from '../src/game/board.js';
import { generateBoard, hasMove, mulberry32, shuffleBoard, swapCreatesMatch } from '../src/game/level.js';
import {
  BASE_TARGET,
  DIFFICULTIES,
  TARGET_DECAY,
  levelParams,
  maxReachableScore,
  targetCeiling,
} from '../src/game/difficulty.js';
import { chainScore } from '../src/game/scoring.js';

/** 评估流盐值：与实战 seed 分离，避免「预演用的随机数就是执行时用的随机数」 */
const EVAL_SALT = 0x51ed270b;
/** 每局实战随机流的盐值（可用 --salt 换一组独立样本复核稳健性） */
let PLAY_SALT = Number(arg('salt', '0x9e3779b9')) >>> 0;
/** 每个候选抽多少次来估期望 */
const SAMPLE_COUNT = Math.max(2, Number(arg('samples', 8)) || 8);
/** 验收带所在关卡（design 第 3 节）+ 一个高关卡用于验证封顶 */
const LEVELS = [1, 10, 20, 304];

const BANDS = {
  easy: { 1: [0.99, null], 10: [0.95, null], 20: [0.9, null] },
  normal: { 1: [0.95, null], 10: [0.6, 0.85], 20: [0.4, 0.7] },
  hard: { 1: [0.7, 0.9], 10: [0.3, 0.55], 20: [0.1, 0.3] },
};
/** 封顶后的高关卡不许变成死局：给每档一个最低过关率（远高于「完全不可过」） */
const HIGH_LEVEL_FLOOR = { easy: 0.8, normal: 0.08, hard: 0.03 };

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const GAMES = Math.max(1, Number(arg('games', 200)) || 200);
const POLICY = arg('policy', 'expected');
const OUT_JSON = arg('json', '');
const DUMP = arg('dump', '');
const EVAL_CHECK = process.argv.includes('--eval-check');

/** 该棋盘上所有能产生消除的相邻交换 */
function candidateSwaps(board) {
  const swaps = [];
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const col = i % SIZE;
    if (col + 1 < SIZE && swapCreatesMatch(board, i, i + 1)) swaps.push([i, i + 1]);
    if (i + SIZE < SIZE * SIZE && swapCreatesMatch(board, i, i + SIZE)) swaps.push([i, i + SIZE]);
  }
  return swaps;
}

/** 用一支独立随机流预演一次交换，返回到稳定为止的得分 */
function sampleScore(board, [a, b], kinds, seed) {
  const copy = cloneBoard(board);
  const res = applySwap(copy, a, b, kinds, mulberry32(seed));
  return res.ok ? chainScore(res.layers) : 0;
}

/** 每个候选的抽样种子：同一步内所有候选共用同一组种子（配对比较，压低方差） */
function evalSeeds(level, game, move) {
  const rng = mulberry32((EVAL_SALT ^ (level * 7919) ^ (game * 2654435761) ^ (move * 104729)) >>> 0);
  const seeds = new Array(SAMPLE_COUNT);
  for (let i = 0; i < SAMPLE_COUNT; i += 1) seeds[i] = Math.floor(rng() * 4294967296);
  return seeds;
}

/** 按策略挑一步 */
function chooseMove(board, kinds, { level, game, move, policy, pickRng }) {
  const candidates = candidateSwaps(board);
  if (candidates.length === 0) return null;

  if (policy === 'uniform') {
    return candidates[Math.floor(pickRng() * candidates.length) % candidates.length];
  }

  const seeds = evalSeeds(level, game, move);
  let chosen = candidates[0];
  let best = -1;
  for (const candidate of candidates) {
    let value = 0;
    if (policy === 'single') {
      value = sampleScore(board, candidate, kinds, seeds[0]);
    } else {
      for (const seed of seeds) value += sampleScore(board, candidate, kinds, seed);
    }
    if (value > best) {
      best = value;
      chosen = candidate;
    }
  }
  return chosen;
}

/**
 * 一局：跑满步数，返回终局总分（不受目标提前结束影响）。
 * @param {object} params levelParams() 结果
 */
function playGame(params, { level, game, policy }) {
  const { kinds, moves } = params;
  const rng = mulberry32((PLAY_SALT ^ (level * 7919) ^ (game * 2654435761) ^ (kinds * 104729)) >>> 0);
  const pickRng = mulberry32((game * 953107 + level * 3331 + 1770943) >>> 0);
  let board = generateBoard(kinds, rng);
  let score = 0;

  for (let move = 1; move <= moves; move += 1) {
    let candidates = candidateSwaps(board);
    if (candidates.length === 0) {
      board = shuffleBoard(board, kinds, rng);
      candidates = candidateSwaps(board);
      if (candidates.length === 0) break;
    }
    const chosen = chooseMove(board, kinds, { level, game, move, policy, pickRng });
    const res = applySwap(board, chosen[0], chosen[1], kinds, rng);
    if (!res.ok) throw new Error(`选中的交换结算失败: ${res.reason}`);
    score += chainScore(res.layers);
    if (!hasMove(board)) board = shuffleBoard(board, kinds, rng);
  }

  return score;
}

const asc = (values) => values.slice().sort((a, b) => a - b);

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** 分母固定为局数：按「总分 ≥ 目标分」数过关局 */
function winRate(sorted, target) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] >= target) hi = mid;
    else lo = mid + 1;
  }
  return (sorted.length - lo) / sorted.length;
}

const cellCache = new Map();

function sampleCell(difficultyId, level) {
  const params = levelParams(level, difficultyId);
  const key = `${difficultyId}/${level}/${params.kinds}/${params.moves}/${POLICY}/${PLAY_SALT}/${SAMPLE_COUNT}/${GAMES}`;
  if (cellCache.has(key)) return { params, ...cellCache.get(key) };
  const scores = [];
  for (let game = 0; game < GAMES; game += 1) {
    scores.push(playGame(params, { level, game, policy: POLICY }));
  }
  const sorted = asc(scores);
  cellCache.set(key, { sorted });
  return { params, sorted };
}

/* ---------- 模式：导出分布 ---------- */

if (DUMP) {
  const dump = {};
  for (const preset of DIFFICULTIES) {
    for (const level of LEVELS) {
      const { params, sorted } = sampleCell(preset.id, level);
      dump[`${preset.id}/${level}`] = { params, scores: sorted };
      console.log(`dump ${preset.id} L${level}: target=${params.target} moves=${params.moves} kinds=${params.kinds} median=${Math.round(percentile(sorted, 0.5))} n=${sorted.length}`);
    }
  }
  const target = path.resolve(path.dirname(fileURLToPath(import.meta.url)), DUMP);
  writeFileSync(target, `${JSON.stringify(dump)}\n`, 'utf8');
  console.log(`已写入 ${target}`);
  process.exit(0);
}

/* ---------- 模式：预演期望 vs 真实期望 ---------- */

if (EVAL_CHECK) {
  const rounds = 24;
  const truthSamples = 400;
  const errors = { single: [], expected: [] };
  for (const policy of ['single', 'expected']) {
    for (let game = 0; game < rounds; game += 1) {
      const level = 10;
      const params = levelParams(level, 'normal');
      const rng = mulberry32((PLAY_SALT ^ (level * 7919) ^ (game * 2654435761)) >>> 0);
      const board = generateBoard(params.kinds, rng);
      const pickRng = mulberry32((game * 953107 + 1770943) >>> 0);
      const seeds = evalSeeds(level, game, 1);
      const candidates = candidateSwaps(board);
      const chosen = chooseMove(board, params.kinds, { level, game, move: 1, policy, pickRng });

      let estimate = 0;
      if (policy === 'single') estimate = sampleScore(board, chosen, params.kinds, seeds[0]);
      else for (const seed of seeds) estimate += sampleScore(board, chosen, params.kinds, seed) / seeds.length;

      const samples = [];
      for (let i = 0; i < truthSamples; i += 1) {
        samples.push(sampleScore(board, chosen, params.kinds, Math.floor(mulberry32((0x1234 + i * 7919 + game * 104729) >>> 0)() * 4294967296)));
      }
      const truth = samples.reduce((a, b) => a + b, 0) / samples.length;
      if (truth > 0) errors[policy].push(Math.abs(estimate - truth) / truth);
    }
  }
  const summarize = (list) => {
    const sorted = asc(list);
    return `n=${sorted.length} 中位相对误差=${(percentile(sorted, 0.5) * 100).toFixed(1)}% p90=${(percentile(sorted, 0.9) * 100).toFixed(1)}%`;
  };
  console.log(`预演期望 vs 真实期望（标准档第 10 关，真实期望用 ${truthSamples} 次独立结算估）`);
  console.log(`  旧策略（单次预演）: ${summarize(errors.single)}`);
  console.log(`  新策略（${SAMPLE_COUNT} 次抽样）: ${summarize(errors.expected)}`);
  const ok = percentile(asc(errors.expected), 0.9) < percentile(asc(errors.single), 0.5);
  console.log(ok ? 'RESULT: PASS（新策略 p90 误差优于旧策略中位误差）' : 'RESULT: FAIL');
  process.exit(ok ? 0 : 1);
}

/* ---------- 模式：验收带 + 封顶 ---------- */

const SALT_SEQ = [
  Number(arg('salt', '0x9e3779b9')) >>> 0,
  0x5bf03635,
  0x2545f491,
  0x1b873593,
];
const REPEAT = Math.min(SALT_SEQ.length, Math.max(1, Number(arg('repeat', 1)) || 1));

function runAcceptance(salt) {
  const rows = [];
  for (const preset of DIFFICULTIES) {
    for (const level of LEVELS) {
      const { params, sorted } = sampleCell(preset.id, level);
      const rate = winRate(sorted, params.target);
      const ceiling = maxReachableScore(params.moves);
      const targetCeilingValue = targetCeiling(preset.id);
      const band = BANDS[preset.id] && BANDS[preset.id][level];
      let ok = true;
      let bandText = '—';
      if (band) {
        const [low, high] = band;
        const lowOk = low === null || rate >= low;
        const highOk = high === null || rate <= high;
        ok = lowOk && highOk;
        bandText = `${low === null ? '' : `≥${(low * 100).toFixed(0)}%`}${low !== null && high !== null ? ' ' : ''}${
          high === null ? '' : `≤${(high * 100).toFixed(0)}%`
        }`;
      } else {
        ok = rate >= HIGH_LEVEL_FLOOR[preset.id];
        bandText = `≥${(HIGH_LEVEL_FLOOR[preset.id] * 100).toFixed(0)}%（封顶后仍可过）`;
      }
      const reachable = params.target <= ceiling;
      rows.push({
        difficulty: preset.id,
        level,
        target: params.target,
        targetCeilingValue,
        capped: params.target >= targetCeilingValue,
        moves: params.moves,
        kinds: params.kinds,
        games: GAMES,
        winRate: rate,
        band: bandText,
        ok: ok && reachable,
        ceiling,
        reachable,
        score: {
          min: sorted[0],
          p10: Math.round(percentile(sorted, 0.1)),
          p25: Math.round(percentile(sorted, 0.25)),
          median: Math.round(percentile(sorted, 0.5)),
          p75: Math.round(percentile(sorted, 0.75)),
          p90: Math.round(percentile(sorted, 0.9)),
          max: sorted[sorted.length - 1],
          mean: Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length),
        },
      });
    }
  }
  return rows;
}

const runs = [];
for (let i = 0; i < REPEAT; i += 1) {
  PLAY_SALT = SALT_SEQ[i];
  runs.push({ salt: PLAY_SALT, rows: runAcceptance(PLAY_SALT) });
}

const baseline = runs[0].rows;
const allOk = runs.every((run) => run.rows.every((row) => row.ok));

// 同一格在多次重复里的过关率范围（种子噪声）
const spread = baseline.map((row, index) => {
  const rates = runs.map((run) => run.rows[index].winRate);
  return { min: Math.min(...rates), max: Math.max(...rates) };
});

const pct = (value) => `${(value * 100).toFixed(1)}%`;
const constants =
  `BASE=${BASE_TARGET} decay=${TARGET_DECAY} ` +
  DIFFICULTIES.map(
    (preset) => `${preset.id}:factor${preset.targetFactor}/span${preset.targetSpan}/上界${targetCeiling(preset.id)}`
  ).join(' ');

const lines = [];
lines.push('# 关卡曲线校准结果');
lines.push('');
lines.push(`常数：${constants}`);
lines.push(
  `策略：${POLICY}（期望值贪心，每候选 ${SAMPLE_COUNT} 次独立抽样，评估随机流与实战随机流分离）；` +
    `每格 ${GAMES} 局 × ${REPEAT} 组独立种子；层数上限 ${MAX_CASCADE_LAYERS} 层（与 main.js 一致）。`
);
lines.push('');
lines.push('| 难度 | 关卡 | 目标 | 目标上界 | 已封顶 | 步数 | 品种 | 过关率 | 验收带 | 多次重复范围 | 理论天花板 | 结果 |');
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
baseline.forEach((row, index) => {
  const range = REPEAT > 1 ? `${pct(spread[index].min)}–${pct(spread[index].max)}` : '—';
  lines.push(
    `| ${row.difficulty} | ${row.level} | ${row.target} | ${row.targetCeilingValue} | ${row.capped ? '是' : '否'} | ${
      row.moves
    } | ${row.kinds} | ${pct(row.winRate)} | ${row.band} | ${range} | ${row.ceiling} | ${
      row.ok ? '通过' : '**不通过**'
    } |`
  );
});
lines.push('');
lines.push('终局总分分布（跑满步数，不受过关提前结束影响）：');
lines.push('');
lines.push('| 难度 | 关卡 | min | p10 | p25 | 中位 | p75 | p90 | max | 均值 |');
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const row of baseline) {
  const s = row.score;
  lines.push(
    `| ${row.difficulty} | ${row.level} | ${s.min} | ${s.p10} | ${s.p25} | ${s.median} | ${s.p75} | ${s.p90} | ${s.max} | ${s.mean} |`
  );
}
lines.push('');
lines.push('高关卡（第 304 关）目标分已收敛到上界，且远低于该步数下的理论天花板（判定「封顶后仍可过」）：');
lines.push('');
lines.push('| 难度 | 第 304 关目标 | 上界 | 步数 | 理论天花板 | 过关率下限要求 |');
lines.push('| --- | --- | --- | --- | --- | --- |');
for (const row of baseline.filter((item) => item.level === Math.max(...LEVELS))) {
  lines.push(
    `| ${row.difficulty} | ${row.target} | ${row.targetCeilingValue} | ${row.moves} | ${row.ceiling} | ≥${(
      HIGH_LEVEL_FLOOR[row.difficulty] * 100
    ).toFixed(0)}% |`
  );
}
lines.push('');
lines.push(
  `结论：${
    allOk
      ? `验收带全部落带（${REPEAT} 组独立种子重复均通过），高关卡目标分收敛到上界且未越过理论天花板`
      : '存在不通过的格子'
  }`
);

const report = lines.join('\n');
console.log(report);

if (OUT_JSON) {
  const target = path.resolve(path.dirname(fileURLToPath(import.meta.url)), OUT_JSON);
  writeFileSync(
    target,
    `${JSON.stringify(
      { constants, policy: POLICY, samples: SAMPLE_COUNT, games: GAMES, repeat: REPEAT, runs: runs.map((run) => ({ salt: run.salt, rows: run.rows })) },
      null,
      2
    )}\n`,
    'utf8'
  );
  console.log(`\nJSON 已写入 ${target}`);
}

process.exit(allOk ? 0 : 1);

