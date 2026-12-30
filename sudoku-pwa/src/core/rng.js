// 确定性伪随机数与洗牌工具：供题目生成与测试复现使用，零第三方依赖。

/**
 * 把任意字符串稳定地哈希为无符号 32 位整数（FNV-1a + Murmur 收尾混合）。
 * @param {string} str
 * @returns {number} 0..0xFFFFFFFF 的整数
 */
export function hashStringToSeed(str) {
  const text = String(str ?? '');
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
 * 创建 mulberry32 确定性伪随机函数，返回 [0, 1) 的小数。
 * 相同 seed 产生完全相同的序列。
 * @param {number} seed
 * @returns {() => number}
 */
export function createRng(seed) {
  let state = (Number(seed) >>> 0) || 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher–Yates 洗牌，返回新数组，不修改入参。
 * @template T
 * @param {T[]} list
 * @param {() => number} [rng]
 * @returns {T[]}
 */
export function shuffle(list, rng = Math.random) {
  if (!Array.isArray(list)) throw new TypeError('shuffle 需要数组作为第一个参数');
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
