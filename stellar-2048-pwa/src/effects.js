/**
 * 星合 2048 · 棋盘粒子特效（零依赖、纯浏览器模块）
 *
 * 职责：在覆盖棋盘的 `<canvas id="fx-canvas">` 上绘制星屑粒子与扩散光环。
 * - 单 rAF 循环，只在有粒子/光环时运行；无粒子、禁用或销毁后不空转。
 * - 坐标一律使用相对画布的 CSS 像素；位图按 devicePixelRatio(≤3) 缩放。
 * - 所有公开 API 对坏输入、缺失 2D context、SSR/非浏览器环境静默不抛错。
 */

const TAU = Math.PI * 2;

/** 单次 emit 的粒子上限 */
const MAX_EMIT_PARTICLES = 28;
/** 单次 celebrate 新增的粒子上限（整体总数仍受 MAX_CELEBRATE_TOTAL 约束） */
const MAX_CELEBRATE_SPAWN = 72;
/** celebrate 后画布上的粒子总数上限 */
const MAX_CELEBRATE_TOTAL = 90;
/** 任意时刻画布上的粒子总数上限（防止连续快速合成堆积） */
const MAX_TOTAL_PARTICLES = 160;
/** 同时存在的光环上限 */
const MAX_RINGS = 10;

const SHAPE_STAR = 0;
const SHAPE_DOT = 1;
const SHAPE_LINE = 2;

/* ------------------------------------------------------------------ *
 * 星屑配色映射表（与 CSS 星块配色同色系；按星块数值档位取色）
 * 外部可读取或按需复用；`colorsForValue(value)` 负责档位归并。
 * ------------------------------------------------------------------ */

const ICE_BLUE = Object.freeze(['#E8F5FF', '#A9DCFF', '#6FC6FF', '#4AA9F2']);
const ICE_BLUE_4 = Object.freeze(['#F2FAFF', '#9FD4FF', '#7CC8FF', '#57B4F8']);
const CYAN_GREEN = Object.freeze(['#D8FFF6', '#7DEBDC', '#3FD9C0', '#2AD4E6']);
const CYAN_GREEN_16 = Object.freeze(['#D6FFF2', '#5EEAD4', '#34D399', '#22D3EE']);
const CYAN_GOLD = Object.freeze(['#9BF2FF', '#22D3EE', '#FDE68A', '#FCD34D']);
const CYAN_GOLD_64 = Object.freeze(['#A5F3FC', '#38BDF8', '#FDE68A', '#FFD166']);
const AMBER = Object.freeze(['#FFF1C2', '#FDE68A', '#FBBF24', '#F59E0B']);
const CORAL = Object.freeze(['#FFE4DA', '#FFB09A', '#FB7185', '#FF8A65']);
const ROSE = Object.freeze(['#FFE0F0', '#F9A8D4', '#F472B6', '#EC4899']);
const VIOLET = Object.freeze(['#EFE7FF', '#C4B5FD', '#A78BFA', '#8B5CF6']);
const GOLD = Object.freeze(['#FFFBE0', '#FFF1A8', '#FFD75E', '#FFC53D', '#FFE066']);

/** 4096 及以上（超新星 / 星穹）使用的极光多彩配色 */
export const AURORA_COLORS = Object.freeze([
  '#7C6CFF', '#22D3EE', '#5EEAD4', '#FB7185',
  '#FBBF24', '#F472B6', '#A78BFA', '#FFF1A8',
]);

/** 星块数值档位 → 粒子配色 */
export const PARTICLE_COLORS = Object.freeze({
  2: ICE_BLUE,
  4: ICE_BLUE_4,
  8: CYAN_GREEN,
  16: CYAN_GREEN_16,
  32: CYAN_GOLD,
  64: CYAN_GOLD_64,
  128: AMBER,
  256: CORAL,
  512: ROSE,
  1024: VIOLET,
  2048: GOLD,
});

/** 星块数值档位 → 默认粒子基础数（count 未显式传入/保持默认 10 时使用） */
export const PARTICLE_BASE_COUNT = Object.freeze({
  2: 10,
  4: 11,
  8: 12,
  16: 13,
  32: 14,
  64: 15,
  128: 16,
  256: 18,
  512: 19,
  1024: 20,
  2048: 22,
  4096: 24,
});

const COLOR_KEYS = Object.keys(PARTICLE_COLORS)
  .map(Number)
  .sort((a, b) => a - b);

