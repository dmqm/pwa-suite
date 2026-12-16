#!/usr/bin/env node
/**
 * 内容自检：章节 / 场景 / 档案 / 观察点 / 交互 / 过场目录的结构校验。
 * 零依赖，直接运行：npm run verify:content
 * 体量阈值（8 章、50 场景、120 档案、3 万字）用 STRICT_CONTENT=1 开启。
 */

import { CHAPTERS, SCENES, SCENES_BY_ID } from '../src/data/chapters.js';
import { CODEX, CODEX_BY_ID, CODEX_CATEGORIES } from '../src/data/codex.js';
import { CUTSCENE_IDS } from '../src/cutscene/catalog.js';
import { MINIGAME_GAMES, validateMinigame } from '../src/minigame/logic.js';

const STRICT = process.env.STRICT_CONTENT === '1';
const errors = [];
const fail = (message) => errors.push(message);

const INTERACTION_TYPES = ['choice', 'text', 'number', 'ordering', 'multi', 'match', 'minigame'];
const CLASSIC_INTERACTION_TYPES = ['choice', 'text', 'number', 'ordering', 'multi', 'match'];
const CUTSCENE_SET = new Set(CUTSCENE_IDS);
const usedInteractionTypes = new Set();

function assertUnique(ids, label) {
  const seen = new Set();
  for (const id of ids) {
    if (!id) fail(`${label}存在空 id`);
    else if (seen.has(id)) fail(`${label} id 重复：${id}`);
    seen.add(id);
  }
}

function hanCount(text) {
  return (String(text).match(/[一-龥]/g) || []).length;
}

function sceneChars(scene) {
  return (scene.paragraphs || []).reduce((sum, p) => sum + hanCount(p), 0);
}

function validateChoiceOptions(where, options, answer) {
  if (!Array.isArray(options) || options.length < 2) {
    fail(`${where} 选项少于 2 个`);
    return;
  }
  const ids = options.map((option) => option.id);
  assertUnique(ids, `${where} 选项`);
  if (!ids.includes(answer)) fail(`${where} 正确答案不在选项中：${answer}`);
  for (const option of options) {
    if (!option.id || !option.label) fail(`${where} 选项缺少 id 或文案`);
  }
}

function validateInteraction(where, scene) {
  const interaction = scene.interaction;
  if (!interaction || typeof interaction !== 'object') {
    fail(`${where} 缺少交互`);
    return;
  }
  if (!INTERACTION_TYPES.includes(interaction.type)) {
    fail(`${where} 交互类型非法：${interaction.type}`);
    return;
  }
  usedInteractionTypes.add(interaction.type);
  if (!interaction.prompt || !interaction.hint || !interaction.success) {
    fail(`${where} 交互缺少题干/提示/成功反馈`);
  }

  if (interaction.type === 'minigame') {
    for (const error of validateMinigame(interaction)) fail(`${where} ${error}`);
    return;
  }

  if (interaction.type === 'choice') {
    validateChoiceOptions(where, interaction.options, interaction.answer);
  } else if (interaction.type === 'text') {
    const answers = Array.isArray(interaction.answers)
      ? interaction.answers
      : [interaction.answer, ...(interaction.aliases || [])];
    if (answers.filter(Boolean).length === 0) fail(`${where} 文本答案为空`);
  } else if (interaction.type === 'number') {
    if (!Number.isFinite(interaction.answer)) fail(`${where} 数值答案非法`);
  } else if (interaction.type === 'ordering') {
    const items = interaction.items || [];
    if (items.length < 2) fail(`${where} 排序项少于 2 个`);
    const ids = items.map((item) => item.id);
    assertUnique(ids, `${where} 排序项`);
    for (const item of items) {
      if (!item.id || !item.label) fail(`${where} 排序项缺少 id 或文案`);
    }
    const answer = interaction.answer || [];
    if (!Array.isArray(answer) || answer.length !== items.length) {
      fail(`${where} 排序答案长度与项数不一致`);
    } else {
      assertUnique(answer, `${where} 排序答案`);
      for (const id of answer) {
        if (!ids.includes(id)) fail(`${where} 排序答案含未知项：${id}`);
      }
    }
  } else if (interaction.type === 'multi') {
    validateChoiceOptions(where, interaction.options, interaction.options?.[0]?.id);
    const ids = new Set((interaction.options || []).map((option) => option.id));
    const answers = interaction.answers || [];
    if (!Array.isArray(answers) || answers.length === 0) fail(`${where} 多选答案为空`);
    else {
      assertUnique(answers, `${where} 多选答案`);
      for (const id of answers) {
        if (!ids.has(id)) fail(`${where} 多选答案含未知选项：${id}`);
      }
    }
  } else if (interaction.type === 'match') {
    const left = interaction.left || [];
    const right = interaction.right || [];
    if (left.length < 2 || right.length < 2) fail(`${where} 配对左右项少于 2 个`);
    assertUnique(left.map((item) => item.id), `${where} 配对左项`);
    assertUnique(right.map((item) => item.id), `${where} 配对右项`);
    for (const item of [...left, ...right]) {
      if (!item.id || !item.label) fail(`${where} 配对项缺少 id 或文案`);
    }
    const answer = interaction.answer || {};
    const leftIds = new Set(left.map((item) => item.id));
    const rightIds = new Set(right.map((item) => item.id));
    const used = new Set();
    for (const id of leftIds) {
      const target = answer[id];
      if (!target) fail(`${where} 配对答案缺少左项：${id}`);
      else if (!rightIds.has(target)) fail(`${where} 配对答案指向未知右项：${target}`);
      else if (used.has(target)) fail(`${where} 配对右项重复使用：${target}`);
      else used.add(target);
    }
    for (const key of Object.keys(answer)) {
      if (!leftIds.has(key)) fail(`${where} 配对答案含未知左项：${key}`);
    }
  }
}

