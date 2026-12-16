/**
 * 场景小游戏纯逻辑层。
 * 不依赖 DOM / Canvas / 计时器，统一使用 640×360 逻辑坐标，
 * 可在 Node 中直接导入并断言成功、失败与重置路径。
 */

export const MG_WIDTH = 640;
export const MG_HEIGHT = 360;
export const MINIGAME_GAMES = ['tune', 'wires', 'aim', 'locate', 'steer', 'ledger'];

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function num(value, fallback) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function seededRandom(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function finiteInRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

// ---------------- tune：调频与相位锁定 ----------------

function createTune(interaction, options) {
  const config = interaction.config || {};
  const targetFreq = num(config.targetFreq, 50);
  const targetPhase = num(config.targetPhase, 50);
  const tolFreq = Math.max(0.5, num(config.tolFreq, 4));
  const tolPhase = Math.max(0.5, num(config.tolPhase, 4));
  const holdGoal = Math.max(200, num(config.holdMs, 1200));
  const startFreq = num(config.startFreq, 16);
  const startPhase = num(config.startPhase, 84);
  const trackLeft = 84;
  const trackWidth = 472;
  const freqY = 132;
  const phaseY = 236;

  const game = {
    kind: 'tune',
    interaction,
    config,
    status: 'playing',
    message: '',
    freq: startFreq,
    phase: startPhase,
    holdMs: 0,
    dragging: null,
    elapsed: 0,
    get progress() {
      return clamp(this.holdMs / holdGoal, 0, 1);
    },
    inTolerance() {
      return Math.abs(this.freq - targetFreq) <= tolFreq && Math.abs(this.phase - targetPhase) <= tolPhase;
    },
    setParam(param, value) {
      if (this.status !== 'playing') return;
      const next = clamp(num(value, 0), 0, 100);
      if (param === 'freq') this.freq = next;
      else if (param === 'phase') this.phase = next;
    },
    pointerDown(x, y) {
      if (this.status !== 'playing') return;
      if (Math.abs(y - freqY) <= 46) {
        this.dragging = 'freq';
        this.setParamFromX('freq', x);
      } else if (Math.abs(y - phaseY) <= 46) {
        this.dragging = 'phase';
        this.setParamFromX('phase', x);
      }
    },
    setParamFromX(param, x) {
      const ratio = clamp((x - trackLeft) / trackWidth, 0, 1);
      this.setParam(param, ratio * 100);
    },
    pointerMove(x, y) {
      if (this.status !== 'playing' || !this.dragging) return;
      this.setParamFromX(this.dragging, x);
    },
    pointerUp() {
      this.dragging = null;
    },
    keyDown(key) {
      if (this.status !== 'playing') return;
      const step = 2;
      if (key === 'ArrowLeft') this.setParam('freq', this.freq - step);
      else if (key === 'ArrowRight') this.setParam('freq', this.freq + step);
      else if (key === 'ArrowUp') this.setParam('phase', this.phase + step);
      else if (key === 'ArrowDown') this.setParam('phase', this.phase - step);
    },
    keyUp() {},
    action(name, payload = {}) {
      if (name === 'set-param') this.setParam(payload.param, payload.value);
    },
    step(dt) {
      if (this.status !== 'playing') return;
      this.elapsed += dt;
      if (this.inTolerance()) {
        this.holdMs = Math.min(holdGoal, this.holdMs + dt * 1000);
        if (this.holdMs >= holdGoal) {
          this.status = 'won';
          this.message = interaction.success || '锁定成功。';
        }
      } else {
        this.holdMs = Math.max(0, this.holdMs - dt * 1600);
      }
    },
    reset() {
      this.status = 'playing';
      this.message = '';
      this.freq = startFreq;
      this.phase = startPhase;
      this.holdMs = 0;
      this.dragging = null;
      this.elapsed = 0;
    },
    retry() {
      this.reset();
    },
    view() {
      const toX = (value) => trackLeft + (value / 100) * trackWidth;
      return {
        kind: this.kind,
        status: this.status,
        freq: this.freq,
        phase: this.phase,
        targetFreq,
        targetPhase,
        tolFreq,
        tolPhase,
        hold: clamp(this.holdMs / holdGoal, 0, 1),
        holdGoal,
        trackLeft,
        trackWidth,
        freqY,
        phaseY,
        freqX: toX(this.freq),
        phaseX: toX(this.phase),
        targetFreqX: toX(targetFreq),
        targetPhaseX: toX(targetPhase),
        freqWindow: {
          x1: toX(clamp(targetFreq - tolFreq, 0, 100)),
          x2: toX(clamp(targetFreq + tolFreq, 0, 100))
        },
        phaseWindow: {
          x1: toX(clamp(targetPhase - tolPhase, 0, 100)),
          x2: toX(clamp(targetPhase + tolPhase, 0, 100))
        },
        freqOk: Math.abs(this.freq - targetFreq) <= tolFreq,
        phaseOk: Math.abs(this.phase - targetPhase) <= tolPhase,
        labels: {
          freq: config.freqLabel || '频率',
          phase: config.phaseLabel || '相位'
        },
        elapsed: this.elapsed
      };
    }
  };

  return game;
}

// ---------------- wires：纳米丝布置与切割 ----------------

function createWires(interaction) {
  const config = interaction.config || {};
  const targets = Array.isArray(config.targets) ? config.targets.map((v) => num(v, 50)) : [28, 52, 74];
  const tolerance = Math.max(0.5, num(config.tolerance, 4.5));
  const windowSec = Math.max(3, num(config.windowSec, 16));
  const starts =
    Array.isArray(config.starts) && config.starts.length === targets.length
      ? config.starts.map((v) => num(v, 50))
      : targets.map((target, index) => clamp(target + (index % 2 === 0 ? -16 : 14), 6, 94));
  const trackLeft = 70;
  const trackWidth = 500;

  const game = {
    kind: 'wires',
    interaction,
    config,
    status: 'playing',
    message: '',
    wires: starts.slice(),
    selected: 0,
    dragging: null,
    timeLeft: windowSec,
    elapsed: 0,
    cutAt: null,
    get progress() {
      const aligned = this.aligned();
      return aligned.filter(Boolean).length / Math.max(1, aligned.length);
    },
    aligned() {
      return this.wires.map((value, index) => Math.abs(value - targets[index]) <= tolerance);
    },
    setWire(index, value) {
      if (this.status !== 'playing' || index < 0 || index >= this.wires.length) return;
      this.wires[index] = clamp(num(value, 0), 4, 96);
    },
    pointerDown(x) {
      if (this.status !== 'playing') return;
      let best = -1;
      let bestDistance = Infinity;
      for (let index = 0; index < this.wires.length; index += 1) {
        const px = trackLeft + (this.wires[index] / 100) * trackWidth;
        const delta = Math.abs(px - x);
        if (delta < bestDistance) {
          bestDistance = delta;
          best = index;
        }
      }
      if (best >= 0 && bestDistance <= 34) {
        this.selected = best;
        this.dragging = best;
      }
    },
    pointerMove(x) {
      if (this.status !== 'playing' || this.dragging === null) return;
      this.setWire(this.dragging, ((x - trackLeft) / trackWidth) * 100);
    },
    pointerUp() {
      this.dragging = null;
    },
    keyDown(key) {
      if (this.status !== 'playing') return;
      if (key >= '1' && key <= '9') {
        const index = Number(key) - 1;
        if (index < this.wires.length) this.selected = index;
        return;
      }
      const step = 1.2;
      if (key === 'ArrowLeft') this.setWire(this.selected, this.wires[this.selected] - step);
      else if (key === 'ArrowRight') this.setWire(this.selected, this.wires[this.selected] + step);
      else if (key === ' ' || key === 'Enter') this.cut();
    },
    keyUp() {},
    cut() {
      if (this.status !== 'playing') return;
      if (this.aligned().every(Boolean)) {
        this.status = 'won';
        this.message = interaction.success || '切割成功。';
        this.cutAt = this.elapsed;
      } else {
        this.status = 'failed';
        this.message = config.misalignText || '还有纳米丝没有对准船体的结构线。';
      }
    },
    action(name, payload = {}) {
      if (name === 'select-wire') {
        const index = Number(payload.index);
        if (Number.isInteger(index) && index >= 0 && index < this.wires.length) this.selected = index;
      } else if (name === 'set-wire') {
        this.setWire(Number(payload.index), payload.value);
      } else if (name === 'cut') {
        this.cut();
      }
    },
    step(dt) {
      if (this.status !== 'playing') return;
      this.elapsed += dt;
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.status = 'failed';
        this.message = config.timeoutText || '船体已经驶过运河，纳米丝没能完成切割。';
      }
    },
    reset() {
      this.status = 'playing';
      this.message = '';
      this.wires = starts.slice();
      this.selected = 0;
      this.dragging = null;
      this.timeLeft = windowSec;
      this.elapsed = 0;
      this.cutAt = null;
    },
    retry() {
      this.reset();
    },
    view() {
      const aligned = this.aligned();
      const toX = (value) => trackLeft + (value / 100) * trackWidth;
      return {
        kind: this.kind,
        status: this.status,
        wires: this.wires.map((value, index) => ({
          index,
          value,
          x: toX(value),
          targetX: toX(targets[index]),
          aligned: aligned[index],
          label: (config.labels && config.labels[index]) || `${index + 1} 号纳米丝`
        })),
        tolerancePx: (tolerance / 100) * trackWidth,
        selected: this.selected,
        dragging: this.dragging,
        timeLeft: this.timeLeft,
        windowSec,
        elapsed: this.elapsed,
        cutAt: this.cutAt,
        alignedCount: aligned.filter(Boolean).length,
        total: targets.length,
        trackLeft,
        trackWidth,
        message: this.message
      };
    }
  };

  return game;
}

