/**
 * 任务阶段状态机与判定。纯逻辑，不 import three，可在 Node 中直接断言。
 *
 * 状态：pending → active → resolved | failed
 * - 只有「任务时钟到达 enterAt 且没有激活阶段」时才激活下一阶段；
 *   前一阶段未完成时，后续阶段到点只做环境提示，不越过判定。
 * - 指令卡：正确项满权重；次优项按 partial 比例计分；错误项立即失败。
 * - 参数卡：每个参数项按 |value - target| / tolerance 线性给分，
 *   全部项都落在窗口内才通过，任一超窗即失败。
 * - 超时（windowSec）判失败。
 */

import type {
  Mission,
  MissionId,
  ParamStage,
  PilotStage,
  Stage,
  StageAction,
  StageOption
} from './types.ts';
import { sampleProfile } from '../flight/profile.ts';
import {
  createPilotSession,
  type PilotInputs,
  type PilotSession,
  type PilotSnapshot
} from './pilot.ts';

export type StageStatus = 'pending' | 'active' | 'resolved' | 'failed';

export interface StageOutcome {
  stageId: string;
  title: string;
  kind: Stage['kind'];
  status: 'resolved' | 'failed';
  /** 0~1，得分系数 */
  factor: number;
  weight: number;
  score: number;
  note: string;
  /** 可读明细：实际值 / 目标区间 / 选项后果 */
  detail: string;
  optionId?: string;
  /** 参数阶段的提交值（供终局偏差计算与结算页展示） */
  values?: Record<string, number>;
  /** 解决时剩余的可提交窗口秒数（用于「果断决策」勋章） */
  windowRemaining?: number;
}

export interface MissionSummary {
  missionId: MissionId;
  missionName: string;
  score: number;
  stars: number;
  results: StageOutcome[];
  /** 结束时的推进剂剩余百分比 */
  fuelLeft: number;
  /** 结束时的任务时钟（秒） */
  clock: number;
  /** 次优（干预）操作次数，用于暴风雪号「干预过多扣分」展示 */
  interventions: number;
  /** 从失败阶段继续的练习跑：不写入最佳分数、星级、勋章与解锁 */
  practice: boolean;
}

export type RunnerEvent =
  | { type: 'stage-active'; stage: Stage }
  | { type: 'stage-resolved'; stage: Stage; outcome: StageOutcome; actions: StageAction[] }
  | { type: 'stage-failed'; stage: Stage; outcome: StageOutcome; reason: string; actions: StageAction[] }
  | { type: 'callout'; text: string; kind: 'callout' | 'good' | 'bad' }
  | { type: 'mission-complete'; summary: MissionSummary };

export type RunnerStatus = 'running' | 'paused' | 'failed' | 'complete';

export interface RunnerOptions {
  /** 从指定阶段开始（失败后练习用），该阶段之前的阶段视为已完成 */
  startStageId?: string;
  practice?: boolean;
  /** 手操扰动种子；不传则每轮随机，传入相同值可复现 */
  pilotSeed?: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function seedForStage(base: number, stageId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < stageId.length; i += 1) {
    hash ^= stageId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.trunc(base) ^ hash) >>> 0;
}

/** 参数项的通过系数；超窗返回 -1（便于外层判失败） */
export function fieldFactor(value: number, target: number, tolerance: number): number {
  const error = Math.abs(value - target);
  if (!Number.isFinite(error)) return -1;
  if (error > tolerance) return -1;
  // 容差为 0 时只有精确命中才算通过
  if (tolerance === 0) return error === 0 ? 1 : -1;
  return clamp01(1 - error / tolerance);
}

export function starsFor(score: number, thresholds: [number, number]): number {
  if (score >= thresholds[1]) return 3;
  if (score >= thresholds[0]) return 2;
  return 1;
}

export class MissionRunner {
  readonly mission: Mission;
  readonly practice: boolean;

  clock: number;
  status: RunnerStatus = 'running';

  private readonly states = new Map<string, StageStatus>();
  private readonly activatedAt = new Map<string, number>();
  private readonly blocked = new Set<string>();
  private results: StageOutcome[] = [];
  private activeId: string | null = null;
  private cursor = 0;
  private calloutCursor = 0;
  private interventions = 0;
  private queue: RunnerEvent[] = [];
  /** 演示段：所有阶段已完成，但任务时钟还没走到 epilogue.until */
  private awaitingDebrief = false;
  private readonly pilotSeed: number;
  private pilot: PilotSession | null = null;
  private pilotInputs: PilotInputs = {};

