/** 计分：单层得分 = 消除枚数 × 基础分 × 层数，层数封顶 8 */

export const BASE_POINTS = 10;
export const MAX_COMBO_LAYER = 8;

/** 连击倍率：第 1 层 ×1，第 2 层 ×2 …… 超过 8 层按 8 倍截断 */
export function layerMultiplier(layer) {
  const value = Math.floor(Number(layer)) || 1;
  return Math.min(Math.max(1, value), MAX_COMBO_LAYER);
}

/** 单层得分 */
export function layerScore(count, layer) {
  const pieces = Math.max(0, Math.floor(Number(count)) || 0);
  return pieces * BASE_POINTS * layerMultiplier(layer);
}

/** 一次交换的总分 = 各层得分之和（layers[i] 为第 i+1 层） */
export function chainScore(layers) {
  return layers.reduce((sum, layer, index) => sum + layerScore(layer.removed.length, index + 1), 0);
}
