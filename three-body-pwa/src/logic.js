/**
 * 纯逻辑：答案归一化、判定、计分与进度推导。
 * 不碰 DOM 与存储，便于用 Node 直接断言。
 */

import { SCENES_BY_ID } from './data/chapters.js';

/** 全半角、大小写、空白与中英文标点都不应影响文本答案 */
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s　]+/g, '')
    .replace(/[，。！？、；：,.!?;:'"“”‘’（）()《》【】\[\]{}<>—–\-_/\\|~`·…]/g, '');
}

/** 从「647 号」这类输入里取出数字；没有数字返回 null */
export function parseNumber(value) {
  const match = String(value ?? '')
    .replace(/[，,]/g, '')
    .match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const number = Number(match[0]);
  return Number.isFinite(number) ? number : null;
}

export function normalizeChoice(value) {
  return String(value ?? '').trim();
}

export function checkAnswer(interaction, raw) {
  if (!interaction || typeof interaction !== 'object') return false;

  if (interaction.type === 'choice') {
    return normalizeChoice(raw) === interaction.answer;
  }

  if (interaction.type === 'text') {
    const target = normalizeText(raw);
    if (!target) return false;
    const list = Array.isArray(interaction.answers)
      ? interaction.answers
      : [interaction.answer, ...(interaction.aliases || [])];
    const answers = list.filter(Boolean).map(normalizeText);
    return answers.includes(target);
  }

  if (interaction.type === 'number') {
    const value = parseNumber(raw);
    if (value === null) return false;
    const tolerance = Number.isFinite(interaction.tolerance) ? interaction.tolerance : 0.01;
    return Math.abs(value - interaction.answer) <= tolerance;
  }

  return false;
}

export function scenePoints(record) {
  if (!record) return 0;
  return 100 + (record.firstTry ? 50 : 0);
}

export function totalPoints(scenes) {
  return Object.values(scenes || {}).reduce((sum, record) => sum + scenePoints(record), 0);
}

export function isChapterComplete(chapter, scenes) {
  return Boolean(chapter) && chapter.scenes.every((scene) => Boolean(scenes[scene.id]));
}

export function isChapterUnlocked(chapterIndex, chapters, scenes) {
  if (chapterIndex <= 0) return true;
  return isChapterComplete(chapters[chapterIndex - 1], scenes);
}

export function firstIncompleteScene(chapter, scenes) {
  if (!chapter) return null;
  return chapter.scenes.find((scene) => !scenes[scene.id]) || null;
}

export function chapterStats(chapter, scenes) {
  if (!chapter) {
    return { total: 0, completed: 0, firstTry: 0, codex: 0, points: 0 };
  }
  const completedScenes = chapter.scenes.filter((scene) => scenes[scene.id]);
  const codex = new Set();
  for (const scene of completedScenes) {
    for (const id of scene.codex) codex.add(id);
  }
  return {
    total: chapter.scenes.length,
    completed: completedScenes.length,
    firstTry: completedScenes.filter((scene) => scenes[scene.id].firstTry).length,
    codex: codex.size,
    points: completedScenes.reduce((sum, scene) => sum + scenePoints(scenes[scene.id]), 0),
  };
}

export function unlockedCodexIds(scenes) {
  const ids = new Set();
  for (const sceneId of Object.keys(scenes || {})) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (!scene) continue;
    for (const id of scene.codex) ids.add(id);
  }
  return ids;
}

export function completedSceneCount(scenes) {
  return Object.keys(scenes || {}).length;
}

/** 当前最值得继续的场景：第一个未完成章节里的第一个未完成场景 */
export function resumeTarget(chapters, scenes) {
  for (let index = 0; index < chapters.length; index += 1) {
    if (!isChapterUnlocked(index, chapters, scenes)) continue;
    const scene = firstIncompleteScene(chapters[index], scenes);
    if (scene) return { chapter: chapters[index], chapterIndex: index, scene };
    if (!isChapterComplete(chapters[index], scenes)) continue;
  }
  return null;
}