// ---------------- aim：准星蓄能发射 ----------------

function createAim(interaction) {
  const config = interaction.config || {};
  const centerX = num(config.centerX, MG_WIDTH / 2);
  const centerY = num(config.centerY, 156);
  const orbitRadius = Math.max(0, num(config.orbitRadius, 28));
  const orbitSpeed = num(config.orbitSpeed, 0.8);
  const targetRadius = Math.max(4, num(config.targetRadius, 13));
  const tolerance = Math.max(8, num(config.tolerance, 34));
  const chargeSec = Math.max(0.2, num(config.chargeSec, 1.15));
  const minCharge = clamp(num(config.minCharge, 0.65), 0, 1);
  const windowSec = Math.max(4, num(config.windowSec, 18));
  const cursorSpeed = Math.max(80, num(config.cursorSpeed, 230));
  const initialAngle = num(config.initialAngle, 0);

  const game = {
    kind: 'aim',
    interaction,
    config,
    status: 'playing',
    message: '',
    cursorX: centerX,
    cursorY: centerY + 108,
    charging: false,
    charge: 0,
    angle: initialAngle,
    timeLeft: windowSec,
    elapsed: 0,
    shot: null,
    keys: { left: false, right: false, up: false, down: false },
    get progress() {
      return clamp(this.charge, 0, 1);
    },
    targetPoint() {
      return {
        x: centerX + Math.cos(this.angle) * orbitRadius,
        y: centerY + Math.sin(this.angle) * orbitRadius
      };
    },
    moveTo(x, y) {
      this.cursorX = clamp(num(x, this.cursorX), 8, MG_WIDTH - 8);
      this.cursorY = clamp(num(y, this.cursorY), 8, MG_HEIGHT - 8);
    },
    pointerDown(x, y) {
      if (this.status !== 'playing') return;
      this.moveTo(x, y);
      this.charging = true;
    },
    pointerMove(x, y) {
      if (this.status !== 'playing') return;
      this.moveTo(x, y);
    },
    pointerUp(x, y) {
      if (this.status !== 'playing') return;
      if (x !== undefined && y !== undefined) this.moveTo(x, y);
      if (this.charging) this.fire();
    },
    keyDown(key) {
      if (this.status !== 'playing') return;
      if (key === 'ArrowLeft' || key === 'a') this.keys.left = true;
      else if (key === 'ArrowRight' || key === 'd') this.keys.right = true;
      else if (key === 'ArrowUp' || key === 'w') this.keys.up = true;
      else if (key === 'ArrowDown' || key === 's') this.keys.down = true;
      else if (key === ' ' || key === 'Enter') this.charging = true;
    },
    keyUp(key) {
      if (key === 'ArrowLeft' || key === 'a') this.keys.left = false;
      else if (key === 'ArrowRight' || key === 'd') this.keys.right = false;
      else if (key === 'ArrowUp' || key === 'w') this.keys.up = false;
      else if (key === 'ArrowDown' || key === 's') this.keys.down = false;
      else if (key === ' ' || key === 'Enter') {
        if (this.status === 'playing' && this.charging) this.fire();
      }
    },
    fire() {
      if (this.status !== 'playing' || !this.charging) return;
      this.charging = false;
      const target = this.targetPoint();
      const dist = distance(this.cursorX, this.cursorY, target.x, target.y);
      if (this.charge < minCharge) {
        this.status = 'failed';
        this.message = config.weakText || '光粒尚未完成加速，偏离了航道。';
        this.shot = { x: this.cursorX, y: this.cursorY, hit: false };
        return;
      }
      if (dist <= tolerance) {
        this.status = 'won';
        this.message = interaction.success || '光粒命中目标。';
        this.shot = { x: target.x, y: target.y, hit: true };
      } else {
        this.status = 'failed';
        this.message = config.missText || '光粒擦过目标，未能命中恒星核心。';
        this.shot = { x: this.cursorX, y: this.cursorY, hit: false };
      }
    },
    action(name) {
      if (name === 'charge-start') {
        if (this.status === 'playing') this.charging = true;
      } else if (name === 'charge-end') {
        if (this.status === 'playing' && this.charging) this.fire();
      } else if (name === 'fire') {
        if (this.status === 'playing') {
          this.charging = true;
          this.charge = 1;
          this.fire();
        }
      }
    },
    step(dt) {
      if (this.status !== 'playing') return;
      this.elapsed += dt;
      this.angle = (this.angle + orbitSpeed * dt) % TAU;
      const dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      if (dx !== 0 || dy !== 0) {
        const scale = dx !== 0 && dy !== 0 ? Math.SQRT1_2 : 1;
        this.moveTo(this.cursorX + dx * cursorSpeed * scale * dt, this.cursorY + dy * cursorSpeed * scale * dt);
      }
      if (this.charging) this.charge = Math.min(1, this.charge + dt / chargeSec);
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.status = 'failed';
        this.charging = false;
        this.message = config.timeoutText || '观测窗口关闭，目标已脱离锁定。';
      }
    },
    reset() {
      this.status = 'playing';
      this.message = '';
      this.cursorX = centerX;
      this.cursorY = centerY + 108;
      this.charging = false;
      this.charge = 0;
      this.angle = initialAngle;
      this.timeLeft = windowSec;
      this.elapsed = 0;
      this.shot = null;
      this.keys = { left: false, right: false, up: false, down: false };
    },
    retry() {
      this.reset();
    },
    view() {
      const target = this.targetPoint();
      return {
        kind: this.kind,
        status: this.status,
        cursorX: this.cursorX,
        cursorY: this.cursorY,
        targetX: target.x,
        targetY: target.y,
        centerX,
        centerY,
        orbitRadius,
        targetRadius,
        tolerance,
        charge: this.charge,
        charging: this.charging,
        minCharge,
        timeLeft: this.timeLeft,
        windowSec,
        elapsed: this.elapsed,
        shot: this.shot,
        message: this.message,
        inTolerance: distance(this.cursorX, this.cursorY, target.x, target.y) <= tolerance
      };
    }
  };

  return game;
}