  constructor(mission: Mission, options: RunnerOptions = {}) {
    this.mission = mission;
    this.pilotSeed =
      options.pilotSeed !== undefined && Number.isFinite(options.pilotSeed)
        ? Math.trunc(options.pilotSeed)
        : Math.floor(Math.random() * 0x7fffffff);
    for (const stage of mission.stages) this.states.set(stage.id, 'pending');

    const startIndex = options.startStageId
      ? mission.stages.findIndex((stage) => stage.id === options.startStageId)
      : -1;
    const startStage = startIndex >= 0 ? mission.stages[startIndex] : null;
    this.practice = Boolean(options.practice && startStage);

    if (startStage) {
      for (let i = 0; i < startIndex; i += 1) {
        this.states.set(mission.stages[i].id, 'resolved');
      }
      this.cursor = startIndex + 1;
      this.clock = startStage.enterAt;
      const firstCallout = mission.callouts.findIndex((callout) => callout.t >= this.clock);
      this.calloutCursor = firstCallout >= 0 ? firstCallout : mission.callouts.length;
      this.activate(startStage);
    } else {
      this.clock = mission.startTime;
    }
  }

  get activeStage(): Stage | null {
    if (!this.activeId) return null;
    return this.mission.stages.find((s) => s.id === this.activeId) ?? null;
  }

  get stageStates(): Map<string, StageStatus> {
    return this.states;
  }

  /** 所有阶段均已完成判定、正在等待收尾演示结束（只读，用于机位门控） */
  get awaitingEpilogue(): boolean {
    return this.awaitingDebrief;
  }

  get stageOutcomes(): StageOutcome[] {
    return this.results;
  }

  get interventionCount(): number {
    return this.interventions;
  }

  /** 当前手操阶段的实时快照；当前不是手操阶段时返回 null */
  pilotSnapshot(): PilotSnapshot | null {
    return this.pilot ? this.pilot.snapshot() : null;
  }

  /** 设置当前手操阶段的连续输入（各轴 -1~1，缺省视为 0） */
  setPilotInput(inputs: PilotInputs): void {
    if (!this.pilot) return;
    this.pilotInputs = { ...inputs };
  }

  /** 下一个尚未解决的阶段（用于 HUD 下一节点倒计时） */
  nextPendingStage(): Stage | null {
    return this.mission.stages.find((stage) => this.states.get(stage.id) === 'pending') ?? null;
  }

  /** 当前激活阶段剩余可提交秒数（无窗口限制返回 null） */
  remainingWindow(): number | null {
    const stage = this.activeStage;
    if (!stage) return null;
    const limit = stage.windowSec;
    if (limit === undefined) return null;
    const startedAt = this.activatedAt.get(stage.id) ?? this.clock;
    return Math.max(0, limit - (this.clock - startedAt));
  }

  pause(): void {
    if (this.status === 'running') this.status = 'paused';
  }

  resume(): void {
    if (this.status === 'paused') this.status = 'running';
  }

  /** 取走事件（宿主每帧调用一次） */
  drain(): RunnerEvent[] {
    const events = this.queue;
    this.queue = [];
    return events;
  }

