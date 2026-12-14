/**
 * 太阳系二维化：二向箔展开，空间向平面跌落，太阳系变成一幅画。
 */

import { TAU, clamp, lerp, smoothstep, easeOutCubic, createRandom } from './shared.js';

const DURATION = 22;
const FOIL_APPEAR = 4.4;
const FLASH_AT = 7.4;
const FRONT_START = 7.7;
const FRONT_END = 17;
const TILT = 0.36;

const CAPTIONS = [
  { at: 0.6, text: '太阳系还在照常运转：行星沿着各自的轨道。' },
  { at: 4.6, text: '一张透明的小纸片，从星际空间飘了进来。' },
  { at: 7.4, text: '它没有质量，也没有温度，只是让空间向它跌落。' },
  { at: 10.6, text: '星光被拉长、压扁；维度本身在改变。' },
  { at: 14.2, text: '二维化的边界，以光速向外扩张。' },
  { at: 18.8, text: '太阳系变成了一幅画，只有光还在画里流动。' },
];

const PLANETS = [
  { r: 0.2, size: 0.012, color: '#d8a46c', phase: 0.4, speed: 0.5 },
  { r: 0.31, size: 0.016, color: '#e8c58a', phase: 2.1, speed: 0.36 },
  { r: 0.45, size: 0.019, color: '#6fa8ff', phase: 4.3, speed: 0.24, earth: true },
  { r: 0.6, size: 0.015, color: '#d8735a', phase: 1.2, speed: 0.15 },
  { r: 0.79, size: 0.03, color: '#cbb28a', phase: 5.4, speed: 0.08 },
  { r: 0.94, size: 0.024, color: '#9fc4d8', phase: 3.0, speed: 0.05 },
];