// ---------------- locate：星图坐标定位 ----------------

function createLocate(interaction) {
  const config = interaction.config || {};
  const stars = Array.isArray(config.stars) ? config.stars : [];
  const targetId = config.targetId;
  const tolerance = Math.max(8, num(config.tolerance, 26));
  const windowSec = Math.max(4, num(config.windowSec, 20));
  const drift = Math.max(0, num(config.drift, 6));
  const cursorSpeed = Math.max(80, num(config.cursorSpeed, 220));
  const starsState = stars.map((star, index) => ({
    id: String(star.id),
    label: String(star.label || star.id),
    coord: String(star.coord || ''),
    baseX: (num(star.x, 50) / 100) * MG_WIDTH,
    baseY: (num(star.y, 50) / 100) * MG_HEIGHT,
    phase: index * 1.31
  }));

  const game = {
    kind: 'locate',
    interaction,
    config,
    status: 'playing',
    message: '',
    cursorX: MG_WIDTH / 2,
    cursorY: MG_HEIGHT / 2 + 46,
    timeLeft: windowSec,
    elapsed: 0,
    selectedId: null,
    hoverId: null,
    keys: { left: false, right: false, up: false, down: false },
    get progress() {
      return clamp(1 - this.timeLeft / windowSec, 0, 1);
    },
    starPoints() {
      return starsState.map((star, index) => ({
        id: star.id,
        label: star.label,
        coord: star.coord,
        x: clamp(star.baseX + Math.sin(this.elapsed * 0.7 + star.phase) * drift, 30, MG_WIDTH - 30),
        y: clamp(star.baseY + Math.cos(this.elapsed * 0.55 + star.phase * 1.2) * drift, 40, MG_HEIGHT - 40)
      }));
    },
    moveTo(x, y) {
      this.cursorX = clamp(num(x, this.cursorX), 10, MG_WIDTH - 10);
      this.cursorY = clamp(num(y, this.cursorY), 10, MG_HEIGHT - 10);
    },
    nearestStar(x, y) {
      const points = this.starPoints();
      let best = null;
      let bestDist = Infinity;
      for (const star of points) {
        const dist = distance(x, y, star.x, star.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = star;
        }
      }
      return best && bestDist <= tolerance ? best : null;
    },
    pickAt(x, y) {
      if (this.status !== 'playing') return;
      const star = this.nearestStar(x, y);
      if (!star) {
        this.message = '准星没有落在任何恒星上，再靠近一些。';
        return;
      }
      this.selectStar(star);
    },
    selectStar(star) {
      if (this.status !== 'playing' || !star) return;
      this.selectedId = star.id;
      this.cursorX = star.x;
      this.cursorY = star.y;
      if (star.id === String(targetId)) {
        this.status = 'won';
        this.message = interaction.success || '坐标已确认，广播发出。';
      } else {
        this.status = 'failed';
        this.message =
          config.wrongText || `坐标不符：所选恒星（${star.coord || star.label}）不是广播目标。`;
      }
    },
    pointerDown(x, y) {
      if (this.status !== 'playing') return;
      this.moveTo(x, y);
      this.pickAt(this.cursorX, this.cursorY);
    },
    pointerMove(x, y) {
      if (this.status !== 'playing') return;
      this.moveTo(x, y);
      const star = this.nearestStar(this.cursorX, this.cursorY);
      this.hoverId = star ? star.id : null;
    },
    pointerUp() {},
    keyDown(key) {
      if (this.status !== 'playing') return;
      if (key === 'ArrowLeft' || key === 'a') this.keys.left = true;
      else if (key === 'ArrowRight' || key === 'd') this.keys.right = true;
      else if (key === 'ArrowUp' || key === 'w') this.keys.up = true;
      else if (key === 'ArrowDown' || key === 's') this.keys.down = true;
      else if (key === ' ' || key === 'Enter') this.pickAt(this.cursorX, this.cursorY);
    },
    keyUp(key) {
      if (key === 'ArrowLeft' || key === 'a') this.keys.left = false;
      else if (key === 'ArrowRight' || key === 'd') this.keys.right = false;
      else if (key === 'ArrowUp' || key === 'w') this.keys.up = false;
      else if (key === 'ArrowDown' || key === 's') this.keys.down = false;
    },
    action(name, payload = {}) {
      if (name === 'select-star') {
        const points = this.starPoints();
        const star = points.find((item) => item.id === String(payload.id));
        if (star) this.selectStar(star);
      }
    },
    step(dt) {
      if (this.status !== 'playing') return;
      this.elapsed += dt;
      const dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      if (dx !== 0 || dy !== 0) {
        const scale = dx !== 0 && dy !== 0 ? Math.SQRT1_2 : 1;
        this.moveTo(this.cursorX + dx * cursorSpeed * scale * dt, this.cursorY + dy * cursorSpeed * scale * dt);
      }
      const star = this.nearestStar(this.cursorX, this.cursorY);
      this.hoverId = star ? star.id : null;
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.status = 'failed';
        this.message = config.timeoutText || '星图已经漂移出观测窗口，未能确认坐标。';
      }
    },
    reset() {
      this.status = 'playing';
      this.message = '';
      this.cursorX = MG_WIDTH / 2;
      this.cursorY = MG_HEIGHT / 2 + 46;
      this.timeLeft = windowSec;
      this.elapsed = 0;
      this.selectedId = null;
      this.hoverId = null;
      this.keys = { left: false, right: false, up: false, down: false };
    },
    retry() {
      this.reset();
    },
    view() {
      return {
        kind: this.kind,
        status: this.status,
        stars: this.starPoints(),
        targetCoord: config.targetCoord || '',
        tolerance,
        cursorX: this.cursorX,
        cursorY: this.cursorY,
        hoverId: this.hoverId,
        selectedId: this.selectedId,
        timeLeft: this.timeLeft,
        windowSec,
        elapsed: this.elapsed,
        message: this.message
      };
    }
  };

  return game;
}

