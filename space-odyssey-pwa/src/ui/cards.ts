/**
 * 屏幕层：菜单 / 简报 / 指令卡与参数滑块 / 失败页 / 结算页 / 无 WebGL 兜底。
 * 全部中文文案，交互只通过回调把「玩家意图」交回宿主，不直接操作游戏状态。
 */

import type { Mission, ParamField, PilotStage, Stage } from '../missions/types.ts';
import type { MissionSummary, StageOutcome } from '../missions/runner.ts';
import type { PilotSnapshot } from '../missions/pilot.ts';
import type { ChallengeResult } from '../missions/challenges.ts';
import type { MissionBest, Progress } from '../storage.ts';
import { formatClock } from './hud.ts';

export interface MenuHandlers {
  onStart(mission: Mission): void;
}

export interface BriefHandlers {
  onStart(): void;
  onBack(): void;
}

export interface StageHandlers {
  onOption(optionId: string): void;
  onSubmit(values: Record<string, number>): void;
  /** 手操阶段：按住/松开某个控制轴的方向输入（-1 / 0 / 1） */
  onPilotAxis?(axisId: string, value: number): void;
  /** 卡片内的暂停/继续（触屏可达，不依赖 HUD 按钮） */
  onPause?(): void;
  /** 返回 false 表示当前不接受判定输入（例如暂停中）：UI 只忽略这次点击，不锁卡片 */
  isInputOpen?(): boolean;
  /** 当前不接受输入时给玩家的提示（不会改变任何判定状态） */
  onBlocked?(): void;
}

export interface FailureHandlers {
  onRetry(): void;
  onPractice(): void;
  onMenu(): void;
}

export interface DebriefHandlers {
  onRetry(): void;
  onNext(): void;
  onMenu(): void;
}

export interface FailureData {
  mission: Mission;
  stageTitle: string;
  reason: string;
  detail: string;
  note: string;
  /** 失败时参数卡上的实际滑块值（超时/超窗展示用） */
  actual?: Record<string, number>;
  /** 该阶段的参数项目标区间（与 actual 配对展示） */
  fields?: Array<{ id: string; label: string; unit: string; target: number; tolerance: number }>;
}

export interface DebriefData {
  mission: Mission;
  summary: MissionSummary;
  best: MissionBest | undefined;
  hasNext: boolean;
  nextName?: string;
  challengeResults: ChallengeResult[];
}