  /** 推进任务时钟。dt 为秒（暂停/失败/结束时直接返回已有事件）。 */
  tick(dt: number): RunnerEvent[] {
    if (this.status !== 'running' || !(dt > 0)) return this.drain();

    this.clock += dt;

    // 0) 手操阶段：按固定步推进；达标立即结算，未达标继续走超时判定
    const activeStage = this.activeStage;
    if (activeStage && activeStage.kind === 'pilot' && this.pilot) {
      const snapshot = this.pilot.step(dt, this.pilotInputs);
      if (snapshot.finished) {
        this.resolveStage(
          activeStage,
          snapshot.factor,
          undefined,
          this.pilotDetail(activeStage, snapshot)
        );
        return this.drain();
      }
    }

    // 1) 激活阶段超时判定
    const active = this.activeStage;
    if (active) {
      const limit = active.windowSec;
      if (limit !== undefined) {
        const startedAt = this.activatedAt.get(active.id) ?? this.clock;
        if (this.clock - startedAt >= limit) {
          this.failStage(active, this.timeoutReason(active), this.timeoutDetail(active));
          return this.drain();
        }
      }
    }

    // 2) 激活下一阶段（同一时刻只允许一个激活阶段）
    if (!this.activeId) {
      while (this.cursor < this.mission.stages.length) {
        const next = this.mission.stages[this.cursor];
        if (this.clock < next.enterAt) break;
        this.cursor += 1;
        this.activate(next);
        break;
      }
    }

    // 3) 前一阶段未完成时，后续阶段到点只发环境提示
    for (let i = this.cursor; i < this.mission.stages.length; i += 1) {
      const stage = this.mission.stages[i];
      if (this.clock < stage.enterAt) break;
      if (stage.id === this.activeId || this.states.get(stage.id) !== 'pending') continue;
      if (this.blocked.has(stage.id)) continue;
      this.blocked.add(stage.id);
      this.emit({
        type: 'callout',
        text: `⚠ ${stage.title}：需先完成前一阶段，剧情未越过判定`,
        kind: 'bad'
      });
    }

    // 4) 环境通话时间线
    while (
      this.calloutCursor < this.mission.callouts.length &&
      this.clock >= this.mission.callouts[this.calloutCursor].t
    ) {
      this.emit({
        type: 'callout',
        text: this.mission.callouts[this.calloutCursor].text,
        kind: 'callout'
      });
      this.calloutCursor += 1;
    }

    // 5) 演示收尾：阶段全部完成时若配置了 epilogue，等时钟走到 until 再结算
    if (this.awaitingDebrief) {
      if (this.clock >= (this.mission.epilogue?.until ?? this.clock)) this.complete();
      return this.drain();
    }

    // 6) 任务窗口收尾
    if (this.status === 'running' && this.clock >= this.mission.endTime) {
      const pending = this.mission.stages.find((s) => this.states.get(s.id) === 'pending');
      if (pending) {
        const stage = this.activeStage ?? pending;
        this.failStage(stage, '任务窗口结束前未完成全部阶段', '任务时钟已到结束点');
      } else if (this.activeId) {
        const stage = this.activeStage;
        if (stage) this.failStage(stage, '任务窗口结束前未完成判定', '任务时钟已到结束点');
      }
    }

    return this.drain();
  }

  /** 指令卡选择 */
  choose(optionId: string): RunnerEvent[] {
    const stage = this.activeStage;
    if (!stage || stage.kind !== 'command' || !this.acceptingInput()) return this.drain();

    const option = stage.options.find((o) => o.id === optionId);
    if (!option) return this.drain();

    if (option.correct) {
      this.resolveStage(stage, 1, option, '操作正确');
    } else if (typeof option.partial === 'number') {
      this.interventions += 1;
      this.resolveStage(
        stage,
        clamp01(option.partial),
        option,
        option.consequence ?? '自动程序更优，本次阶段得分按干预扣减'
      );
    } else {
      this.failStage(
        stage,
        option.consequence ?? '操作错误',
        this.describeOption(option)
      );
    }

    return this.drain();
  }

  /** 参数卡提交 */
  submit(values: Record<string, number>): RunnerEvent[] {
    const stage = this.activeStage;
    if (!stage || stage.kind !== 'param' || !this.acceptingInput()) return this.drain();

    const factors: number[] = [];
    const parts: string[] = [];
    let failReason = '';

    for (const field of stage.fields) {
      const value = values[field.id];
      const factor = fieldFactor(value, field.target, field.tolerance);
      parts.push(
        `${field.label} ${Number.isFinite(value) ? value.toFixed(2) : '—'}${field.unit}` +
          `（目标 ${field.target}±${field.tolerance}${field.unit}）`
      );
      if (factor < 0) {
        failReason = `${field.label} 超出容差窗口`;
        break;
      }
      factors.push(factor);
    }

    if (failReason) {
      this.failStage(stage, failReason, parts.join('；'));
      return this.drain();
    }

    const factor = factors.reduce((sum, f) => sum + f, 0) / Math.max(1, factors.length);
    this.resolveStage(stage, factor, undefined, parts.join('；'), values);
    return this.drain();
  }

  summary(): MissionSummary {
    const totalWeight = this.practice
      ? this.results.reduce((sum, result) => sum + result.weight, 0) || 1
      : this.mission.stages.reduce((sum, s) => sum + s.weight, 0) || 1;
    const raw = this.results.reduce((sum, r) => sum + r.score, 0);
    const score = Math.round((raw / totalWeight) * 100);
    return {
      missionId: this.mission.id,
      missionName: this.mission.name,
      score,
      stars: starsFor(score, this.mission.starThresholds),
      results: [...this.results],
      fuelLeft: 0,
      clock: this.clock,
      interventions: this.interventions,
      practice: this.practice
    };
  }

