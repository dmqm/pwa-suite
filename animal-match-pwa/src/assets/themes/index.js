/**
 * 主题注册表。
 * 新增一种动物 = 加一个「恰好 6 个品种」的数据文件并登记到 SOURCES，游戏逻辑零改动。
 * 启动时校验：品种数必须为 6、主题内 id 唯一、字段类型正确；非法主题被忽略并回退到第一个合法主题。
 */

import cat from './cat.js';
import dog from './dog.js';

export const REQUIRED_SPECIES = 6;

/** 校验一个主题，合法返回 null，非法返回原因字符串 */
export function validateTheme(theme) {
  if (!theme || typeof theme !== 'object') return '主题必须是对象';
  if (typeof theme.id !== 'string' || !theme.id) return '主题缺少 id';
  if (typeof theme.name !== 'string' || !theme.name) return `主题 ${theme.id} 缺少 name`;
  if (!Array.isArray(theme.species)) return `主题 ${theme.id} 缺少 species`;
  if (theme.species.length !== REQUIRED_SPECIES) {
    return `主题 ${theme.id} 的品种数必须是 ${REQUIRED_SPECIES}（当前 ${theme.species.length}）`;
  }

  const seen = new Set();
  for (const species of theme.species) {
    if (!species || typeof species !== 'object') return `主题 ${theme.id} 含非法品种`;
    if (typeof species.id !== 'string' || !species.id) return `主题 ${theme.id} 有品种缺少 id`;
    if (seen.has(species.id)) return `主题 ${theme.id} 的品种 id 重复: ${species.id}`;
    seen.add(species.id);
    if (typeof species.name !== 'string' || !species.name) return `品种 ${species.id} 缺少 name`;
    if (typeof species.color !== 'string' || !species.color) return `品种 ${species.id} 缺少 color`;
    if (typeof species.pattern !== 'string' || !species.pattern) return `品种 ${species.id} 缺少 pattern`;
    if (typeof species.ear !== 'string' || !species.ear) return `品种 ${species.id} 缺少 ear`;
    if (!species.eye || typeof species.eye !== 'object' || typeof species.eye.color !== 'string') {
      return `品种 ${species.id} 的 eye 必须是 { color, shape }`;
    }
  }

  return null;
}

/** 过滤掉非法主题；坏数据只告警，不阻塞启动 */
export function normalizeThemes(list) {
  const valid = [];
  for (const theme of list || []) {
    const error = validateTheme(theme);
    if (error) {
      console.warn('[动物消除] 忽略非法主题:', error);
      continue;
    }
    valid.push(theme);
  }
  return valid;
}

export const THEMES = normalizeThemes([cat, dog]);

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
