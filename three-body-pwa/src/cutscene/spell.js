/**
 * 咒语：罗辑向 187J3X1 广播坐标，信号抵达后恒星被清理。
 * 只负责画面与数据；播放器见 player.js。
 */

import { TAU, clamp, lerp, smoothstep, createRandom } from './shared.js';

const DURATION = 20;
const BROADCAST_AT = 3.4; // 天线开始发射
const ARRIVE_AT = 8.0; // 第一道波抵达目标
const ANOMALY_AT = 8.6; // 目标出现异常
const STRIKE_AT = 11.6; // 光粒穿过恒星
const GONE_AT = 12.4; // 恒星完全熄灭
const STAR_COLORS = ['#dfeaff', '#ffffff', '#ffe8c4', '#bcd4ff'];

const CAPTIONS = [
  { at: 0.6, text: '罗辑把一串坐标交给深空阵列，像寄出一封没有回执的信。' },
  { at: 3.9, text: '信号以光速离开地球，穿过尘埃、行星与漫长的寂静。' },
  { at: 7.8, text: '几十光年外，编号 187J3X1 的恒星还亮着，毫无防备。' },
  { at: 10.9, text: '然后它的光谱开始偏移，像一盏灯被人悄悄拧小。' },
  { at: 13.7, text: '没有爆炸，也没有宣告。它只是安静地熄灭。' },
  { at: 17.3, text: '多年后人类才读懂这封回信：咒语真的生效了。' },
];

// 渐变只在 resize 时创建；单位半径的光晕在绘制时缩放复用
function unitGradient(ctx, stops) {
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}
function linearGradient(ctx, x0, y0, x1, y1, stops) {
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}

