/**
 * 遥测 HUD：T± 任务时钟、高度/速度/推进剂、阶段清单高亮、字幕通话记录、控制按钮。
 * 纯 DOM，每帧只更新数值文本；阶段清单只在状态变化时刷新。
 */

import type { Mission } from '../missions/types.ts';
import type { StageStatus } from '../missions/runner.ts';
import { convertAltitude, convertVelocity, formatNumber } from '../flight/profile.ts';
import type { QualityLevel } from '../engine/quality.ts';

export type HudLogKind = 'callout' | 'good' | 'bad';

export interface HudHandlers {
  onPause(): void;
  onMute(): void;
  onQuality(): void;
  onFastForward(): void;
}

export interface HudState {
  /** 任务时钟（秒） */
  clock: number;
  /** 米 */
  altitude: number;
  /** 米/秒 */
  velocity: number;
  /** 剩余推进剂百分比 */
  fuel: number;
  paused: boolean;
  /** 当前累计总分 */
  score: number;
  /** 当前激活阶段名称；没有阶段卡时为 null */
  activeStageTitle: string | null;
  /** 下一个待办阶段及距离它还有多少秒 */
  nextStage: { title: string; remaining: number } | null;
  /** 练习模式标记 */
  practice: boolean;
}

const MAX_LOG = 4;

