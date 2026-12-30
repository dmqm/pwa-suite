export const ACHIEVEMENTS = [
  { id: 'first-merge', name: '初合星光', description: '完成第一次星块合成', glyph: '合' },
  { id: 'tile-128', name: '星辉初绽', description: '合成 128 星块', glyph: '辉' },
  { id: 'tile-512', name: '星环成形', description: '合成 512 星块', glyph: '环' },
  { id: 'tile-1024', name: '星冕加身', description: '合成 1024 星块', glyph: '冕' },
  { id: 'tile-2048', name: '星合 2048', description: '合成 2048 星块', glyph: '星' },
  { id: 'tile-4096', name: '超新星', description: '合成 4096 星块', glyph: '超' },
  { id: 'combo-3', name: '连锁星轨', description: '单步合成 3 次及以上', glyph: '链' },
  { id: 'steps-200', name: '步步生星', description: '单局走满 200 步', glyph: '步' },
  { id: 'score-10000', name: '万分星图', description: '单局分数达到 10000', glyph: '万' },
  { id: 'daily-first', name: '每日星标', description: '首次点亮每日星图', glyph: '标' },
  { id: 'daily-7', name: '七日星轨', description: '每日星图连续 7 天', glyph: '轨' },
  { id: 'no-undo-2048', name: '无损登星', description: '不使用撤销合成 2048', glyph: '净' },
];

function toNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function isUnlocked(unlocked, id) {
  if (!unlocked || typeof unlocked !== 'object') return false;
  return Boolean(unlocked[id]);
}

export function findNewAchievements(stats, unlocked, context = {}) {
  const statsSource = stats && typeof stats === 'object' ? stats : {};
  const classic = statsSource.classic && typeof statsSource.classic === 'object' ? statsSource.classic : {};
  const daily = statsSource.daily && typeof statsSource.daily === 'object' ? statsSource.daily : {};
  const ctx = context && typeof context === 'object' ? context : {};
  const state = ctx.state && typeof ctx.state === 'object' ? ctx.state : {};

  const stateMaxTile = toNumber(state.maxTile);
  const stateScore = toNumber(state.score);
  const stateMoves = toNumber(state.moves);
  const stateCombo = toNumber(ctx.combo);
  // 初合星光必须由「本步确实发生合成」触发；初始星块可能随机为 4，不能仅凭 maxTile >= 4 判定
  const moveMerges = toNumber(ctx.merges);

  const bestTileAcross = Math.max(toNumber(classic.bestTile), toNumber(daily.bestTile), stateMaxTile);
  const highestComboAcross = Math.max(toNumber(classic.highestCombo), toNumber(daily.highestCombo), stateCombo);
  const completedDates = Array.isArray(daily.completedDates) ? daily.completedDates.filter((item) => typeof item === 'string') : [];
  const bestStreak = toNumber(daily.bestStreak);
  const usedUndo = Boolean(ctx.usedUndo);

  const conditions = {
    'first-merge': moveMerges > 0,
    'tile-128': bestTileAcross >= 128,
    'tile-512': bestTileAcross >= 512,
    'tile-1024': bestTileAcross >= 1024,
    'tile-2048': bestTileAcross >= 2048,
    'tile-4096': bestTileAcross >= 4096,
    'combo-3': highestComboAcross >= 3,
    'steps-200': stateMoves >= 200,
    'score-10000': stateScore >= 10000,
    'daily-first': completedDates.length >= 1,
    'daily-7': bestStreak >= 7,
    'no-undo-2048': !usedUndo && stateMaxTile >= 2048,
  };

  const result = [];
  for (const achievement of ACHIEVEMENTS) {
    if (isUnlocked(unlocked, achievement.id)) continue;
    if (conditions[achievement.id]) result.push(achievement.id);
  }
  return result;
}