// ---------------- steer：飞船机动穿越 ----------------

function createSteer(interaction) {
  const config = interaction.config || {};
  const variant = config.variant === 'escape' ? 'escape' : 'deadline';
  const speed = Math.max(1, num(config.speed, 8.8));
  const goal = Math.max(10, num(config.goal, 100));
  const verticalSpeed = Math.max(10, num(config.verticalSpeed, 66));
  const shipRadius = Math.max(1, num(config.shipRadius, 4));
  const startY = clamp(num(config.startY, 50), 8, 92);
  const maxLead = variant === 'escape' ? Math.max(1, num(config.lead, 20)) : null;
  const leak = variant === 'escape' ? Math.max(0, num(config.leak, 1.1)) : 0;
  const hitPenalty = Math.max(0, num(config.hitPenalty, 14));
  const gates = (Array.isArray(config.gates) ? config.gates : []).map((gate, index) => ({
    at: clamp(num(gate.at, 50), 1, goal - 1),
    gapY: clamp(num(gate.gapY, 50), 0, 100),
    gapHalf: clamp(num(gate.gapHalf, 16), 4, 46),
    wobble: Math.max(0, num(gate.wobble, 0)),
    phase: num(gate.phase, index * 1.13)
  }));
  const rng = seededRandom(config.seed || 647);
  const decoSeeds = Array.from({ length: 26 }, () => rng());

  const game = {
    kind: 'steer',
    interaction,
    config,
    status: 'playing',
    message: '',
    progressValue: 0,
    shipY: startY,
    lead: maxLead,
    elapsed: 0,
    pointerActive: false,
    keys: { up: false, down: false },
    gatesPassed: 0,
    lastHitAt: -10,
    hitCount: 0,
    decoSeeds,
    get progress() {
      return clamp(this.progressValue / goal, 0, 1);
    },
    gapAt(gate, time) {
      const raw = gate.gapY + Math.sin(time * 1.8 + gate.phase) * gate.wobble;
      return clamp(raw, gate.gapHalf + 3, 100 - gate.gapHalf - 3);
    },
    pointerDown(x, y) {
      if (this.status !== 'playing') return;
      this.pointerActive = true;
      this.shipY = clamp((y / MG_HEIGHT) * 100, 5, 95);
    },
    pointerMove(x, y) {
      if (this.status !== 'playing' || !this.pointerActive) return;
      this.shipY = clamp((y / MG_HEIGHT) * 100, 5, 95);
    },
    pointerUp() {
      this.pointerActive = false;
    },
    keyDown(key) {
      if (this.status !== 'playing') return;
      if (key === 'ArrowUp' || key === 'w') this.keys.up = true;
      else if (key === 'ArrowDown' || key === 's') this.keys.down = true;
    },
    keyUp(key) {
      if (key === 'ArrowUp' || key === 'w') this.keys.up = false;
      else if (key === 'ArrowDown' || key === 's') this.keys.down = false;
    },
    action(name, payload = {}) {
      if (name === 'set-key') {
        if (payload.key === 'up') this.keys.up = Boolean(payload.down);
        else if (payload.key === 'down') this.keys.down = Boolean(payload.down);
      }
    },
    step(dt) {
      if (this.status !== 'playing') return;
      this.elapsed += dt;
      if (!this.pointerActive) {
        const dir = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
        if (dir !== 0) this.shipY = clamp(this.shipY + dir * verticalSpeed * dt, 5, 95);
      }
      const prev = this.progressValue;
      this.progressValue = Math.min(goal, this.progressValue + speed * dt);

      for (const gate of gates) {
        if (prev < gate.at && this.progressValue >= gate.at) {
          this.gatesPassed += 1;
          const gapY = this.gapAt(gate, this.elapsed);
          const hit = Math.abs(this.shipY - gapY) > gate.gapHalf - shipRadius;
          if (hit) {
            this.hitCount += 1;
            this.lastHitAt = this.elapsed;
            if (variant === 'deadline') {
              this.status = 'failed';
              this.message = config.hitText || '飞船撞上了死线，时间在船体里停住了。';
              return;
            }
            this.lead -= hitPenalty;
            if (this.lead <= 0) {
              this.lead = 0;
              this.status = 'failed';
              this.message = config.caughtText || '二维化边界追上了飞船。';
              return;
            }
          }
        }
      }

      if (variant === 'escape') {
        this.lead -= leak * dt;
        if (this.lead <= 0) {
          this.lead = 0;
          this.status = 'failed';
          this.message = config.caughtText || '二维化边界追上了飞船。';
          return;
        }
      }

      if (this.progressValue >= goal) {
        this.status = 'won';
        this.message = interaction.success || '已抵达安全轨道。';
      }
    },
    reset() {
      this.status = 'playing';
      this.message = '';
      this.progressValue = 0;
      this.shipY = startY;
      this.lead = maxLead;
      this.elapsed = 0;
      this.pointerActive = false;
      this.keys = { up: false, down: false };
      this.gatesPassed = 0;
      this.lastHitAt = -10;
      this.hitCount = 0;
    },
    retry() {
      this.reset();
    },
    view() {
      return {
        kind: this.kind,
        status: this.status,
        variant,
        progress: this.progressValue,
        goal,
        shipY: this.shipY,
        lead: this.lead,
        maxLead,
        leak,
        elapsed: this.elapsed,
        gatesPassed: this.gatesPassed,
        totalGates: gates.length,
        lastHitAt: this.lastHitAt,
        hitCount: this.hitCount,
        decoSeeds: this.decoSeeds,
        gates: gates.map((gate) => ({
          at: gate.at,
          gapY: this.gapAt(gate, this.elapsed),
          gapHalf: gate.gapHalf,
          passed: this.progressValue >= gate.at
        })),
        message: this.message
      };
    }
  };

  return game;
}

