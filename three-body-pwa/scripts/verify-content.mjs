#!/usr/bin/env node
/**
 * 内容自检：章节 / 场景 / 档案的 id 唯一性、奖励联动、交互答案完整性。
 * 零依赖，直接运行：npm run verify:content
 */

import { CHAPTERS, SCENES, SCENES_BY_ID } from '../src/data/chapters.js';
import { CODEX, CODEX_BY_ID, CODEX_CATEGORIES } from '../src/data/codex.js';

const errors = [];
const fail = (message) => errors.push(message);

function assertUnique(ids, label) {
  const seen = new Set();
  for (const id of ids) {
    if (!id) fail(`${label}存在空 id`);
    else if (seen.has(id)) fail(`${label} id 重复：${id}`);
    seen.add(id);
  }
}

const chapterIds = CHAPTERS.map((chapter) => chapter.id);
const sceneIds = SCENES.map((scene) => scene.id);
const codexIds = CODEX.map((entry) => entry.id);

assertUnique(chapterIds, '章节');
assertUnique(sceneIds, '场景');
assertUnique(codexIds, '档案');

if (CHAPTERS.length === 0) fail('没有任何章节');
if (CODEX.length < 30) fail(`档案数量不足 30：${CODEX.length}`);

const categoryIds = new Set(CODEX_CATEGORIES.map((category) => category.id));
const referencedCodex = new Set();

for (const chapter of CHAPTERS) {
  if (!chapter.name || !chapter.period || !chapter.intro) {
    fail(`章节 ${chapter.id} 缺少名称/年代/简介`);
  }
  if (!Array.isArray(chapter.scenes) || chapter.scenes.length === 0) {
    fail(`章节 ${chapter.id} 没有场景`);
    continue;
  }
  if (chapter.scenes.length > 4) {
    fail(`章节 ${chapter.id} 场景超过 4 个：${chapter.scenes.length}`);
  }

  for (const scene of chapter.scenes) {
    const where = `场景 ${scene.id}`;
    if (!scene.title || !scene.place || !scene.time) fail(`${where} 缺少标题/地点/时间`);
    if (!Array.isArray(scene.paragraphs) || scene.paragraphs.length === 0) {
      fail(`${where} 没有叙事段落`);
    }

    const interaction = scene.interaction;
    if (!interaction) {
      fail(`${where} 缺少交互`);
    } else if (!['choice', 'text', 'number'].includes(interaction.type)) {
      fail(`${where} 交互类型非法：${interaction.type}`);
    } else if (!interaction.prompt || !interaction.hint || !interaction.success) {
      fail(`${where} 交互缺少题干/提示/成功反馈`);
    } else if (interaction.type === 'choice') {
      const options = interaction.options || [];
      if (options.length < 2) fail(`${where} 选项少于 2 个`);
      const optionIds = options.map((option) => option.id);
      assertUnique(optionIds, `${where} 选项`);
      if (!optionIds.includes(interaction.answer)) {
        fail(`${where} 正确答案不在选项中：${interaction.answer}`);
      }
      for (const option of options) {
        if (!option.label) fail(`${where} 选项 ${option.id} 缺少文案`);
      }
    } else if (interaction.type === 'text') {
      const answers = Array.isArray(interaction.answers)
        ? interaction.answers
        : [interaction.answer, ...(interaction.aliases || [])];
      if (answers.filter(Boolean).length === 0) fail(`${where} 文本答案为空`);
    } else if (!Number.isFinite(interaction.answer)) {
      fail(`${where} 数值答案非法`);
    }

    if (!Array.isArray(scene.codex) || scene.codex.length === 0) {
      fail(`${where} 没有档案奖励`);
    } else {
      for (const id of scene.codex) {
        if (!CODEX_BY_ID.has(id)) fail(`${where} 奖励了不存在的档案：${id}`);
        referencedCodex.add(id);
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
  console.log(`  分类：${categories}`);
  console.log(`  场景 id 示例：${SCENES_BY_ID.size} 条索引 · ${SCENES[0].id} … ${SCENES[SCENES.length - 1].id}`);
}