const chapterIds = CHAPTERS.map((chapter) => chapter.id);
const sceneIds = SCENES.map((scene) => scene.id);
const codexIds = CODEX.map((entry) => entry.id);

assertUnique(chapterIds, '章节');
assertUnique(sceneIds, '场景');
assertUnique(codexIds, '档案');

if (CHAPTERS.length === 0) fail('没有任何章节');
if (STRICT && CODEX.length < 120) fail(`档案数量不足 120：${CODEX.length}`);
else if (CODEX.length < 30) fail(`档案数量不足 30：${CODEX.length}`);

const categoryIds = new Set(CODEX_CATEGORIES.map((category) => category.id));
const referencedCodex = new Set();
const usedCutscenes = new Set();
let totalChars = 0;
let totalParagraphs = 0;
const chapterMinigameCounts = new Map();

for (const chapter of CHAPTERS) {
  if (!chapter.name || !chapter.period || !chapter.intro) {
    fail(`章节 ${chapter.id} 缺少名称/年代/简介`);
  }
  if (!Array.isArray(chapter.scenes) || chapter.scenes.length === 0) {
    fail(`章节 ${chapter.id} 没有场景`);
    continue;
  }
  if (STRICT && (chapter.scenes.length < 5 || chapter.scenes.length > 9)) {
    fail(`章节 ${chapter.id} 场景数应在 5–9 之间：${chapter.scenes.length}`);
  } else if (chapter.scenes.length > 12) {
    fail(`章节 ${chapter.id} 场景超过 12 个：${chapter.scenes.length}`);
  }

  if (chapter.decision) {
    const d = chapter.decision;
    if (!d.key || !d.prompt || !Array.isArray(d.options) || d.options.length < 2) {
      fail(`章节 ${chapter.id} 的 decision 结构不完整`);
    } else {
      assertUnique(d.options.map((option) => option.id), `章节 ${chapter.id} 抉择选项`);
      for (const option of d.options) {
        if (!option.id || !option.label) fail(`章节 ${chapter.id} 抉择选项缺少 id 或文案`);
      }
    }
  }

  const minigameCount = chapter.scenes.filter(
    (scene) => scene.interaction && scene.interaction.type === 'minigame'
  ).length;
  chapterMinigameCounts.set(chapter.id, minigameCount);

  for (const scene of chapter.scenes) {
    const where = `场景 ${scene.id}`;
    if (!scene.title || !scene.place || !scene.time) fail(`${where} 缺少标题/地点/时间`);
    if (!Array.isArray(scene.paragraphs) || scene.paragraphs.length === 0) {
      fail(`${where} 没有叙事段落`);
    }

    const chars = sceneChars(scene);
    totalChars += chars;
    totalParagraphs += (scene.paragraphs || []).length;
    if (STRICT) {
      if (chars < 450 || chars > 800) fail(`${where} 汉字数应在 450–800：${chars}`);
      if (scene.paragraphs.length < 5 || scene.paragraphs.length > 7) {
        fail(`${where} 段落数应在 5–7：${scene.paragraphs.length}`);
      }
    }

    validateInteraction(where, scene);

    if (!Array.isArray(scene.codex) || scene.codex.length === 0) {
      fail(`${where} 没有档案奖励`);
    } else {
      for (const id of scene.codex) {
        if (!CODEX_BY_ID.has(id)) fail(`${where} 奖励了不存在的档案：${id}`);
        referencedCodex.add(id);
      }
    }

    if (scene.observations !== undefined) {
      if (!Array.isArray(scene.observations)) {
        fail(`${where} observations 不是数组`);
      } else {
        if (STRICT && (scene.observations.length < 2 || scene.observations.length > 3)) {
          fail(`${where} 观察点应为 2–3 个：${scene.observations.length}`);
        }
        assertUnique(
          scene.observations.map((item) => item.id),
          `${where} 观察点`
        );
        for (const observation of scene.observations) {
          if (!observation.id || !observation.label || !observation.text) {
            fail(`${where} 观察点缺少 id/label/text`);
          }
          if (observation.codex) {
            if (!CODEX_BY_ID.has(observation.codex)) {
              fail(`${where} 观察点解锁了不存在的档案：${observation.codex}`);
            }
            referencedCodex.add(observation.codex);
          }
        }
      }
    } else if (STRICT) {
      fail(`${where} 缺少观察点`);
    }

    if (scene.cutscene) {
      usedCutscenes.add(scene.cutscene);
      if (!CUTSCENE_SET.has(scene.cutscene)) {
        fail(`${where} 引用了不存在的过场：${scene.cutscene}`);
      }
    }
  }
}