/** 把任意输入转成合法星块数值（否则回退 2） */
function normalizeValue(value) {
  const v = Number(value);
  if (!Number.isFinite(v) || v < 2) return 2;
  return v;
}

/** 按星块数值取粒子配色数组 */
export function colorsForValue(value = 2) {
  const v = normalizeValue(value);
  if (v >= 4096) return AURORA_COLORS;
  let key = COLOR_KEYS[0];
  for (let i = 0; i < COLOR_KEYS.length; i++) {
    if (v >= COLOR_KEYS[i]) key = COLOR_KEYS[i];
  }
  return PARTICLE_COLORS[key] || PARTICLE_COLORS[2];
}

/** 按星块数值取默认粒子基础数（10–24） */
export function baseCountForValue(value = 2) {
  const v = normalizeValue(value);
  if (v >= 4096) return PARTICLE_BASE_COUNT[4096];
  let key = COLOR_KEYS[0];
  for (let i = 0; i < COLOR_KEYS.length; i++) {
    if (v >= COLOR_KEYS[i]) key = COLOR_KEYS[i];
  }
  return PARTICLE_BASE_COUNT[key] || 10;
}

function clamp(n, min, max) {
  return n < min ? min : n > max ? max : n;
}

const RGB_CACHE = new Map();

/** '#RRGGBB' → 'r,g,b'（解析失败回退白色） */
function hexToRgb(hex) {
  const key = String(hex);
  const cached = RGB_CACHE.get(key);
  if (cached) return cached;
  let rgb = '255,255,255';
  try {
    let h = key.replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length === 6) {
      const n = parseInt(h, 16);
      if (Number.isFinite(n)) {
        rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
      }
    }
  } catch {
    /* 保持白色 */
  }
  RGB_CACHE.set(key, rgb);
  return rgb;
}

/* ------------------------------------------------------------------ *
 * 粒子与光环的纯数据构造
 * ------------------------------------------------------------------ */

function makeParticle(x, y, angle, speed, opts) {
  const o = opts || {};
  const colors = o.colors || AURORA_COLORS;
  const color = colors[(Math.random() * colors.length) | 0] || '#FFF1A8';
  const starRatio = o.starRatio == null ? 0.45 : o.starRatio;
  const dotRatio = o.dotRatio == null ? 0.3 : o.dotRatio;
  const pick = Math.random();
  let type;
  if (pick < starRatio) type = SHAPE_STAR;
  else if (pick < starRatio + dotRatio) type = SHAPE_DOT;
  else type = SHAPE_LINE;

  const lifeMin = o.lifeMin == null ? 0.6 : o.lifeMin;
  const lifeMax = Math.max(lifeMin, o.lifeMax == null ? 0.9 : o.lifeMax);
  const life = lifeMin + Math.random() * (lifeMax - lifeMin);
  const scale = o.scale == null ? 1 : o.scale;
  const sizeMin = (o.sizeMin == null ? 2.6 : o.sizeMin) * scale;
  const sizeMax = Math.max(sizeMin, (o.sizeMax == null ? 5.2 : o.sizeMax) * scale);

  let rot;
  let vr;
  if (type === SHAPE_LINE) {
    // 短线顺着飞出方向略抖动，看上去像星轨拖尾
    rot = angle + (Math.random() - 0.5) * 0.5;
    vr = 0;
  } else {
    rot = Math.random() * TAU;
    vr = (Math.random() - 0.5) * 9;
  }

  return {
    type,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    rot,
    vr,
    size: sizeMin + Math.random() * (sizeMax - sizeMin),
    len: (5 + Math.random() * 6) * scale,
    color,
    life,
    maxLife: life,
    gravity: o.gravity == null ? 300 : o.gravity,
    drag: o.drag == null ? 2.1 : o.drag,
  };
}

function makeRing(x, y, r0, r1, life, width, color, opacity) {
  return {
    x,
    y,
    r0,
    r1: Math.max(r0 + 1, r1),
    life,
    maxLife: life,
    width,
    rgb: hexToRgb(color),
    opacity: opacity == null ? 0.8 : opacity,
  };
}

/* ------------------------------------------------------------------ *
 * 工厂
 * ------------------------------------------------------------------ */

