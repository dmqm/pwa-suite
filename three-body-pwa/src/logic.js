/**
 * 纯逻辑：答案归一化、判定、计分与进度推导。
 * 不碰 DOM 与存储，便于用 Node 直接断言。
 */

import { CHAPTERS, SCENES, SCENES_BY_ID } from './data/chapters.js';
import { CODEX } from './data/codex.js';
import { ACHIEVEMENTS } from './data/achievements.js';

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

function toIdList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (typeof value === 'string') {
    return value
      .split(/[,，\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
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

  if (interaction.type === 'ordering') {
    const given = toIdList(raw);
    const answer = Array.isArray(interaction.answer) ? interaction.answer.map(String) : [];
    return given.length === answer.length && given.every((id, index) => id === answer[index]);
  }

  if (interaction.type === 'multi') {
    const given = new Set(toIdList(raw));
    const answer = new Set((interaction.answers || []).map(String));
    if (given.size !== answer.size) return false;
    for (const id of given) if (!answer.has(id)) return false;
    return true;
  }

  if (interaction.type === 'match') {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    const answer = interaction.answer || {};
    const keys = Object.keys(answer);
    if (keys.length === 0) return false;
    return keys.every((key) => normalizeChoice(raw[key]) === String(answer[key]));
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

export function unlockedCodexIds(scenes, observed = {}) {
  const ids = new Set();
  for (const sceneId of Object.keys(scenes || {})) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (!scene) continue;
    for (const id of scene.codex) ids.add(id);
  }
  for (const [sceneId, list] of Object.entries(observed || {})) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (!scene || !Array.isArray(scene.observations) || !Array.isArray(list)) continue;
    const seen = new Set(list);
    for (const observation of scene.observations) {
      if (observation.codex && seen.has(observation.id)) ids.add(observation.codex);
    }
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

/** 全部场景观察点总数 */
export function totalObservationCount() {
  return SCENES.reduce((sum, scene) => sum + ((scene.observations || []).length), 0);
}

/** 已观察的观察点总数（只统计当前数据中存在的场景与观察点） */
export function observedCount(observed = {}) {
  let count = 0;
  for (const [sceneId, list] of Object.entries(observed || {})) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (!scene || !Array.isArray(scene.observations) || !Array.isArray(list)) continue;
    const known = new Set(scene.observations.map((item) => item.id));
    for (const id of list) if (known.has(id)) count += 1;
  }
  return count;
}

/** 由存档派生成就列表与解锁数量 */
export function achievementSnapshot(state = {}) {
  const scenes = state.scenes || {};
  const observed = state.observed || {};
  const endingsSeen = Array.isArray(state.endingsSeen) ? state.endingsSeen : [];
  const codexUnlocked = unlockedCodexIds(scenes, observed);
  const firstTryCount = Object.values(scenes).filter((record) => record && record.firstTry).length;
  const types = new Set();
  for (const sceneId of Object.keys(scenes)) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (scene && scene.interaction) types.add(scene.interaction.type);
  }
  const observedTotal = observedCount(observed);
  const observedAll = totalObservationCount();
  const cutsceneCompleted = SCENES.filter((scene) => scene.cutscene && scenes[scene.id]).length;

  const unlocked = new Set();
  for (const item of ACHIEVEMENTS) {
    let ok = false;
    if (item.kind === 'chapter') {
      const chapter = CHAPTERS.find((entry) => entry.id === item.target);
      ok = isChapterComplete(chapter, scenes);
    } else if (item.kind === 'codex') {
      ok = codexUnlocked.size >= Math.ceil((CODEX.length * item.target) / 100);
    } else if (item.kind === 'firstTry') {
      ok = firstTryCount >= item.target;
    } else if (item.kind === 'types') {
      ok = types.size >= item.target;
    } else if (item.kind === 'observed') {
      ok = observedTotal >= item.target;
    } else if (item.kind === 'observedAll') {
      ok = observedAll > 0 && observedTotal >= observedAll;
    } else if (item.kind === 'cutscenes') {
      ok = cutsceneCompleted >= item.target;
    } else if (item.kind === 'endings') {
      ok = endingsSeen.length >= item.target;
    }
    if (ok) unlocked.add(item.id);
  }

  return {
    unlocked,
    count: unlocked.size,
    total: ACHIEVEMENTS.length,
    list: ACHIEVEMENTS.map((item) => ({ ...item, unlocked: unlocked.has(item.id) })),
    meta: {
      codexUnlocked: codexUnlocked.size,
      firstTryCount,
      types: types.size,
      observedTotal,
      observedAll,
      cutsceneCompleted,
      endingsSeen: endingsSeen.length,
    },
  };
}