  /** 宿主在结算前补充燃料等剖面数据 */
  finalizeSummary(fuelLeft: number): MissionSummary {
    const base = this.summary();
    base.fuelLeft = round2(fuelLeft);
    return base;
  }

  // ---------- 内部 ----------

  private acceptingInput(): boolean {
    // 暂停期间只接受「恢复」，指令选择与参数提交一律拒绝（规格：暂停冻结判定入口）
    return this.status === 'running';
  }

  private emit(event: RunnerEvent): void {
    this.queue.push(event);
  }

  private activate(stage: Stage): void {
    this.states.set(stage.id, 'active');
    this.activeId = stage.id;
    this.activatedAt.set(stage.id, Math.max(this.clock, stage.enterAt));
    this.pilot = null;
    this.pilotInputs = {};
    if (stage.kind === 'pilot') {
      this.pilot = createPilotSession(stage, seedForStage(this.pilotSeed, stage.id));
    }
    this.emit({ type: 'stage-active', stage });
  }

  private resolveStage(
    stage: Stage,
    factor: number,
    option: StageOption | undefined,
    detail: string,
    values?: Record<string, number>
  ): void {
    // 终局判定（触地 / 剩余推进剂 / 着陆点偏差）；不满足直接判失败
    const terminal = this.applyTerminal(stage, detail);
    if (terminal && !terminal.ok) {
      this.failStage(stage, terminal.reason, terminal.detail);
      return;
    }
    const finalFactor = terminal ? terminal.factor : factor;
    const finalDetail = terminal ? terminal.detail : detail;
    const windowRemaining =
      stage.windowSec !== undefined
        ? round2(
            Math.max(
              0,
              stage.windowSec -
                (this.clock - (this.activatedAt.get(stage.id) ?? this.clock))
            )
          )
        : undefined;

    const outcome: StageOutcome = {
      stageId: stage.id,
      title: stage.title,
      kind: stage.kind,
      status: 'resolved',
      factor: round2(finalFactor),
      weight: stage.weight,
      score: round2(stage.weight * finalFactor),
      note: stage.note,
      detail: finalDetail,
      optionId: option?.id,
      values,
      windowRemaining
    };
    this.results.push(outcome);
    this.states.set(stage.id, 'resolved');
    this.activeId = null;
    this.pilot = null;
    this.pilotInputs = {};

    const actions: StageAction[] = [
      ...new Set<StageAction>([...(stage.actions ?? []), ...(option?.actions ?? [])])
    ];
    this.emit({ type: 'stage-resolved', stage, outcome, actions });

    this.checkComplete();
  }

  /**
   * 终局判定：在 terminal.stageId 结算时检查触地高度，把剩余推进剂与着陆点偏差
   * 折算进该阶段系数。未配置终局判定的关卡返回 null（保持原逻辑）。
   */
  private applyTerminal(
    stage: Stage,
    detail: string
  ):
    | { ok: true; factor: number; detail: string }
    | { ok: false; reason: string; detail: string }
    | null {
    const terminal = this.mission.terminal;
    if (!terminal || terminal.stageId !== stage.id) return null;

    const telemetry = sampleProfile(this.mission.profile, this.clock);
    const altitude = Math.max(0, telemetry.altitude);
    if (altitude > terminal.touchdownAltitude) {
      const verb = terminal.verb ?? '关闭发动机';
      const hardLanding = terminal.hardLanding ?? true;
      return {
        ok: false,
        reason: `在 ${altitude.toFixed(1)} m 高度${verb}，未接地${hardLanding ? '（硬着陆）' : ''}`,
        detail: `实际高度 ${altitude.toFixed(1)} m；接地需 ≤ ${terminal.touchdownAltitude} m`
      };
    }

    const fuelScore = clamp01(telemetry.fuel / Math.max(0.001, terminal.fuelNominal));
    let terminalFactor = terminal.fuelWeight * fuelScore;
    const parts = [`接地高度 ${altitude.toFixed(1)} m`, `剩余推进剂 ${telemetry.fuel.toFixed(0)}%`];

    const deviation = terminal.deviation;
    if (deviation) {
      const priorStage = this.mission.stages.find((s) => s.id === deviation.stageId);
      const field =
        priorStage && priorStage.kind === 'param'
          ? priorStage.fields.find((f) => f.id === deviation.fieldId)
          : undefined;
      const prior = this.results.find((r) => r.stageId === deviation.stageId);
      const value = prior?.values?.[deviation.fieldId];
      const error = field && value !== undefined ? Math.abs(value - field.target) : 0;
      const tolerance = Math.max(0.001, field?.tolerance ?? 1);
      const deviationScore = clamp01(1 - error / tolerance);
      terminalFactor += deviation.weight * deviationScore;
      parts.push(`着陆点偏差约 ${(error * deviation.metersPerUnit).toFixed(1)} m`);
    }

    return {
      ok: true,
      factor: clamp01(terminalFactor),
      detail: `${detail}；${parts.join('；')}`
    };
  }

