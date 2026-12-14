/** 过场动画共用的小工具：零依赖、无副作用。 */

export const TAU = Math.PI * 2;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a, b, u) {
  return a + (b - a) * u;
}

export function smoothstep(edge0, edge1, value) {
  const u = clamp((value - edge0) / (edge1 - edge0 || 1), 0, 1);
  return u * u * (3 - 2 * u);
}

export function easeOutCubic(u) {
  const k = clamp(u, 0, 1);
  return 1 - Math.pow(1 - k, 3);
}

export function formatCount(value) {
  return String(Math.max(0, Math.round(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 固定种子的线性同余随机数，保证每次打开的画面结构一致 */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
