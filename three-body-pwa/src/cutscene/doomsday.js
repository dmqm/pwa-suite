/**
 * 末日之战过场场景：2000 艘战舰组成的舰墙、镜面水滴与连锁爆炸。
 * 只负责画面与数据；播放器见 player.js。
 */

import { TAU, clamp, lerp, createRandom, formatCount } from './shared.js';

const DURATION = 25;
const FLEET_COLS = 50;
const FLEET_ROWS = 40;
const SHIP_COUNT = FLEET_COLS * FLEET_ROWS;
const WALL_HALF_WIDTH = 510;
const WALL_HALF_HEIGHT = 270;
const WALL_CENTER_Z = 980;
const MAX_SPARKS = 2400;
const MAX_RINGS = 320;
const TRAIL_SAMPLES = 52;
const TRAIL_STEP = 0.022;

const PATH = [
  { t: 3.6, x: 1120, y: 620, z: 2300 },
  { t: 6.9, x: 560, y: 90, z: 1040 },
  { t: 9.7, x: -640, y: -60, z: 990 },
  { t: 12.5, x: 700, y: 140, z: 980 },
  { t: 15.3, x: -720, y: -170, z: 990 },
  { t: 19.4, x: -120, y: 980, z: 2200 },
];
const PATH_START = PATH[0].t;
const PATH_END = PATH[PATH.length - 1].t;

const CAPTIONS = [
  { at: 0.4, text: '两千艘恒星级战舰，在太阳系边缘列阵。' },
  { at: 4.6, text: '探测器「水滴」没有减速。它光滑得像一滴水银。' },
  { at: 7.6, text: '第一次穿透。战舰像纸一样被划开。' },
  { at: 11.8, text: '爆炸沿着阵列蔓延，通讯频道里只剩下噪声。' },
  { at: 16.4, text: '两千艘战舰，在几分钟内熄灭。' },
  { at: 20.8, text: '只有提前进入深海状态的少数战舰，逃向了深空。' },
];

const ESCAPE_COLS = [10, 19, 28, 37, 45];
const ESCAPE_ROW = 8;
const STAR_COLORS = ['#dfeaff', '#9fd8ff', '#ffd9a3', '#ffffff'];

function samplePath(t) {
  if (t <= PATH[0].t) return { x: PATH[0].x, y: PATH[0].y, z: PATH[0].z };
  for (let i = 1; i < PATH.length; i += 1) {
    const a = PATH[i - 1];
    const b = PATH[i];
    if (t <= b.t) {
      const u = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) };
    }
  }
  const last = PATH[PATH.length - 1];
  return { x: last.x, y: last.y, z: last.z };
}