// ---------------- ledger：账本质量分类 ----------------

function ledgerLayout(items, assignment, dragging) {
  const returnZone = { x: 24, y: 132, w: 276, h: 206 };
  const keepZone = { x: 340, y: 132, w: 276, h: 206 };
  const zoneInner = (zone) => ({
    x: zone.x + 14,
    y: zone.y + 34,
    w: zone.w - 28,
    h: zone.h - 46
  });
  const assignGrid = (zone) => {
    const inner = zoneInner(zone);
    const cols = 2;
    const gap = 8;
    const cardW = Math.floor((inner.w - gap) / cols);
    const cardH = 42;
    const slots = [];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        slots.push({
          x: inner.x + col * (cardW + gap),
          y: inner.y + row * (cardH + gap),
          w: cardW,
          h: cardH
        });
      }
    }
    return slots;
  };
  const returnSlots = assignGrid(returnZone);
  const keepSlots = assignGrid(keepZone);
  const unassigned = items.filter((item) => !assignment[item.id]);
  const trayW = MG_WIDTH - 56;
  const trayGap = 8;
  const trayCardW = Math.min(112, Math.floor((trayW - trayGap * Math.max(0, unassigned.length - 1)) / Math.max(1, unassigned.length)));
  const trayTotal = unassigned.length * trayCardW + Math.max(0, unassigned.length - 1) * trayGap;
  const trayStart = (MG_WIDTH - trayTotal) / 2;
  const unassignedSlots = new Map();
  unassigned.forEach((item, index) => {
    unassignedSlots.set(item.id, {
      x: trayStart + index * (trayCardW + trayGap),
      y: 78,
      w: trayCardW,
      h: 42
    });
  });
  const returnIndex = new Map();
  const keepIndex = new Map();
  items.forEach((item) => {
    if (assignment[item.id] === 'return') returnIndex.set(item.id, returnIndex.size);
    else if (assignment[item.id] === 'keep') keepIndex.set(item.id, keepIndex.size);
  });
  const cards = items.map((item) => {
    let rect = unassignedSlots.get(item.id);
    const zone = assignment[item.id] || null;
    if (zone === 'return') rect = returnSlots[returnIndex.get(item.id)] || unassignedSlots.get(item.id);
    else if (zone === 'keep') rect = keepSlots[keepIndex.get(item.id)] || returnSlots[0];
    if (dragging && dragging.id === item.id) {
      rect = { x: dragging.x - dragging.offX, y: dragging.y - dragging.offY, w: dragging.w, h: dragging.h };
    }
    return {
      id: item.id,
      label: item.label,
      mass: item.mass,
      zone,
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h
    };
  });
  return { returnZone, keepZone, cards };
}