for (const entry of CODEX) {
  if (!entry.title || !entry.summary || !entry.detail) {
    fail(`档案 ${entry.id} 缺少标题/摘要/正文`);
  }
  if (!categoryIds.has(entry.category)) {
    fail(`档案 ${entry.id} 分类非法：${entry.category}`);
  }
  if (!referencedCodex.has(entry.id)) {
    fail(`档案 ${entry.id} 没有被任何场景解锁`);
  }
  if (entry.related !== undefined) {
    if (!Array.isArray(entry.related)) fail(`档案 ${entry.id} related 不是数组`);
    else {
      const seen = new Set();
      for (const id of entry.related) {
        if (id === entry.id) fail(`档案 ${entry.id} 关联了自身`);
        if (seen.has(id)) fail(`档案 ${entry.id} 关联重复：${id}`);
        seen.add(id);
        if (!CODEX_BY_ID.has(id)) fail(`档案 ${entry.id} 关联了不存在的档案：${id}`);
      }
    }
  }
  if (STRICT && !entry.era) fail(`档案 ${entry.id} 缺少纪元 era`);
  if (STRICT && !Array.isArray(entry.related)) fail(`档案 ${entry.id} 缺少 related 数组`);
}

if (STRICT) {
  if (CHAPTERS.length !== 8) fail(`章节数应为 8：${CHAPTERS.length}`);
  if (SCENES.length !== 50) fail(`场景数应为 50：${SCENES.length}`);
  if (totalChars < 30000) fail(`正文汉字总数不足 30,000：${totalChars}`);
  const minimums = { person: 28, event: 40, concept: 30, place: 22 };
  for (const [id, min] of Object.entries(minimums)) {
    const count = CODEX.filter((entry) => entry.category === id).length;
    if (count < min) fail(`分类 ${id} 档案不足 ${min}：${count}`);
  }
  if (CUTSCENE_IDS.length !== 8) fail(`过场目录应为 8 项：${CUTSCENE_IDS.length}`);
  for (const id of CUTSCENE_IDS) {
    if (!usedCutscenes.has(id)) fail(`过场 ${id} 未被任何场景引用`);
  }
  for (const id of usedCutscenes) {
    if (!CUTSCENE_SET.has(id)) fail(`场景引用了目录外的过场：${id}`);
  }
  for (const chapter of CHAPTERS) {
    if ((chapterMinigameCounts.get(chapter.id) || 0) < 1) {
      fail(`章节 ${chapter.id} 至少需要 1 个 minigame 场景`);
    }
  }
  const minigameScenes = SCENES.filter((scene) => scene.interaction.type === 'minigame');
  if (minigameScenes.length < 8) fail(`minigame 场景不足 8 个：${minigameScenes.length}`);
  const usedGames = new Set(minigameScenes.map((scene) => scene.interaction.game));
  for (const game of MINIGAME_GAMES) {
    if (!usedGames.has(game)) fail(`小游戏机制未被任何场景使用：${game}`);
  }
  for (const type of CLASSIC_INTERACTION_TYPES) {
    if (!usedInteractionTypes.has(type)) fail(`既有交互类型没有场景使用：${type}`);
  }
}

if (errors.length > 0) {
  console.error(`内容自检失败（${errors.length} 项）：`);
  for (const error of errors) console.error(`  ✗ ${error}`);
  process.exitCode = 1;
} else {
  const categories = CODEX_CATEGORIES.map(
    (category) => `${category.name} ${CODEX.filter((entry) => entry.category === category.id).length}`
  ).join(' · ');
  console.log('内容自检通过');
  console.log(`  章节 ${CHAPTERS.length} · 场景 ${SCENES.length} · 档案 ${CODEX.length}`);
  console.log(`  正文 ${totalChars} 汉字 · ${totalParagraphs} 段 · 过场 ${usedCutscenes.size}/${CUTSCENE_IDS.length}`);
  console.log(`  分类：${categories}`);
  console.log(`  场景 id 示例：${SCENES_BY_ID.size} 条索引 · ${SCENES[0].id} … ${SCENES[SCENES.length - 1].id}`);
}
