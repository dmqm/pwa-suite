/**
 * 红岸信号：雷达峰深夜监听半人马座脉冲，并把回答发射出去。
 */

import { TAU, clamp, lerp, smoothstep, createRandom } from './shared.js';

const DURATION = 19;
const CAPTIONS = [
  { at: 0.6, text: '红岸基地的深夜，雷达峰上只剩风声。' },
  { at: 4.2, text: '来自半人马座方向的脉冲，规律得不像自然现象。' },
  { at: 7.8, text: '解码后的内容很短：不要回答。不要回答。不要回答。' },
  { at: 11.8, text: '发射键被按下的那一刻，人类的命运开始加速。' },
  { at: 15.4, text: '回答已经发出，飞向 4.22 光年之外。' },
];
const PULSES = [3.2, 4.35, 5.5, 6.6, 7.7];
const TRANSMIT_AT = 11.4;

export function createRedCoastScene({ ctx, size }) {
  const random = createRandom(196900);
  const stars = [];
  for (let i = 0; i < 190; i += 1) {
    stars.push({
      x: random(),
      y: random() * 0.82,
      r: 0.5 + random() * 1.3,
      alpha: 0.25 + random() * 0.6,
      phase: random() * TAU,
      speed: 0.5 + random() * 1.6,
    });
  }

  const view = { w: 0, h: 0, dpr: 1, sky: null, panel: { x: 0, y: 0, w: 0, h: 0 } };

  function resize() {
    if (!size.w) return;
    view.w = size.w;
    view.h = size.h;
    view.dpr = size.dpr;
    const sky = ctx.createLinearGradient(0, 0, 0, view.h);
    sky.addColorStop(0, '#02040c');
    sky.addColorStop(0.45, '#071127');
    sky.addColorStop(0.72, '#132238');
    sky.addColorStop(1, '#050a12');
    view.sky = sky;
    if (view.w < 600) {
      view.panel = { x: view.w * 0.07, y: view.h * 0.36, w: view.w * 0.86, h: view.h * 0.23 };
    } else {
      view.panel = { x: view.w * 0.53, y: view.h * 0.34, w: view.w * 0.38, h: view.h * 0.3 };
    }
  }

  function signalAt(t) {
    let s = 0.14;
    for (const p of PULSES) {
      if (t >= p) s += 0.92 * Math.exp(-(t - p) * 1.5);
    }
    return clamp(s, 0.08, 1);
  }

  function starPos() {
    return { x: view.w * 0.79, y: view.h * 0.15 };
  }

  function dishPos() {
    return { x: view.w * 0.24, y: view.h * (view.w < 600 ? 0.76 : 0.72) };
  }

  function dishRadius() {
    return Math.max(28, Math.min(view.w, view.h) * 0.11);
  }

  function drawSky(t) {
    const { w, h } = view;
    ctx.fillStyle = view.sky || '#04060c';
    ctx.fillRect(0, 0, w, h);

    // 银河：一条斜着的柔和光带
    ctx.save();
    ctx.translate(w * 0.52, h * 0.34);
    ctx.rotate(-0.44);
    const band = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.52);
    band.addColorStop(0, 'rgba(150, 185, 235, 0.16)');
    band.addColorStop(0.45, 'rgba(110, 145, 205, 0.07)');
    band.addColorStop(1, 'rgba(90, 120, 180, 0)');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.52, h * 0.085, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * star.speed + star.phase);
      ctx.fillStyle = `rgba(214, 232, 255, ${(star.alpha * twinkle).toFixed(3)})`;
      ctx.fillRect(star.x * w, star.y * h, star.r, star.r);
    }
  }

  function drawPulses(t) {
    const star = starPos();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of PULSES) {
      if (t < p) continue;
      const age = t - p;
      if (age > 2.4) continue;
      const radius = 12 + age * 220;
      const alpha = (1 - age / 2.4) * 0.4;
      ctx.strokeStyle = `rgba(140, 220, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(star.x, star.y, radius, 0, TAU);
      ctx.stroke();
      if (age < 0.7) {
        ctx.strokeStyle = `rgba(200, 245, 255, ${(0.5 * (1 - age / 0.7)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, radius * 0.45, 0, TAU);
        ctx.stroke();
      }
    }
    const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, 30);
    glow.addColorStop(0, 'rgba(235, 250, 255, 0.85)');
    glow.addColorStop(0.3, 'rgba(150, 220, 255, 0.3)');
    glow.addColorStop(1, 'rgba(120, 190, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 30, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function ridgeY(xRatio, layer) {
    const base = view.h * (0.8 + layer * 0.045);
    const amp = view.h * (0.045 - layer * 0.008);
    return (
      base -
      Math.sin(xRatio * (5.2 + layer) + layer * 1.7) * amp -
      Math.sin(xRatio * (12.4 + layer * 3) + layer * 0.9) * amp * 0.35
    );
  }

  function drawRidges() {
    const layers = [
      { color: '#0b1624', offset: 0 },
      { color: '#0e1b2a', offset: 1 },
      { color: '#122130', offset: 2 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(0, view.h);
      for (let i = 0; i <= 60; i += 1) {
        const xr = i / 60;
        ctx.lineTo(xr * view.w, ridgeY(xr, layer.offset));
      }
      ctx.lineTo(view.w, view.h);
      ctx.closePath();
      ctx.fill();

      // 山脊的微光，把三层山从夜空里分出来
      ctx.strokeStyle = 'rgba(150, 185, 215, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const xr = i / 60;
        const y = ridgeY(xr, layer.offset);
        if (i === 0) ctx.moveTo(xr * view.w, y);
        else ctx.lineTo(xr * view.w, y);
      }
      ctx.stroke();
    }
  }

  function dishAngle(t) {
    const star = starPos();
    const dish = dishPos();
    const target = Math.atan2(star.x - dish.x, -(star.y - dish.y));
    const idle = Math.sin(t * 0.5) * 0.12;
    return lerp(idle, target, smoothstep(9.8, TRANSMIT_AT, t));
  }

  function drawDish(t) {
    const dish = dishPos();
    const radius = dishRadius();
    const angle = dishAngle(t);
    const baseY = ridgeY(dish.x / view.w, 2) + 2;

    // 基座与支架
    ctx.strokeStyle = '#1b2c3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dish.x, baseY);
    ctx.lineTo(dish.x, dish.y + radius * 0.4);
    ctx.stroke();
    ctx.fillStyle = '#101e2a';
    ctx.fillRect(dish.x - radius * 0.46, baseY - 4, radius * 0.92, 6);

    // 山脊上的机房与两扇亮着的窗
    ctx.fillStyle = '#0a1722';
    ctx.fillRect(dish.x - radius * 0.9, baseY - radius * 0.2, radius * 1.8, radius * 0.2);
    ctx.fillStyle = 'rgba(255, 210, 140, 0.5)';
    ctx.fillRect(dish.x - radius * 0.52, baseY - radius * 0.14, 1.6, 1.6);
    ctx.fillRect(dish.x + radius * 0.34, baseY - radius * 0.14, 1.6, 1.6);

    ctx.save();
    ctx.translate(dish.x, dish.y);
    ctx.rotate(angle);

    // 抛物面
    const shell = ctx.createLinearGradient(-radius, -radius, radius, radius * 0.6);
    shell.addColorStop(0, '#9cb5c6');
    shell.addColorStop(0.5, '#4d6579');
    shell.addColorStop(1, '#263744');
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.moveTo(-radius, -radius * 0.42);
    ctx.quadraticCurveTo(0, radius * 1.16, radius, -radius * 0.42);
    ctx.quadraticCurveTo(0, radius * 0.56, -radius, -radius * 0.42);
    ctx.closePath();
    ctx.fill();

    // 抛物面外缘的冷光
    ctx.strokeStyle = 'rgba(205, 228, 245, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-radius, -radius * 0.42);
    ctx.quadraticCurveTo(0, radius * 1.16, radius, -radius * 0.42);
    ctx.stroke();

    // 背面径向骨架
    ctx.strokeStyle = 'rgba(180, 205, 225, 0.26)';
    ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i += 1) {
      const u = i / 3;
      const p = (1 + u) / 2;
      const rimY =
        -radius * 0.42 * ((1 - p) * (1 - p) + p * p) +
        2 * p * (1 - p) * radius * 1.16;
      ctx.beginPath();
      ctx.moveTo(u * radius, rimY);
      ctx.quadraticCurveTo(u * radius * 0.55, radius * 0.5, 0, radius * 0.7);
      ctx.stroke();
    }

    // 馈源
    ctx.strokeStyle = '#9fb9cc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius * 0.62);
    ctx.stroke();
    ctx.fillStyle = '#cfe3f2';
    ctx.beginPath();
    ctx.arc(0, -radius * 0.62, 2.6, 0, TAU);
    ctx.fill();

    // 收到脉冲时，馈源与碗面一起泛一点冷光
    const signal = smoothstep(0.35, 0.95, signalAt(t));
    if (signal > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      const lit = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.9);
      lit.addColorStop(0, `rgba(190, 240, 255, ${(0.22 * signal).toFixed(3)})`);
      lit.addColorStop(0.6, `rgba(150, 220, 255, ${(0.1 * signal).toFixed(3)})`);
      lit.addColorStop(1, 'rgba(150, 220, 255, 0)');
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.9, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBeam(t) {
    if (t < TRANSMIT_AT) {
      // 脉冲抵达：从信号源斜向雷达峰的一串微弱光点
      if (t < 2.2) return;
      const dish = dishPos();
      const radius = dishRadius();
      const angle = dishAngle(t);
      const focus = {
        x: dish.x + Math.sin(angle) * radius * 0.62,
        y: dish.y - Math.cos(angle) * radius * 0.62,
      };
      const star = starPos();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(130, 200, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(star.x, star.y);
      ctx.lineTo(focus.x, focus.y);
      ctx.stroke();
      for (let i = 0; i < 3; i += 1) {
        const phase = ((t * 0.34 + i / 3) % 1);
        const x = lerp(star.x, focus.x, phase);
        const y = lerp(star.y, focus.y, phase);
        const alpha = Math.sin(phase * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(190, 240, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    const dish = dishPos();
    const radius = dishRadius();
    const angle = dishAngle(t);
    const focus = {
      x: dish.x + Math.sin(angle) * radius * 0.62,
      y: dish.y - Math.cos(angle) * radius * 0.62,
    };
    const star = starPos();
    const power = smoothstep(TRANSMIT_AT, TRANSMIT_AT + 1.2, t);
    const beam = ctx.createLinearGradient(focus.x, focus.y, star.x, star.y);
    beam.addColorStop(0, `rgba(210, 250, 255, ${(0.9 * power).toFixed(3)})`);
    beam.addColorStop(0.5, `rgba(120, 210, 255, ${(0.45 * power).toFixed(3)})`);
    beam.addColorStop(1, `rgba(90, 180, 255, 0)`);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = beam;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(focus.x, focus.y);
    ctx.lineTo(star.x, star.y);
    ctx.stroke();

    // 沿光束前进的信号包
    for (let i = 0; i < 3; i += 1) {
      const phase = ((t - TRANSMIT_AT) * 0.55 + i / 3) % 1;
      const x = lerp(focus.x, star.x, phase);
      const y = lerp(focus.y, star.y, phase);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 5);
      glow.addColorStop(0, 'rgba(240, 255, 255, 0.95)');
      glow.addColorStop(1, 'rgba(140, 220, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function typed(text, t, start, speed) {
    const count = Math.max(0, Math.floor((t - start) * (speed || 16)));
    return text.slice(0, count);
  }

  function drawPanel(t) {
    const panel = view.panel;
    const { x, y, w, h } = panel;

    ctx.fillStyle = 'rgba(3, 12, 10, 0.82)';
    ctx.strokeStyle = 'rgba(96, 226, 168, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    const pad = Math.max(10, Math.min(18, w * 0.06));
    const headerSize = clamp(h * 0.075, 10, 13);
    ctx.font = `600 ${headerSize}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(120, 240, 186, 0.9)';
    ctx.fillText('深空监听 · 信号解析', x + pad, y + pad * 0.7);

    // 波形
    const waveTop = y + pad * 2.2;
    const waveHeight = h * 0.26;

    // 屏上的细网格
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + pad, waveTop, w - pad * 2, waveHeight);
    ctx.clip();
    ctx.strokeStyle = 'rgba(88, 232, 172, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i += 1) {
      const gx = x + pad + ((w - pad * 2) * i) / 8;
      ctx.beginPath();
      ctx.moveTo(gx, waveTop);
      ctx.lineTo(gx, waveTop + waveHeight);
      ctx.stroke();
    }
    for (let j = 1; j < 4; j += 1) {
      const gy = waveTop + (waveHeight * j) / 4;
      ctx.beginPath();
      ctx.moveTo(x + pad, gy);
      ctx.lineTo(x + w - pad, gy);
      ctx.stroke();
    }
    ctx.restore();

    const amp = (waveHeight / 2) * signalAt(t);
    ctx.strokeStyle = 'rgba(88, 232, 172, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 60; i += 1) {
      const u = i / 60;
      const px = x + pad + u * (w - pad * 2);
      const wave =
        Math.sin(u * 22 + t * 5.2) * 0.55 +
        Math.sin(u * 47 - t * 8.4) * 0.3 +
        Math.sin(u * 9 + t * 2.1) * 0.15;
      const py = waveTop + waveHeight / 2 + wave * amp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 解析文本：行高按面板剩余高度收紧，避免溢出边框
    const textTop = waveTop + waveHeight + pad * 0.5;
    const lines = [
      { text: '来源：半人马座 α', start: 4.5, color: 'rgba(150, 235, 190, 0.85)' },
      { text: '「不要回答！」', start: 6.5, color: 'rgba(255, 214, 130, 0.95)' },
      { text: '「不要回答！」', start: 7.3, color: 'rgba(255, 214, 130, 0.95)' },
      { text: '「不要回答！」', start: 8.1, color: 'rgba(255, 214, 130, 0.95)' },
      { text: '已发射 · 目标 4.22 光年', start: 12.4, color: 'rgba(160, 230, 255, 0.9)' },
    ];
    const lineHeight = Math.min(Math.max(13, h * 0.1), (y + h - pad - textTop) / lines.length);
    let cy = textTop;
    let cursorX = x + pad;
    let cursorY = textTop;
    for (const line of lines) {
      const shown = typed(line.text, t, line.start, 14);
      if (shown) {
        ctx.fillStyle = line.color;
        ctx.fillText(shown, x + pad, cy);
        cursorX = x + pad + ctx.measureText(shown).width + 3;
        cursorY = cy;
      }
      cy += lineHeight;
    }

    // 光标跟在最后一行文字后面
    if (Math.sin(t * 6) > 0 && t > 4.4) {
      ctx.fillStyle = 'rgba(120, 240, 186, 0.8)';
      ctx.fillRect(cursorX, cursorY + 1, 5, Math.max(8, lineHeight * 0.55));
    }
  }

  function draw(t) {
    if (!view.w) return;
    drawSky(t);
    drawPulses(t);
    drawRidges();
    drawDish(t);
    drawBeam(t);
    drawPanel(t);
  }

  function hud(t) {
    if (t < TRANSMIT_AT) {
      return `监听强度 · ${Math.round(signalAt(t) * 100)}%`;
    }
    const power = smoothstep(TRANSMIT_AT, TRANSMIT_AT + 1.4, t);
    return `发射功率 · ${Math.round(power * 100)}%`;
  }

  function tags(t) {
    const star = starPos();
    const dish = dishPos();
    return [
      {
        text: '半人马座 α · 4.22 光年',
        x: star.x + 18,
        y: star.y + 30,
        visible: t > 2,
      },
      {
        text: '红岸基地 · 雷达峰',
        x: dish.x + dishRadius() * 0.4,
        y: dish.y + dishRadius() * 0.9,
        visible: t > 0.8,
      },
    ];
  }

  return {
    title: '红岸信号',
    kicker: '1969 年 · 大兴安岭雷达峰',
    duration: DURATION,
    captions: CAPTIONS,
    posterTime: 8.4,
    skipTo: 15.2,
    resize,
    reset() {},
    draw,
    hud,
    tags,
  };
}