export function starText(stars: number): string {
  const filled = Math.min(3, Math.max(0, Math.round(stars)));
  return '★'.repeat(filled) + '☆'.repeat(3 - filled);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function paramWindow(field: ParamField): { left: number; width: number } {
  const span = Math.max(0.0001, field.max - field.min);
  const start = Math.max(0, (field.target - field.tolerance - field.min) / span);
  const end = Math.min(1, (field.target + field.tolerance - field.min) / span);
  return { left: start * 100, width: Math.max(1.2, (end - start) * 100) };
}

function pilotPercent(value: number, min: number, max: number): number {
  const span = Math.max(0.0001, max - min);
  return Math.min(100, Math.max(0, ((value - min) / span) * 100));
}

function pilotBand(axis: {
  min: number;
  max: number;
  target: number;
  tolerance: number;
}): { left: number; width: number; target: number } {
  const span = Math.max(0.0001, axis.max - axis.min);
  const start = Math.max(0, axis.target - axis.tolerance - axis.min) / span;
  const end = Math.min(1, (axis.target + axis.tolerance - axis.min) / span);
  return {
    left: start * 100,
    width: Math.max(1.5, (end - start) * 100),
    target: pilotPercent(axis.target, axis.min, axis.max)
  };
}

function axisArrow(index: number, direction: number): string {
  if (index === 0) return direction < 0 ? '◀' : '▶';
  return direction < 0 ? '▼' : '▲';
}

function outcomeRows(results: StageOutcome[]): string {
  return results
    .map(
      (result) => `
        <tr>
          <td>${escapeHtml(result.title)}</td>
          <td class="num">${result.weight}</td>
          <td class="num">${result.score.toFixed(1)}</td>
          <td>${result.status === 'resolved' ? '' : '<b style="color:var(--bad)">失败</b> '}${escapeHtml(
            result.detail
          )}<span class="src">${escapeHtml(result.note)}</span></td>
        </tr>`
    )
    .join('');
}

function medalChips(mission: Mission, progress: Progress): string {
  const earned = new Set(progress.medals[mission.id] ?? []);
  return mission.challenges
    .map(
      (challenge) =>
        `<span class="medal-chip" data-earned="${earned.has(challenge.id)}" title="${escapeHtml(
          challenge.name
        )}：${escapeHtml(challenge.description)}">${escapeHtml(
          challenge.name.slice(0, 2)
        )}</span>`
    )
    .join('');
}

function challengeRows(results: ChallengeResult[]): string {
  return results
    .map(
      (result) => `
        <div class="challenge-item" data-earned="${result.earned}">
          <span class="challenge-state">${result.earned ? '已获得' : '未获得'}</span>
          <b>${escapeHtml(result.name)}</b>
          <span>${escapeHtml(result.description)}</span>
          <small>${escapeHtml(result.reason)}</small>
        </div>`
    )
    .join('');
}

export class Screens {
  private readonly overlay: HTMLElement;
  private readonly fallback: HTMLElement;
  private keyHandler: ((event: KeyboardEvent) => void) | null = null;
  private locked = false;
  private timerEl: HTMLElement | null = null;
  private pilotEls: {
    axes: Map<
      string,
      {
        root: HTMLElement;
        marker: HTMLElement;
        value: HTMLElement;
        error: HTMLElement;
      }
    >;
    hold: HTMLElement;
    holdBar: HTMLElement;
    accuracy: HTMLElement;
    status: HTMLElement;
  } | null = null;

  constructor(overlay: HTMLElement, fallback: HTMLElement) {
    this.overlay = overlay;
    this.fallback = fallback;
  }

  get isOpen(): boolean {
    return this.overlay.dataset.open === 'true';
  }

  /** 当前参数卡上的滑块值（超时失败时用于展示「实际值」） */
  currentValues(): Record<string, number> {
    const values: Record<string, number> = {};
    this.overlay.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((input) => {
      const fieldEl = input.closest<HTMLElement>('.param-field');
      const fieldId = fieldEl?.dataset.field;
      if (fieldId) values[fieldId] = Number(input.value);
    });
    return values;
  }

  close(): void {
    this.unbindKeys();
    this.overlay.dataset.open = 'false';
    delete this.overlay.dataset.mode;
    this.overlay.innerHTML = '';
    this.timerEl = null;
    this.locked = false;
    this.pilotEls = null;
  }

  private mount(html: string): HTMLElement {
    this.unbindKeys();
    this.overlay.innerHTML = html;
    this.overlay.dataset.open = 'true';
    // 只有运行中的阶段卡用停靠布局，其余面板（菜单/简报/结算）保持居中
    delete this.overlay.dataset.mode;
    this.locked = false;
    this.timerEl = null;
    this.pilotEls = null;
    return this.overlay;
  }

  private bindKeys(handler: (event: KeyboardEvent) => void): void {
    this.unbindKeys();
    this.keyHandler = handler;
    window.addEventListener('keydown', handler);
  }

  private unbindKeys(): void {
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
  }

  // ---------- 关卡选择 ----------

  showMenu(missions: Mission[], progress: Progress, handlers: MenuHandlers): void {
    const cards = missions
      .map((mission, index) => {
        const unlocked = mission.order <= progress.unlocked;
        const best = progress.best[mission.id];
        const meta = !unlocked
          ? '<span class="locked">未解锁</span>'
          : best
            ? `<span class="stars">${starText(best.stars)}</span><br>${best.score} 分`
            : '可开始';
        return `
          <button class="mission-card" type="button" data-mission="${mission.id}" ${
            unlocked ? '' : 'disabled'
          }>
            <span class="mission-emoji">${mission.emoji}</span>
            <span class="mission-body">
              <b>${escapeHtml(`${index + 1}. ${mission.name}`)}</b>
              <span>${escapeHtml(mission.subtitle)}</span>
              ${unlocked ? `<span class="mission-medals">${medalChips(mission, progress)}</span>` : ''}
            </span>
            <span class="mission-meta">${meta}</span>
          </button>`;
      })
      .join('');

    const root = this.mount(`
      <div class="panel">
        <div class="panel-kicker">SPACE ODYSSEY</div>
        <h2>太空奥德赛</h2>
        <p class="lead">${missions.length} 次真实航天任务：${escapeHtml(
          missions.map((mission) => mission.name).join('、')
        )}。每个阶段给出指令卡或参数节拍，按真实时序执行。</p>
        <div class="mission-list">${cards}</div>
        <p class="muted">进度只保存在本机浏览器（localStorage）。首次进入只有第一关解锁；通关后解锁下一关，已解锁关卡可随时重玩。</p>
        <div class="row">
          <span class="muted" data-role="hint">键盘：空格/Esc 暂停 · 数字键选择指令</span>
        </div>
      </div>
    `);

    root.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.mission;
        const mission = missions.find((m) => m.id === id);
        if (mission) handlers.onStart(mission);
      });
    });

    this.bindKeys((event) => {
      const index = Number.parseInt(event.key, 10);
      if (!Number.isFinite(index) || index < 1 || index > missions.length) return;
      const mission = missions[index - 1];
      if (mission.order <= progress.unlocked) handlers.onStart(mission);
    });
  }

  // ---------- 任务简报 ----------

  showBrief(mission: Mission, handlers: BriefHandlers): void {
    const stages = mission.stages
      .map(
        (stage) =>
          `<li>${formatClock(stage.enterAt)} · ${escapeHtml(stage.title)}` +
          `${stage.kind === 'param' ? `（参数：${escapeHtml(stage.fields.map((f) => f.label).join(' / '))}）` : ''}</li>`
      )
      .join('');
    const challenges = mission.challenges
      .map(
        (challenge) =>
          `<li><b>${escapeHtml(challenge.name)}</b>：${escapeHtml(challenge.description)}</li>`
      )
      .join('');

    const root = this.mount(`
      <div class="panel">
        <div class="panel-kicker">任务简报 · 0${mission.order}</div>
        <h2>${mission.emoji} ${escapeHtml(mission.name)}</h2>
        <p class="lead">${escapeHtml(mission.pilotRole)}</p>
        <h3>阶段清单（任务时钟）</h3>
        <ul>${stages}</ul>
        <h3>评分</h3>
        <p class="muted">总分归一化到 100：参数阶段按偏差线性给分，指令阶段正确即满权重；星级阈值 ${mission.starThresholds[0]} / ${mission.starThresholds[1]}（2 星 / 3 星）。</p>
        <h3>挑战勋章</h3>
        <ul class="challenge-list">${challenges}</ul>
        ${mission.timelineNote ? `<div class="note"><b>时间线：</b>${escapeHtml(mission.timelineNote)}</div>` : ''}
        <div class="note"><b>尺度说明：</b>${escapeHtml(mission.scaleNote)}</div>
        <div class="row end">
          <button class="btn ghost" type="button" data-action="back">返回关卡选择</button>
          <button class="btn primary" type="button" data-action="start">开始任务</button>
        </div>
      </div>
    `);

    root.querySelector<HTMLButtonElement>('[data-action="back"]')?.addEventListener('click', () =>
      handlers.onBack()
    );
    root.querySelector<HTMLButtonElement>('[data-action="start"]')?.addEventListener('click', () =>
      handlers.onStart()
    );
    this.bindKeys((event) => {
      if (event.key === 'Enter') handlers.onStart();
      if (event.key === 'Escape') handlers.onBack();
    });
  }

  // ---------- 阶段卡 ----------

  private renderPilotBody(stage: PilotStage): string {
    const axisHtml = stage.axes
      .map((axis) => {
        const band = pilotBand(axis);
        const decimals = axis.decimals ?? 1;
        const initial = Math.min(
          axis.max,
          Math.max(axis.min, axis.target + (axis.initialOffset ?? 0))
        );
        const position = pilotPercent(initial, axis.min, axis.max);
        const initialError = initial - axis.target;
        const inside = Math.abs(initialError) <= axis.tolerance + 1e-9;
        const unit = escapeHtml(axis.unit);
        return `
          <div class="pilot-axis" data-axis="${escapeHtml(axis.id)}" data-inside="${inside ? 'true' : 'false'}">
            <div class="pilot-axis-head">
              <span class="pilot-axis-label">${escapeHtml(axis.label)}</span>
              <span class="pilot-axis-readout">
                <b data-role="value">${initial.toFixed(decimals)}</b><em>${unit}</em>
                <span class="pilot-deviation">偏差 <b data-role="err">${initialError >= 0 ? '+' : ''}${initialError.toFixed(decimals)}</b>${unit}</span>
              </span>
            </div>
            <div class="pilot-track" role="img" aria-label="${escapeHtml(axis.label)}，目标 ${axis.target}±${axis.tolerance}${unit}">
              <span class="pilot-band" style="left:${band.left}%;width:${band.width}%"></span>
              <span class="pilot-target" style="left:${band.target}%"></span>
              <span class="pilot-marker" data-role="marker" style="left:${position}%"></span>
            </div>
            <div class="pilot-scale">
              <span>${axis.min}${unit}</span>
              <span>目标 ${axis.target}±${axis.tolerance}${unit}</span>
              <span>${axis.max}${unit}</span>
            </div>
          </div>`;
      })
      .join('');

    const controlGroups = stage.axes
      .map(
        (axis, index) => `
          <div class="pilot-control-group">
            <span class="pilot-control-label">${escapeHtml(axis.label)}</span>
            <div class="pilot-control-row">
              ${[-1, 1]
                .map(
                  (direction) => `
                    <button
                      class="pilot-btn"
                      type="button"
                      data-pilot-axis="${escapeHtml(axis.id)}"
                      data-pilot-dir="${direction}"
                      aria-label="${escapeHtml(axis.label)}${direction < 0 ? '负向' : '正向'}"
                    >${axisArrow(index, direction)}</button>`
                )
                .join('')}
            </div>
          </div>`
      )
      .join('');

    const keyHint =
      stage.axes.length > 1
        ? '键盘：←/→ 或 A/D 控制横向，↑/↓ 或 W/S 控制纵向 · 支持两指同时按住屏幕按钮'
        : '键盘：←/→ 或 A/D · 触屏：按住下方方向按钮';

    return `
      <div class="pilot-panel" data-role="pilot">
        <div class="pilot-axes">${axisHtml}</div>
        <div class="pilot-hold">
          <div class="pilot-hold-head">
            <span>保持对准 <b data-role="hold">0.0</b> / ${stage.holdSec}s</span>
            <span>平均精度 <b data-role="accuracy">—</b></span>
          </div>
          <div class="pilot-progress"><i data-role="hold-bar"></i></div>
          <div class="pilot-status" data-role="status" data-tone="warn">修正偏差，把所有控制轴保持在目标带内</div>
        </div>
        <div class="pilot-controls" role="group" aria-label="手操方向控制">${controlGroups}</div>
        <div class="pilot-keyhint">${keyHint}</div>
      </div>`;
  }

  showStage(stage: Stage, handlers: StageHandlers, remaining: number | null): void {
    const timer =
      remaining === null
        ? ''
        : `<span class="timer" data-role="timer">窗口 ${Math.ceil(remaining)}s</span>`;

    let body: string;
    if (stage.kind === 'command') {
      body = `<div class="options">${stage.options
        .map(
          (option, index) => `
            <button class="option" type="button" data-option="${option.id}">
              <span class="key">${index + 1}</span>
              <span>${escapeHtml(option.label)}${
                option.partial !== undefined
                  ? `<small>干预自动程序：本阶段得分 ×${option.partial}</small>`
                  : ''
              }</span>
            </button>`
        )
        .join('')}</div>`;
    } else if (stage.kind === 'param') {
      body = `<div class="param-fields">${stage.fields
        .map((field) => {
          const win = paramWindow(field);
          const initial = field.min;
          return `
            <div class="param-field" data-field="${field.id}">
              <div class="param-head">
                <span>${escapeHtml(field.label)}</span>
                <b><span data-role="value">${initial}</span><em>${escapeHtml(field.unit)}</em></b>
              </div>
              <div class="param-track">
                <span class="window" style="left:${win.left}%;width:${win.width}%"></span>
                <input type="range" min="${field.min}" max="${field.max}" step="${field.step}" value="${initial}" aria-label="${escapeHtml(field.label)}" />
              </div>
              <div class="param-scale"><span>${field.min}${escapeHtml(field.unit)}</span><span>${field.max}${escapeHtml(field.unit)}</span></div>
              <div class="param-hint" data-role="hint" data-in="false">
                目标 ${field.target}±${field.tolerance}${escapeHtml(field.unit)} · 偏差 <b data-role="dev">—</b>
              </div>
            </div>`;
        })
        .join('')}</div>
        <div class="row end">
          <button class="btn primary" type="button" data-action="submit">提交参数（Enter）</button>
        </div>`;
    } else {
      body = this.renderPilotBody(stage);
    }

    const root = this.mount(`
      <div class="panel">
        <div class="panel-kicker">当前阶段 · ${escapeHtml(stage.title)}</div>
        <div class="stage-head">
          <h2>${escapeHtml(stage.prompt)}</h2>
          <div class="stage-tools">
            ${timer}
            ${
              handlers.onPause
                ? '<button class="icon-btn" type="button" data-action="pause-toggle">暂停</button>'
                : ''
            }
          </div>
        </div>
        ${stage.hint ? `<p class="lead">${escapeHtml(stage.hint)}</p>` : ''}
        ${body}
        <div class="note"><b>真实出处：</b>${escapeHtml(stage.note)}</div>
      </div>
    `);

    this.timerEl = root.querySelector<HTMLElement>('[data-role="timer"]');
    root.querySelector<HTMLButtonElement>('[data-action="pause-toggle"]')?.addEventListener('click', () => {
      handlers.onPause?.();
    });
    // 运行中的阶段卡：宽屏停靠左下、窄屏贴底，避免把居中的飞行器整个盖住
    this.overlay.dataset.mode = 'stage';

    if (stage.kind === 'command') {
      const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-option]'));
      // 只有「当前接受输入」时才上锁：暂停中 Runner 会拒绝，UI 不能先锁死卡片
      const tryChoose = (button: HTMLButtonElement): void => {
        if (this.locked) return;
        if (handlers.isInputOpen && !handlers.isInputOpen()) {
          handlers.onBlocked?.();
          return;
        }
        this.lock();
        const id = button.dataset.option;
        if (id) handlers.onOption(id);
      };
      buttons.forEach((button) => {
        button.addEventListener('click', () => tryChoose(button));
      });
      this.bindKeys((event) => {
        const index = Number.parseInt(event.key, 10);
        if (!Number.isFinite(index) || index < 1 || index > buttons.length) return;
        event.preventDefault();
        tryChoose(buttons[index - 1]);
      });
      return;
    }

    if (stage.kind === 'pilot') {
      this.bindPilot(root, handlers);
      return;
    }

    // 参数卡
    const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    const readValues = (): Record<string, number> => {
      const values: Record<string, number> = {};
      for (const input of inputs) {
        const fieldEl = input.closest<HTMLElement>('.param-field');
        const fieldId = fieldEl?.dataset.field;
        if (!fieldId) continue;
        values[fieldId] = Number(input.value);
        const valueEl = fieldEl?.querySelector<HTMLElement>('[data-role="value"]');
        if (valueEl) valueEl.textContent = Number(input.value).toFixed(input.step.includes('.') ? 1 : 0);
        const field = stage.fields.find((f) => f.id === fieldId);
        if (field) {
          const error = Number(input.value) - field.target;
          const inside = Math.abs(error) <= field.tolerance;
          const hint = fieldEl?.querySelector<HTMLElement>('[data-role="hint"]');
          const dev = fieldEl?.querySelector<HTMLElement>('[data-role="dev"]');
          if (hint) hint.dataset.in = inside ? 'true' : 'false';
          if (dev) dev.textContent = `${error >= 0 ? '+' : ''}${error.toFixed(1)}`;
        }
      }
      return values;
    };

    inputs.forEach((input) => input.addEventListener('input', readValues));
    readValues();

    const submit = root.querySelector<HTMLButtonElement>('[data-action="submit"]');
    const doSubmit = (): void => {
      if (this.locked) return;
      // 暂停中不锁卡片：这次提交忽略，恢复后可以正常提交
      if (handlers.isInputOpen && !handlers.isInputOpen()) {
        handlers.onBlocked?.();
        return;
      }
      this.lock();
      handlers.onSubmit(readValues());
    };
    submit?.addEventListener('click', doSubmit);
    this.bindKeys((event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        doSubmit();
      }
    });
  }

  private bindPilot(root: HTMLElement, handlers: StageHandlers): void {
    const axes = new Map<
      string,
      {
        root: HTMLElement;
        marker: HTMLElement;
        value: HTMLElement;
        error: HTMLElement;
      }
    >();
    root.querySelectorAll<HTMLElement>('.pilot-axis[data-axis]').forEach((axisEl) => {
      const id = axisEl.dataset.axis;
      const marker = axisEl.querySelector<HTMLElement>('[data-role="marker"]');
      const value = axisEl.querySelector<HTMLElement>('[data-role="value"]');
      const error = axisEl.querySelector<HTMLElement>('[data-role="err"]');
      if (id && marker && value && error) {
        axes.set(id, { root: axisEl, marker, value, error });
      }
    });
    const hold = root.querySelector<HTMLElement>('[data-role="hold"]');
    const holdBar = root.querySelector<HTMLElement>('[data-role="hold-bar"]');
    const accuracy = root.querySelector<HTMLElement>('[data-role="accuracy"]');
    const status = root.querySelector<HTMLElement>('[data-role="status"]');
    if (!hold || !holdBar || !accuracy || !status) return;
    this.pilotEls = { axes, hold, holdBar, accuracy, status };

    root.querySelectorAll<HTMLButtonElement>('.pilot-btn').forEach((button) => {
      const axisId = button.dataset.pilotAxis;
      const direction = Number(button.dataset.pilotDir);
      if (!axisId || !Number.isFinite(direction)) return;
      let activePointer: number | null = null;

      const release = (event?: PointerEvent): void => {
        if (button.dataset.active !== 'true') return;
        if (event && activePointer !== null && event.pointerId !== activePointer) return;
        button.dataset.active = 'false';
        activePointer = null;
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        handlers.onPilotAxis?.(axisId, 0);
      };

      button.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        if (handlers.isInputOpen && !handlers.isInputOpen()) {
          handlers.onBlocked?.();
          return;
        }
        activePointer = event.pointerId;
        button.dataset.active = 'true';
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          // 某些环境不支持 pointer capture：由 window 级 pointerup 兜底释放
        }
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        handlers.onPilotAxis?.(axisId, direction);
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('contextmenu', (event) => event.preventDefault());
    });
  }

  /** 每个逻辑步刷新手操标记、偏差、保持进度与平均精度 */
  updatePilot(snapshot: PilotSnapshot | null): void {
    const els = this.pilotEls;
    if (!els || !snapshot) return;

    for (const axis of snapshot.axes) {
      const el = els.axes.get(axis.id);
      if (!el) continue;
      el.marker.style.left = `${pilotPercent(axis.value, axis.min, axis.max)}%`;
      el.value.textContent = axis.value.toFixed(axis.decimals);
      el.error.textContent = `${axis.error >= 0 ? '+' : ''}${axis.error.toFixed(axis.decimals)}`;
      el.root.dataset.inside = axis.inside ? 'true' : 'false';
    }

    els.hold.textContent = Math.min(snapshot.hold, snapshot.holdSec).toFixed(1);
    els.holdBar.style.transform = `scaleX(${Math.min(1, Math.max(0, snapshot.progress))})`;
    els.accuracy.textContent = `${Math.round(snapshot.factor * 100)}%`;

    const outside = snapshot.axes.find((axis) => !axis.inside);
    if (outside) {
      els.status.textContent = `${outside.label}超出容差带：保持进度已冻结`;
      els.status.dataset.tone = 'warn';
    } else {
      els.status.textContent =
        snapshot.progress >= 1 ? '全部轴已对准，保持达标' : '全部轴已对准：保持住，不要松手';
      els.status.dataset.tone = 'good';
    }
  }

  updateStageTimer(remaining: number | null): void {
    if (!this.timerEl || remaining === null) return;
    this.timerEl.textContent = `窗口 ${Math.max(0, Math.ceil(remaining))}s`;
    this.timerEl.dataset.urgent = remaining <= 5 ? 'true' : 'false';
  }

  private lock(): void {
    this.locked = true;
    this.overlay.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      button.disabled = true;
    });
  }

  // ---------- 失败 ----------

  showFailure(data: FailureData, handlers: FailureHandlers): void {
    const actualRows = (data.fields ?? [])
      .map((field) => {
        const value = data.actual?.[field.id];
        const actualText = Number.isFinite(value) ? `${value}${field.unit}` : '未提交（滑块未调整）';
        return `<dt>${escapeHtml(field.label)}</dt><dd>实际 ${escapeHtml(actualText)} · 目标 ${field.target}±${field.tolerance}${escapeHtml(field.unit)}</dd>`;
      })
      .join('');
    const root = this.mount(`
      <div class="panel">
        <div class="panel-kicker">任务中止 · ${escapeHtml(data.mission.name)}</div>
        <h2>阶段失败：${escapeHtml(data.stageTitle)}</h2>
        <p class="fail-reason">${escapeHtml(data.reason)}</p>
        <dl class="kv">
          ${actualRows}
          <dt>实际 / 目标</dt><dd>${escapeHtml(data.detail)}</dd>
          <dt>失败节点</dt><dd>${escapeHtml(data.stageTitle)}</dd>
        </dl>
        <div class="note"><b>真实出处：</b>${escapeHtml(data.note)}</div>
        <div class="note"><b>练习模式：</b>从本阶段继续仅用于练习，不更新最佳分数、星级、勋章或关卡解锁。</div>
        <div class="row end">
          <button class="btn ghost" type="button" data-action="menu">返回关卡选择</button>
          <button class="btn" type="button" data-action="practice">从本阶段继续（练习）</button>
          <button class="btn primary" type="button" data-action="retry">从头重飞</button>
        </div>
      </div>
    `);
    root.querySelector<HTMLButtonElement>('[data-action="menu"]')?.addEventListener('click', () =>
      handlers.onMenu()
    );
    root.querySelector<HTMLButtonElement>('[data-action="retry"]')?.addEventListener('click', () =>
      handlers.onRetry()
    );
    root.querySelector<HTMLButtonElement>('[data-action="practice"]')?.addEventListener('click', () =>
      handlers.onPractice()
    );
    this.bindKeys((event) => {
      if (event.key === 'Enter' || event.key === 'r') handlers.onRetry();
      if (event.key === 'p' || event.key === 'P') handlers.onPractice();
      if (event.key === 'Escape') handlers.onMenu();
    });
  }

  // ---------- 结算 ----------

  showDebrief(data: DebriefData, handlers: DebriefHandlers): void {
    const { mission, summary, best } = data;
    const practice = summary.practice;
    const nextButton = data.hasNext
      ? `<button class="btn primary" type="button" data-action="next">下一关：${escapeHtml(
          data.nextName ?? ''
        )}</button>`
      : '';

    const root = this.mount(`
      <div class="panel">
        <div class="panel-kicker">${practice ? '练习结算' : '任务结算'} · ${mission.emoji} ${escapeHtml(mission.name)}</div>
        <h2>${practice ? '练习完成' : '任务完成'}</h2>
        <div class="score-hero">
          <div class="total">${summary.score}<small>/100</small></div>
          <div class="grade">
            <span class="stars">${starText(summary.stars)}</span>
            <span>${escapeHtml(mission.name)} · 星级随总分变化（2 星 ≥ ${mission.starThresholds[0]}，3 星 ≥ ${mission.starThresholds[1]}）</span>
          </div>
        </div>
        <p class="muted">剩余推进剂 ${summary.fuelLeft.toFixed(0)}%${summary.interventions > 0 ? ` · 干预自动程序 ${summary.interventions} 次` : ''}${
          best ? ` · 本关最佳 ${best.score} 分（${starText(best.stars)}）` : ''
        }</p>
        ${
          practice
            ? '<div class="note"><b>练习模式：</b>本局不记录最佳分数、星级、勋章或关卡解锁。</div>'
            : ''
        }
        <h3>挑战勋章</h3>
        <div class="challenge-results">${challengeRows(data.challengeResults)}</div>
        <div class="table-wrap">
          <table class="grades">
            <thead><tr><th>阶段</th><th class="num">权重</th><th class="num">得分</th><th>判定明细与真实出处</th></tr></thead>
            <tbody>${outcomeRows(summary.results)}</tbody>
          </table>
        </div>
        <div class="note"><b>尺度说明：</b>${escapeHtml(mission.scaleNote)}</div>
        ${mission.timelineNote ? `<div class="note"><b>时间线：</b>${escapeHtml(mission.timelineNote)}</div>` : ''}
        <div class="row end">
          <button class="btn ghost" type="button" data-action="menu">返回关卡选择</button>
          <button class="btn" type="button" data-action="retry">再飞一次</button>
          ${nextButton}
        </div>
      </div>
    `);

    root.querySelector<HTMLButtonElement>('[data-action="menu"]')?.addEventListener('click', () =>
      handlers.onMenu()
    );
    root.querySelector<HTMLButtonElement>('[data-action="retry"]')?.addEventListener('click', () =>
      handlers.onRetry()
    );
    root.querySelector<HTMLButtonElement>('[data-action="next"]')?.addEventListener('click', () =>
      handlers.onNext()
    );
  }

  // ---------- 无 WebGL 兜底 ----------

  showFallback(missions: Mission[], onBackToPortal: () => void, reason: string): void {
    const briefs = missions
      .map(
        (mission) => `
          <div class="brief-block">
            <h3>${mission.emoji} ${escapeHtml(mission.name)}</h3>
            <p class="muted">${escapeHtml(mission.subtitle)}</p>
            <ol>${mission.stages
              .map(
                (stage) =>
                  `<li>${formatClock(stage.enterAt)} · ${escapeHtml(stage.title)}<br><span class="muted">${escapeHtml(
                    stage.note
                  )}</span></li>`
              )
              .join('')}</ol>
          </div>`
      )
      .join('');

    this.fallback.innerHTML = `
      <div class="fallback-inner">
        <div class="panel-kicker">SPACE ODYSSEY</div>
        <h1>太空奥德赛 · 当前设备无法运行 3D 渲染</h1>
        <div class="warn-box">${escapeHtml(reason)} 你可以在这里阅读全部 ${missions.length} 关的完整任务简报（阶段、真实时序与出处），换一台支持 WebGL 的设备即可游玩。</div>
        ${briefs}
        <div class="row">
          <button class="btn primary" type="button" data-action="portal">返回门户</button>
        </div>
        <p class="muted">提示：在桌面浏览器中开启硬件加速，或使用较新的 Chrome / Edge / Safari 可恢复 3D 场景。</p>
      </div>
    `;
    this.fallback.dataset.open = 'true';
    this.fallback.querySelector<HTMLButtonElement>('[data-action="portal"]')?.addEventListener('click', () => {
      onBackToPortal();
    });
  }

  hideFallback(): void {
    this.fallback.dataset.open = 'false';
    this.fallback.innerHTML = '';
  }
}
