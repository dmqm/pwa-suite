/**
 * 三日凌空：乱纪元的荒原、巨大的单摆、依次升起的三颗太阳，
 * 以及被灼烧的大地与脱水存续的人群。
 */

import { TAU, clamp, lerp, smoothstep, easeOutCubic, createRandom, formatCount } from './shared.js';
const DURATION = 20;
const HORIZON = 0.635;
// 三颗太阳：升起 / 沉落时刻、横向位置、最高点、半径系数与游移相位

const SUNS = [
  { rise: 3, set: 15.7, x: 0.2, top: 0.29, r: 1, drift: 0.5, phase: 0.4 },
  { rise: 6.3, set: 15.4, x: 0.41, top: 0.19, r: 1.22, drift: 0.32, phase: 2.3 },
  { rise: 9.4, set: 15.1, x: 0.57, top: 0.33, r: 0.74, drift: 0.62, phase: 4.6 },
];

const CAPTIONS = [
  { at: 0.5, text: '乱纪元的荒原上，巨大的单摆来回摆动，丈量着没有规律的季节。' },
  { at: 4.3, text: '第一颗太阳跃出地平线，冻土上的霜在几分钟里化尽。' },
  { at: 7.4, text: '第二颗太阳升起，空气开始发烫，影子缩成脚边的一小团。' },
  { at: 10.3, text: '第三颗太阳出现。三日凌空，岩石被烤成暗红色。' },
  { at: 13.4, text: '人们依次倒下，把身体里的水排干，变成一张张可以卷起的皮。' },
  { at: 16.7, text: '太阳终于沉落，荒原上的皮还在，文明暂时活了下来。' },
];

const GROUND = [
  { cold: [12, 16, 24], hot: [74, 26, 16] },
  { cold: [17, 19, 25], hot: [96, 34, 20] },
  { cold: [23, 24, 29], hot: [126, 46, 24] },
];

function mixColor(a, b, u) {
  const c = (i) => Math.round(lerp(a[i], b[i], u));
  return `rgb(${c(0)}, ${c(1)}, ${c(2)})`;
}