function createLedger(interaction) {
  const config = interaction.config || {};
  const items = (Array.isArray(config.items) ? config.items : []).map((item) => ({
    id: String(item.id),
    label: String(item.label || item.id),
    borrowed: Boolean(item.borrowed),
    mass: Math.max(0, num(item.mass, 0))
  }));
  const returnZone = { x: 24, y: 132, w: 276, h: 206 };
  const keepZone = { x: 340, y: 132, w: 276, h: 206 };
  const initialAssignment = () => Object.fromEntries(items.map((item) => [item.id, null]));

  const game = {
    kind: 'ledger',
    interaction,
    config,
    status: 'playing',
    message: '',
    assignment: initialAssignment(),
    wrongIds: [],
    dragging: null,
    hoverZone: null,
    elapsed: 0,
    get progress() {
      const assigned = items.filter((item) => this.assignment[item.id]).length;
      return items.length ? assigned / items.length : 0;
    },
    assignedCount() {
      return items.filter((item) => this.assignment[item.id]).length;
    },
    canSubmit() {
      return this.status === 'playing' && this.assignedCount() === items.length;
    },
    assign(id, zone) {
      if (this.status !== 'playing') return;
      if (!(id in this.assignment)) return;
      if (zone !== null && zone !== 'return' && zone !== 'keep') return;
      this.assignment[id] = zone;
      this.wrongIds = this.wrongIds.filter((wrongId) => wrongId !== id);
    },
    cyc(nextId) {
      const current = this.assignment[nextId];
      const order = [null, 'return', 'keep'];
      const next = order[(order.indexOf(current) + 1) % order.length];
      this.assign(nextId, next);
    },
    layout() {
      return ledgerLayout(items, this.assignment, this.dragging);
    },
    pointerDown(x, y) {
      if (this.status !== 'playing') return;
      const layout = this.layout();
      for (let index = layout.cards.length - 1; index >= 0; index -= 1) {
        const card = layout.cards[index];
        if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
          this.dragging = {
            id: card.id,
            x,
            y,
            offX: x - card.x,
            offY: y - card.y,
            w: card.w,
            h: card.h,
            moved: false,
            startX: x,
            startY: y
          };
          return;
        }
      }
    },
    pointerMove(x, y) {
      if (this.status !== 'playing' || !this.dragging) return;
      this.dragging.x = x;
      this.dragging.y = y;
      if (distance(x, y, this.dragging.startX, this.dragging.startY) > 7) this.dragging.moved = true;
      this.hoverZone = x >= returnZone.x && x <= returnZone.x + returnZone.w && y >= returnZone.y && y <= returnZone.y + returnZone.h
        ? 'return'
        : x >= keepZone.x && x <= keepZone.x + keepZone.w && y >= keepZone.y && y <= keepZone.y + keepZone.h
          ? 'keep'
          : null;
    },
    pointerUp(x, y) {
      if (this.status !== 'playing' || !this.dragging) return;
      const drag = this.dragging;
      this.dragging = null;
      this.hoverZone = null;
      if (drag.moved) {
        const inReturn = x >= returnZone.x && x <= returnZone.x + returnZone.w && y >= returnZone.y && y <= returnZone.y + returnZone.h;
        const inKeep = x >= keepZone.x && x <= keepZone.x + keepZone.w && y >= keepZone.y && y <= keepZone.y + keepZone.h;
        if (inReturn) this.assign(drag.id, 'return');
        else if (inKeep) this.assign(drag.id, 'keep');
        else if (y < 126) this.assign(drag.id, null);
      } else {
        this.cyc(drag.id);
      }
    },
    keyDown() {},
    keyUp() {},
    submit() {
      if (this.status !== 'playing') return;
      if (this.assignedCount() < items.length) {
        this.message = '还有物品没有归位，先把它们放到「归还」或「保留」区域。';
        return;
      }
      const wrong = items.filter((item) => (this.assignment[item.id] === 'return') !== item.borrowed);
      if (wrong.length === 0) {
        this.status = 'won';
        this.wrongIds = [];
        this.message = interaction.success || '账本已经清点完毕。';
      } else {
        this.status = 'failed';
        this.wrongIds = wrong.map((item) => item.id);
        this.message = interaction.hint || config.mismatchText || '账本上的质量还没有对上，再检查一下借来的物品。';
      }
    },
    action(name, payload = {}) {
      if (name === 'assign') {
        this.assign(String(payload.id), payload.zone === undefined ? null : payload.zone);
      } else if (name === 'submit') {
        this.submit();
      }
    },
    step(dt) {
      if (this.status === 'playing') this.elapsed += dt;
    },
    reset() {
      this.status = 'playing';
      this.message = '';
      this.assignment = initialAssignment();
      this.wrongIds = [];
      this.dragging = null;
      this.hoverZone = null;
      this.elapsed = 0;
    },
    retry() {
      this.status = 'playing';
      this.message = '';
      this.wrongIds = [];
      this.dragging = null;
      this.hoverZone = null;
    },
    view() {
      const layout = this.layout();
      const returnedMass = items
        .filter((item) => this.assignment[item.id] === 'return')
        .reduce((sum, item) => sum + item.mass, 0);
      return {
        kind: this.kind,
        status: this.status,
        items: layout.cards.map((card) => ({
          ...card,
          wrong: this.wrongIds.includes(card.id)
        })),
        returnZone,
        keepZone,
        returnLabel: config.returnLabel || '归还大宇宙',
        keepLabel: config.keepLabel || '留在小宇宙',
        submitLabel: config.submitLabel || '归还并广播',
        returnedMass,
        assigned: this.assignedCount(),
        total: items.length,
        hoverZone: this.hoverZone,
        dragging: this.dragging ? this.dragging.id : null,
        elapsed: this.elapsed,
        message: this.message,
        canSubmit: this.canSubmit()
      };
    }
  };

  return game;
}

