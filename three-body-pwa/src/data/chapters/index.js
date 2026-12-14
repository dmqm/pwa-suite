/**
 * 章节聚合：按时间线顺序导入各章，并派生场景索引。
 * 新增章节只需增加一个文件与一行 import / 数组项。
 */

import chapter0 from './prologue.js';
import chapter1 from './crisis.js';
import chapter2 from './deterrence.js';
import chapter3 from './dark-forest.js';
import chapter4 from './broadcast.js';
import chapter5 from './bunker.js';
import chapter6 from './galaxy.js';
import chapter7 from './zero.js';

export const CHAPTERS = [
  chapter0,
  chapter1,
  chapter2,
  chapter3,
  chapter4,
  chapter5,
  chapter6,
  chapter7,
];

/** 场景平铺，附带所属章节信息 */
export const SCENES = CHAPTERS.flatMap((chapter) =>
  chapter.scenes.map((scene, index) => ({
    ...scene,
    chapterId: chapter.id,
    chapterName: chapter.name,
    chapterShortName: chapter.shortName,
    index,
    total: chapter.scenes.length,
  }))
);

export const SCENES_BY_ID = new Map(SCENES.map((scene) => [scene.id, scene]));

export const CHAPTERS_BY_ID = new Map(CHAPTERS.map((chapter) => [chapter.id, chapter]));

/** 档案 → 来源场景/章节，用于图鉴详情（含观察点隐藏档案） */
export const CODEX_SOURCE = new Map();
function recordSource(codexId, scene) {
  if (!CODEX_SOURCE.has(codexId)) {
    CODEX_SOURCE.set(codexId, {
      sceneId: scene.id,
      chapterId: scene.chapterId,
      chapterName: scene.chapterName,
    });
  }
}
for (const scene of SCENES) {
  for (const codexId of scene.codex || []) recordSource(codexId, scene);
}
for (const scene of SCENES) {
  for (const observation of scene.observations || []) {
    if (observation.codex) recordSource(observation.codex, scene);
  }
}
