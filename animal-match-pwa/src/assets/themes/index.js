/**
 * 主题注册表。
 * 新增一种动物 = 加一个「不少于 8 个品种」的数据文件并登记到 SOURCES，游戏逻辑零改动。
 * 启动时校验：品种数不少于 MIN_SPECIES、主题内品种 id 唯一、字段类型正确、所有部件取值都在
 * svg.js 导出的 PART_VOCAB 词表内；非法主题被忽略，重复主题 id 只保留先出现的那个。
 * 未知主题 id 回退到第一个合法主题。
 * 每关启用哪些品种由 activeSpeciesIds() 按「关卡号 + 启用数量」种子洗牌决定，棋盘只存局部索引 0..kinds-1。
 */

import cat from './cat.js';
import dog from './dog.js';
import bird from './bird.js';
import { PART_VOCAB } from '../svg.js';
import { mulberry32 } from '../../game/level.js';

export const MIN_SPECIES = 8;

const hasPart = (vocab, value) => typeof value === 'string' && vocab.includes(value);
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** 校验一个主题，合法返回 null，非法返回原因字符串 */
export function validateTheme(theme) {
  if (!theme || typeof theme !== 'object') return '主题必须是对象';
  if (typeof theme.id !== 'string' || !theme.id) return '主题缺少 id';
  if (typeof theme.name !== 'string' || !theme.name) return `主题 ${theme.id} 缺少 name`;
  if (!Array.isArray(theme.species)) return `主题 ${theme.id} 缺少 species`;
  if (theme.species.length < MIN_SPECIES) {
    return `主题 ${theme.id} 的品种数不能少于 ${MIN_SPECIES}（当前 ${theme.species.length}）`;
  }

  const seen = new Set();
  for (const species of theme.species) {
    if (!species || typeof species !== 'object') return `主题 ${theme.id} 含非法品种`;
    if (typeof species.id !== 'string' || !species.id) return `主题 ${theme.id} 有品种缺少 id`;
    if (seen.has(species.id)) return `主题 ${theme.id} 的品种 id 重复: ${species.id}`;
    seen.add(species.id);
    if (typeof species.name !== 'string' || !species.name) return `品种 ${species.id} 缺少 name`;
    if (typeof species.color !== 'string' || !species.color) return `品种 ${species.id} 缺少 color`;
    if (!hasPart(PART_VOCAB.face, species.face)) {
      return `品种 ${species.id} 的 face 非法: ${species.face}`;
    }
    if (!hasPart(PART_VOCAB.pattern, species.pattern)) {
      return `品种 ${species.id} 的 pattern 非法: ${species.pattern}`;
    }
    if (!hasPart(PART_VOCAB.ear, species.ear)) {
      return `品种 ${species.id} 的 ear 非法: ${species.ear}`;
    }
    if (!species.eye || typeof species.eye !== 'object' || typeof species.eye.color !== 'string' || !species.eye.color) {
      return `品种 ${species.id} 的 eye 必须是 { color, shape }`;
    }
    if (!hasPart(PART_VOCAB.eyeShape, species.eye.shape)) {
      return `品种 ${species.id} 的 eye.shape 非法: ${species.eye.shape}`;
    }
    // muzzle 允许缺省（旧数据在渲染层按主题回退 cat/dog），但只要给出就必须在词表内
    if (species.muzzle != null && !hasPart(PART_VOCAB.muzzle, species.muzzle)) {
      return `品种 ${species.id} 的 muzzle 非法: ${species.muzzle}`;
    }
    if (species.crest != null && !hasPart(PART_VOCAB.crest, species.crest)) {
      return `品种 ${species.id} 的 crest 非法: ${species.crest}`;
    }
    if (species.muzzle === 'beak') {
      if (!species.beak || typeof species.beak !== 'object') {
        return `品种 ${species.id} 的 muzzle 为 beak 时必须提供 beak`;
      }
      if (!hasPart(PART_VOCAB.beakShape, species.beak.shape)) {
        return `品种 ${species.id} 的 beak.shape 非法: ${species.beak.shape}`;
      }
      if (typeof species.beak.color !== 'string' || !HEX_COLOR.test(species.beak.color)) {
        return `品种 ${species.id} 的 beak.color 非法: ${species.beak.color}`;
      }
    }
  }

  return null;
}

/** 过滤掉非法与重复 id 的主题；坏数据只告警，不阻塞启动 */
export function normalizeThemes(list) {
  const valid = [];
  const seenThemeIds = new Set();
  for (const theme of list || []) {
    const error = validateTheme(theme);
    if (error) {
      console.warn('[动物消消乐] 忽略非法主题:', error);
      continue;
    }
    if (seenThemeIds.has(theme.id)) {
      console.warn('[动物消消乐] 忽略重复主题 id:', theme.id);
      continue;
    }
    seenThemeIds.add(theme.id);
    valid.push(theme);
  }
  return valid;
}

export const THEMES = normalizeThemes([cat, dog, bird]);

/** 按 id 取主题，未知 id 回退到第一个合法主题 */
export function getTheme(id) {
  return THEMES.find((theme) => theme.id === id) || THEMES[0];
}

export function themeIds() {
  return THEMES.map((theme) => theme.id);
}

/** 取品种，索引超出范围时回退到最后一个品种 */
export function speciesOf(theme, index) {
  if (!theme || !Array.isArray(theme.species) || theme.species.length === 0) return null;
  const safe = Math.max(0, Math.min(theme.species.length - 1, Math.floor(index) || 0));
  return theme.species[safe];
}

/**
 * 本关启用的品种 id 列表（长度 = kinds）。
 * 用「关卡号 + 启用数量」做种子对整池做确定性洗牌后取前 kinds 个：
 * 同一关在同一难度下永远得到同一批品种，换主题时按位置映射，只换外观。
 */
export function activeSpeciesIds(theme, level, kinds) {
  const pool = theme && Array.isArray(theme.species) ? theme.species : [];
  if (pool.length === 0) return [];
  const lv = Math.max(1, Math.floor(Number(level)) || 1);
  const count = Math.max(1, Math.min(pool.length, Math.floor(Number(kinds)) || 1));
  const rng = mulberry32((lv * 7919 + count * 104729) >>> 0);
  const order = pool.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order.slice(0, count).map((index) => pool[index].id);
}

/** 本关启用的品种数据，顺序即棋盘局部索引 0..kinds-1 */
export function activeSpecies(theme, level, kinds) {
  const pool = theme && Array.isArray(theme.species) ? theme.species : [];
  return activeSpeciesIds(theme, level, kinds)
    .map((id) => pool.find((species) => species.id === id))
    .filter(Boolean);
}
