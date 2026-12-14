/**
 * 「末日之战」过场动画：Canvas 2D，零依赖、无网络请求。
 *
 * 设计要点：
 * - 只由过场时钟 t（秒）驱动，暂停即停止累加，重播从头开始；
 * - 舰队是 50×40 = 2000 个点，用针孔投影绘制成有纵深的阵列；
 * - 每艘战舰的死亡时间在打开时预计算，爆炸从水滴经过的走廊向外扩散；
 * - 粒子使用固定容量的环形槽位，长时间播放不会增长内存。
 *
 * 需求见 openspec/changes/add-doomsday-cutscene/specs/three-body-explorer-cutscene/spec.md。
 */

const TOTAL_SECONDS = 25;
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
const TAU = Math.PI * 2;

/** 水滴路径：远处高处切入 → 四次横穿舰墙 → 拉高离场 */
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

/** 幸存者：舰墙中上部的一排战舰，提前进入深海状态并脱离舰队 */
const ESCAPE_COLS = [10, 19, 28, 37, 45];
const ESCAPE_ROW = 8;

const STAR_COLORS = ['#dfeaff', '#9fd8ff', '#ffd9a3', '#ffffff'];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, u) {
  return a + (b - a) * u;
}

function formatCount(value) {
  return String(Math.max(0, Math.round(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** 取路径上 t 时刻的位置（首尾段自动夹住） */
function samplePath(t) {
  if (t <= PATH[0].t) {
    return { x: PATH[0].x, y: PATH[0].y, z: PATH[0].z };
  }
  for (let i = 1; i < PATH.length; i += 1) {
    const a = PATH[i - 1];
    const b = PATH[i];
    if (t <= b.t) {
      const u = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
      return {
        x: lerp(a.x, b.x, u),
        y: lerp(a.y, b.y, u),
        z: lerp(a.z, b.z, u),
      };
    }
  }
  const last = PATH[PATH.length - 1];
  return { x: last.x, y: last.y, z: last.z };
}

function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * 打开末日之战过场。
 * @param {{ reducedMotion?: boolean, onClose?: () => void }} options
 * @returns {{ close: () => void }}
 */
export function openDoomsdayCutscene(options = {}) {
  const reduceMotion = options.reducedMotion ?? prefersReducedMotion();
  const previousFocus = typeof document !== 'undefined' ? document.activeElement : null;

  const overlay = document.createElement('div');
  overlay.className = 'cutscene';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '末日之战过场动画');
  overlay.innerHTML = `
    <canvas class="cutscene-canvas" aria-hidden="true"></canvas>
    <div class="cutscene-vignette" aria-hidden="true"></div>
    <div class="cutscene-hud">
      <header class="cutscene-top">
        <div class="cutscene-title">
          <p>危机纪元 208 年 · 太阳系边缘</p>
          <h2>末日之战</h2>
        </div>
        <div class="cutscene-count" data-count>联合舰队 · ${formatCount(SHIP_COUNT)} 艘</div>
      </header>
      <div class="cutscene-tags" aria-hidden="true">
        <span class="cutscene-tag" data-tag="droplet">探测器 · 水滴</span>
        <span class="cutscene-tag" data-tag="escape">蓝色空间号 · 深海状态</span>
      </div>
      <footer class="cutscene-bottom">
        <p class="cutscene-caption" data-caption aria-live="polite"></p>
        <div class="cutscene-bar" aria-hidden="true"><i data-progress></i></div>
        <div class="cutscene-controls">
          <button type="button" data-cutscene="toggle">暂停</button>
          <button type="button" data-cutscene="restart">重播</button>
          <button type="button" data-cutscene="skip">跳过</button>
          <button type="button" data-cutscene="close">关闭</button>
        </div>
      </footer>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add('cutscene-open');

  const canvas = overlay.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const countEl = overlay.querySelector('[data-count]');
  const captionEl = overlay.querySelector('[data-caption]');
  const progressEl = overlay.querySelector('[data-progress]');
  const toggleEl = overlay.querySelector('[data-cutscene="toggle"]');
  const tagDroplet = overlay.querySelector('[data-tag="droplet"]');
  const tagEscape = overlay.querySelector('[data-tag="escape"]');

  if (!ctx) {
    overlay.remove();
    document.body.classList.remove('cutscene-open');
    return { close() {} };
  }

  // ---------- 状态 ----------

  let closed = false;
  let clock = 0;
  let playing = false;
  let raf = 0;
  let lastTs = 0;
  let frameTick = 0;
  let lastAlive = -1;
  let captionIndex = -1;
  let captionTimer = 0;
  let resumeOnVisible = false;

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

  // ---------- 舰队 ----------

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
    const pos = samplePath(t);
    pathSamples.push({ t, ...pos });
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

  // ---------- 粒子（固定容量环形槽位） ----------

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

  // ---------- 画布与投影 ----------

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
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = Math.max(320, Math.round(rect.width));
    view.h = Math.max(240, Math.round(rect.height));
    view.dpr = dpr;
    canvas.width = Math.round(view.w * dpr);
    canvas.height = Math.round(view.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.cx = view.w / 2;
    view.cy = view.h / 2;
    view.focal = Math.min(view.h * 1.25, view.w * 1.12);

    if (!stars.length) buildStars();

    backgroundGradient = ctx.createLinearGradient(0, 0, 0, view.h);
    backgroundGradient.addColorStop(0, '#03050a');
    backgroundGradient.addColorStop(0.55, '#050a15');
    backgroundGradient.addColorStop(1, '#02040a');

    if (!playing) drawFrame(clock);
  }

  // ---------- 绘制：背景 ----------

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

  // ---------- 绘制：舰队 ----------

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

  // ---------- 绘制：爆炸 ----------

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
      const size = Math.max(0.6, spark.size * Math.min(p.s * 2.2, 1.5));
      ctx.fillRect(p.x, p.y, size, size);
    }

    ctx.globalAlpha = 1;
  }

  // ---------- 绘制：水滴与切痕 ----------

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
    const size = clamp(p.s * 11, 2.4, 12);

    const before = samplePath(t - 0.06);
    const pb = project(before.x, before.y, before.z);
    const angle = pb ? Math.atan2(p.y - pb.y, p.x - pb.x) : 0;

    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 6.5);
    halo.addColorStop(0, 'rgba(230, 245, 255, 0.92)');
    halo.addColorStop(0.28, 'rgba(150, 210, 255, 0.34)');
    halo.addColorStop(1, 'rgba(80, 160, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size * 6.5, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    const body = ctx.createLinearGradient(-size, -size, size, size);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.45, '#d7ecff');
    body.addColorStop(0.75, '#8fb8dc');
    body.addColorStop(1, '#5d86ad');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(size * 1.9, 0);
    ctx.quadraticCurveTo(-size * 0.2, -size * 0.95, -size * 1.5, 0);
    ctx.quadraticCurveTo(-size * 0.2, size * 0.95, size * 1.9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(size * 0.35, -size * 0.32, size * 0.34, size * 0.18, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------- 绘制：幸存者 ----------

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

  // ---------- HUD ----------

  function setCaption(index) {
    if (index === captionIndex) return;
    captionIndex = index;
    clearTimeout(captionTimer);
    captionEl.classList.remove('show');
    if (index < 0) {
      captionEl.textContent = '';
      return;
    }
    captionTimer = setTimeout(() => {
      if (closed) return;
      captionEl.textContent = CAPTIONS[index].text;
      captionEl.classList.add('show');
    }, 200);
  }

  function updateCaption(t) {
    let index = -1;
    for (let i = CAPTIONS.length - 1; i >= 0; i -= 1) {
      if (t >= CAPTIONS[i].at) {
        index = i;
        break;
      }
    }
    setCaption(index);
  }

  function placeTag(el, p, offsetX, offsetY, visible) {
    const onScreen = p && p.x > 40 && p.x < view.w - 40 && p.y > 32 && p.y < view.h - 32;
    if (!onScreen || !visible) {
      el.classList.remove('show');
      return;
    }
    const x = clamp(p.x + offsetX, 64, view.w - 64);
    const y = clamp(p.y + offsetY, 36, view.h - 36);
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -50%)`;
    el.classList.add('show');
  }

  function updateTags(t) {
    const dropletPos = samplePath(t);
    const droplet = t > PATH_START + 0.5 && t < PATH_END ? project(dropletPos.x, dropletPos.y, dropletPos.z) : null;
    placeTag(tagDroplet, droplet, 34, -30, Boolean(droplet));

    const lead = escapeShips[0];
    const escapeVisible = t > lead.escapeAt + 0.5 && t < 22.5;
    const head = escapePosition(lead, t);
    placeTag(tagEscape, escapeVisible ? project(head.x, head.y, head.z) : null, 44, -26, escapeVisible);
  }

  function updateHud(t, force = false) {
    updateCaption(t);
    progressEl.style.transform = `scaleX(${clamp(t / TOTAL_SECONDS, 0, 1)})`;

    frameTick += 1;
    if (force || frameTick % 6 === 0) {
      let alive = 0;
      for (const ship of ships) if (!ship.blown) alive += 1;
      if (alive !== lastAlive) {
        lastAlive = alive;
        countEl.textContent = `联合舰队 · ${formatCount(alive)} 艘`;
      }
    }
  }

  // ---------- 主循环 ----------

  function updateCamera(t) {
    view.camX = Math.sin(t * 0.11) * 24;
    view.zoom = 1 + 0.06 * clamp(t / 24, 0, 1);
  }

  function drawFrame(t) {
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
    updateTags(t);
    updateHud(t);
  }

  function updateToggle() {
    if (clock >= TOTAL_SECONDS) toggleEl.textContent = '重播';
    else toggleEl.textContent = playing ? '暂停' : '播放';
  }

  function loop(ts) {
    raf = 0;
    if (closed || !playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    clock = Math.min(TOTAL_SECONDS, clock + dt);
    drawFrame(clock);
    if (clock >= TOTAL_SECONDS) {
      playing = false;
      updateToggle();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function play() {
    if (closed) return;
    if (clock >= TOTAL_SECONDS) {
      clock = 0;
      resetScene();
    }
    playing = true;
    lastTs = 0;
    updateToggle();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function pause() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    updateToggle();
    drawFrame(clock);
  }

  function resetScene() {
    for (const ship of ships) {
      if (ship.escapeAt < 0) ship.blown = false;
    }
    sparks.fill(null);
    rings.fill(null);
    sparkCursor = 0;
    ringCursor = 0;
    lastAlive = -1;
    captionIndex = -1;
    clearTimeout(captionTimer);
    captionEl.textContent = '';
    captionEl.classList.remove('show');
    countEl.textContent = `联合舰队 · ${formatCount(SHIP_COUNT)} 艘`;
  }

  function restart() {
    clock = 0;
    resetScene();
    play();
  }

  function skip() {
    clock = Math.min(TOTAL_SECONDS, 20.6);
    if (playing) {
      lastTs = 0;
    } else {
      drawFrame(clock);
    }
    updateToggle();
  }

  function toggle() {
    if (playing) pause();
    else play();
  }

  // ---------- 事件 ----------

  function onKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if ((event.key === ' ' || event.code === 'Space') && event.target === document.body) {
      event.preventDefault();
      toggle();
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') {
      if (playing) {
        resumeOnVisible = true;
        pause();
      }
    } else if (resumeOnVisible) {
      resumeOnVisible = false;
      play();
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(captionTimer);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', resize);
    overlay.remove();
    document.body.classList.remove('cutscene-open');
    if (previousFocus && typeof previousFocus.focus === 'function') {
      try {
        previousFocus.focus({ preventScroll: true });
      } catch (error) {
        try {
          previousFocus.focus();
        } catch (ignored) {
          // 焦点元素已从文档移除时静默忽略
        }
      }
    }
    if (options.onClose) options.onClose();
  }

  overlay.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cutscene]');
    if (!button) return;
    const action = button.dataset.cutscene;
    if (action === 'toggle') toggle();
    else if (action === 'restart') restart();
    else if (action === 'skip') skip();
    else if (action === 'close') close();
  });

  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', resize);

  // ---------- 启动 ----------

  resize();
  updateToggle();
  if (reduceMotion) {
    // 减少动态：先给一帧静态画面，由玩家手动开始
    clock = 8.6;
    drawFrame(clock);
    updateToggle();
  } else {
    play();
  }
  toggleEl.focus({ preventScroll: true });

  return { close };
}
