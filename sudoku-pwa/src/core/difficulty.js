// 四个难度档位定义（顺序固定：由易到难，线索数递减）。

export const DIFFICULTIES = Object.freeze([
  Object.freeze({
    id: 'easy',
    name: '入门',
    description: '熟悉规则，轻松热身',
    clueRange: Object.freeze([38, 42]),
    bestTargetMs: 180000,
  }),
  Object.freeze({
    id: 'medium',
    name: '进阶',
    description: '观察候选，稳步推进',
    clueRange: Object.freeze([32, 36]),
    bestTargetMs: 420000,
  }),
  Object.freeze({
    id: 'hard',
    name: '挑战',
    description: '线索收紧，层层排除',
    clueRange: Object.freeze([27, 31]),
    bestTargetMs: 720000,
  }),
  Object.freeze({
    id: 'expert',
    name: '大师',
    description: '极简线索，纯逻辑推演',
    clueRange: Object.freeze([23, 27]),
    bestTargetMs: 1200000,
  }),
]);

export const DEFAULT_DIFFICULTY = 'easy';

/** 按固定顺序返回四个难度 id。 */
export function difficultyIds() {
  return DIFFICULTIES.map((item) => item.id);
}

/** 按 id 取难度定义；未知 id 回退到入门（easy）。 */
export function getDifficulty(id) {
  return (
    DIFFICULTIES.find((item) => item.id === id) ||
    DIFFICULTIES.find((item) => item.id === DEFAULT_DIFFICULTY) ||
    DIFFICULTIES[0]
  );
}