export function createSpellScene({ ctx, size }) {
  const random = createRandom(187301);
  const stars = [];
  for (let i = 0; i < 210; i += 1) {
    stars.push({
      x: random(), y: random(), size: 0.5 + random() * 1.5, alpha: 0.18 + random() * 0.62,
      phase: random() * TAU, speed: 0.35 + random() * 1.5, drift: 0.0004 + random() * 0.0011,
      color: STAR_COLORS[Math.floor(random() * STAR_COLORS.length)],
    });
  }
  const lights = [];
  for (let i = 0; i < 16; i += 1) {
    lights.push({ angle: -2.45 + random() * 1.9, frac: 0.9 + random() * 0.095, phase: random() * TAU });
  }
  const debris = [];
  for (let i = 0; i < 120; i += 1) {
    debris.push({
      angle: random() * TAU, speed: 26 + random() * 96, delay: random() * 0.9,
      life: 3.2 + random() * 5.4, size: 0.8 + random() * 1.7, warm: random() > 0.42,
    });
  }

  const view = {
    w: 0, h: 0, dpr: 1,
    source: { x: 0, y: 0 }, target: { x: 0, y: 0 },
    earth: { cx: 0, cy: 0, r: 0 }, horizon: 0, dist: 1, ringSpeed: 1, starR: 8,
    sky: null, band: null, earthFill: null, glow: null, signalGlow: null, dark: null,
  };

  function resize() {
    if (!size.w) return;
    const w = (view.w = size.w); const h = (view.h = size.h);
    const narrow = w < 620;
    view.dpr = size.dpr;

    // 地球是一大段落在画外的球面，只露出左下角的地平线
    const er = Math.min(w * 0.46, h * 0.88);
    const ecx = w * 0.04;
    const ecy = h * 0.74 + er;
    view.earth = { cx: ecx, cy: ecy, r: er };
    const sx = w * (narrow ? 0.17 : 0.15); const dx = sx - ecx;
    const horizon = ecy - Math.sqrt(Math.max(0, er * er - dx * dx));
    view.horizon = horizon;
    view.source = { x: sx, y: horizon - Math.max(16, h * 0.032) };
    view.target = { x: w * (narrow ? 0.74 : 0.78), y: h * (narrow ? 0.27 : 0.29) };
    view.dist = Math.max(80, Math.hypot(view.target.x - view.source.x, view.target.y - view.source.y));
    view.ringSpeed = view.dist / (ARRIVE_AT - BROADCAST_AT);
    view.starR = clamp(Math.min(w, h) * 0.012, 5, 10);

    view.sky = linearGradient(ctx, 0, 0, 0, h, [[0, '#02040a'], [0.55, '#050b16'], [1, '#02050c']]);
    view.band = unitGradient(ctx, [
      [0, 'rgba(148, 182, 232, 0.16)'], [0.5, 'rgba(108, 142, 200, 0.06)'], [1, 'rgba(88, 118, 176, 0)'],
    ]);
    view.earthFill = linearGradient(ctx, ecx - er, ecy - er, ecx + er * 0.35, ecy, [
      [0, '#2a5a84'], [0.18, '#173a5b'], [0.55, '#0b2138'], [1, '#040a14'],
    ]);
    view.glow = unitGradient(ctx, [
      [0, 'rgba(255, 252, 240, 0.95)'], [0.18, 'rgba(255, 238, 200, 0.62)'],
      [0.46, 'rgba(255, 196, 122, 0.2)'], [1, 'rgba(255, 160, 70, 0)'],
    ]);
    view.signalGlow = unitGradient(ctx, [
      [0, 'rgba(210, 250, 255, 0.9)'], [0.35, 'rgba(110, 215, 255, 0.35)'], [1, 'rgba(80, 180, 255, 0)'],
    ]);
    view.dark = unitGradient(ctx, [
      [0, 'rgba(2, 4, 10, 0.94)'], [0.45, 'rgba(2, 4, 10, 0.52)'],
      [0.78, 'rgba(2, 4, 10, 0.16)'], [1, 'rgba(2, 4, 10, 0)'],
    ]);
  }

  function fillGlow(grad, x, y, radius, alpha) {
    if (!grad || radius <= 0.1 || alpha <= 0.002) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawSky(t) {
    const { w, h } = view;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = view.sky || '#03050b'; ctx.fillRect(0, 0, w, h);
    // 银河：一条拉长并旋转的柔光带
    ctx.save();
    ctx.translate(w * 0.54, h * 0.34);
    ctx.rotate(-0.42);
    ctx.scale(w * 0.62, h * 0.105);
    ctx.fillStyle = view.band;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();

    for (const star of stars) {
      const x = ((star.x + t * star.drift) % 1) * w; const twinkle = 0.6 + 0.4 * Math.sin(t * star.speed + star.phase);
      ctx.globalAlpha = star.alpha * twinkle;
      ctx.fillStyle = star.color;
      ctx.fillRect(x, star.y * h, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawAntenna(t) {
    const { source, target } = view;
    const angle = Math.atan2(target.y - source.y, target.x - source.x);
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 200, 228, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(source.x, view.horizon - 1); ctx.lineTo(source.x, source.y); ctx.stroke();
    ctx.fillStyle = 'rgba(200, 224, 245, 0.35)';
    ctx.fillRect(source.x - 4, view.horizon - 2, 8, 2);

    // 朝向目标的发射阵面
    ctx.strokeStyle = 'rgba(190, 225, 248, 0.8)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(source.x + Math.cos(angle) * 3, source.y + Math.sin(angle) * 3, 7, angle - 1.05, angle + 1.05);
    ctx.stroke();
    if (t > BROADCAST_AT - 0.4 && t < ARRIVE_AT + 1.2) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7.3);
      fillGlow(view.signalGlow, source.x, source.y, 15 + pulse * 5, 0.28 + pulse * 0.22);
    }
    ctx.restore();
  }

  function drawEarth(t) {
    const earth = view.earth;
    ctx.save();
    ctx.fillStyle = view.earthFill;
    ctx.beginPath(); ctx.arc(earth.cx, earth.cy, earth.r, 0, TAU); ctx.fill();
    // 夜面城市灯光，只画落在画布内的那些
    for (const light of lights) {
      const px = earth.cx + Math.cos(light.angle) * earth.r * light.frac;
      const py = earth.cy + Math.sin(light.angle) * earth.r * light.frac;
      if (px < 0 || px > view.w || py < 0 || py > view.h) continue;
      const flicker = 0.5 + 0.5 * Math.sin(t * 1.7 + light.phase); ctx.globalAlpha = 0.25 + flicker * 0.4;
      ctx.fillStyle = '#ffd9a1'; ctx.fillRect(px, py, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;

    // 大气层冷光
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(earth.cx, earth.cy, earth.r + 1.5, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
    ctx.restore();
    drawAntenna(t);
  }

  function drawBroadcast(t) {
    if (t < BROADCAST_AT - 0.3) return;
    const { source, target, dist } = view;
    const flight = clamp((t - BROADCAST_AT) * view.ringSpeed, 0, dist);
    const wake = smoothstep(BROADCAST_AT - 0.2, BROADCAST_AT + 0.5, t);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 极淡的坐标束，把源与目标连成一条线
    ctx.strokeStyle = `rgba(105, 198, 255, ${(0.09 * wake).toFixed(3)})`;
    ctx.lineWidth = 1; ctx.setLineDash([2, 8]);
    ctx.beginPath(); ctx.moveTo(source.x, source.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.setLineDash([]);

    // 五道同心波向外扩散，第一道恰好在 ARRIVE_AT 抵达目标
    for (let i = 0; i < 5; i += 1) {
      const age = t - (BROADCAST_AT + i * 0.55);
      if (age <= 0) continue;
      const radius = age * view.ringSpeed;
      if (radius > dist * 1.75) continue;
      const fade = 1 - smoothstep(dist * 0.92, dist * 1.75, radius);
      const alpha = 0.3 * fade * smoothstep(0, 0.16, age);
      if (alpha < 0.004) continue;
      ctx.strokeStyle = `rgba(122, 214, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = i === 0 ? 1.4 : 1;
      ctx.beginPath(); ctx.arc(source.x, source.y, radius, 0, TAU); ctx.stroke();
    }
    // 波前上的三个数据包
    for (let i = 0; i < 3; i += 1) {
      const d = flight - i * 22; if (d <= 0 || d >= dist) continue;
      const u = d / dist;
      fillGlow(view.signalGlow, lerp(source.x, target.x, u), lerp(source.y, target.y, u), 4.2 - i * 0.7, 0.75 - i * 0.18);
    }
    // 源点脉冲
    const pulse = 0.5 + 0.5 * Math.sin(t * 6.4);
    fillGlow(view.signalGlow, source.x, source.y, 15 + pulse * 5, 0.28 + pulse * 0.22);
    ctx.restore();
  }

  function drawTarget(t) {
    const { x, y } = view.target;
    const R = view.starR;
    const arrived = smoothstep(ARRIVE_AT - 0.25, ARRIVE_AT + 0.35, t);
    const anomaly = smoothstep(ANOMALY_AT, ANOMALY_AT + 0.9, t);
    const dimming = smoothstep(10.3, STRIKE_AT, t);
    const alive = 1 - smoothstep(STRIKE_AT + 0.1, GONE_AT, t);
    const flicker = 0.86 + 0.14 * Math.sin(t * 11.3) * Math.sin(t * 4.1);

    // 信号抵达后锁定目标，熄灭后收起
    const lock = arrived * (1 - smoothstep(STRIKE_AT + 0.8, GONE_AT + 1.6, t));
    if (lock > 0.01) {
      const r = R * 4.4; const arm = R * 1.2;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      ctx.save();
      ctx.globalAlpha = 0.55 * lock;
      ctx.strokeStyle = 'rgba(150, 225, 255, 0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [sx, sy] of corners) {
        ctx.moveTo(x + sx * (r - arm), y + sy * r);
        ctx.lineTo(x + sx * r, y + sy * r);
        ctx.lineTo(x + sx * r, y + sy * (r - arm));
      }
      ctx.stroke();
      ctx.restore();
    }

    if (alive > 0.01) {
      const glowR = R * (8.5 + 1.4 * Math.sin(t * 1.9) - 2.8 * anomaly);
      const brightness = clamp(alive * (1 - 0.22 * anomaly - 0.4 * dimming) * flicker, 0, 1);
      fillGlow(view.glow, x, y, glowR, brightness);
      // 十字星芒
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 * brightness;
      ctx.strokeStyle = '#e6f2ff';
      ctx.lineWidth = 1;
      const len = glowR * 1.5;
      ctx.beginPath();
      ctx.moveTo(x - len, y); ctx.lineTo(x + len, y);
      ctx.moveTo(x, y - len); ctx.lineTo(x, y + len);
      ctx.stroke();
      ctx.restore();

      const core = R * alive * (0.92 + 0.08 * Math.sin(t * 2.3));
      if (core > 0.4) {
        ctx.fillStyle = anomaly > 0.5 ? '#ffe6b8' : '#fffaf0';
        ctx.beginPath(); ctx.arc(x, y, core, 0, TAU); ctx.fill();
      }
    }

    // 异常期：恒星外多出不该存在的尘埃环
    if (t > ANOMALY_AT) {
      const age = t - ANOMALY_AT;
      const strength = anomaly * (1 - smoothstep(15.5, 19.5, t));
      for (let i = 0; i < 3; i += 1) {
        const radius = R * (2.6 + i * 1.2) + age * R * (0.4 + i * 0.12);
        const alpha = strength * (0.16 / (i + 1));
        if (alpha <= 0.004) continue;
        ctx.strokeStyle = `rgba(255, 186, 118, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.stroke();
      }
    }
  }

  function drawStrike(t) {
    if (t < STRIKE_AT - 0.45) return;
    const { x, y } = view.target;
    const entry = { x: view.w * 1.06, y: -view.h * 0.08 };
    const exit = { x: x - (entry.x - x) * 0.72, y: y - (entry.y - y) * 0.72 };
    const u = clamp((t - (STRIKE_AT - 0.45)) / 0.9, 0, 1);
    const head = { x: lerp(entry.x, exit.x, u), y: lerp(entry.y, exit.y, u) };
    const trail = 1 - smoothstep(STRIKE_AT + 0.15, STRIKE_AT + 1.5, t);
    // 光粒：一道几乎看不见、却足够致命的近光速痕迹
    if (trail > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(225, 248, 255, ${(0.7 * trail).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(entry.x, entry.y); ctx.lineTo(head.x, head.y); ctx.stroke();
      if (u < 0.999) fillGlow(view.glow, head.x, head.y, 12, trail * 0.9);
      ctx.restore();
    }

    if (t >= STRIKE_AT) {
      const age = t - STRIKE_AT;
      const flash = Math.exp(-age * 7);
      if (flash > 0.015) fillGlow(view.glow, x, y, view.starR * (7 + age * 18), flash * 0.95);
      // 冲击波环
      const ringR = view.starR * 2 + age * view.w * 0.085;
      const ringA = Math.exp(-age * 3.4) * 0.5;
      if (ringA > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 236, 200, ${ringA.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, ringR, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      // 冷却后的余烬
      const ember = (1 - smoothstep(GONE_AT, GONE_AT + 4.5, t)) * 0.5;
      if (ember > 0.01) {
        const pulse = 0.6 + 0.4 * Math.sin(t * 6.7);
        fillGlow(view.glow, x, y, view.starR * 1.6, ember * pulse);
        ctx.fillStyle = `rgba(255, 150, 90, ${(0.35 * ember * pulse).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, view.starR * 0.55, 0, TAU); ctx.fill();
      }
    }
  }

  function drawDebris(t) {
    const age = t - STRIKE_AT;
    if (age <= 0) return;
    const unit = Math.min(view.w, view.h) / 640;
    const { x, y } = view.target;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 向外扩散的尘壳
    for (let i = 0; i < 3; i += 1) {
      const radius = view.starR * 3 + age * (18 + i * 9) * unit;
      const alpha = 0.2 * Math.exp(-age / (3 + i * 1.2));
      if (alpha < 0.005) continue;
      ctx.strokeStyle = `rgba(224, 186, 148, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.stroke();
    }

    // 溅射的碎屑与余烬
    for (const piece of debris) {
      const a = age - piece.delay;
      if (a <= 0 || a > piece.life) continue;
      const dist = a * piece.speed * unit; const px = x + Math.cos(piece.angle) * dist;
      const py = y + Math.sin(piece.angle) * dist * 0.82 + a * a * 0.5 * unit;
      if (px < -8 || px > view.w + 8 || py < -8 || py > view.h + 8) continue;
      const fade = Math.pow(1 - a / piece.life, 1.6);
      ctx.globalAlpha = fade * (piece.warm ? 0.85 : 0.45);
      const s = Math.max(0.6, piece.size * unit * (1 - 0.35 * (a / piece.life)));
      ctx.fillStyle = piece.warm ? (a < 1.2 ? '#fff0cc' : '#ffab5e') : '#9fb4c9';
      ctx.fillRect(px, py, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawDarkness(t) {
    const u = smoothstep(GONE_AT - 0.3, GONE_AT + 1.6, t);
    if (u <= 0.01) return;
    const radius = view.starR * (12 + Math.max(0, t - GONE_AT) * 0.8);
    ctx.save();
    ctx.globalAlpha = u * 0.9;
    ctx.translate(view.target.x, view.target.y);
    ctx.scale(radius, radius);
    ctx.fillStyle = view.dark;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function draw(t) {
    if (!view.w) return;
    drawSky(t);
    drawEarth(t);
    drawBroadcast(t);
    drawDarkness(t);
    drawTarget(t);
    drawStrike(t);
    drawDebris(t);
  }

  function hud(t) {
    if (t < BROADCAST_AT) return '目标 187J3X1 · 待广播';
    if (t < ARRIVE_AT) return `广播进度 · ${Math.round(smoothstep(BROADCAST_AT, ARRIVE_AT, t) * 100)}%`;
    if (t < ANOMALY_AT + 0.6) return '信号已发出 · 目标 187J3X1';
    if (t < STRIKE_AT) return '目标 187J3X1 · 异常';
    if (t < 15.2) return '目标 187J3X1 · 信号中断';
    return '咒语生效 · 目标已熄灭';
  }

  function tags(t) {
    return [
      { text: '地球 · 广播源', x: view.source.x + 34, y: view.source.y - 42, visible: t > 0.7 },
      { text: '187J3X1', x: view.target.x + 18, y: view.target.y - 56, visible: t > 1.2 && t < 18.6 },
      { text: '咒语', x: view.target.x - 70, y: view.target.y + 58, visible: t > STRIKE_AT + 0.4 },
    ];
  }

  return {
    title: '咒语 · 恒星毁灭', kicker: '威慑纪元 · 187J3X1',
    duration: DURATION, captions: CAPTIONS, posterTime: 9, skipTo: DURATION - 4.4,
    resize, reset() {}, draw, hud, tags,
  };
}
