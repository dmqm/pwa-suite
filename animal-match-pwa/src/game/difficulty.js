/**
 * 难度预设：三档难度是唯一的数值旋钮。
 * 目标分、步数上限与每关品种数全部由「难度档 + 关卡号」确定性推导，
 * 关卡号只负责沿曲线递增，不再按关卡号切换品种数。
 * 常数由 tools/calibrate.mjs 按设计第 3 节验收带标定，改这里后要重跑该校准脚本。
 *
 * 目标分的增长是「增幅逐关递减、收敛到上界」的形式：
 *   target(level) = round(BASE_TARGET * targetFactor * (1 + targetSpan * (1 - TARGET_DECAY^(level-1))) / 10) * 10
 * - 第 1 关 = BASE_TARGET * targetFactor；此后每关的新增幅按 TARGET_DECAY 衰减，
 *   曲线单调不减，并在高关收敛到上界 BASE_TARGET * targetFactor * (1 + targetSpan)。
 * - 之所以不用固定涨幅：固定涨幅下目标分会无限指数增长，而每关步数最终固定为 MIN_MOVES，
 *   到某关必然出现「目标分 > 有限步数下的可达分」的数学死局；收敛到上界即天然带上了目标分上限。
 */

import { CELLS, MAX_CASCADE_LAYERS } from './board.js';
import { BASE_POINTS, MAX_COMBO_LAYER } from './scoring.js';

export const BASE_TARGET = 1000;
/** 每关新增幅的衰减系数（增幅逐关递减） */
export const TARGET_DECAY = 0.85;
export const MAX_MOVES = 20;
export const MIN_MOVES = 12;

export { MAX_CASCADE_LAYERS };

export const DIFFICULTIES = [
  { id: 'easy', name: '轻松', targetFactor: 0.65, targetSpan: 0.3, movesDelta: 5, kinds: 5 },
  { id: 'normal', name: '标准', targetFactor: 3.3, targetSpan: 0.68, movesDelta: 0, kinds: 5 },
  { id: 'hard', name: '挑战', targetFactor: 2.07, targetSpan: 0.4, movesDelta: -2, kinds: 6 },
];

export const DEFAULT_DIFFICULTY = 'easy';

export function difficultyIds() {
  return DIFFICULTIES.map((preset) => preset.id);
}

export function isDifficultyId(id) {
  return DIFFICULTIES.some((preset) => preset.id === id);
}

/** 按 id 取难度档，未知 id 回退默认（轻松）档 */
export function getDifficulty(id) {
  return DIFFICULTIES.find((preset) => preset.id === id) || DIFFICULTIES[0];
}

/**
 * 单步理论可达上限：每次消除最多清空整盘（64 枚），结算最多 MAX_CASCADE_LAYERS 层，
 * 每层得分 = 枚数 × 基础分 × min(层数, 8)。
 */
export const MAX_LAYER_MULTIPLIER_SUM = Array.from(
  { length: MAX_CASCADE_LAYERS },
  (_, index) => Math.min(index + 1, MAX_COMBO_LAYER)
).reduce((sum, value) => sum + value, 0);

export function maxReachableScore(moves) {
  const steps = Math.max(1, Math.floor(Number(moves)) || 1);
  return steps * CELLS * BASE_POINTS * MAX_LAYER_MULTIPLIER_SUM;
}

/** 该难度的目标分上界：目标分曲线渐近值的下取整（保证曲线一定收敛到它，且不会被四舍五入顶破） */
export function targetCeiling(difficultyId) {
  const preset = getDifficulty(difficultyId);
  const asymptote = BASE_TARGET * preset.targetFactor * (1 + preset.targetSpan);
  return Math.floor(asymptote / 10) * 10;
}

/**
 * 未取整的目标分曲线（数学原值）：`BASE_TARGET * targetFactor * (1 + targetSpan * (1 - TARGET_DECAY^(level-1)))`。
 * 「增幅逐关递减」是对这条原值曲线的描述；界面显示的目标分是它按 10 取整并封顶后的整数。
 */
export function targetCurve(level, difficultyId = DEFAULT_DIFFICULTY) {
  const preset = getDifficulty(difficultyId);
  const lv = Math.max(1, Math.floor(Number(level)) || 1);
  return BASE_TARGET * preset.targetFactor * (1 + preset.targetSpan * (1 - TARGET_DECAY ** (lv - 1)));
}

/**
 * 关卡参数：目标分、步数上限、品种数，由难度档 + 关卡号确定性推导。
 * - `rawTarget`：未取整的曲线原值（用于断言「增幅逐关递减」）
 * - `target`：显示用的目标分 = 原值取整到 10，并以 targetCeiling 兜底封顶（保证随关卡单调不减）
 * - 步数：每 5 关 -1，档位决定起点与上限（轻松档上限 25，标准 20，挑战 18）
 */
export function levelParams(level, difficultyId = DEFAULT_DIFFICULTY) {
  const preset = getDifficulty(difficultyId);
  const lv = Math.max(1, Math.floor(Number(level)) || 1);
  const cap = MAX_MOVES + preset.movesDelta;
  const rawTarget = targetCurve(lv, preset.id);
  const target = Math.min(Math.round(rawTarget / 10) * 10, targetCeiling(preset.id));
  const moves = Math.min(cap, Math.max(MIN_MOVES, cap - Math.floor((lv - 1) / 5)));
  return {
    level: lv,
    difficulty: preset.id,
    target,
    rawTarget,
    moves,
    kinds: preset.kinds,
    seed: (lv * 2654435761) >>> 0,
  };
}
