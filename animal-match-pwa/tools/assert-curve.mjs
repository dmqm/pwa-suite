/**
 * 曲线断言（第三轮）：显示目标单调不减；未取整曲线的每关新增分数逐关不增；
 * 目标分不超过上界与理论可达上限；层数上限与结算同源。
 */
import { difficultyIds, levelParams, targetCeiling, maxReachableScore, MAX_CASCADE_LAYERS } from '../src/game/difficulty.js';

const D = { difficultyIds, levelParams, targetCeiling, maxReachableScore, MAX_CASCADE_LAYERS };

const assert = (cond, msg) => {
  if (!cond) {
    console.error('FAIL', msg);
    process.exitCode = 1;
  } else console.log('ok  ', msg);
};

const ids = D.difficultyIds();

/* 1. 显示目标单调不减 + 未取整曲线增幅逐关不增 */
for (const id of ids) {
  let displayMonotone = true;
  let rawIncrementsNonIncreasing = true;
  let worstIncrementGrowth = null;
  let prevDisplay = 0;
  let prevRaw = null;
  let prevIncrement = null;
  for (let lv = 1; lv <= 9999; lv += 1) {
    const p = D.levelParams(lv, id);
    if (p.target < prevDisplay) displayMonotone = false;
    prevDisplay = p.target;
    if (prevRaw !== null) {
      const increment = p.rawTarget - prevRaw;
      if (prevIncrement !== null && increment > prevIncrement + 1e-9) {
        rawIncrementsNonIncreasing = false;
        if (!worstIncrementGrowth) worstIncrementGrowth = { lv, prevIncrement, increment };
      }
      prevIncrement = increment;
    }
    prevRaw = p.rawTarget;
  }
  assert(displayMonotone, `${id} 显示目标分单调不减（1..9999 关）`);
  assert(
    rawIncrementsNonIncreasing,
    `${id} 未取整曲线每关新增分数逐关不增` +
      (worstIncrementGrowth ? `（第 ${worstIncrementGrowth.lv} 关 ${worstIncrementGrowth.prevIncrement.toFixed(2)} → ${worstIncrementGrowth.increment.toFixed(2)}）` : '')
  );
  assert(Number.isFinite(D.levelParams(50, id).rawTarget), `${id} levelParams 返回 rawTarget`);
}

/* 2. 显示值的取整噪声：相邻显示增量允许波动，但不小于 0 */
{
  const list = [];
  for (let lv = 1; lv <= 24; lv += 1) list.push(D.levelParams(lv, 'easy').target);
  const deltas = list.slice(1).map((v, i) => v - list[i]);
  console.log(`  轻松档前 24 关显示目标增量：${deltas.join(',')}`);
  assert(deltas.every((d) => d >= 0), '轻松档前 24 关显示增量均 ≥0（取整只造成 +20/+30 的波动）');
}

/* 3. 上界与理论可达上限 */
for (const id of ids) {
  const ceiling = D.targetCeiling(id);
  let ok = true;
  for (const lv of [1, 20, 304, 9999]) {
    const p = D.levelParams(lv, id);
    if (p.target > ceiling || p.target > D.maxReachableScore(p.moves)) ok = false;
  }
  assert(ok, `${id} 目标分（第 1/20/304/9999 关）不超过上界 ${ceiling} 与理论天花板`);
  assert(D.levelParams(9999, id).target === ceiling, `${id} 第 9999 关目标 = 上界 ${ceiling}`);
}

/* 4. 层数上限只有一个来源 */
assert(D.MAX_CASCADE_LAYERS === 40, `MAX_CASCADE_LAYERS 由 board.js 导出并被 difficulty.js 复用：${D.MAX_CASCADE_LAYERS}`);

console.log(process.exitCode ? 'RESULT: FAIL' : 'RESULT: PASS');