export function formatClock(clock: number): string {
  const sign = clock < 0 ? '−' : '+';
  const total = Math.abs(Math.round(clock));
  const minutes = Math.floor(total / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (total % 60).toString().padStart(2, '0');
  return `T${sign}${minutes}:${seconds}`;
}

function phaseLabel(clock: number, mission: Mission): string {
  if (clock < 0) {
    return mission.preLabel ?? (mission.id === 'apollo' ? 'PDI 倒计时' : '终结局');
  }
  if (mission.phases && mission.phases.length > 0) {
    for (const phase of mission.phases) {
      if (clock < phase.until) return phase.label;
    }
    return mission.phases[mission.phases.length - 1].label;
  }
  if (mission.id === 'starship') {
    if (clock < 144) return '上升段';
    if (clock < 170) return '热分离';
    if (clock < 330) return '返航段';
    if (clock < 378) return '再入段';
    return '着陆段';
  }
  if (mission.id === 'apollo') {
    if (clock < 500) return '制动段';
    if (clock < 690) return '接近段';
    return '着陆段';
  }
  if (clock < 510) return '上升段';
  if (clock < 700) return '轨道段';
  if (clock < 880) return '再入段';
  return '着陆段';
}

export class Hud {
  private readonly root: HTMLElement;
  private readonly handlers: HudHandlers;

  private mission: Mission | null = null;
  private lastLog = '';
  private toastTimer: number | null = null;
  private stageResultTimer: number | null = null;

  private readonly els: {
    missionName: HTMLElement;
    missionSub: HTMLElement;
    clock: HTMLElement;
    clockValue: HTMLElement;
    phase: HTMLElement;
    quality: HTMLElement;
    score: HTMLElement;
    next: HTMLElement;
    practice: HTMLElement;
    altValue: HTMLElement;
    altUnit: HTMLElement;
    altBar: HTMLElement;
    velValue: HTMLElement;
    velUnit: HTMLElement;
    velBar: HTMLElement;
    fuelValue: HTMLElement;
    fuelBar: HTMLElement;
    stages: HTMLOListElement;
    log: HTMLElement;
    pauseBtn: HTMLButtonElement;
    muteBtn: HTMLButtonElement;
    qualityBtn: HTMLButtonElement;
    fastBtn: HTMLButtonElement;
    stageResult: HTMLElement;
  };

  constructor(root: HTMLElement, handlers: HudHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-mission">
          <b data-role="mission">—</b>
          <span data-role="sub">—</span>
          <span class="badge practice-badge" data-role="practice" hidden>练习模式</span>
        </div>
        <div>
          <div class="hud-clock" data-role="clock" data-phase="pre">
            <span data-role="clock-value">T−00:00</span>
            <small>任务时钟</small>
          </div>
          <div class="hud-badges">
            <span class="badge" data-role="score">得分 0</span>
            <span class="badge next-badge" data-role="next">下一节点 —</span>
            <span class="badge" data-role="phase">待发射</span>
            <span class="badge" data-role="quality">画质 高</span>
          </div>
        </div>
      </div>
      <div class="hud-middle">
        <div class="hud-telemetry">
          <div class="tele" data-key="altitude">
            <div class="tele-label"><span>高度</span><span data-role="alt-unit">km</span></div>
            <div class="tele-value"><span data-role="alt-value">0</span><em data-role="alt-unit-2">km</em></div>
            <div class="tele-bar"><i data-role="alt-bar"></i></div>
          </div>
          <div class="tele" data-key="velocity">
            <div class="tele-label"><span>速度</span><span data-role="vel-unit">km/h</span></div>
            <div class="tele-value"><span data-role="vel-value">0</span><em data-role="vel-unit-2">km/h</em></div>
            <div class="tele-bar"><i data-role="vel-bar"></i></div>
          </div>
          <div class="tele" data-key="fuel">
            <div class="tele-label"><span>剩余推进剂</span><span>%</span></div>
            <div class="tele-value"><span data-role="fuel-value">100</span><em>%</em></div>
            <div class="tele-bar"><i data-role="fuel-bar"></i></div>
          </div>
        </div>
        <div class="hud-stages">
          <h4>任务阶段</h4>
          <ol data-role="stages"></ol>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hud-log" data-role="log"></div>
        <div class="hud-controls">
          <button class="icon-btn" type="button" data-action="fast" hidden>快进 ×20</button>
          <button class="icon-btn" type="button" data-action="pause">暂停</button>
          <button class="icon-btn" type="button" data-action="mute">声音</button>
          <button class="icon-btn" type="button" data-action="quality">画质</button>
        </div>
      </div>
      <div class="stage-result" data-role="stage-result" aria-live="polite" hidden></div>
    `;

    const pick = <T extends HTMLElement>(role: string): T => {
      const element = this.root.querySelector<T>(`[data-role="${role}"]`);
      if (!element) throw new Error(`HUD 缺少元素：${role}`);
      return element;
    };

    this.els = {
      missionName: pick('mission'),
      missionSub: pick('sub'),
      clock: pick('clock'),
      clockValue: pick('clock-value'),
      phase: pick('phase'),
      quality: pick('quality'),
      score: pick('score'),
      next: pick('next'),
      practice: pick('practice'),
      altValue: pick('alt-value'),
      altUnit: pick('alt-unit'),
      altBar: pick('alt-bar'),
      velValue: pick('vel-value'),
      velUnit: pick('vel-unit'),
      velBar: pick('vel-bar'),
      fuelValue: pick('fuel-value'),
      fuelBar: pick('fuel-bar'),
      stages: this.root.querySelector<HTMLOListElement>('[data-role="stages"]') as HTMLOListElement,
      log: pick('log'),
      pauseBtn: this.root.querySelector<HTMLButtonElement>('[data-action="pause"]') as HTMLButtonElement,
      muteBtn: this.root.querySelector<HTMLButtonElement>('[data-action="mute"]') as HTMLButtonElement,
      qualityBtn: this.root.querySelector<HTMLButtonElement>('[data-action="quality"]') as HTMLButtonElement,
      fastBtn: this.root.querySelector<HTMLButtonElement>('[data-action="fast"]') as HTMLButtonElement,
      stageResult: pick('stage-result')
    };

    const altUnit2 = pick('alt-unit-2');
    const velUnit2 = pick('vel-unit-2');
    this.unitEls = { altUnit2, velUnit2 };

    this.els.pauseBtn.addEventListener('click', () => this.handlers.onPause());
    this.els.muteBtn.addEventListener('click', () => this.handlers.onMute());
    this.els.qualityBtn.addEventListener('click', () => this.handlers.onQuality());
    this.els.fastBtn.addEventListener('click', () => this.handlers.onFastForward());
  }

  private readonly unitEls: { altUnit2: HTMLElement; velUnit2: HTMLElement };

  setVisible(visible: boolean): void {
    this.root.dataset.visible = visible ? 'true' : 'false';
  }

  setMission(mission: Mission): void {
    this.mission = mission;
    this.els.missionName.textContent = mission.name;
    this.els.missionSub.textContent = mission.subtitle;
    this.els.altUnit.textContent = mission.units.altitude;
    this.unitEls.altUnit2.textContent = mission.units.altitude;
    this.els.velUnit.textContent = mission.units.velocity;
    this.unitEls.velUnit2.textContent = mission.units.velocity;

    this.els.stages.innerHTML = mission.stages
      .map((stage) => `<li data-stage="${stage.id}" data-state="pending"><i></i><span>${stage.title}</span></li>`)
      .join('');
    this.els.log.innerHTML = '';
    this.lastLog = '';
    this.els.practice.hidden = true;
    this.els.score.textContent = '得分 0';
    this.els.next.textContent = '下一节点 —';
    this.els.stageResult.hidden = true;
  }

  update(state: HudState): void {
    const mission = this.mission;
    if (!mission) return;

    this.els.clockValue.textContent = formatClock(state.clock);
    this.els.clock.dataset.phase = state.clock < 0 ? 'pre' : 'post';
    this.els.phase.textContent = phaseLabel(state.clock, mission);

    const altitude = convertAltitude(state.altitude, mission.units.altitude);
    const velocity = convertVelocity(state.velocity, mission.units.velocity);
    // 着陆阶段高度进入 10 km 以内时多给一位小数：否则 0.1 km 分辨率看不出「是否已接地」
    const altitudeDigits = mission.units.altitude === 'km' && altitude < 10 ? 2 : 1;
    this.els.altValue.textContent = formatNumber(Math.max(0, altitude), altitudeDigits);
    this.els.velValue.textContent = formatNumber(Math.max(0, velocity), 0);
    this.els.fuelValue.textContent = formatNumber(Math.max(0, state.fuel), 0);
    this.els.score.textContent = `得分 ${Math.round(state.score)}`;
    this.els.practice.hidden = !state.practice;
    if (state.activeStageTitle) {
      this.els.next.textContent = `当前阶段 · ${state.activeStageTitle}`;
    } else if (state.nextStage) {
      this.els.next.textContent = `下一节点 ${formatClock(
        state.clock + state.nextStage.remaining
      )} · ${state.nextStage.title}`;
    } else {
      this.els.next.textContent = '等待结算';
    }

    this.els.altBar.style.transform = `scaleX(${Math.min(1, Math.max(0.01, altitude / 200))})`;
    this.els.velBar.style.transform = `scaleX(${Math.min(1, Math.max(0.01, velocity / 30000))})`;
    this.els.fuelBar.style.transform = `scaleX(${Math.min(1, Math.max(0.01, state.fuel / 100))})`;

    this.els.pauseBtn.textContent = state.paused ? '继续' : '暂停';
    this.els.pauseBtn.dataset.on = state.paused ? 'true' : 'false';
  }

  syncStages(statuses: Map<string, StageStatus>): void {
    const items = this.els.stages.querySelectorAll<HTMLLIElement>('li');
    items.forEach((item) => {
      const id = item.dataset.stage ?? '';
      item.dataset.state = statuses.get(id) ?? 'pending';
    });
  }

  log(text: string, kind: HudLogKind = 'callout'): void {
    if (!text || text === this.lastLog) return;
    this.lastLog = text;
    const line = document.createElement('p');
    line.dataset.kind = kind;
    line.textContent = text;
    this.els.log.appendChild(line);
    while (this.els.log.childElementCount > MAX_LOG) {
      this.els.log.firstElementChild?.remove();
    }
  }

  toast(text: string, duration = 3600): void {
    const existing = this.root.querySelector('.toast');
    existing?.remove();
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = text;
    this.root.appendChild(toast);
    this.toastTimer = window.setTimeout(() => {
      toast.remove();
      this.toastTimer = null;
    }, duration);
  }

  setQuality(level: QualityLevel): void {
    this.els.quality.textContent = level === 'high' ? '画质 高' : '画质 低';
    this.els.quality.dataset.tone = level === 'low' ? 'warn' : 'ok';
  }

  setMuted(muted: boolean): void {
    this.els.muteBtn.textContent = muted ? '已静音' : '声音';
    this.els.muteBtn.dataset.on = muted ? 'false' : 'true';
  }

  setFastForward(mode: 'hidden' | 'ready' | 'active', scale: 5 | 20 = 20): void {
    this.els.fastBtn.hidden = mode === 'hidden';
    this.els.fastBtn.dataset.on = mode === 'active' ? 'true' : 'false';
    this.els.fastBtn.textContent =
      mode === 'active' ? '恢复 1×' : scale === 5 ? '加速 ×5' : '快进 ×20';
  }

  showStageResult(score: number, total: number, nextTitle?: string): void {
    if (this.stageResultTimer !== null) window.clearTimeout(this.stageResultTimer);
    this.els.stageResult.textContent = `+${Math.round(score)} 分 · 总分 ${Math.round(total)}${
      nextTitle ? ` · 下一阶段：${nextTitle}` : ''
    }`;
    this.els.stageResult.hidden = false;
    this.stageResultTimer = window.setTimeout(() => {
      this.els.stageResult.hidden = true;
      this.stageResultTimer = null;
    }, 2500);
  }

  setPaused(paused: boolean): void {
    this.els.pauseBtn.textContent = paused ? '继续' : '暂停';
    this.els.pauseBtn.dataset.on = paused ? 'true' : 'false';
  }
}