export function createThreeSunsScene({ ctx, size }) {
  const random = createRandom(198503);
  // 固定种子：星星、人群、地裂与余烬每次一致
  const stars = [];
  for (let i = 0; i < 150; i += 1) stars.push({ x: random(), y: random() * 0.62, size: 0.6 + random() * 1.3, alpha: 0.2 + random() * 0.6, phase: random() * TAU, speed: 0.4 + random() * 1.4 });
  const migrants = [];
  for (let i = 0; i < 14; i += 1) migrants.push({ x: random(), size: 0.014 + random() * 0.011, speed: 0.0032 + random() * 0.0034, phase: random() * TAU });
  const crowd = [];
  for (let i = 0; i < 9; i += 1) crowd.push({ x: 0.26 + i * 0.036 + random() * 0.012, size: 0.05 + random() * 0.022, phase: random() * TAU, collapse: 11.1 + i * 0.34 + random() * 0.2 });
  const cracks = [];
  for (let i = 0; i < 7; i += 1) {
    const points = [];
    let x = 0.04 + random() * 0.92;
    let y = 0.745 + random() * 0.07;
    for (let j = 0; j < 7; j += 1) {
      points.push([clamp(x, 0.01, 0.99), y]);
      x += (random() - 0.5) * 0.09;
      y += 0.018 + random() * 0.028;
    }
    cracks.push(points);
  }
  const embers = [];
  for (let i = 0; i < 80; i += 1) embers.push({ x: random(), y: random(), speed: 0.03 + random() * 0.07, size: 0.8 + random() * 1.6, phase: random() * TAU, sway: 0.004 + random() * 0.018 });
  const view = { w: 0, h: 0, horizon: 0, unit: 0, sky: null, heatSky: null, groundGlow: null, afterglow: null, glow: null, disks: [], bob: null };

  // ---------- 尺寸与缓存渐变 ----------
  function makeDisk(inner, mid, rim) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, inner); g.addColorStop(0.55, mid); g.addColorStop(0.88, rim); g.addColorStop(1, rim);
    return g;
  }
  function resize() {
    if (!size.w) return;
    view.w = size.w; view.h = size.h;
    view.horizon = view.h * HORIZON;
    view.unit = Math.min(view.w * 0.09, view.h * 0.15);
    view.sky = ctx.createLinearGradient(0, 0, 0, view.h);
    view.sky.addColorStop(0, '#03050c'); view.sky.addColorStop(0.5, '#081120');
    view.sky.addColorStop(0.78, '#101a26'); view.sky.addColorStop(1, '#06080c');
    view.heatSky = ctx.createLinearGradient(0, 0, 0, view.horizon);
    view.heatSky.addColorStop(0, 'rgba(30, 8, 10, 0.55)'); view.heatSky.addColorStop(0.45, 'rgba(110, 30, 16, 0.65)');
    view.heatSky.addColorStop(0.78, 'rgba(188, 68, 26, 0.8)'); view.heatSky.addColorStop(1, 'rgba(255, 158, 78, 0.92)');
    view.groundGlow = ctx.createLinearGradient(0, view.horizon, 0, view.h * 0.96);
    view.groundGlow.addColorStop(0, 'rgba(255, 140, 60, 0)'); view.groundGlow.addColorStop(0.55, 'rgba(255, 110, 45, 0.25)');
    view.groundGlow.addColorStop(1, 'rgba(255, 90, 40, 0.55)');
    view.afterglow = ctx.createLinearGradient(0, view.horizon - view.h * 0.18, 0, view.horizon + view.h * 0.06);
    view.afterglow.addColorStop(0, 'rgba(200, 70, 45, 0)'); view.afterglow.addColorStop(0.55, 'rgba(230, 90, 50, 0.5)');
    view.afterglow.addColorStop(1, 'rgba(120, 40, 30, 0.15)');
    view.glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    view.glow.addColorStop(0, 'rgba(255, 244, 214, 0.75)'); view.glow.addColorStop(0.22, 'rgba(255, 196, 110, 0.42)');
    view.glow.addColorStop(0.52, 'rgba(255, 140, 60, 0.14)'); view.glow.addColorStop(1, 'rgba(255, 110, 50, 0)');
    view.disks = [makeDisk('#fffdf2', '#ffe6a8', '#ffb45e'), makeDisk('#fff6e2', '#ffc470', '#ff7f3c'), makeDisk('#ffffff', '#fff0cc', '#ffc97e')];
    view.bob = ctx.createLinearGradient(-1, -1, 1, 1);
    view.bob.addColorStop(0, '#8d8474'); view.bob.addColorStop(0.48, '#2f2b26'); view.bob.addColorStop(1, '#0b0a09');
  }

  // ---------- 时间与几何 ----------
  function heatAt(t) {
    return smoothstep(2.8, 11.6, t) * (1 - smoothstep(14.8, 18.4, t));
  }
  function temperatureAt(t) {
    return -84 + 3080 * Math.pow(heatAt(t), 1.45);
  }
  function sunState(def, t) {
    const r = view.unit * def.r * (1 + 0.015 * Math.sin(t * 1.3 + def.phase));
    const startY = view.horizon + r * 0.9;
    const rise = easeOutCubic(clamp((t - def.rise) / 3.2, 0, 1));
    const raised = lerp(startY, view.h * def.top, rise);
    const set = clamp((t - def.set) / 1.8, 0, 1);
    return {
      x: view.w * def.x + Math.sin(t * 0.16 + def.phase) * view.w * 0.006 * def.drift,
      y: raised + (startY + r * 1.3 - raised) * set * set,
      r,
      alpha: clamp(rise * 1.4, 0, 1) * (1 - smoothstep(0.7, 1, set)),
    };
  }
  // 在 (x, y) 处按 radius 画一个缓存的单位径向渐变
  function paintRadial(gradient, x, y, radius, alpha) {
    if (alpha <= 0.004 || radius <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.scale(radius, radius);
    ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function ridgeY(xr, layer) {
    const base = view.h * (0.64 + layer * 0.042);
    const amp = view.h * (0.028 + layer * 0.009);
    return base - Math.sin(xr * (3.8 + layer * 1.6) + layer * 2.1) * amp - Math.sin(xr * (9.1 + layer * 2.7) + layer * 0.7) * amp * 0.45;
  }
  function foreY(xr) {
    return view.h * (0.868 + Math.sin(xr * 5.2 + 1.1) * 0.011);
  }
  function pendulumAngle(t, heat) {
    return (0.19 + heat * 0.05) * Math.sin((t * TAU) / 6.4 + 0.6);
  }

  // ---------- 天空与太阳 ----------
  function drawSky(t, heat) {
    ctx.fillStyle = view.sky || '#04060c';
    ctx.fillRect(0, 0, view.w, view.h);
    const starFade = 1 - smoothstep(0.04, 0.5, heat);
    if (starFade > 0.01) {
      for (const star of stars) {
        const alpha = star.alpha * (0.55 + 0.45 * Math.sin(t * star.speed + star.phase)) * starFade;
        if (alpha < 0.02) continue;
        ctx.fillStyle = `rgba(210, 226, 255, ${alpha.toFixed(3)})`;
        ctx.fillRect(star.x * view.w, star.y * view.h, star.size, star.size);
      }
    }
    if (heat > 0.004) {
      ctx.save(); ctx.globalAlpha = Math.min(heat * 0.92, 0.92);
      ctx.fillStyle = view.heatSky; ctx.fillRect(0, 0, view.w, view.horizon + 2);
      ctx.restore();
    }
  }

  function drawSuns(t, heat) {
    const states = [sunState(SUNS[0], t), sunState(SUNS[1], t), sunState(SUNS[2], t)];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const sun of states) paintRadial(view.glow, sun.x, sun.y, sun.r * 3.6, sun.alpha * (0.5 + heat * 0.4));
    ctx.restore();
    for (let i = 0; i < states.length; i += 1) {
      const sun = states[i];
      paintRadial(view.disks[i], sun.x, sun.y, sun.r, sun.alpha);
      if (sun.alpha > 0.2 && sun.r > 6) {
        ctx.strokeStyle = `rgba(255, 224, 168, ${(sun.alpha * 0.5).toFixed(3)})`;
        ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(sun.x, sun.y, sun.r, 0, TAU); ctx.stroke();
      }
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const sun of states) paintRadial(view.glow, sun.x, sun.y, sun.r * 1.18, sun.alpha * 0.5);
    ctx.restore();
    return states;
  }
  function drawAfterglow(t) {
    const a = smoothstep(15, 16.6, t) * (1 - smoothstep(18.4, 19.6, t));
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a * 0.8; ctx.fillStyle = view.afterglow;
    ctx.fillRect(0, view.horizon - view.h * 0.18, view.w, view.h * 0.24);
    ctx.restore();
  }

  // ---------- 大地 ----------

  function drawGround(t, heat) {
    for (let layer = 0; layer < 3; layer += 1) {
      ctx.fillStyle = mixColor(GROUND[layer].cold, GROUND[layer].hot, heat);
      ctx.beginPath(); ctx.moveTo(0, view.h);
      for (let i = 0; i <= 64; i += 1) ctx.lineTo((i / 64) * view.w, ridgeY(i / 64, layer));
      ctx.lineTo(view.w, view.h); ctx.closePath(); ctx.fill();
      // 山脊被烤热后泛起的暖边
      ctx.strokeStyle = `rgba(255, 170, 100, ${(0.05 + heat * 0.22).toFixed(3)})`;
      ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= 64; i += 1) {
        const xr = i / 64;
        if (i === 0) ctx.moveTo(xr * view.w, ridgeY(xr, layer));
        else ctx.lineTo(xr * view.w, ridgeY(xr, layer));
      }
      ctx.stroke();
    }
    if (heat > 0.01) {
      ctx.save(); ctx.globalAlpha = heat * 0.85; ctx.fillStyle = view.groundGlow;
      ctx.fillRect(0, view.horizon, view.w, view.h - view.horizon); ctx.restore();
    }
  }

  function drawCracks(t, heat) {
    if (heat < 0.12) return;
    const glow = Math.pow(smoothstep(0.12, 1, heat), 1.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const points of cracks) {
      for (let pass = 0; pass < 2; pass += 1) {
        ctx.strokeStyle = pass === 0 ? `rgba(255,130,50,${(glow * 0.16).toFixed(3)})` : `rgba(255,206,130,${(glow * 0.5).toFixed(3)})`;
        ctx.lineWidth = pass === 0 ? 4 : 1.2; ctx.beginPath();
        for (let i = 0; i < points.length; i += 1) {
          const x = points[i][0] * view.w; const y = points[i][1] * view.h;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHaze(t, heat) {
    if (heat < 0.02) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let b = 0; b < 6; b += 1) {
      const baseY = view.horizon + ((b + 0.6) / 6) * (view.h - view.horizon);
      ctx.strokeStyle = `rgba(255, 150, 80, ${(0.035 + heat * 0.05).toFixed(3)})`;
      ctx.lineWidth = 1.5 + b * 0.5; ctx.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const xr = i / 24;
        const y = baseY + Math.sin(xr * 7.5 + t * (0.9 + b * 0.22) + b * 1.7) * (3 + b * 1.2);
        if (i === 0) ctx.moveTo(xr * view.w, y); else ctx.lineTo(xr * view.w, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawBloom(t, heat, states) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const sun of states) paintRadial(view.glow, sun.x, sun.y, sun.r * 2.6, sun.alpha * (0.1 + heat * 0.12));
    ctx.restore();
  }

  // ---------- 单摆 ----------
  function drawPendulum(t, heat) {
    const px = view.w * 0.72; const pivotY = view.h * 0.285; const baseY = view.h * 0.815;
    const half = Math.min(view.w * 0.105, view.h * 0.17); const rod = view.h * 0.345;
    const angle = pendulumAngle(t, heat);
    ctx.strokeStyle = '#090b10'; ctx.lineWidth = Math.max(2.4, view.h * 0.005);
    ctx.beginPath();
    ctx.moveTo(px - half, baseY); ctx.lineTo(px - view.w * 0.012, pivotY);
    ctx.moveTo(px + half, baseY); ctx.lineTo(px + view.w * 0.012, pivotY);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.4, view.h * 0.003);
    for (let k = 1; k <= 4; k += 1) {
      const u = k / 5; const spread = lerp(half, view.w * 0.012, u);
      ctx.beginPath(); ctx.moveTo(px - spread, lerp(baseY, pivotY, u)); ctx.lineTo(px + spread, lerp(baseY, pivotY, u)); ctx.stroke();
    }
    ctx.fillStyle = '#0b0d12'; ctx.beginPath(); ctx.arc(px, pivotY, Math.max(4, view.unit * 0.08), 0, TAU); ctx.fill();
    const bobX = px + Math.sin(angle) * rod; const bobY = pivotY + Math.cos(angle) * rod;
    const bobR = Math.min(view.w, view.h) * 0.05;
    ctx.strokeStyle = '#12151b'; ctx.lineWidth = Math.max(1.6, view.h * 0.0028);
    ctx.beginPath(); ctx.moveTo(px, pivotY); ctx.lineTo(bobX, bobY); ctx.stroke();
    ctx.save(); ctx.translate(bobX, bobY); ctx.scale(bobR, bobR); ctx.fillStyle = view.bob;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
    // 摆锤迎光面与荒原上的影子
    ctx.strokeStyle = `rgba(255, 186, 118, ${(0.12 + heat * 0.4).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, bobR * 0.07); ctx.beginPath(); ctx.arc(bobX, bobY, bobR * 0.92, -2.5, -0.6); ctx.stroke();
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.18 + heat * 0.1).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(bobX + bobR * 0.7, baseY + view.h * 0.02, bobR * 1.5, bobR * 0.28, 0, 0, TAU); ctx.fill();
  }

  // ---------- 人群与文明 ----------
  function drawFigure(x, groundY, s, phase, alpha, color) {
    const step = Math.sin(phase) * s * 0.07;
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, groundY - s * 0.86, s * 0.11, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.1, groundY - s * 0.76);
    ctx.quadraticCurveTo(x, groundY - s * 0.8, x + s * 0.11, groundY - s * 0.76);
    ctx.lineTo(x + s * 0.075, groundY - s * 0.34); ctx.lineTo(x - s * 0.085, groundY - s * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = s * 0.085; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(x - s * 0.035, groundY - s * 0.36); ctx.lineTo(x - s * 0.06 - step, groundY - s * 0.02);
    ctx.moveTo(x + s * 0.04, groundY - s * 0.36); ctx.lineTo(x + s * 0.065 + step, groundY - s * 0.02);
    ctx.stroke(); ctx.restore();
  }
  function drawSkin(x, groundY, s, heat) {
    ctx.save();
    ctx.fillStyle = mixColor([40, 28, 24], [72, 38, 24], heat);
    ctx.beginPath(); ctx.ellipse(x, groundY - s * 0.05, s * 0.3, s * 0.085, -0.06, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(190,150,110,0.35)'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(x - s * 0.2, groundY - s * 0.08);
    ctx.quadraticCurveTo(x, groundY - s * 0.18, x + s * 0.2, groundY - s * 0.08); ctx.stroke();
    ctx.fillStyle = mixColor([52, 34, 26], [90, 44, 26], heat);
    ctx.fillRect(x + s * 0.26, groundY - s * 0.1, s * 0.1, s * 0.1);
    ctx.restore();
  }

  function drawMigrants(t, heat) {
    const alpha = 0.52 * (1 - smoothstep(0.72, 0.94, heat));
    if (alpha <= 0.01) return;
    for (const m of migrants) {
      const xr = (((m.x - t * m.speed) % 1) + 1) % 1;
      drawFigure(xr * view.w, ridgeY(xr, 1) + view.h * 0.006, m.size * view.h, m.phase + t * 2.4, alpha, '#090b0f');
    }
  }

  function drawCrowd(t, heat) {
    for (const person of crowd) {
      const x = person.x * view.w; const groundY = foreY(person.x); const s = person.size * view.h;
      if (t >= person.collapse) {
        drawSkin(x, groundY, s, heat);
      } else {
        // 逼近脱水时，身形先佝偻下去
        const stoop = smoothstep(person.collapse - 1.3, person.collapse, t);
        drawFigure(x, groundY, s * lerp(1, 0.82, stoop), person.phase + t * 2.2, 0.9, '#0a0c11');
      }
    }
  }
  // 尾声：仓库与看守人，说明文明暂时存续
  function drawShed(t) {
    const a = smoothstep(16.2, 17.2, t);
    if (a <= 0.01) return;
    const x = view.w * 0.035; const y = view.h * 0.932;
    const sw = Math.min(view.w * 0.19, view.h * 0.36); const sh = view.h * 0.075;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#0a0c10';
    ctx.fillRect(x, y - sh, sw, sh);
    ctx.beginPath(); ctx.moveTo(x, y - sh);
    ctx.lineTo(x + sw * 0.2, y - sh * 1.5); ctx.lineTo(x + sw * 0.85, y - sh * 1.42); ctx.lineTo(x + sw, y - sh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,178,92,0.55)'; ctx.fillRect(x + sw * 0.44, y - sh * 0.7, sw * 0.12, sh * 0.55);
    ctx.restore();
  }

  function drawCaretaker(t) {
    const a = smoothstep(17, 17.9, t);
    if (a <= 0.01) return;
    const xr = 0.61; const x = xr * view.w; const y = foreY(xr); const s = view.h * 0.062;
    drawFigure(x, y, s, 1.2, a * 0.92, '#0a0c11');
    const lx = x + s * 0.18; const ly = y - s * 0.5;
    ctx.fillStyle = `rgba(255, 180, 90, ${(a * 0.75).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.6, s * 0.05), 0, TAU); ctx.fill();
    paintRadial(view.glow, lx, ly, s * 0.45, a * 0.4);
  }

  function drawEmbers(t, heat) {
    if (heat <= 0.05) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const ember of embers) {
      const u = (((ember.y - t * ember.speed) % 1) + 1) % 1;
      const x = ember.x * view.w + Math.sin(t * 0.9 + ember.phase) * ember.sway * view.w;
      const flicker = Math.sin(t * 3 + ember.phase);
      ctx.fillStyle = `rgba(255, 168, 88, ${(heat * (0.18 + 0.4 * flicker * flicker)).toFixed(3)})`;
      ctx.fillRect(x, view.horizon + u * (view.h - view.horizon) * 0.9, ember.size, ember.size);
    }
    ctx.restore();
  }
  function drawWhiteout(t, heat) {
    const a = smoothstep(0.9, 1, heat) * (0.13 + 0.04 * Math.sin(t * 2.6));
    if (a <= 0.005) return;
    ctx.fillStyle = `rgba(255, 238, 206, ${a.toFixed(3)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  // ---------- 对外接口 ----------
  function draw(t) {
    if (!view.w) return;
    const heat = heatAt(t);
    drawSky(t, heat);
    const suns = drawSuns(t, heat);
    drawAfterglow(t);
    drawGround(t, heat);
    drawBloom(t, heat, suns);
    drawCracks(t, heat);
    drawHaze(t, heat);
    drawPendulum(t, heat);
    drawMigrants(t, heat);
    drawCrowd(t, heat);
    drawShed(t);
    drawCaretaker(t);
    drawEmbers(t, heat);
    drawWhiteout(t, heat);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function hud(t) {
    if (!view.w) return '';
    if (t >= 18.3) return '文明存续 · 暂时';
    let count = 0;
    for (const sun of SUNS) if (t >= sun.rise + 0.6 && t < sun.set + 1.8) count += 1;
    const raw = Math.round(temperatureAt(t) / 10) * 10;
    return `太阳 ${count}/3 · 地表 ${raw < 0 ? '-' : ''}${formatCount(Math.abs(raw))}℃`;
  }

  function tags(t) {
    const heat = heatAt(t);
    const angle = pendulumAngle(t, heat);
    const bobX = view.w * 0.72 + Math.sin(angle) * view.h * 0.345;
    const bobY = view.h * 0.285 + Math.cos(angle) * view.h * 0.345;
    const third = sunState(SUNS[2], t);
    const first = crowd[0];
    return [
      { text: '单摆', x: bobX + view.w * 0.035, y: bobY - view.h * 0.02, visible: t > 1 && t < 13.4 },
      { text: '迁徙的人群', x: view.w * 0.3, y: ridgeY(0.3, 1) - view.h * 0.035, visible: t > 1.2 && t < 6.6 },
      { text: '三日凌空', x: third.x + third.r * 0.1, y: third.y - third.r * 1.5, visible: t > 9.9 && t < 15.4 },
      { text: '脱水', x: first.x * view.w + view.w * 0.02, y: foreY(first.x) - view.h * first.size * 0.18, visible: t > 12 && t < 19.6 },
    ];
  }
  return {
    title: '三日凌空', kicker: '危机纪元 · 三体游戏', duration: DURATION,
    captions: CAPTIONS, posterTime: 10.8, skipTo: DURATION - 4.4,
    resize, reset() {}, draw, hud, tags,
  };
}