export function createDoomsdayScene({ ctx, size }) {
  const random = createRandom(208208);
  const view = {
    w: 0,
    h: 0,
    dpr: 1,
    cx: 0,
    cy: 0,
    focal: 0,
    camH: 20,
    pitch: 0.04,
    camX: 0,
    zoom: 1,
  };

  let backgroundGradient = null;
  const stars = [];

  const ships = [];
  for (let row = 0; row < FLEET_ROWS; row += 1) {
    for (let col = 0; col < FLEET_COLS; col += 1) {
      ships.push({
        x: ((col - (FLEET_COLS - 1) / 2) * WALL_HALF_WIDTH) / ((FLEET_COLS - 1) / 2),
        y: ((FLEET_ROWS - 1) / 2 - row) * (WALL_HALF_HEIGHT / ((FLEET_ROWS - 1) / 2)),
        z: WALL_CENTER_Z + (random() - 0.5) * 34,
        seed: random(),
        warm: random() > 0.82,
        deathAt: Infinity,
        blown: false,
        escapeAt: -1,
        dir: { x: 0, y: 0, z: 0 },
      });
    }
  }

  const escapeShips = [];
  for (let i = 0; i < ESCAPE_COLS.length; i += 1) {
    const ship = ships[ESCAPE_ROW * FLEET_COLS + ESCAPE_COLS[i]];
    ship.escapeAt = 13.2 + i * 0.45;
    const side = ship.x >= 0 ? 1 : -1;
    const raw = { x: side * 0.52 + ship.seed * 0.18, y: 0.38 + ship.seed * 0.36, z: -0.58 };
    const len = Math.hypot(raw.x, raw.y, raw.z) || 1;
    ship.dir = { x: raw.x / len, y: raw.y / len, z: raw.z / len };
    escapeShips.push(ship);
  }

  const pathSamples = [];
  for (let t = PATH_START; t <= PATH_END; t += 0.06) {
    pathSamples.push({ t, ...samplePath(t) });
  }

  for (const ship of ships) {
    if (ship.escapeAt >= 0) continue;
    let nearest = Infinity;
    let nearestT = 0;
    let hitT = -1;
    let hitDist = Infinity;
    for (const point of pathSamples) {
      const dx = ship.x - point.x;
      const dy = ship.y - point.y;
      const dz = ship.z - point.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const dist = Math.sqrt(d2);
      if (d2 < nearest) {
        nearest = d2;
        nearestT = point.t;
      }
      // 取「第一次进入杀伤半径」的穿透作为死亡起点，让每一趟都切出可见的走廊
      if (hitT < 0 && dist < 110) {
        hitT = point.t;
        hitDist = dist;
      }
    }
    const startT = hitT >= 0 ? hitT : nearestT;
    const startDist = hitT >= 0 ? hitDist : Math.sqrt(nearest);
    ship.deathAt = startT + Math.min(4.5, startDist * 0.005) + ship.seed * 0.22;
  }

  const sparks = new Array(MAX_SPARKS).fill(null);
  const rings = new Array(MAX_RINGS).fill(null);
  let sparkCursor = 0;
  let ringCursor = 0;

  function spawnDebris(ship, born) {
    if (random() < 0.32) {
      rings[ringCursor] = {
        x: ship.x,
        y: ship.y,
        z: ship.z,
        born,
        life: 0.55 + random() * 0.45,
        max: 16 + random() * 38,
      };
      ringCursor = (ringCursor + 1) % MAX_RINGS;
    }

    sparks[sparkCursor] = {
      x: ship.x,
      y: ship.y,
      z: ship.z,
      vx: 0,
      vy: 0,
      vz: 0,
      born,
      life: 0.3,
      size: 3.2,
      flash: true,
    };
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;

    const count = 4 + Math.floor(random() * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = random() * TAU;
      const speed = 16 + random() * 72;
      sparks[sparkCursor] = {
        x: ship.x,
        y: ship.y + random() * 8,
        z: ship.z,
        vx: Math.cos(angle) * speed,
        vy: 4 + random() * 30,
        vz: Math.sin(angle) * speed,
        born,
        life: 0.9 + random() * 1.6,
        size: 0.8 + random() * 1.9,
        flash: false,
      };
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    }
  }

  function project(x, y, z) {
    const vy = y - view.camH;
    const cosP = Math.cos(view.pitch);
    const sinP = Math.sin(view.pitch);
    const zc = vy * sinP + z * cosP;
    if (zc < 50) return null;
    const scale = (view.focal * view.zoom) / zc;
    return {
      x: view.cx + (x - view.camX) * scale,
      y: view.cy - (vy * cosP + z * sinP) * scale,
      s: scale,
    };
  }

  function buildStars() {
    stars.length = 0;
    for (let i = 0; i < 240; i += 1) {
      stars.push({
        x: random(),
        y: random(),
        size: 0.6 + random() * 1.4,
        alpha: 0.18 + random() * 0.62,
        twinkle: 0.4 + random() * 1.8,
        phase: random() * TAU,
        color: STAR_COLORS[Math.floor(random() * STAR_COLORS.length)],
      });
    }
  }

  function resize() {
    if (!size.w) return;
    view.w = size.w;
    view.h = size.h;
    view.dpr = size.dpr;
    view.cx = view.w / 2;
    view.cy = view.h / 2;
    view.focal = Math.min(view.h * 1.25, view.w * 1.12);
    if (!stars.length) buildStars();
    backgroundGradient = ctx.createLinearGradient(0, 0, 0, view.h);
    backgroundGradient.addColorStop(0, '#03050a');
    backgroundGradient.addColorStop(0.55, '#050a15');
    backgroundGradient.addColorStop(1, '#02040a');
  }

  function drawBackground(t) {
    const { w, h } = view;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = backgroundGradient || '#04060c';
    ctx.fillRect(0, 0, w, h);
    for (const star of stars) {
      const twinkle = 0.62 + 0.38 * Math.sin(t * star.twinkle + star.phase);
      ctx.globalAlpha = star.alpha * twinkle;
      ctx.fillStyle = star.color;
      ctx.fillRect(star.x * w, star.y * h, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function updateDeaths(t) {
    for (const ship of ships) {
      if (ship.blown || ship.escapeAt >= 0) continue;
      if (t >= ship.deathAt) {
        ship.blown = true;
        spawnDebris(ship, ship.deathAt);
      }
    }
  }

  function drawFleet(t) {
    ctx.globalCompositeOperation = 'source-over';
    for (let row = FLEET_ROWS - 1; row >= 0; row -= 1) {
      const base = row * FLEET_COLS;
      for (let col = 0; col < FLEET_COLS; col += 1) {
        const ship = ships[base + col];
        if (ship.escapeAt >= 0 && t >= ship.escapeAt) continue;
        const driftX = Math.sin(t * 0.35 + ship.seed * TAU) * 1.5;
        const driftY = Math.cos(t * 0.29 + ship.seed * 5) * 1.2;
        const p = project(ship.x + driftX, ship.y + driftY, ship.z);
        if (!p || p.x < -24 || p.x > view.w + 24 || p.y < -24 || p.y > view.h + 24) continue;
        if (t < ship.deathAt) {
          const len = clamp(p.s * 9, 1.2, 8);
          const shimmer = 0.72 + 0.28 * Math.sin(t * 2.1 + ship.seed * TAU);
          ctx.globalAlpha = clamp(0.32 + p.s * 0.55, 0.22, 0.9) * shimmer;
          ctx.fillStyle = ship.warm ? '#ffe0b0' : '#cfe2ff';
          ctx.fillRect(p.x, p.y - len / 2, p.s > 0.8 ? 1.4 : 1, len);
        } else {
          const age = t - ship.deathAt;
          ctx.globalAlpha = age < 5 ? 0.5 * (1 - age / 5) : 0.26;
          ctx.fillStyle = age < 5 ? '#ff9b63' : '#9fb0c8';
          ctx.fillRect(p.x - 0.8, p.y - 0.8, 1.6, 1.6);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawExplosions(t) {
    ctx.globalCompositeOperation = 'lighter';
    for (const ring of rings) {
      if (!ring) continue;
      const u = (t - ring.born) / ring.life;
      if (u < 0 || u > 1) continue;
      const p = project(ring.x, ring.y, ring.z);
      if (!p) continue;
      const radius = ring.max * (1 - Math.pow(1 - u, 3)) * p.s;
      if (radius < 0.5) continue;
      ctx.globalAlpha = (1 - u) * (1 - u) * 0.5;
      ctx.strokeStyle = u < 0.3 ? '#fff1cf' : '#ffb168';
      ctx.lineWidth = Math.max(0.6, (1 - u) * 1.1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.stroke();
    }

    for (const spark of sparks) {
      if (!spark) continue;
      const age = t - spark.born;
      if (age < 0 || age > spark.life) continue;
      const u = age / spark.life;
      const drag = (1 - Math.exp(-1.8 * age)) / 1.8;
      const p = project(
        spark.x + spark.vx * drag,
        spark.y + spark.vy * drag,
        spark.z + spark.vz * drag
      );
      if (!p || p.x < -20 || p.x > view.w + 20 || p.y < -20 || p.y > view.h + 20) continue;
      ctx.globalAlpha = (1 - u) * (1 - u) * (spark.flash ? 0.95 : 0.9);
      ctx.fillStyle = spark.flash || u < 0.35 ? '#fff4d6' : u < 0.72 ? '#ffb347' : '#ff6b3d';
      const sparkSize = Math.max(0.6, spark.size * Math.min(p.s * 2.2, 1.5));
      ctx.fillRect(p.x, p.y, sparkSize, sparkSize);
    }
    ctx.globalAlpha = 1;
  }

  function drawScar(t) {
    if (t <= PATH_START + 0.25) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    let started = false;
    for (let s = PATH_START; s <= t; s += 0.08) {
      const pos = samplePath(s);
      const p = project(pos.x, pos.y, pos.z);
      if (!p) {
        started = false;
        continue;
      }
      if (started) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      started = true;
    }
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawTrail(t) {
    ctx.globalCompositeOperation = 'lighter';
    let prev = null;
    for (let i = TRAIL_SAMPLES; i >= 0; i -= 1) {
      const pos = samplePath(t - i * TRAIL_STEP);
      const p = project(pos.x, pos.y, pos.z);
      if (!p) {
        prev = null;
        continue;
      }
      if (prev) {
        const alpha = (1 - i / TRAIL_SAMPLES) * 0.55;
        ctx.strokeStyle = `rgba(150, 220, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1 + (1 - i / TRAIL_SAMPLES) * 1.6;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      prev = p;
    }
  }

  function drawDroplet(t) {
    const pos = samplePath(t);
    const p = project(pos.x, pos.y, pos.z);
    if (!p) return;
    const bodySize = clamp(p.s * 11, 2.4, 12);
    const before = samplePath(t - 0.06);
    const pb = project(before.x, before.y, before.z);
    const angle = pb ? Math.atan2(p.y - pb.y, p.x - pb.x) : 0;

    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, bodySize * 6.5);
    halo.addColorStop(0, 'rgba(230, 245, 255, 0.92)');
    halo.addColorStop(0.28, 'rgba(150, 210, 255, 0.34)');
    halo.addColorStop(1, 'rgba(80, 160, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, bodySize * 6.5, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    const body = ctx.createLinearGradient(-bodySize, -bodySize, bodySize, bodySize);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.45, '#d7ecff');
    body.addColorStop(0.75, '#8fb8dc');
    body.addColorStop(1, '#5d86ad');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(bodySize * 1.9, 0);
    ctx.quadraticCurveTo(-bodySize * 0.2, -bodySize * 0.95, -bodySize * 1.5, 0);
    ctx.quadraticCurveTo(-bodySize * 0.2, bodySize * 0.95, bodySize * 1.9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(bodySize * 0.35, -bodySize * 0.32, bodySize * 0.34, bodySize * 0.18, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function escapePosition(ship, t) {
    const dt = Math.max(0, t - ship.escapeAt);
    const dist = 14 * dt + 5 * dt * dt;
    return {
      x: ship.x + ship.dir.x * dist,
      y: ship.y + ship.dir.y * dist,
      z: ship.z + ship.dir.z * dist,
    };
  }

  function drawEscapes(t) {
    ctx.globalCompositeOperation = 'lighter';
    for (const ship of escapeShips) {
      if (t < ship.escapeAt) continue;
      const head = escapePosition(ship, t);
      const p = project(head.x, head.y, head.z);
      if (!p) continue;
      let prev = p;
      for (let i = 1; i <= 4; i += 1) {
        const past = escapePosition(ship, Math.max(ship.escapeAt, t - i * 0.14));
        const pp = project(past.x, past.y, past.z);
        if (!pp) break;
        ctx.strokeStyle = `rgba(120, 235, 255, ${0.4 / i})`;
        ctx.lineWidth = Math.max(0.6, 2.4 / i);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(pp.x, pp.y);
        ctx.stroke();
        prev = pp;
      }
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 18);
      glow.addColorStop(0, 'rgba(220, 255, 255, 0.9)');
      glow.addColorStop(0.35, 'rgba(95, 212, 255, 0.35)');
      glow.addColorStop(1, 'rgba(95, 212, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#eafcff';
      ctx.fillRect(p.x - 1.4, p.y - 1.4, 2.8, 2.8);
    }
    ctx.globalAlpha = 1;
  }

  function updateCamera(t) {
    view.camX = Math.sin(t * 0.11) * 24;
    view.zoom = 1 + 0.06 * clamp(t / 24, 0, 1);
  }

  function draw(t) {
    if (!view.w) return;
    updateCamera(t);
    drawBackground(t);
    updateDeaths(t);
    drawFleet(t);
    drawExplosions(t);
    drawEscapes(t);
    if (t > PATH_START - 1.4 && t < PATH_END + 0.4) {
      drawScar(t);
      drawTrail(t);
      drawDroplet(t);
    }
  }

  function hud(t) {
    let alive = 0;
    for (const ship of ships) if (!ship.blown) alive += 1;
    return `联合舰队 · ${formatCount(alive)} 艘`;
  }

  function tags(t) {
    const dropletPos = samplePath(t);
    const droplet =
      t > PATH_START + 0.5 && t < PATH_END ? project(dropletPos.x, dropletPos.y, dropletPos.z) : null;
    const lead = escapeShips[0];
    const escapeVisible = t > lead.escapeAt + 0.5 && t < 22.5;
    const head = escapePosition(lead, t);
    const escape = escapeVisible ? project(head.x, head.y, head.z) : null;
    return [
      {
        text: '探测器 · 水滴',
        x: droplet ? droplet.x + 34 : 0,
        y: droplet ? droplet.y - 30 : 0,
        visible: Boolean(droplet),
      },
      {
        text: '蓝色空间号 · 深海状态',
        x: escape ? escape.x + 44 : 0,
        y: escape ? escape.y - 26 : 0,
        visible: Boolean(escape),
      },
    ];
  }

  function reset() {
    for (const ship of ships) {
      if (ship.escapeAt < 0) ship.blown = false;
    }
    sparks.fill(null);
    rings.fill(null);
    sparkCursor = 0;
    ringCursor = 0;
  }

  return {
    title: '末日之战',
    kicker: '危机纪元 208 年 · 太阳系边缘',
    duration: DURATION,
    captions: CAPTIONS,
    posterTime: 8.6,
    skipTo: 20.6,
    resize,
    reset,
    draw,
    hud,
    tags,
  };
}
