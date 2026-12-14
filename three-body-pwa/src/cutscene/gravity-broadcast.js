/**
 * 引力波广播：太阳系边缘的巨型天线逐段展开，把一组坐标编码成引力波送向深空。
 * 纯 Canvas 2D，只使用传入的 ctx 与 size；播放器见 player.js。
 */

import { TAU, clamp, lerp, smoothstep, easeOutCubic, createRandom } from './shared.js';

const DURATION = 20, UNFOLD_START = 1, UNFOLD_END = 8.4, ALIGN_START = 5.6, ALIGN_END = 9.8;
const ENCODE_START = 7.6, ENCODE_END = 10.8, BROADCAST_AT = 10.9, SEGMENT = 26;
const RING_SPEED = 150, RING_LIFE = 8.5, ORBIT_SAMPLES = 72, STAR_COUNT = 210;
const RING_TIMES = [10.9, 12.1, 13.3, 14.5, 15.7, 16.9, 18.1, 19.2];
const ORBIT_RADII = [0.28, 0.42, 0.56, 0.7, 0.85, 1];

const CAPTIONS = [
  { at: 0.5, text: '太阳系的边缘，一座天线在黑暗里缓缓醒来。' },
  { at: 3.8, text: '桁架一节一节伸展，像把一根骨头递向深空。' },
  { at: 7.4, text: '它要把一组坐标，编码成引力波的颤动。' },
  { at: 10.7, text: '第一次广播没有声音，只有空间本身泛起涟漪。' },
  { at: 14.4, text: '波前越过行星轨道，太阳系在它身后缩小。' },
  { at: 17.8, text: '这圈涟漪会一直飞下去，直到抵达另一片星海。' },
];

const PLANETS = [
  { orbit: 0, size: 0.006, phase: 0.7, speed: 0.38, color: '#c9a97c' },
  { orbit: 1, size: 0.008, phase: 2.4, speed: 0.3, color: '#d8c8a8' },
  { orbit: 2, size: 0.009, phase: 4.1, speed: 0.24, color: '#6fa8ff' },
  { orbit: 3, size: 0.007, phase: 1.3, speed: 0.18, color: '#d08a70' },
  { orbit: 4, size: 0.011, phase: 5.2, speed: 0.12, color: '#cbb28a' },
  { orbit: 5, size: 0.009, phase: 3.4, speed: 0.08, color: '#9fc4d8' },
];