  private failStage(stage: Stage, reason: string, detail: string): void {
    const outcome: StageOutcome = {
      stageId: stage.id,
      title: stage.title,
      kind: stage.kind,
      status: 'failed',
      factor: 0,
      weight: stage.weight,
      score: 0,
      note: stage.note,
      detail
    };
    this.results.push(outcome);
    this.states.set(stage.id, 'failed');
    this.activeId = null;
    this.pilot = null;
    this.pilotInputs = {};
    this.status = 'failed';
    this.emit({
      type: 'stage-failed',
      stage,
      outcome,
      reason,
      actions: stage.actions ?? []
    });
  }

  private checkComplete(): void {
    const allResolved = this.mission.stages.every((s) => this.states.get(s.id) === 'resolved');
    if (!allResolved) return;
    // 配置了收尾演示：先让场景把捕获/着陆演完，再结算
    const until = this.mission.epilogue?.until;
    if (until !== undefined && this.clock < until) {
      this.awaitingDebrief = true;
      return;
    }
    this.complete();
  }

  private complete(): void {
    if (this.status === 'complete') return;
    this.awaitingDebrief = false;
    this.status = 'complete';
    this.emit({ type: 'mission-complete', summary: this.summary() });
  }

  private timeoutReason(stage: Stage): string {
    if (stage.kind === 'param') {
      return `参数窗口已耗尽（${stage.windowSec} 秒），未完成判定`;
    }
    if (stage.kind === 'pilot') {
      return `手操窗口已耗尽（${stage.windowSec} 秒），未达成保持要求`;
    }
    return '指令窗口已耗尽，未做处置';
  }

  /** 超时明细：必须带上目标区间（参数卡）或「未处置」（指令卡） */
  private timeoutDetail(stage: Stage): string {
    if (stage.kind === 'param') {
      const fields = stage.fields
        .map(
          (field) =>
            `${field.label} 目标 ${field.target}±${field.tolerance}${field.unit}（未提交，滑块停在窗口外或未调整）`
        )
        .join('；');
      return `窗口耗尽：${fields}`;
    }
    if (stage.kind === 'pilot') {
      const snapshot = this.pilot?.snapshot();
      if (snapshot) {
        const axes = snapshot.axes
          .map(
            (axis) =>
              `${axis.label} ${axis.value.toFixed(axis.decimals)}${axis.unit}` +
              `（目标 ${axis.target}±${axis.tolerance}${axis.unit}，偏差 ${axis.error >= 0 ? '+' : ''}${axis.error.toFixed(axis.decimals)}${axis.unit}）`
          )
          .join('；');
        return `窗口耗尽：${axes}；保持 ${snapshot.hold.toFixed(1)}/${snapshot.holdSec}s，平均精度 ${(snapshot.factor * 100).toFixed(0)}%`;
      }
      const axes = stage.axes
        .map(
          (axis) =>
            `${axis.label} 目标 ${axis.target}±${axis.tolerance}${axis.unit}`
        )
        .join('；');
      return `窗口耗尽：${axes}`;
    }
    return '窗口耗尽前未做处置';
  }

  private pilotDetail(stage: PilotStage, snapshot: PilotSnapshot): string {
    const axes = snapshot.axes
      .map(
        (axis) =>
          `${axis.label} ${axis.error >= 0 ? '+' : ''}${axis.error.toFixed(axis.decimals)}${axis.unit}` +
          `（目标 ${axis.target}±${axis.tolerance}${axis.unit}）`
      )
      .join('；');
    return `保持 ${snapshot.hold.toFixed(1)}/${snapshot.holdSec}s 达标（${stage.title}）；${axes}；平均精度 ${(
      snapshot.factor * 100
    ).toFixed(0)}%`;
  }

  private describeOption(option: StageOption): string {
    return option.consequence ? `${option.label}：${option.consequence}` : option.label;
  }
}

/** 供 UI/场景读取参数阶段字段的便捷函数 */
export function paramStage(stage: Stage): ParamStage | null {
  return stage.kind === 'param' ? stage : null;
}