const FACTORIES = {
  tune: createTune,
  wires: createWires,
  aim: createAim,
  locate: createLocate,
  steer: createSteer,
  ledger: createLedger
};

export function createMinigame(interaction, options = {}) {
  if (!interaction || interaction.type !== 'minigame') {
    throw new Error('createMinigame 需要 type=minigame 的交互对象');
  }
  const factory = FACTORIES[interaction.game];
  if (!factory) throw new Error(`未知小游戏引擎：${interaction.game}`);
  const game = factory(interaction, options);
  // 统一按键归一化：Spacebar/Space/Enter 与大小写字母
  const rawKeyDown = game.keyDown.bind(game);
  const rawKeyUp = game.keyUp.bind(game);
  const normalize = (key) => {
    if (key === 'Spacebar' || key === 'Space') return ' ';
    return typeof key === 'string' && key.length === 1 ? key.toLowerCase() : key;
  };
  game.keyDown = (key) => rawKeyDown(normalize(key));
  game.keyUp = (key) => rawKeyUp(normalize(key));
  return game;
}

// ---------------- 内容校验 ----------------

export function validateMinigame(interaction) {
  const errors = [];
  const push = (message) => errors.push(message);
  if (!interaction || typeof interaction !== 'object') {
    push('交互对象缺失');
    return errors;
  }
  if (!MINIGAME_GAMES.includes(interaction.game)) {
    push(`未知小游戏引擎：${interaction.game}`);
    return errors;
  }
  for (const field of ['prompt', 'hint', 'success']) {
    if (!validText(interaction[field])) push(`缺少 ${field} 文案`);
  }
  const config = interaction.config;
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    push('缺少 config 配置对象');
    return errors;
  }

  if (interaction.game === 'tune') {
    if (!finiteInRange(config.targetFreq, 0, 100)) push('config.targetFreq 应在 0–100');
    if (!finiteInRange(config.targetPhase, 0, 100)) push('config.targetPhase 应在 0–100');
    if (!(Number.isFinite(config.tolFreq) && config.tolFreq > 0 && config.tolFreq <= 30)) {
      push('config.tolFreq 应在 (0, 30]');
    }
    if (!(Number.isFinite(config.tolPhase) && config.tolPhase > 0 && config.tolPhase <= 30)) {
      push('config.tolPhase 应在 (0, 30]');
    }
    if (!(Number.isFinite(config.holdMs) && config.holdMs >= 200)) push('config.holdMs 应不小于 200');
    if (config.startFreq !== undefined && !finiteInRange(config.startFreq, 0, 100)) {
      push('config.startFreq 应在 0–100');
    }
    if (config.startPhase !== undefined && !finiteInRange(config.startPhase, 0, 100)) {
      push('config.startPhase 应在 0–100');
    }
  } else if (interaction.game === 'wires') {
    if (!Array.isArray(config.targets) || config.targets.length < 1 || config.targets.length > 6) {
      push('config.targets 应为 1–6 项数组');
    } else {
      config.targets.forEach((value, index) => {
        if (!finiteInRange(value, 0, 100)) push(`config.targets[${index}] 应在 0–100`);
      });
      if (config.starts !== undefined) {
        if (!Array.isArray(config.starts) || config.starts.length !== config.targets.length) {
          push('config.starts 长度应与 targets 一致');
        } else {
          config.starts.forEach((value, index) => {
            if (!finiteInRange(value, 0, 100)) push(`config.starts[${index}] 应在 0–100`);
          });
        }
      }
    }
    if (!(Number.isFinite(config.tolerance) && config.tolerance > 0 && config.tolerance <= 25)) {
      push('config.tolerance 应在 (0, 25]');
    }
    if (!(Number.isFinite(config.windowSec) && config.windowSec >= 3)) {
      push('config.windowSec 应不小于 3');
    }
  } else if (interaction.game === 'aim') {
    if (!(Number.isFinite(config.tolerance) && config.tolerance > 0 && config.tolerance <= 140)) {
      push('config.tolerance 应在 (0, 140]');
    }
    if (!(Number.isFinite(config.orbitRadius) && config.orbitRadius >= 0 && config.orbitRadius <= 120)) {
      push('config.orbitRadius 应在 0–120');
    }
    if (!(Number.isFinite(config.chargeSec) && config.chargeSec > 0)) push('config.chargeSec 应大于 0');
    if (!finiteInRange(config.minCharge, 0, 1)) push('config.minCharge 应在 0–1');
    if (!(Number.isFinite(config.windowSec) && config.windowSec >= 4)) push('config.windowSec 应不小于 4');
  } else if (interaction.game === 'locate') {
    if (!Array.isArray(config.stars) || config.stars.length < 2 || config.stars.length > 8) {
      push('config.stars 应为 2–8 项数组');
    } else {
      const ids = new Set();
      config.stars.forEach((star, index) => {
        if (!star || typeof star !== 'object') {
          push(`config.stars[${index}] 不是对象`);
          return;
        }
        if (!validText(star.id)) push(`config.stars[${index}] 缺少 id`);
        else if (ids.has(star.id)) push(`config.stars id 重复：${star.id}`);
        else ids.add(star.id);
        if (!validText(star.label)) push(`config.stars[${index}] 缺少 label`);
        if (!validText(star.coord)) push(`config.stars[${index}] 缺少 coord`);
        if (!finiteInRange(star.x, 0, 100)) push(`config.stars[${index}].x 应在 0–100`);
        if (!finiteInRange(star.y, 0, 100)) push(`config.stars[${index}].y 应在 0–100`);
      });
      if (!ids.has(config.targetId)) push(`config.targetId 不在 stars 中：${config.targetId}`);
    }
    if (!validText(config.targetCoord)) push('config.targetCoord 为空');
    if (!(Number.isFinite(config.tolerance) && config.tolerance > 0)) push('config.tolerance 应大于 0');
    if (!(Number.isFinite(config.windowSec) && config.windowSec >= 4)) push('config.windowSec 应不小于 4');
    if (config.drift !== undefined && !(Number.isFinite(config.drift) && config.drift >= 0)) {
      push('config.drift 应不小于 0');
    }
  } else if (interaction.game === 'steer') {
    if (config.variant !== 'escape' && config.variant !== 'deadline') {
      push('config.variant 应为 escape 或 deadline');
    }
    if (!(Number.isFinite(config.speed) && config.speed > 0)) push('config.speed 应大于 0');
    if (!(Number.isFinite(config.goal) && config.goal >= 10)) push('config.goal 应不小于 10');
    if (!Array.isArray(config.gates) || config.gates.length < 1) {
      push('config.gates 至少需要 1 个缺口');
    } else {
      config.gates.forEach((gate, index) => {
        if (!gate || typeof gate !== 'object') {
          push(`config.gates[${index}] 不是对象`);
          return;
        }
        if (!(Number.isFinite(gate.at) && gate.at > 0 && gate.at < num(config.goal, 100))) {
          push(`config.gates[${index}].at 应在 (0, goal)`);
        }
        if (!finiteInRange(gate.gapY, 0, 100)) push(`config.gates[${index}].gapY 应在 0–100`);
        if (!(Number.isFinite(gate.gapHalf) && gate.gapHalf >= 4 && gate.gapHalf <= 46)) {
          push(`config.gates[${index}].gapHalf 应在 4–46`);
        }
        if (gate.wobble !== undefined && !(Number.isFinite(gate.wobble) && gate.wobble >= 0)) {
          push(`config.gates[${index}].wobble 应不小于 0`);
        }
      });
    }
    if (config.variant === 'escape') {
      if (!(Number.isFinite(config.lead) && config.lead > 0)) push('escape 变体需要 config.lead > 0');
      if (!(Number.isFinite(config.leak) && config.leak >= 0)) push('escape 变体需要 config.leak >= 0');
      if (!(Number.isFinite(config.hitPenalty) && config.hitPenalty > 0)) {
        push('escape 变体需要 config.hitPenalty > 0');
      }
    }
  } else if (interaction.game === 'ledger') {
    if (!Array.isArray(config.items) || config.items.length < 2 || config.items.length > 8) {
      push('config.items 应为 2–8 项数组');
    } else {
      const ids = new Set();
      config.items.forEach((item, index) => {
        if (!item || typeof item !== 'object') {
          push(`config.items[${index}] 不是对象`);
          return;
        }
        if (!validText(item.id)) push(`config.items[${index}] 缺少 id`);
        else if (ids.has(item.id)) push(`config.items id 重复：${item.id}`);
        else ids.add(item.id);
        if (!validText(item.label)) push(`config.items[${index}] 缺少 label`);
        if (typeof item.borrowed !== 'boolean') push(`config.items[${index}].borrowed 应为布尔值`);
        if (item.mass !== undefined && !(Number.isFinite(item.mass) && item.mass >= 0)) {
          push(`config.items[${index}].mass 应不小于 0`);
        }
      });
      if (!config.items.some((item) => item && item.borrowed === true)) {
        push('config.items 至少需要一个 borrowed=true 的条目');
      }
    }
    if (!validText(config.returnLabel)) push('config.returnLabel 为空');
    if (!validText(config.keepLabel)) push('config.keepLabel 为空');
    if (!validText(config.submitLabel)) push('config.submitLabel 为空');
  }

  return errors;
}
