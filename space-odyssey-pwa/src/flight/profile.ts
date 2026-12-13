/**
 * 飞行剖面求值：任务时钟 → 高度/速度/推进剂/姿态/航程。
 *
 * 采用「单调三次 Hermite 插值（Fritsch–Carlson）」而非物理积分：
 * - 同一时间点求值完全确定，可暂停、可复现，不受渲染帧率漂移影响；
 * - 分段单调、不会过冲，关键帧之间没有跳变。
 * 参数阶段的结果不回写全局轨迹，只影响后续偏移与结局（由宿主与场景层处理）。
 */

import type { FlightProfile, Keyframe } from '../missions/types.ts';

export interface Telemetry {
  t: number;
  /** 米 */
  altitude: number;
  /** 米/秒（地速） */
  velocity: number;
  /** 剩余推进剂百分比 0~100 */
  fuel: number;
  /** 俯仰角（度，0 = 竖直向上，正值 = 顺航迹倾斜） */
  pitch: number;
  /** 顺航迹距离（米，用于场景横向位移） */
  downrange: number;
}

type Channel = 'altitude' | 'velocity' | 'fuel' | 'pitch' | 'downrange';

const CHANNELS: Channel[] = ['altitude', 'velocity', 'fuel', 'pitch', 'downrange'];

interface Prepared {
  xs: number[];
  ys: Record<Channel, number[]>;
  ms: Record<Channel, number[]>;
}

const preparedCache = new WeakMap<FlightProfile, Prepared>();

function frameValue(frame: Keyframe, channel: Channel): number {
  return frame[channel];
}

/** Fritsch–Carlson 单调三次插值的斜率 */
function monotoneSlopes(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const m = new Array<number>(n).fill(0);
  if (n < 2) return m;

  const delta = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i += 1) {
    const dx = xs[i + 1] - xs[i];
    delta[i] = dx === 0 ? 0 : (ys[i + 1] - ys[i]) / dx;
  }

  m[0] = delta[0];
  m[n - 1] = delta[n - 2];

  for (let i = 1; i < n - 1; i += 1) {
    const d0 = delta[i - 1];
    const d1 = delta[i];
    if (d0 * d1 <= 0) {
      m[i] = 0;
      continue;
    }
    const h0 = xs[i] - xs[i - 1];
    const h1 = xs[i + 1] - xs[i];
    // 加权调和平均，保证分段单调
    const w1 = 2 * h1 + h0;
    const w2 = h1 + 2 * h0;
    m[i] = (w1 + w2) / (w1 / d0 + w2 / d1);
  }

  // Fritsch–Carlson 限幅，避免过冲
  for (let i = 0; i < n - 1; i += 1) {
    if (delta[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / delta[i];
    const b = m[i + 1] / delta[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      m[i] = tau * a * delta[i];
      m[i + 1] = tau * b * delta[i];
    }
  }

  return m;
}

function prepare(profile: FlightProfile): Prepared {
  const cached = preparedCache.get(profile);
  if (cached) return cached;

  const frames = [...profile.frames].sort((a, b) => a.t - b.t);
  const xs = frames.map((f) => f.t);
  const ys = {} as Record<Channel, number[]>;
  const ms = {} as Record<Channel, number[]>;

  for (const channel of CHANNELS) {
    const values = frames.map((f) => frameValue(f, channel));
    ys[channel] = values;
    ms[channel] = monotoneSlopes(xs, values);
  }

  const prepared: Prepared = { xs, ys, ms };
  preparedCache.set(profile, prepared);
  return prepared;
}

function evalChannel(prepared: Prepared, channel: Channel, t: number): number {
  const { xs, ys, ms } = prepared;
  const values = ys[channel];
  const slopes = ms[channel];
  const n = xs.length;

  if (t <= xs[0]) return values[0];
  if (t >= xs[n - 1]) return values[n - 1];

  // 二分查找区间
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= t) lo = mid;
    else hi = mid;
  }

  const h = xs[hi] - xs[lo];
  if (h === 0) return values[hi];
  const u = (t - xs[lo]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;

  return h00 * values[lo] + h10 * h * slopes[lo] + h01 * values[hi] + h11 * h * slopes[hi];
}

/** 任务时钟 → 遥测。越界取端点值。 */
export function sampleProfile(profile: FlightProfile, t: number): Telemetry {
  const prepared = prepare(profile);
  return {
    t,
    altitude: evalChannel(prepared, 'altitude', t),
    velocity: evalChannel(prepared, 'velocity', t),
    fuel: evalChannel(prepared, 'fuel', t),
    pitch: evalChannel(prepared, 'pitch', t),
    downrange: evalChannel(prepared, 'downrange', t)
  };
}

/** 剖面内的最高高度（米），用于画质/相机取景 */
export function peakAltitude(profile: FlightProfile): number {
  return Math.max(...profile.frames.map((f) => f.altitude));
}

/** 米 → 显示单位（km / ft） */
export function convertAltitude(meters: number, unit: 'km' | 'ft'): number {
  return unit === 'km' ? meters / 1000 : meters / 0.3048;
}

/** 米每秒 → 显示单位（km/h / ft/s） */
export function convertVelocity(metersPerSecond: number, unit: 'km/h' | 'ft/s'): number {
  return unit === 'km/h' ? metersPerSecond * 3.6 : metersPerSecond / 0.3048;
}

export function altitudeUnitLabel(unit: 'km' | 'ft'): string {
  return unit;
}

export function velocityUnitLabel(unit: 'km/h' | 'ft/s'): string {
  return unit;
}

/** 数值格式化：大数不加千分位，保留合适的有效位 */
export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1000) return value.toFixed(0);
  if (abs >= 100) return value.toFixed(Math.min(digits, 1));
  if (abs >= 10) return value.toFixed(Math.min(Math.max(digits, 1), 2));
  return value.toFixed(Math.min(Math.max(digits, 1), 2));
}
