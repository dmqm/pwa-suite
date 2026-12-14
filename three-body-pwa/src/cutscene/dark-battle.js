/**
 * 黑暗战役：末日之战后幸存的五艘星舰在深空互相锁定，导弹与激光交错，
 * 最后只剩蓝色空间号一艘；三天后，万有引力号从太阳系方向追来。
 * 只负责画面与数据，播放器见 player.js。
 */

import { TAU, clamp, lerp, smoothstep, easeOutCubic, createRandom, formatCount } from './shared.js';

const DURATION = 20;
const SURVIVORS = 1;
const TRAIL_SAMPLES = 14;
const STAR_COLORS = ['#dfeaff', '#a9d4ff', '#ffe0b8', '#ffffff'];

const CAPTIONS = [
  { at: 0.6, text: '末日之战的残骸渐渐散开，五艘战舰逃向了深空。' },
  { at: 2.5, text: '五份消耗，一份补给；没有谁能够一起走到下一颗恒星。' },
  { at: 3.8, text: '终极规律号最先开火，它已经瞄了很久。' },
  { at: 6.7, text: '企业号与深空号相继熄灭，频道里只剩电流声。' },
  { at: 9.4, text: '自然选择号扑向蓝色空间号，最后一刻，蓝色空间号转向了。' },
  { at: 11.4, text: '两枚核弹落下，五艘船只剩下一艘。' },
  { at: 17.4, text: '三天后，太阳系方向的雷达亮起新信号：万有引力号。' },
];

const SHIP_DEFS = [
  { name: '蓝色空间号', x: 0.34, y: 0.5, dx: 0.0032, dy: -0.0011, accent: '#8fdcff', deathAt: Infinity, survivor: true, phase: 0.4, scale: 1.08 },
  { name: '自然选择号', x: 0.72, y: 0.34, dx: -0.0035, dy: 0.0015, accent: '#ffb877', deathAt: 10.4, phase: 2.1, scale: 0.98 },
  { name: '企业号', x: 0.66, y: 0.64, dx: -0.0025, dy: -0.001, accent: '#9ff5e0', deathAt: 4.6, phase: 1.3, scale: 0.95 },
  { name: '深空号', x: 0.5, y: 0.22, dx: -0.001, dy: 0.0018, accent: '#b8ccff', deathAt: 6.4, phase: 3.6, scale: 0.9 },
  { name: '终极规律号', x: 0.56, y: 0.7, dx: -0.002, dy: -0.001, accent: '#ff9b7a', deathAt: 8.2, phase: 5.1, scale: 0.92 },
];

// 锁定对象随时段变化，保证锁定线始终指向还活着的船：[截止时间, 目标]
const TARGET_SCHEDULE = [
  [[8.2, 4], [Infinity, 1]],
  [[Infinity, 0]],
  [[Infinity, 4]],
  [[Infinity, 4]],
  [[4.6, 2], [6.4, 3], [Infinity, 0]],
];

const MISSILE_DEFS = [
  { from: 4, to: 3, launch: 4.2, impact: 6.4, curve: -0.1, tone: '#ffc27a' },
  { from: 1, to: 4, launch: 6.9, impact: 8.2, curve: 0.09, tone: '#ffc27a' },
  { from: 0, to: 1, launch: 8.6, impact: 9.8, curve: 0.08, missX: 0.045, missY: -0.035, tone: '#9fd8ff', miss: true },
  { from: 0, to: 1, launch: 9.1, impact: 10.4, curve: -0.06, tone: '#9fd8ff' },
];

const BEAM_DEFS = [
  { from: 4, to: 2, start: 3.85, stop: 4.62, color: '#ff8a6c', kill: true },
  { from: 2, to: 4, start: 4.0, stop: 4.4, color: '#9fd8ff', missX: 0.03, missY: -0.02 },
  { from: 3, to: 4, start: 5.6, stop: 6.0, color: '#9fd8ff', missX: -0.025, missY: 0.02 },
  { from: 1, to: 0, start: 7.2, stop: 7.8, color: '#ff8a6c', missX: -0.06, missY: 0.05 },
  { from: 0, to: 4, start: 7.6, stop: 8.0, color: '#9fd8ff', missX: 0.02, missY: -0.02 },
];