export function createGravityBroadcastScene({ ctx, size }) {
  const random = createRandom(221109);
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({ x: random(), y: random(), r: 0.5 + random() * 1.3,
      alpha: 0.2 + random() * 0.6, phase: random() * TAU, speed: 0.4 + random() * 1.5,
      warm: random() > 0.86 });
  }
  // 固定容量的轨道采样与波环状态，重播不增长内存
  const orbits = ORBIT_RADII.map(() =>
    Array.from({ length: ORBIT_SAMPLES }, () => ({ x: 0, y: 0 }))
  );
  const orbitDistances = ORBIT_RADII.map(() => new Float32Array(ORBIT_SAMPLES));
  const rings = RING_TIMES.map((time) => ({ time, radius: 0, alpha: 0, active: false }));
  const view = {
    w: 0, h: 0, min: 0, sunR: 0, orbitMax: 0,
    sun: null, anchor: null, target: null, panel: null,
    sky: null, sunGlow: null, band: null,
  };
  const geo = { angle: 0, length: 0, reveal: 0, tipX: 0, tipY: 0 };
  function resize() {
    if (!size.w) return;
    const { w, h } = size;
    Object.assign(view, {
      w, h, min: Math.min(w, h),
      sunR: Math.max(4, Math.min(w, h) * 0.014),
      sun: { x: w * 0.29, y: h * 0.72 },
      orbitMax: Math.max(70, Math.min(w * 0.25, h * 0.34)),
      anchor: { x: w * 0.7, y: h * 0.9 },
      target: { x: w * 0.85, y: h * 0.2 },
      panel: w < 640
        ? { x: w * 0.04, y: h * 0.3, w: w * 0.46, h: h * 0.2 }
        : { x: w * 0.04, y: h * 0.3, w: clamp(w * 0.26, 210, 310), h: clamp(h * 0.24, 120, 180) },
    });

    const sky = ctx.createLinearGradient(0, 0, w * 0.2, h);
    sky.addColorStop(0, '#02040a'); sky.addColorStop(0.5, '#050a15'); sky.addColorStop(1, '#02050b');
    view.sky = sky;
    const glow = ctx.createRadialGradient(view.sun.x, view.sun.y, 0, view.sun.x, view.sun.y, view.sunR * 9);
    glow.addColorStop(0, 'rgba(255,238,200,0.9)'); glow.addColorStop(0.2, 'rgba(255,210,140,0.32)');
    glow.addColorStop(0.55, 'rgba(255,180,110,0.1)'); glow.addColorStop(1, 'rgba(255,160,90,0)');
    view.sunGlow = glow;
    const band = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.6);
    band.addColorStop(0, 'rgba(120,160,220,0.11)'); band.addColorStop(0.5, 'rgba(90,130,190,0.05)');
    band.addColorStop(1, 'rgba(70,100,160,0)');
    view.band = band;
    for (let i = 0; i < orbits.length; i += 1) {
      const rx = view.orbitMax * ORBIT_RADII[i], ry = rx * 0.42;
      for (let j = 0; j < ORBIT_SAMPLES; j += 1) {
        const a = (j / ORBIT_SAMPLES) * TAU;
        orbits[i][j].x = view.sun.x + Math.cos(a) * rx;
        orbits[i][j].y = view.sun.y + Math.sin(a) * ry;
      }
    }
  }
  // ---------- 时间线 ----------

  function updateGeometry(t) {
    geo.reveal = easeOutCubic(clamp((t - UNFOLD_START) / (UNFOLD_END - UNFOLD_START), 0, 1));
    const base = Math.atan2(view.target.x - view.anchor.x, -(view.target.y - view.anchor.y));
    geo.angle = lerp(base - 0.42, base, smoothstep(ALIGN_START, ALIGN_END, t));
    geo.length = Math.hypot(view.target.x - view.anchor.x, view.target.y - view.anchor.y);
    geo.tipX = view.anchor.x + Math.sin(geo.angle) * geo.length * geo.reveal;
    geo.tipY = view.anchor.y - Math.cos(geo.angle) * geo.length * geo.reveal;
  }

  function updateRings(t) {
    for (const ring of rings) {
      const age = t - ring.time;
      ring.active = age >= 0 && age < RING_LIFE;
      ring.radius = ring.active ? age * RING_SPEED : 0;
      ring.alpha = ring.active ? (1 - age / RING_LIFE) ** 2 * 0.6 : 0;
    }
  }
  const coverage = (t) => Math.min(30, Math.max(0, t - BROADCAST_AT) * 1.35);
  // ---------- 深空与太阳系 ----------

  function drawSky(t) {
    const { w, h } = view;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = view.sky;
    ctx.fillRect(0, 0, w, h);
    // 银河光带
    ctx.save();
    ctx.translate(w * 0.5, h * 0.36);
    ctx.rotate(-0.5);
    ctx.fillStyle = view.band;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(w, h) * 0.62, h * 0.1, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * star.speed + star.phase);
      const alpha = (star.alpha * twinkle).toFixed(3);
      ctx.fillStyle = star.warm ? `rgba(255,226,186,${alpha})` : `rgba(208,228,255,${alpha})`;
      ctx.fillRect(star.x * w, star.y * h, star.r, star.r);
    }

    // 太阳
    ctx.fillStyle = view.sunGlow;
    ctx.beginPath(); ctx.arc(view.sun.x, view.sun.y, view.sunR * 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffedc8';
    ctx.beginPath(); ctx.arc(view.sun.x, view.sun.y, view.sunR, 0, TAU); ctx.fill();
  }

  function drawOrbits(t) {
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(120,165,210,0.17)';
    for (let i = 0; i < ORBIT_RADII.length; i += 1) {
      const rx = view.orbitMax * ORBIT_RADII[i];
      ctx.beginPath(); ctx.ellipse(view.sun.x, view.sun.y, rx, rx * 0.42, 0, 0, TAU); ctx.stroke();
    }

    for (const planet of PLANETS) {
      const rx = view.orbitMax * ORBIT_RADII[planet.orbit];
      const a = planet.phase + t * planet.speed;
      const px = view.sun.x + Math.cos(a) * rx;
      const py = view.sun.y + Math.sin(a) * rx * 0.42;
      const r = Math.max(1.2, planet.size * view.min);
      ctx.fillStyle = planet.color;
      if (planet.orbit === 2) {
        ctx.globalAlpha = 0.18;
        ctx.beginPath(); ctx.arc(px, py, r * 3, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    }

    if (t <= BROADCAST_AT) return;
    // 波前掠过轨道时，交点被点亮
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#bfeaff';
    for (let i = 0; i < orbits.length; i += 1) {
      const points = orbits[i], distances = orbitDistances[i];
      for (let j = 0; j < ORBIT_SAMPLES; j += 1) {
        const dx = points[j].x - geo.tipX, dy = points[j].y - geo.tipY;
        distances[j] = Math.sqrt(dx * dx + dy * dy);
      }
      for (const ring of rings) {
        if (!ring.active || ring.radius < 24) continue;
        for (let j = 0; j < ORBIT_SAMPLES; j += 1) {
          const delta = Math.abs(distances[j] - ring.radius);
          if (delta > 12) continue;
          ctx.globalAlpha = clamp(ring.alpha * (1 - delta / 12) * 1.8, 0, 0.85);
          ctx.fillRect(points[j].x - 1.4, points[j].y - 1.4, 2.8, 2.8);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  // ---------- 天线 ----------

  function taper(distance) {
    return lerp(11, 3.2, clamp(distance / geo.length, 0, 1));
  }
  function drawArray(t, len) {
    const open = smoothstep(0.72, 0.98, geo.reveal);
    if (open < 0.03) return;
    const R = clamp(geo.length * 0.12, 26, 100) * open;
    ctx.save();
    ctx.translate(0, -len);
    ctx.strokeStyle = 'rgba(175,225,250,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.3, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,180,220,0.32)';
    ctx.beginPath(); ctx.ellipse(0, 0, R * 0.6, R * 0.18, 0, 0, TAU); ctx.stroke();

    // 八根支杆错峰展开
    ctx.strokeStyle = 'rgba(155,215,245,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const spread = smoothstep((i / 8) * 0.7, (i / 8) * 0.7 + 0.3, open);
      if (spread < 0.02) continue;
      const a = (i / 8) * TAU;
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * spread, Math.sin(a) * R * 0.3 * spread);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(210,248,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 0, 2.2 + open * 1.4, 0, TAU); ctx.fill();
    if (t > BROADCAST_AT) {
      const pulse = 0.5 + 0.5 * Math.sin((t - BROADCAST_AT) * 4.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(150,232,255,0.6)';
      for (let i = 1; i <= 3; i += 1) {
        ctx.globalAlpha = (0.26 * pulse) / i;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.24 * i + 3 + pulse * 4, 0, TAU); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function drawAntenna(t) {
    const a = view.anchor;
    const baseR = clamp(view.orbitMax * 0.16, 20, 44);
    ctx.fillStyle = '#0b1622';
    ctx.beginPath(); ctx.ellipse(a.x, a.y, baseR, baseR * 0.3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(145,195,225,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = `rgba(120,225,255,${(0.45 + 0.35 * Math.sin(t * 3.2)).toFixed(3)})`;
    ctx.fillRect(a.x - baseR * 0.5, a.y - 2, 2, 2);
    ctx.fillRect(a.x + baseR * 0.46, a.y - 2, 2, 2);
    const len = geo.length * geo.reveal;
    if (len < 3) return;
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(geo.angle);
    // 双轨主梁
    ctx.strokeStyle = '#93b6cc'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(-taper(len), -len);
    ctx.moveTo(11, 0); ctx.lineTo(taper(len), -len);
    ctx.stroke();

    // 交叉桁架与横杆
    ctx.strokeStyle = 'rgba(120,165,195,0.5)'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    let gap = 11;
    for (let y = 0; y < len; y += SEGMENT) {
      const next = Math.min(y + SEGMENT, len);
      const nextGap = taper(next);
      ctx.moveTo(-gap, -y); ctx.lineTo(nextGap, -next);
      ctx.moveTo(gap, -y); ctx.lineTo(-nextGap, -next);
      ctx.moveTo(-nextGap, -next); ctx.lineTo(nextGap, -next);
      gap = nextGap;
    }
    ctx.stroke();
    // 展开前沿的一点亮光
    if (geo.reveal < 0.995) {
      ctx.fillStyle = 'rgba(175,238,255,0.8)';
      ctx.beginPath(); ctx.arc(0, -len, 3, 0, TAU); ctx.fill();
    }
    drawArray(t, len);
    ctx.restore();
  }

  // ---------- 引力波与编码面板 ----------

  function drawRings(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#7fd8ff';
    for (const ring of rings) {
      if (!ring.active) continue;
      const fade = smoothstep(0, 0.35, t - ring.time);
      ctx.globalAlpha = ring.alpha * fade;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(geo.tipX, geo.tipY, ring.radius, 0, TAU); ctx.stroke();
      if (ring.radius > 40) {
        ctx.globalAlpha = ring.alpha * fade * 0.4;
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(geo.tipX, geo.tipY, ring.radius * 0.982, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function drawPanel(t) {
    const p = view.panel;
    const encode = smoothstep(ENCODE_START, ENCODE_END, t);
    const pad = Math.min(14, p.h * 0.08);
    const x = p.x + pad, y = p.y + pad;
    const waveW = p.w - pad * 2, waveH = p.h * 0.26;
    const waveTop = y + clamp(p.h * 0.08, 10, 13) * 1.7;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(3,11,18,0.82)';
    ctx.strokeStyle = 'rgba(96,206,255,0.36)';
    ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 6); ctx.fill(); ctx.stroke();
    ctx.font = `600 ${clamp(p.h * 0.08, 10, 13)}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(130,226,255,0.92)';
    ctx.fillText('坐标编码 · 载波', x, y);
    // 波形：编码越深，振幅与频率越高
    ctx.strokeStyle = 'rgba(90,190,240,0.1)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, waveTop + waveH / 2); ctx.lineTo(x + waveW, waveTop + waveH / 2);
    ctx.stroke();
    const amp = waveH * 0.44 * (0.18 + 0.82 * encode);
    ctx.strokeStyle = 'rgba(120,232,255,0.85)';
    ctx.beginPath();
    for (let i = 0; i <= 72; i += 1) {
      const u = i / 72;
      const wobble = Math.sin(u * 15 + t * (2.2 + encode * 5)) * 0.55
        + Math.sin(u * 37 - t * 6.4) * 0.28
        + Math.sin(u * 6 + t * 1.2) * 0.17;
      const py = waveTop + waveH / 2 + wobble * amp;
      if (i === 0) ctx.moveTo(x, py); else ctx.lineTo(x + u * waveW, py);
    }
    ctx.stroke();

    if (p.h < 96) return;
    const rows = [
      { min: 0.15, text: '序列  0110 1001 0110', color: 'rgba(150,220,245,0.85)' },
      { min: 0.55, text: encode >= 1 ? '状态  坐标已注入引力波' : '状态  相位键控中…', color: 'rgba(255,222,150,0.95)' },
    ];
    const rowH = Math.max(10, Math.min(16, (p.y + p.h - pad - (waveTop + waveH + pad * 0.6)) / rows.length));
    let ry = waveTop + waveH + pad * 0.6;
    ctx.font = `${clamp(rowH * 0.82, 9, 12)}px Consolas, "Courier New", monospace`;
    for (const row of rows) {
      if (encode > row.min) {
        ctx.globalAlpha = Math.min(1, (encode - row.min) * 8) * 0.9;
        ctx.fillStyle = row.color;
        ctx.fillText(row.text, x, ry);
      }
      ry += rowH;
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 对外接口 ----------

  function draw(t) {
    if (!view.w) return;
    updateGeometry(t);
    updateRings(t);
    drawSky(t);
    drawOrbits(t);
    drawAntenna(t);
    drawRings(t);
    drawPanel(t);
    if (t < 1.2) {
      // 开场淡入
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1 - smoothstep(0, 1.2, t);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalAlpha = 1;
    }
  }

  function hud(t) {
    if (!view.w) return '';
    const unfold = easeOutCubic(clamp((t - UNFOLD_START) / (UNFOLD_END - UNFOLD_START), 0, 1));
    if (t < UNFOLD_END) return `天线展开 · ${Math.round(unfold * 100)}%`;
    if (t < BROADCAST_AT) return `坐标编码 · ${Math.round(smoothstep(ENCODE_START, ENCODE_END, t) * 100)}%`;
    return `广播已发出 · 覆盖 ${coverage(t).toFixed(1)} AU`;
  }

  function tags(t) {
    if (!view.w) return [];
    const mid = geo.length * 0.52 * geo.reveal;
    const out = [
      {
        text: '引力波天线 · 桁架结构',
        x: view.anchor.x + Math.sin(geo.angle) * mid - 70,
        y: view.anchor.y - Math.cos(geo.angle) * mid + 18,
        visible: t > 2.4,
      },
      {
        text: '坐标编码 · 相位载波',
        x: view.panel.x + view.panel.w + 42,
        y: view.panel.y + 18,
        visible: t > ENCODE_START + 0.4 && t < BROADCAST_AT + 6,
      },
    ];
    // 广播波前：沿天线指向太阳的方向，落在最外圈波环上
    let front = null;
    for (const ring of rings) {
      if (ring.active && (!front || ring.radius > front.radius)) front = ring;
    }
    let fx = 0, fy = 0;
    if (front) {
      const dx = view.sun.x - geo.tipX, dy = view.sun.y - geo.tipY;
      const d = Math.hypot(dx, dy) || 1;
      fx = geo.tipX + (dx / d) * front.radius * 0.96;
      fy = geo.tipY + (dy / d) * front.radius * 0.96;
    }
    out.push({
      text: `广播波前 · ${coverage(t).toFixed(1)} AU`,
      x: fx, y: fy,
      visible: Boolean(front) && t > BROADCAST_AT + 0.8,
    });
    return out;
  }

  function reset() {
    rings.forEach((ring) => { ring.active = false; ring.radius = 0; ring.alpha = 0; });
  }
  return {
    title: '引力波广播', kicker: '广播纪元 · 太阳系边缘',
    duration: DURATION, captions: CAPTIONS, posterTime: 9, skipTo: DURATION - 4.4,
    resize, reset, draw, hud, tags,
  };
}