/**
 * 创建棋盘粒子特效控制器。
 * @param {HTMLCanvasElement|null} canvas 覆盖棋盘的 canvas（`#fx-canvas`）
 * @returns {{ setEnabled(enabled: boolean): void, resize(): void, emit(x: number, y: number, opts?: { value?: number, count?: number }): void, celebrate(): void, clear(): void, destroy(): void }}
 */
export function createBoardEffects(canvas) {
  const cvs = canvas && typeof canvas.getContext === 'function' ? canvas : null;
  let ctx = null;
  if (cvs) {
    try {
      ctx = cvs.getContext('2d');
    } catch {
      ctx = null;
    }
  }

  let enabled = true;
  let destroyed = false;
  let width = 0; // CSS 像素宽
  let height = 0; // CSS 像素高
  let dpr = 1;
  let rafId = null;
  let lastTs = 0;
  let observer = null;
  let windowBound = false;

  /** @type {Array<object>} */
  const particles = [];
  /** @type {Array<object>} */
  const rings = [];

  /* ---------------------------- 尺寸 ---------------------------- */

  function resize() {
    if (!cvs || !ctx || destroyed) return;
    try {
      const rect = cvs.getBoundingClientRect ? cvs.getBoundingClientRect() : null;
      const cssW = rect ? rect.width : 0;
      const cssH = rect ? rect.height : 0;
      if (!(cssW > 0 && cssH > 0)) {
        width = 0;
        height = 0;
        return;
      }
      const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const nextDpr = clamp(Number(rawDpr) || 1, 1, 3);
      width = cssW;
      height = cssH;
      dpr = nextDpr;
      const bw = Math.max(1, Math.round(cssW * nextDpr));
      const bh = Math.max(1, Math.round(cssH * nextDpr));
      if (cvs.width !== bw) cvs.width = bw;
      if (cvs.height !== bh) cvs.height = bh;
      // 重设 canvas 位图尺寸会重置上下文，这里统一恢复 DPR 变换
      ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
      if (enabled && (particles.length > 0 || rings.length > 0)) schedule();
    } catch {
      /* 静默 */
    }
  }

  /* ---------------------------- 循环 ---------------------------- */

  function cancelFrame() {
    if (rafId != null && typeof cancelAnimationFrame === 'function') {
      try {
        cancelAnimationFrame(rafId);
      } catch {
        /* 静默 */
      }
    }
    rafId = null;
    lastTs = 0;
  }

  function schedule() {
    if (destroyed || !enabled || !ctx) return;
    if (rafId != null) return;
    if (particles.length === 0 && rings.length === 0) return;
    if (width <= 0 || height <= 0) return;
    if (typeof requestAnimationFrame !== 'function') return;
    try {
      rafId = requestAnimationFrame(frame);
    } catch {
      rafId = null;
    }
  }

  function step(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.life -= dt;
      if (ring.life <= 0) rings.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0 || p.y > height + 90 || p.x < -90 || p.x > width + 90) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
    }
  }

  function drawParticle(p) {
    const k = p.life / p.maxLife; // 1 → 0
    if (k <= 0) return;
    // 前 65% 寿命保持亮相，后段平滑淡出
    const alpha = k > 0.65 ? 1 : k / 0.65;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.type === SHAPE_STAR) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const r = p.size * (0.62 + 0.38 * Math.min(1, k * 1.6));
      const inner = r * 0.34;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(inner, -inner);
      ctx.lineTo(r, 0);
      ctx.lineTo(inner, inner);
      ctx.lineTo(0, r);
      ctx.lineTo(-inner, inner);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-inner, -inner);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.type === SHAPE_DOT) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.55, 0, TAU);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-p.len * 0.5, 0);
      ctx.lineTo(p.len * 0.5, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawRing(ring) {
    const t = 1 - ring.life / ring.maxLife; // 0 → 1
    if (t < 0 || t > 1) return;
    const easeOut = 1 - Math.pow(1 - t, 3);
    const r = ring.r0 + (ring.r1 - ring.r0) * easeOut;
    const fade = Math.pow(1 - t, 2);
    const inner = Math.max(0, r - ring.width);
    const outer = r + ring.width * 0.6;
    const g = ctx.createRadialGradient(ring.x, ring.y, inner, ring.x, ring.y, outer);
    g.addColorStop(0, `rgba(${ring.rgb},0)`);
    g.addColorStop(0.62, `rgba(${ring.rgb},${(0.6 * fade * ring.opacity).toFixed(3)})`);
    g.addColorStop(1, `rgba(${ring.rgb},0)`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, outer, 0, TAU);
    ctx.fill();
  }

  function render() {
    if (!ctx || width <= 0 || height <= 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (rings.length === 0 && particles.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < rings.length; i++) drawRing(rings[i]);
    for (let i = 0; i < particles.length; i++) drawParticle(particles[i]);

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function frame(ts) {
    rafId = null;
    if (destroyed || !enabled || !ctx) {
      lastTs = 0;
      return;
    }
    const now = typeof ts === 'number' ? ts : performance.now();
    let dt;
    if (lastTs) {
      dt = (now - lastTs) / 1000;
      if (!Number.isFinite(dt) || dt < 0) dt = 0.016;
      if (dt > 0.05) dt = 0.05; // 切回标签页等长间隔钳制，避免粒子瞬移
    } else {
      dt = 0.016;
    }
    lastTs = now;
    try {
      step(dt);
      render();
    } catch {
      // 绘制异常时停止循环并清空，避免每帧抛错
      particles.length = 0;
      rings.length = 0;
    }
    if (enabled && !destroyed && ctx && (particles.length > 0 || rings.length > 0)) {
      schedule();
    } else {
      lastTs = 0;
      try {
        if (ctx && width > 0 && height > 0) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);
        }
      } catch {
        /* 静默 */
      }
    }
  }

  /* ---------------------------- 生成 ---------------------------- */

  function addRing(ring) {
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push(ring);
  }

  /**
   * 在相对画布的 CSS 像素坐标 (x, y) 处迸发彩色星屑与扩散光环。
   * @param {number} x
   * @param {number} y
   * @param {{ value?: number, count?: number }} [opts]
   */
  function emit(x, y, opts = {}) {
    try {
      if (destroyed || !enabled || !ctx) return;
      if (!(width > 0 && height > 0)) return;
      const options = opts && typeof opts === 'object' ? opts : {};
      const px = Number(x);
      const py = Number(y);
      if (!Number.isFinite(px) || !Number.isFinite(py)) return;

      const value = normalizeValue(options.value);
      const colors = colorsForValue(value);
      const base = baseCountForValue(value);

      // 默认 count=10 时按星块档位提升基础数；显式传入其他值时按显式值（仍受上限约束）
      let requested = Number(options.count);
      if (!Number.isFinite(requested)) requested = 10;
      requested = Math.round(requested);
      let n = requested === 10 ? Math.max(10, base) : requested;
      n = clamp(n, 1, MAX_EMIT_PARTICLES);

      if (particles.length + n > MAX_TOTAL_PARTICLES) {
        particles.splice(0, particles.length + n - MAX_TOTAL_PARTICLES);
      }

      const cx = clamp(px, 0, width);
      const cy = clamp(py, 0, height);
      const rawLevel = Math.log2(Math.max(2, value)) - 1; // 2 → 0
      const level = clamp(Number.isFinite(rawLevel) ? rawLevel : 0, 0, 11);
      const scale = 1 + level * 0.032; // 大星块迸发得更远、更大

      for (let i = 0; i < n; i++) {
        const angle = Math.random() * TAU;
        const speed = (85 + Math.random() * 195) * scale;
        particles.push(
          makeParticle(cx, cy, angle, speed, {
            colors,
            lifeMin: 0.6,
            lifeMax: 0.9,
            gravity: 300,
            drag: 2.1,
            sizeMin: 2.6,
            sizeMax: 5.2,
            scale,
            starRatio: 0.45,
            dotRatio: 0.3,
          })
        );
      }

      const ringColor = colors[colors.length - 1] || '#FFF1A8';
      addRing(
        makeRing(
          cx,
          cy,
          5,
          40 + level * 5.2,
          0.55,
          6.5,
          ringColor,
          0.85
        )
      );
      schedule();
    } catch {
      /* 静默 */
    }
  }

  /**
   * 全画布庆祝：顶部星屑洒落 + 中心放射星屑 + 多枚大光环。
   * 粒子总数 ≤ 90，整体时长 ≤ 2 秒。
   */
  function celebrate() {
    try {
      if (destroyed || !enabled || !ctx) return;
      if (!(width > 0 && height > 0)) return;

      const w = width;
      const h = height;
      const gold = PARTICLE_COLORS[2048];

      // 保留少量旧粒子，确保庆祝后画布粒子总数不超过 90
      const keep = Math.max(0, MAX_CELEBRATE_TOTAL - MAX_CELEBRATE_SPAWN);
      if (particles.length > keep) {
        particles.splice(0, particles.length - keep);
      }

      // 1) 顶部星屑洒落（40 颗）
      for (let i = 0; i < 40; i++) {
        const x = w * (0.05 + Math.random() * 0.9);
        const y = -6 + Math.random() * h * 0.12;
        const angle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
        const speed = 70 + Math.random() * 200;
        const colors = Math.random() < 0.45 ? gold : AURORA_COLORS;
        particles.push(
          makeParticle(x, y, angle, speed, {
            colors,
            lifeMin: 1.0,
            lifeMax: 1.6,
            gravity: 120,
            drag: 1.25,
            sizeMin: 2.4,
            sizeMax: 5.4,
            starRatio: 0.5,
            dotRatio: 0.28,
          })
        );
      }

      // 2) 中上部放射星屑（32 颗）
      const cx = w * 0.5;
      const cy = h * 0.42;
      for (let i = 0; i < 32; i++) {
        const angle = (i / 32) * TAU + Math.random() * 0.35;
        const speed = 130 + Math.random() * 240;
        const colors = i % 3 === 0 ? gold : AURORA_COLORS;
        particles.push(
          makeParticle(cx, cy, angle, speed, {
            colors,
            lifeMin: 0.9,
            lifeMax: 1.45,
            gravity: 190,
            drag: 1.9,
            sizeMin: 3,
            sizeMax: 6.2,
            starRatio: 0.52,
            dotRatio: 0.24,
          })
        );
      }

      // 3) 大光环（≤ 1.15s）
      const maxDim = Math.max(w, h);
      addRing(makeRing(cx, cy, 10, maxDim * 0.62, 1.15, 16, '#FFF1A8', 0.85));
      addRing(makeRing(cx, cy, 8, maxDim * 0.46, 1.0, 12, '#A78BFA', 0.75));
      addRing(makeRing(w * 0.22, h * 0.16, 4, maxDim * 0.26, 0.9, 9, '#22D3EE', 0.65));
      addRing(makeRing(w * 0.78, h * 0.16, 4, maxDim * 0.26, 0.9, 9, '#FB7185', 0.65));

      schedule();
    } catch {
      /* 静默 */
    }
  }

  /* ---------------------------- 控制 ---------------------------- */

  function clear() {
    try {
      particles.length = 0;
      rings.length = 0;
      cancelFrame();
      if (ctx && width > 0 && height > 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
      }
    } catch {
      /* 静默 */
    }
  }

  function setEnabled(next) {
    try {
      const on = Boolean(next);
      if (on === enabled) return;
      enabled = on;
      if (!enabled) {
        clear();
      }
      // 重新启用后不主动起循环，等下一次 emit/celebrate 按需启动
    } catch {
      /* 静默 */
    }
  }

  function destroy() {
    try {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      clear();
      if (observer) {
        try {
          observer.disconnect();
        } catch {
          /* 静默 */
        }
        observer = null;
      }
      if (windowBound && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        try {
          window.removeEventListener('resize', resize);
        } catch {
          /* 静默 */
        }
      }
      windowBound = false;
      ctx = null;
    } catch {
      /* 静默 */
    }
  }

  /* ---------------------------- 初始化 ---------------------------- */

  if (cvs && ctx) {
    try {
      // 保底样式：CSS 负责绝对定位；这里只确保画布铺满父容器，避免位图尺寸反推布局
      if (cvs.style) {
        if (!cvs.style.width) cvs.style.width = '100%';
        if (!cvs.style.height) cvs.style.height = '100%';
      }
    } catch {
      /* 静默 */
    }

    if (typeof ResizeObserver !== 'undefined') {
      try {
        observer = new ResizeObserver(() => resize());
        observer.observe(cvs);
      } catch {
        observer = null;
      }
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      try {
        window.addEventListener('resize', resize, { passive: true });
        windowBound = true;
      } catch {
        try {
          window.addEventListener('resize', resize);
          windowBound = true;
        } catch {
          windowBound = false;
        }
      }
    }
    resize();
  }

  return { setEnabled, resize, emit, celebrate, clear, destroy };
}

export default createBoardEffects;