export function createFlatteningScene({ ctx, size }) {
  const random = createRandom(240415);
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    const angle = random() * TAU;
    const radius = 0.12 + Math.sqrt(random()) * 0.9;
    stars.push({
      angle,
      radius,
      size: 0.6 + random() * 1.4,
      alpha: 0.2 + random() * 0.6,
      phase: random() * TAU,
    });
  }
  const brush = [];
  for (let i = 0; i < 70; i += 1) {
    brush.push({
      radius: 0.06 + random() * 0.94,
      start: random() * TAU,
      length: 0.1 + random() * 0.5,
      alpha: 0.02 + random() * 0.05,
      width: 0.4 + random() * 1.6,
    });
  }

  const view = { w: 0, h: 0, dpr: 1, sun: { x: 0, y: 0 }, maxR: 0, space: null };

  function resize() {
    if (!size.w) return;
    view.w = size.w;
    view.h = size.h;
    view.dpr = size.dpr;
    view.sun = { x: view.w * 0.5, y: view.h * 0.5 };
    view.maxR = Math.max(90, Math.min(view.w * 0.44, view.h * 0.44));
    const space = ctx.createRadialGradient(
      view.sun.x,
      view.sun.y,
      0,
      view.sun.x,
      view.sun.y,
      Math.max(view.w, view.h) * 0.8
    );
    space.addColorStop(0, '#0a0d1c');
    space.addColorStop(0.6, '#05070f');
    space.addColorStop(1, '#02030a');
    view.space = space;
  }

  function angleOf(planet, t) {
    return planet.phase + planet.speed * t;
  }

  function flatPos(planet, t) {
    const angle = angleOf(planet, t);
    const r = planet.r * view.maxR;
    return { x: view.sun.x + Math.cos(angle) * r, y: view.sun.y + Math.sin(angle) * r };
  }

  function spacePos(planet, t) {
    const angle = angleOf(planet, t);
    const r = planet.r * view.maxR;
    return {
      x: view.sun.x + Math.cos(angle) * r,
      y: view.sun.y + Math.sin(angle) * r * TILT,
    };
  }

  function frontRadius(t) {
    if (t < FRONT_START) return 0;
    const u = clamp((t - FRONT_START) / (FRONT_END - FRONT_START), 0, 1);
    return view.maxR * 1.04 * easeOutCubic(u);
  }

  function drawSpace(t) {
    const { w, h } = view;
    ctx.fillStyle = view.space || '#05070f';
    ctx.fillRect(0, 0, w, h);
    for (const star of stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(t * 0.9 + star.phase);
      const x = view.sun.x + Math.cos(star.angle) * star.radius * view.maxR;
      const y = view.sun.y + Math.sin(star.angle) * star.radius * view.maxR * TILT;
      ctx.fillStyle = `rgba(210, 225, 255, ${(star.alpha * twinkle).toFixed(3)})`;
      ctx.fillRect(x, y, star.size, star.size);
    }
  }

  function drawSun3D(t) {
    const { sun, maxR } = view;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, maxR * 0.3);
    halo.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
    halo.addColorStop(0.16, 'rgba(255, 206, 120, 0.62)');
    halo.addColorStop(0.45, 'rgba(255, 150, 70, 0.18)');
    halo.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, maxR * 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, maxR * 0.055, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawOrbits(t) {
    const { sun, maxR } = view;
    for (const planet of PLANETS) {
      const r = planet.r * maxR;
      ctx.strokeStyle = planet.earth ? 'rgba(130, 180, 255, 0.3)' : 'rgba(150, 175, 215, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sun.x, sun.y, r, r * TILT, 0, 0, TAU);
      ctx.stroke();
    }
    for (const planet of PLANETS) {
      const p = spacePos(planet, t);
      const radius = Math.max(1.6, planet.size * view.maxR);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 3.4);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = planet.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fill();
    }
  }

  function drawPainting(t, radius) {
    if (radius < 2) return;
    const { sun, maxR } = view;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, radius, 0, TAU);
    ctx.clip();

    // 画布底
    const base = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, maxR * 1.05);
    base.addColorStop(0, '#3a1f2c');
    base.addColorStop(0.35, '#1d1428');
    base.addColorStop(1, '#0d0a18');
    ctx.fillStyle = base;
    ctx.fillRect(sun.x - radius, sun.y - radius, radius * 2, radius * 2);

    // 笔触
    for (const stroke of brush) {
      const r = stroke.radius * maxR;
      if (r > radius) continue;
      ctx.strokeStyle = `rgba(255, 220, 180, ${stroke.alpha.toFixed(3)})`;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, r, stroke.start, stroke.start + stroke.length);
      ctx.stroke();
    }

    // 轨道圈
    for (const planet of PLANETS) {
      const r = planet.r * maxR;
      if (r > radius) continue;
      ctx.strokeStyle = planet.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, r, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, r + 1.5, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;

    // 太阳落进画里
    const sunGlow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, maxR * 0.13);
    sunGlow.addColorStop(0, 'rgba(255, 248, 220, 0.98)');
    sunGlow.addColorStop(0.3, 'rgba(255, 208, 120, 0.75)');
    sunGlow.addColorStop(1, 'rgba(255, 150, 70, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, maxR * 0.13, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, maxR * 0.045, 0, TAU);
    ctx.fill();

    // 行星成为画上的点
    for (const planet of PLANETS) {
      const p = flatPos(planet, t);
      const radiusPlanet = Math.max(1.6, planet.size * maxR);
      ctx.fillStyle = planet.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radiusPlanet * 0.9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 250, 235, 0.7)';
      ctx.beginPath();
      ctx.arc(p.x - radiusPlanet * 0.3, p.y - radiusPlanet * 0.3, radiusPlanet * 0.3, 0, TAU);
      ctx.fill();
    }

    // 画里的星光：被拉长的短痕
    for (const star of stars) {
      const r = star.radius * maxR;
      if (r > radius) continue;
      const x = sun.x + Math.cos(star.angle) * r;
      const y = sun.y + Math.sin(star.angle) * r;
      ctx.strokeStyle = `rgba(255, 240, 210, ${(star.alpha * 0.5).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, r, star.angle - 0.02, star.angle + 0.02);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 244, 220, 0.5)';
      ctx.fillRect(x, y, star.size, star.size);
    }

    ctx.restore();
  }

  function drawFront(t) {
    const radius = frontRadius(t);
    if (radius < 2) return;
    const fade = 1 - smoothstep(FRONT_END, FRONT_END + 1.6, t);
    if (fade <= 0) return;
    const { sun } = view;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(sun.x, sun.y, Math.max(0, radius - 26), sun.x, sun.y, radius + 26);
    halo.addColorStop(0, 'rgba(160, 220, 255, 0)');
    halo.addColorStop(0.72, `rgba(170, 225, 255, ${(0.16 * fade).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(210, 245, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, radius + 26, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = `rgba(225, 250, 255, ${(0.9 * fade).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, radius, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(140, 210, 255, ${(0.35 * fade).toFixed(3)})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, Math.max(0.5, radius - 5), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function foilPos(t) {
    const u = clamp((t - FOIL_APPEAR) / (FLASH_AT - FOIL_APPEAR), 0, 1);
    const from = { x: view.w * 0.86, y: view.h * 0.12 };
    const to = { x: view.sun.x + view.maxR * 0.05, y: view.sun.y - view.maxR * 0.04 };
    return { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u), u };
  }

  function drawFoil(t) {
    if (t < FOIL_APPEAR || t > FLASH_AT + 0.7) return;
    const p = foilPos(t);
    const size = lerp(13, 5, p.u);
    const spin = t * 1.6;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(spin);
    const foil = ctx.createLinearGradient(-size, -size, size, size);
    foil.addColorStop(0, '#ffffff');
    foil.addColorStop(0.35, '#d6e6f5');
    foil.addColorStop(0.55, '#8ea6bd');
    foil.addColorStop(1, '#f2f8ff');
    ctx.fillStyle = foil;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function drawFlash(t) {
    if (t < FLASH_AT) return;
    const age = t - FLASH_AT;
    if (age > 1.1) return;
    const u = age / 1.1;
    const { sun } = view;
    const radius = 6 + easeOutCubic(u) * view.maxR * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, radius);
    glow.addColorStop(0, `rgba(255, 255, 255, ${(0.85 * (1 - u)).toFixed(3)})`);
    glow.addColorStop(0.4, `rgba(190, 235, 255, ${(0.4 * (1 - u)).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(140, 200, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function draw(t) {
    if (!view.w) return;
    drawSpace(t);
    drawSun3D(t);
    drawOrbits(t);
    drawPainting(t, frontRadius(t));
    drawFront(t);
    drawFoil(t);
    drawFlash(t);
  }

  function hud(t) {
    if (t < FRONT_START) return '太阳系 · 常规空间';
    if (t >= FRONT_END) return '太阳系 · 已二维化';
    const pct = Math.round((frontRadius(t) / (view.maxR * 1.04)) * 100);
    return `二维化边界 · ${clamp(pct, 0, 100)}%`;
  }

  function tags(t) {
    const foil = foilPos(t);
    const earth = PLANETS.find((p) => p.earth);
    const earthPoint = flatPos(earth, t);
    return [
      {
        text: '二向箔',
        x: foil.x + 26,
        y: foil.y - 18,
        visible: t > FOIL_APPEAR + 0.4 && t < FLASH_AT + 0.4,
      },
      {
        text: '地球 · 蓝色小点',
        x: earthPoint.x + 24,
        y: earthPoint.y + 26,
        visible: t >= FRONT_END,
      },
    ];
  }

  return {
    title: '太阳系二维化',
    kicker: '掩体纪元 · 银河系猎户旋臂',
    duration: DURATION,
    captions: CAPTIONS,
    posterTime: 12.4,
    skipTo: 18.6,
    resize,
    reset() {},
    draw,
    hud,
    tags,
  };
}