// 战斗结束后，几艘残骸的反应堆陆续自爆
const DELAYED_BLASTS = [[4, 12.4], [2, 13.6], [3, 14.8], [1, 16.0]];
// 万有引力号从太阳系方向进入画面
const PURSUER = { at: 16.8, y: 0.4 };

export function createDarkBattleScene({ ctx, size }) {
  const random = createRandom(198412);
  const view = { w: 0, h: 0, dpr: 1, min: 0, bg: null, nebula: null };
  const stars = [], dust = [];
  for (let i = 0; i < 220; i += 1) stars.push({ x: random(), y: random() * 0.95, size: 0.6 + random() * 1.5, alpha: 0.16 + random() * 0.6, phase: random() * TAU, speed: 0.4 + random() * 1.8, color: STAR_COLORS[Math.floor(random() * 4)] });
  for (let i = 0; i < 44; i += 1) dust.push({ x: random(), y: random(), speed: 0.0015 + random() * 0.004, size: 0.5 + random() * 1.1, alpha: 0.06 + random() * 0.16 });

  const ships = SHIP_DEFS.map((def, index) => ({ ...def, index }));
  const headroom = () => clamp(view.min * 0.085, 28, 74);

  function shipNorm(ship, t) {
    let nx = ship.x + ship.dx * t + Math.sin(t * 0.52 + ship.phase) * 0.006;
    let ny = ship.y + ship.dy * t + Math.cos(t * 0.44 + ship.phase * 1.6) * 0.005;
    if (ship.survivor) {
      // 躲开自然选择号的致命一击，战后独自向深空漂移
      const dodge = Math.sin(clamp((t - 7.2) / 1.2, 0, 1) * Math.PI) * 0.045;
      nx += dodge;
      ny -= dodge * 0.35;
      if (t > 11) {
        const u = Math.min(t, DURATION) - 11;
        nx += 0.0032 * u;
        ny -= 0.001 * u;
      }
    }
    return { x: clamp(nx, 0.07, 0.93), y: clamp(ny, 0.18, 0.74) };
  }

  const shipScreen = (ship, t) => { const p = shipNorm(ship, t); return { x: p.x * view.w, y: p.y * view.h }; };

  const pursuerPos = (t) => { const u = smoothstep(PURSUER.at, 19.8, t); return { x: lerp(0, 0.18, u) * view.w, y: (PURSUER.y + Math.sin(t * 0.7) * 0.008) * view.h }; };

  function wreckNorm(ship, t) {
    const age = Math.max(0, t - ship.deathAt);
    return { x: ship.deathNorm.x + ship.wreckDrift.x * age, y: ship.deathNorm.y + ship.wreckDrift.y * age + Math.sin(age * 0.35 + ship.phase) * 0.004 };
  }

  function lockTarget(index, t) {
    const schedule = TARGET_SCHEDULE[index];
    for (const [until, target] of schedule) if (t < until) return target;
    return schedule[schedule.length - 1][1];
  }

  function shipAngle(ship, t) {
    const target = ships[lockTarget(ship.index, t)], a = shipScreen(ship, t);
    const b = shipScreen(target, Math.min(t, target.deathAt));
    return Math.atan2(b.y - a.y, b.x - a.x) + Math.sin(t * 0.8 + ship.phase) * 0.04;
  }

  // ---------- 预计算：残骸、导弹、光束、爆炸 ----------

  for (const ship of ships) {
    if (!Number.isFinite(ship.deathAt)) continue;
    ship.deathNorm = shipNorm(ship, ship.deathAt); ship.wreckDrift = { x: (random() - 0.5) * 0.0038, y: (random() - 0.5) * 0.0028 };
    ship.pieces = [];
    for (let i = 0; i < 3; i += 1) ship.pieces.push({ ox: (random() - 0.5) * 0.012, oy: (random() - 0.5) * 0.01, vx: (random() - 0.5) * 0.004, vy: (random() - 0.5) * 0.003, angle: random() * TAU, spin: (random() - 0.5) * 0.7, len: 0.4 + random() * 0.4, wid: 0.09 + random() * 0.08 });
  }

  const missiles = MISSILE_DEFS.map((m) => {
    const a = shipNorm(ships[m.from], m.launch), e = shipNorm(ships[m.to], Math.min(m.impact, ships[m.to].deathAt));
    const b = { x: e.x + (m.missX || 0), y: e.y + (m.missY || 0) };
    return { ...m, a, b, c: { x: lerp(a.x, b.x, 0.5) - (b.y - a.y) * m.curve, y: lerp(a.y, b.y, 0.5) + (b.x - a.x) * m.curve } };
  });

  const beams = BEAM_DEFS.map((b) => {
    const e = shipNorm(ships[b.to], Math.min(b.stop, ships[b.to].deathAt));
    return { ...b, tip: { x: e.x + (b.missX || 0), y: e.y + (b.missY || 0) }, seed: random() * TAU };
  });

  const explosions = [];
  function addExplosion(x, y, born, scale) {
    const sparks = [], chunks = [], sparkCount = Math.max(6, Math.round(54 * scale));
    for (let i = 0; i < sparkCount; i += 1) {
      sparks.push({ angle: random() * TAU, speed: (0.016 + random() * 0.075) * (0.55 + scale * 0.6), delay: random() * 0.1, life: 0.55 + random() * 1.25, size: 0.6 + random() * 1.8, warm: random() > 0.3 });
    }
    for (let i = 0, chunkCount = Math.max(2, Math.round(11 * scale)); i < chunkCount; i += 1) {
      chunks.push({ angle: random() * TAU, speed: (0.004 + random() * 0.014) * (0.6 + scale * 0.5), spin: (random() - 0.5) * 4, size: 0.5 + random() * 1.2, warm: random() > 0.45, delay: random() * 0.06 });
    }
    explosions.push({ x, y, born, life: 1.05 + scale * 0.55, maxR: 0.022 + scale * 0.062, sparks, chunks });
  }

  for (const ship of ships) {
    if (!Number.isFinite(ship.deathAt)) continue;
    addExplosion(ship.deathNorm.x, ship.deathNorm.y, ship.deathAt, 1);
    addExplosion(ship.deathNorm.x + (random() - 0.5) * 0.018, ship.deathNorm.y + (random() - 0.5) * 0.014, ship.deathAt + 0.24, 0.32);
  }
  for (const [index, at] of DELAYED_BLASTS) { const p = wreckNorm(ships[index], at); addExplosion(p.x, p.y, at, 0.55); }
  for (const m of missiles) if (m.miss) addExplosion(m.b.x, m.b.y, m.impact, 0.3);
  for (const b of beams) if (!b.kill) addExplosion(b.tip.x, b.tip.y, b.stop, 0.16);

  // ---------- 背景与锁定线 ----------

  function resize() {
    if (!size.w) return;
    view.w = size.w; view.h = size.h; view.dpr = size.dpr; view.min = Math.min(size.w, size.h);
    view.bg = ctx.createLinearGradient(0, 0, 0, view.h);
    view.bg.addColorStop(0, '#02040a'); view.bg.addColorStop(0.55, '#050a15'); view.bg.addColorStop(1, '#02040a');
    view.nebula = ctx.createRadialGradient(view.w * 0.62, view.h * 0.38, 0, view.w * 0.62, view.h * 0.38, Math.max(view.w, view.h) * 0.72);
    view.nebula.addColorStop(0, 'rgba(90, 120, 190, 0.16)'); view.nebula.addColorStop(0.45, 'rgba(60, 90, 160, 0.07)'); view.nebula.addColorStop(1, 'rgba(30, 50, 110, 0)');
  }

  function drawBackground(t) {
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = view.bg || '#04060c'; ctx.fillRect(0, 0, view.w, view.h);
    if (view.nebula) { ctx.fillStyle = view.nebula; ctx.fillRect(0, 0, view.w, view.h); }
    for (const s of stars) {
      ctx.globalAlpha = s.alpha * (0.62 + 0.38 * Math.sin(t * s.speed + s.phase));
      ctx.fillStyle = s.color; ctx.fillRect(s.x * view.w, s.y * view.h, s.size, s.size);
    }
    ctx.fillStyle = '#9fc2e8';
    for (const d of dust) {
      ctx.globalAlpha = d.alpha;
      ctx.fillRect(((d.x + t * d.speed) % 1) * view.w, d.y * view.h, d.size, d.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawReticle(x, y, r, t, k) {
    ctx.strokeStyle = '#ff9a78';
    ctx.globalAlpha = clamp(0.6 * k, 0, 0.65);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = t * 0.7 + i * (TAU / 4) + 0.18;
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.arc(x, y, r, a, a + 0.65);
    }
    ctx.moveTo(x - r * 1.55, y); ctx.lineTo(x - r * 0.85, y); ctx.moveTo(x + r * 0.85, y); ctx.lineTo(x + r * 1.55, y);
    ctx.moveTo(x, y - r * 1.55); ctx.lineTo(x, y - r * 0.85); ctx.moveTo(x, y + r * 0.85); ctx.lineTo(x, y + r * 1.55);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawLocks(t) {
    if (t < 1.1) return;
    ctx.save();
    for (let i = 0; i < ships.length; i += 1) {
      const ship = ships[i], target = ships[lockTarget(i, t)];
      if (t >= ship.deathAt || t >= target.deathAt) continue;
      const appear = smoothstep(1.1 + i * 0.12, 1.8 + i * 0.12, t);
      const a = shipScreen(ship, t), b = shipScreen(target, t), hot = t > 10.2 ? 1 : 0.6;
      ctx.strokeStyle = '#ff6e55'; ctx.globalAlpha = 0.09 * appear * hot; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = 0.24 * appear * hot; ctx.lineWidth = 0.7; ctx.stroke();
      drawReticle(b.x, b.y, view.min * 0.022, t, appear * hot);
    }
    ctx.restore();
  }

  // ---------- 星舰与残骸 ----------

  function drawShip(ship, t) {
    const p = shipScreen(ship, t), L = headroom() * ship.scale, flicker = 0.72 + 0.28 * Math.sin(t * 7.5 + ship.phase * 2.3);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(shipAngle(ship, t));
    // 引擎与尾焰
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = ship.accent;
    ctx.globalAlpha = 0.1 * flicker;
    ctx.beginPath(); ctx.arc(-L * 0.44, 0, L * 0.3, 0, TAU); ctx.fill();
    for (const oy of [-L * 0.035, L * 0.035]) { ctx.globalAlpha = 0.32 * flicker; ctx.beginPath(); ctx.arc(-L * 0.44, oy, L * 0.1, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 0.72 * flicker; ctx.fillRect(-L * 0.62, -L * 0.014, L * 0.16, L * 0.028);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0b121b'; ctx.strokeStyle = ship.accent; ctx.lineWidth = 1;
    // 侧翼
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.08, side * L * 0.06); ctx.lineTo(-L * 0.26, side * L * 0.29); ctx.lineTo(-L * 0.42, side * L * 0.07);
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 0.25; ctx.stroke();
    }
    // 舰体
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(L * 0.56, 0); ctx.lineTo(L * 0.1, -L * 0.075); ctx.lineTo(-L * 0.32, -L * 0.095); ctx.lineTo(-L * 0.44, -L * 0.035);
    ctx.lineTo(-L * 0.44, L * 0.035); ctx.lineTo(-L * 0.32, L * 0.095); ctx.lineTo(L * 0.1, L * 0.075); ctx.closePath();
    ctx.fillStyle = '#131b27'; ctx.fill(); ctx.strokeStyle = ship.accent; ctx.globalAlpha = 0.5; ctx.stroke();
    ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(L * 0.46, 0); ctx.lineTo(-L * 0.3, 0); ctx.stroke();
    // 舷窗与临爆警报
    ctx.fillStyle = '#e4f4ff'; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3.2 + ship.phase);
    for (let i = 0; i < 3; i += 1) ctx.fillRect(L * (0.16 - i * 0.13), -0.8, 1.5, 1.5);
    ctx.globalAlpha = 1;
    if (t > ship.deathAt - 1.5 && Math.sin(t * 21 + ship.phase * 5) > 0.55) { ctx.globalAlpha = 0.85; ctx.fillStyle = '#ff7a4d'; ctx.fillRect(L * 0.02, -L * 0.03, 2.4, 2.4); }
    ctx.restore();
  }

  function drawWreck(ship, t) {
    const age = t - ship.deathAt;
    if (age < 0) return;
    const base = wreckNorm(ship, t), L = headroom() * ship.scale;
    for (const piece of ship.pieces) {
      const x = (base.x + piece.ox + piece.vx * age) * view.w, y = (base.y + piece.oy + piece.vy * age) * view.h;
      const len = L * piece.len, wid = L * piece.wid;
      ctx.save(); ctx.translate(x, y); ctx.rotate(piece.angle + piece.spin * age);
      ctx.beginPath();
      ctx.moveTo(-len * 0.55, -wid * 0.5); ctx.lineTo(len * 0.5, -wid * 0.18); ctx.lineTo(len * 0.3, wid * 0.5); ctx.lineTo(-len * 0.45, wid * 0.32);
      ctx.closePath();
      ctx.fillStyle = '#091018'; ctx.globalAlpha = 0.92; ctx.fill();
      ctx.strokeStyle = ship.accent; ctx.globalAlpha = 0.16; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
    if (age < 9 && Math.sin(age * 7.5 + ship.phase * 4) > 0.6) { ctx.globalAlpha = (1 - age / 9) * 0.7; ctx.fillStyle = '#ff8a55'; ctx.fillRect(base.x * view.w - 1, base.y * view.h - 1, 2, 2); ctx.globalAlpha = 1; }
  }

  // 结尾从太阳系方向追来的万有引力号
  function drawPursuer(t) {
    if (t < PURSUER.at) return;
    const p = pursuerPos(t), L = headroom() * 0.42, pulse = (t - PURSUER.at) % 1.4;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#9fd8ff';
    ctx.globalAlpha = (1 - pulse / 1.4) * 0.35; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 8 + pulse * 30, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(L * 0.6, 0); ctx.lineTo(-L * 0.5, -L * 0.2); ctx.lineTo(-L * 0.3, 0); ctx.lineTo(-L * 0.5, L * 0.2); ctx.closePath();
    ctx.fillStyle = '#101824'; ctx.fill(); ctx.strokeStyle = '#9fd8ff'; ctx.globalAlpha = 0.7; ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.fillStyle = '#cfefff'; ctx.fillRect(-L * 0.62, -0.8, L * 0.14, 1.6);
    ctx.restore();
  }

  // ---------- 光束与导弹 ----------

  function drawBeams(t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const beam of beams) {
      if (t < beam.start || t > beam.stop) continue;
      const source = ships[beam.from], a = shipScreen(source, t), L = headroom() * source.scale;
      const bx = beam.tip.x * view.w, by = beam.tip.y * view.h;
      const dx = bx - a.x, dy = by - a.y, dist = Math.hypot(dx, dy) || 1;
      const mx = a.x + (dx / dist) * L * 0.55, my = a.y + (dy / dist) * L * 0.55;
      const u = (t - beam.start) / (beam.stop - beam.start);
      const env = smoothstep(0, 0.1, u) * (1 - smoothstep(0.85, 1, u));
      const sway = Math.sin(t * 54 + beam.seed) * view.min * 0.006;
      ctx.strokeStyle = beam.color; ctx.beginPath(); ctx.moveTo(mx, my);
      ctx.quadraticCurveTo((mx + bx) / 2 - (dy / dist) * sway, (my + by) / 2 + (dx / dist) * sway, bx, by);
      ctx.globalAlpha = 0.1 * env; ctx.lineWidth = 5.5; ctx.stroke();
      ctx.globalAlpha = 0.42 * env; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.globalAlpha = 0.95 * env; ctx.lineWidth = 0.7; ctx.stroke();
      if (u > 0.78) {
        const flash = clamp((u - 0.78) / 0.22, 0, 1);
        ctx.globalAlpha = 0.55 * flash * env; ctx.strokeStyle = '#fff2d8';
        ctx.beginPath();
        ctx.moveTo(bx - 7, by); ctx.lineTo(bx + 7, by); ctx.moveTo(bx, by - 7); ctx.lineTo(bx, by + 7); ctx.stroke();
        ctx.fillStyle = '#fff6e6'; ctx.beginPath(); ctx.arc(bx, by, 2.2 + flash * 2.6, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  const bezierX = (m, u) => { const k = 1 - u; return k * k * m.a.x + 2 * k * u * m.c.x + u * u * m.b.x; };
  const bezierY = (m, u) => { const k = 1 - u; return k * k * m.a.y + 2 * k * u * m.c.y + u * u * m.b.y; };

  function drawMissiles(t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const m of missiles) {
      if (t < m.launch || t > m.impact) continue;
      const u = clamp((t - m.launch) / (m.impact - m.launch), 0, 1);
      if (u < 0.12) {
        ctx.globalAlpha = (1 - u / 0.12) * 0.4; ctx.strokeStyle = m.tone; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(m.a.x * view.w, m.a.y * view.h, 3 + u * 46, 0, TAU); ctx.stroke();
      }
      if (u < 0.02) continue;
      let px = bezierX(m, u) * view.w, py = bezierY(m, u) * view.h;
      const hx = px, hy = py;
      ctx.strokeStyle = m.tone;
      for (let i = 1; i <= TRAIL_SAMPLES; i += 1) {
        const uu = Math.max(0, u - i * 0.03), nx = bezierX(m, uu) * view.w, ny = bezierY(m, uu) * view.h;
        const fall = 1 - i / (TRAIL_SAMPLES + 1);
        ctx.globalAlpha = fall * 0.6; ctx.lineWidth = 0.5 + fall * 1.8;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
        px = nx; py = ny;
      }
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#fff5df';
      ctx.beginPath(); ctx.arc(hx, hy, 2.4, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.24; ctx.beginPath(); ctx.arc(hx, hy, 7, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- 爆炸 ----------

  function drawExplosions(t) {
    ctx.save();
    for (const ex of explosions) {
      const age = t - ex.born;
      if (age < 0 || age > 4.4) continue;
      const cx = ex.x * view.w, cy = ex.y * view.h;
      if (age <= ex.life) {
        const u = age / ex.life, radius = Math.max(0.6, ex.maxR * view.w * easeOutCubic(u));
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = u < 0.28 ? '#fff2d2' : '#ff9d62';
        ctx.globalAlpha = (1 - u) * (1 - u) * 0.62; ctx.lineWidth = Math.max(0.6, (1 - u) * 2.4);
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, TAU); ctx.stroke();
        const u2 = clamp((age - 0.1) / ex.life, 0, 1);
        if (u2 < 1) {
          ctx.globalAlpha = (1 - u2) * (1 - u2) * 0.4; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.5, ex.maxR * view.w * 0.62 * easeOutCubic(u2)), 0, TAU); ctx.stroke();
        }
        if (age < 0.3) {
          const f = 1 - age / 0.3;
          ctx.globalAlpha = f * 0.8; ctx.fillStyle = '#fff8e8';
          ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, ex.maxR * view.w * (0.12 + age * 0.9)), 0, TAU); ctx.fill();
          ctx.globalAlpha = f * 0.3; ctx.fillStyle = '#ffc887';
          ctx.beginPath(); ctx.arc(cx, cy, ex.maxR * view.w * 0.55 * f + 2, 0, TAU); ctx.fill();
        }
      }
      for (const s of ex.sparks) {
        const a = age - s.delay;
        if (a < 0 || a > s.life) continue;
        const drag = (1 - Math.exp(-2.4 * a)) / 2.4, fade = 1 - a / s.life;
        const size = Math.max(0.6, s.size * (view.min / 600) * (0.5 + fade * 0.5));
        ctx.globalAlpha = fade * fade * 0.9; ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = s.warm ? '#ffc06a' : '#dff4ff';
        ctx.fillRect(cx + Math.cos(s.angle) * s.speed * drag * view.w, cy + Math.sin(s.angle) * s.speed * drag * view.h, size, size);
      }
      for (const c of ex.chunks) {
        const a = age - c.delay;
        if (a < 0 || a > 3) continue;
        const drag = (1 - Math.exp(-1.3 * a)) / 1.3, s = c.size * (view.min / 600) * (1 + a * 0.08);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = clamp(1 - a / 3, 0, 1) * 0.6;
        ctx.fillStyle = c.warm ? '#3a2418' : '#1a2430';
        ctx.save();
        ctx.translate(cx + Math.cos(c.angle) * c.speed * drag * view.w, cy + Math.sin(c.angle) * c.speed * drag * view.h);
        ctx.rotate(c.angle + c.spin * a); ctx.fillRect(-s, -s * 0.4, s * 2, s * 0.8); ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ---------- 主绘制与 HUD ----------

  function draw(t) {
    if (!view.w) return;
    drawBackground(t); drawLocks(t);
    for (const s of ships) if (t >= s.deathAt) drawWreck(s, t); else drawShip(s, t);
    drawBeams(t); drawMissiles(t); drawExplosions(t); drawPursuer(t);
  }

  function aliveAt(t) { let n = 0; for (const s of ships) if (t < s.deathAt) n += 1; return n; }

  function hud(t) {
    const alive = aliveAt(t);
    return alive <= SURVIVORS ? `幸存 ${SURVIVORS} 艘` : `舰船 ${formatCount(alive)} → ${SURVIVORS}`;
  }

  function tags(t) {
    const out = [{ text: '黑暗战役', x: view.w * 0.5, y: view.h * 0.19, visible: t > 0.7 }];
    for (const ship of ships) {
      const visible = t > 1.0 && t < ship.deathAt + 0.9;
      const p = !visible ? { x: 0, y: 0 } : t < ship.deathAt ? shipScreen(ship, t) : { x: wreckNorm(ship, t).x * view.w, y: wreckNorm(ship, t).y * view.h };
      out.push({ text: ship.name, x: p.x, y: p.y - headroom() * (t < ship.deathAt ? ship.scale * 0.85 : 0.6), visible });
    }
    const p = pursuerPos(t);
    out.push({ text: '万有引力号 · 追击信号', x: p.x, y: p.y - headroom() * 0.55, visible: t > 17.0 });
    return out;
  }

  return {
    title: '黑暗战役', kicker: '黑暗森林 · 深空战场', duration: DURATION, captions: CAPTIONS,
    posterTime: 8.6, skipTo: DURATION - 4.4, resize, reset() {}, draw, hud, tags,
  };
}
