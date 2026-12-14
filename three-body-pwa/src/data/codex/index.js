/**
 * 档案聚合：旧版四类基础档案 + 各章新增档案，派生索引与计数。
 */

import categories from './categories.js';
import entries0 from './person.js';
import entries1 from './event.js';
import entries2 from './concept.js';
import entries3 from './place.js';
import chapter0 from './chapters/prologue.js';
import chapter1 from './chapters/crisis.js';
import chapter2 from './chapters/deterrence.js';
import chapter3 from './chapters/dark-forest.js';
import chapter4 from './chapters/broadcast.js';
import chapter5 from './chapters/bunker.js';
import chapter6 from './chapters/galaxy.js';
import chapter7 from './chapters/zero.js';

export const CODEX_CATEGORIES = categories;

export const CODEX = [
  ...entries0,
  ...entries1,
  ...entries2,
  ...entries3,
  ...chapter0,
  ...chapter1,
  ...chapter2,
  ...chapter3,
  ...chapter4,
  ...chapter5,
  ...chapter6,
  ...chapter7,
];

export const CODEX_BY_ID = new Map(CODEX.map((entry) => [entry.id, entry]));

export const CATEGORY_NAME = new Map(CODEX_CATEGORIES.map((c) => [c.id, c.name]));

export const CODEX_COUNTS = CODEX_CATEGORIES.reduce((acc, category) => {
  acc[category.id] = CODEX.filter((entry) => entry.category === category.id).length;
  return acc;
}, {});
