/**
 * 确定性随机工具：FNV-1a + Murmur 收尾的字符串种子、mulberry32 生成器与洗牌。
 * 纯函数，不访问 DOM / 存储 / 网络，也不使用 Math.random。
 */

/**
 * 将字符串散列为 uint32 种子（FNV-1a 32 位 + Murmur fmix32 收尾）。
 * 空串也有稳定的非负值。
 * @param {string} str
 * @returns {number} 0..2^32-1 的整数
 */
export function hashStringToSeed(str) {
  const text = str == null ? '' : String(str);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * mulberry32 伪随机生成器。
 * @param {number} seed
 * @returns {() => number} 每次调用返回 [0, 1) 的浮点数；同一 seed 序列完全一致
 */
export function createRng(seed) {
  let state = Number(seed) >>> 0;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher–Yates 洗牌，返回新数组，不修改原数组。
 * @template T
 * @param {T[]} list
 * @param {() => number} rng
 * @returns {T[]}
 */
export function shuffle(list, rng) {
  const out = Array.isArray(list) ? list.slice() : [];
  if (typeof rng !== 'function') return out;
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
