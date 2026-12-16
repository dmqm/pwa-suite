/**
 * 实时手操阶段的纯逻辑：确定性扰动、固定步进、保持计时与精度评分。
 * 不依赖 DOM、three 或真实时钟，可直接在 Node 中断言。
 */

import type { PilotStage } from './types.ts';

export type PilotInputs = Record<string, number>;

export interface PilotAxisSnapshot {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  target: number;
  tolerance: number;
  value: number;
  error: number;
  inside: boolean;
  /** 0~1，越靠近目标越高 */
  accuracy: number;
  /** 相对目标的归一化偏差，-1..1，0 表示已对准 */
  offset: number;
  decimals: number;
}

export interface PilotSnapshot {
  /** 当前会话是否仍在进行 */
  active: boolean;
  /** 自激活以来的手操时间（秒） */
  elapsed: number;
  /** 已累计保持时间（秒） */
  hold: number;
  /** 通过所需的保持时间（秒） */
  holdSec: number;
  /** 0~1 保持进度 */
  progress: number;
  /** 0~1 时间加权平均精度，即阶段得分系数 */
  factor: number;
  finished: boolean;
  axes: PilotAxisSnapshot[];
}

interface AxisState {
  axis: PilotStage['axes'][number];
  value: number;
  driftScale: number;
  gustScale: number;
  phase: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** mulberry32：轻量确定性 PRNG，同一种子产生同一序列 */
function mulberry32(seed: number): () => number {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 1) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PilotSession {
  private readonly stage: PilotStage;
  private readonly states: AxisState[];
  private elapsed = 0;
  private hold = 0;
  private accuracySum = 0;
  private accuracyTime = 0;
  private finished = false;

  constructor(stage: PilotStage, seed = 1) {
    this.stage = stage;
    const random = mulberry32(seed);
    const variance = clamp(stage.variance ?? 0.15, 0, 0.8);
    this.states = stage.axes.map((axis) => {
      const scale = 1 + (random() * 2 - 1) * variance;
      const phase = random() * Math.PI * 2;
      const initial = clamp(
        axis.target + (axis.initialOffset ?? 0),
        axis.min,
        axis.max
      );
      return {
        axis,
        value: initial,
        driftScale: scale,
        gustScale: scale,
        phase
      };
    });
  }

  get isFinished(): boolean {
    return this.finished;
  }

  snapshot(): PilotSnapshot {
    const axes = this.states.map((state) => this.axisSnapshot(state));
    const holdSec = Math.max(0.0001, this.stage.holdSec);
    return {
      active: !this.finished,
      elapsed: this.elapsed,
      hold: this.hold,
      holdSec: this.stage.holdSec,
      progress: clamp01(this.hold / holdSec),
      factor: this.accuracyTime > 0 ? clamp01(this.accuracySum / this.accuracyTime) : 0,
      finished: this.finished,
      axes
    };
  }

  /**
   * 推进一个固定步长。inputs 为各轴输入（-1~1，缺省为 0）。
   * 返回推进后的快照；达到保持时长后 finished 置为 true。
   */
  step(dt: number, inputs: PilotInputs = {}): PilotSnapshot {
    if (this.finished || !(dt > 0)) return this.snapshot();

    // 扰动使用本步开始时的 elapsed，保证固定步长下完全确定
    const time = this.elapsed;
    let allInside = true;
    let accuracySum = 0;

    for (const state of this.states) {
      const axis = state.axis;
      const input = clamp(Number(inputs[axis.id] ?? 0), -1, 1);
      const drift = (axis.drift ?? 0) * state.driftScale;
      const gust =
        (axis.gust ?? 0) *
        state.gustScale *
        Math.sin(2 * Math.PI * (axis.gustHz ?? 0.35) * time + state.phase);
      state.value = clamp(
        state.value + (input * axis.speed + drift + gust) * dt,
        axis.min,
        axis.max
      );

      const snapped = this.axisSnapshot(state);
      if (!snapped.inside) allInside = false;
      accuracySum += snapped.accuracy;
    }

    if (allInside) {
      this.hold = Math.min(this.stage.holdSec, this.hold + dt);
    }
    this.accuracySum += (accuracySum / Math.max(1, this.states.length)) * dt;
    this.accuracyTime += dt;
    this.elapsed += dt;

    if (this.hold >= this.stage.holdSec - 1e-9) {
      this.finished = true;
    }
    return this.snapshot();
  }

  private axisSnapshot(state: AxisState): PilotAxisSnapshot {
    const axis = state.axis;
    const error = state.value - axis.target;
    const tolerance = Math.max(0, axis.tolerance);
    const inside = Math.abs(error) <= tolerance + 1e-9;
    const accuracy =
      tolerance > 0
        ? clamp01(1 - Math.abs(error) / tolerance)
        : Math.abs(error) <= 1e-9
          ? 1
          : 0;
    const span = error >= 0 ? axis.max - axis.target : axis.target - axis.min;
    const offset = span > 0 ? clamp(error / span, -1, 1) : 0;
    return {
      id: axis.id,
      label: axis.label,
      unit: axis.unit,
      min: axis.min,
      max: axis.max,
      target: axis.target,
      tolerance,
      value: state.value,
      error,
      inside,
      accuracy,
      offset,
      decimals: axis.decimals ?? 1
    };
  }
}

export function createPilotSession(stage: PilotStage, seed = 1): PilotSession {
  return new PilotSession(stage, seed);
}
