/**
 * 星阶常量与纯辅助函数：星块样式类、下一星阶、对数进度与中文星阶名。
 * 不访问 DOM / 存储 / 网络。
 */

/** 12 档星块等级。 */
export const TILE_RANKS = Object.freeze([2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]);

const RANK_SET = new Set(TILE_RANKS);

const RANK_NAMES = Object.freeze({
  2: '星尘',
  4: '微光',
  8: '萤火',
  16: '流光',
  32: '星屑',
  64: '星砂',
  128: '星辉',
  256: '星芒',
  512: '星环',
  1024: '星冕',
  2048: '星合',
  4096: '超新星',
});

const SUPER_RANK_NAME = '星穹';

/**
 * 星块样式类：2..4096 为 tile-v{value}，≥8192 归并为 tile-v8192，其他为 tile-v2。
 * @param {number} value
 * @returns {string}
 */
export function tileClassFor(value) {
  const n = Number(value);
  if (RANK_SET.has(n)) return `tile-v${n}`;
  if (Number.isFinite(n) && n >= 8192) return 'tile-v8192';
  return 'tile-v2';
}

/**
 * 严格大于 value 的下一个 TILE_RANKS 档位；没有则 null。
 * @param {number} value
 * @returns {number | null}
 */
export function getNextRank(value) {
  for (const rank of TILE_RANKS) {
    if (rank > value) return rank;
  }
  return null;
}

/**
 * 当前星块在 (prev, next] 区间内的对数进度。
 * @param {number} value
 * @returns {{ prev: number, next: number | null, ratio: number }}
 */
export function rankProgress(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    return { prev: 0, next: TILE_RANKS[0], ratio: 0 };
  }

  let prev = 0;
  let next = null;
  for (const rank of TILE_RANKS) {
    if (rank < n) prev = rank;
    else if (rank > n) {
      next = rank;
      break;
    }
  }

  // value >= 4096（包含恰好 4096 与更高星块）
  if (next === null) {
    return { prev, next: null, ratio: 1 };
  }

  const base = prev || TILE_RANKS[0];
  if (next <= base) {
    return { prev, next, ratio: 0 };
  }
  const logBase = Math.log2(base);
  const raw = (Math.log2(n) - logBase) / (Math.log2(next) - logBase);
  const ratio = Math.min(1, Math.max(0, raw));
  return { prev, next, ratio };
}

/**
 * 中文星阶名：2 星尘 ... 4096 超新星，≥8192 星穹。
 * @param {number} value
 * @returns {string}
 */
export function formatRankName(value) {
  const n = Number(value);
  if (Number.isFinite(n) && n >= 8192) return SUPER_RANK_NAME;
  if (Object.prototype.hasOwnProperty.call(RANK_NAMES, n)) return RANK_NAMES[n];

  // 非法或档间数值：回退到不大于该值的最近档位
  let fallback = TILE_RANKS[0];
  if (Number.isFinite(n)) {
    for (const rank of TILE_RANKS) {
      if (rank <= n) fallback = rank;
      else break;
    }
  }
  return RANK_NAMES[fallback];
}
