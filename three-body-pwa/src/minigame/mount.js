/**
 * 小游戏视图挂载层：把纯逻辑引擎与 Canvas 渲染、指针/键盘输入、
 * DOM 辅助控件、失败重试与 aria-live 播报连接起来。
 * 支持 detach()/attach() 复用同一逻辑实例（场景重渲染不丢进度）。
 */

import { createMinigame, MG_WIDTH, MG_HEIGHT } from './logic.js';
import { drawMinigame } from './render.js';

const HOLD_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'w', 'a', 's', 'd'];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function canvasLabel(interaction) {
  const prompt = interaction.prompt || '';
  switch (interaction.game) {
    case 'tune':
      return `${prompt}。拖动画布旋钮或使用下方滑块，调整两个参数进入绿色容差区间并保持锁定。`;
    case 'wires':
      return `${prompt}。拖动纳米丝手柄到船体结构线，全部对准后按空格或点击切割按钮。`;
    case 'aim':
      return `${prompt}。拖动或使用方向键移动准星，按住空格或充能按钮蓄能，松开发射。`;
    case 'locate':
      return `${prompt}。移动准星并选择与目标坐标一致的恒星。`;
    case 'steer':
      return `${prompt}。拖动飞船或按上下方向键穿过缺口。`;
    case 'ledger':
      return `${prompt}。拖动卡片到归还或保留区域，或使用下方按钮辅助分类后提交。`;
    default:
      return prompt;
  }
}

function buildControlsHtml(interaction) {
  const config = interaction.config || {};
  if (interaction.game === 'tune') {
    const labels = { freq: config.freqLabel || '频率', phase: config.phaseLabel || '相位' };
    return `
      <div class="mg-control-grid">
        <label class="mg-control">
          <span>${escapeHtml(labels.freq)}</span>
          <input type="range" data-param="freq" min="0" max="100" step="0.5" value="${config.startFreq ?? 16}" />
          <output data-out="freq"></output>
        </label>
        <label class="mg-control">
          <span>${escapeHtml(labels.phase)}</span>
          <input type="range" data-param="phase" min="0" max="100" step="0.5" value="${config.startPhase ?? 84}" />
          <output data-out="phase"></output>
        </label>
      </div>
      <div class="mg-actions">
        <button type="button" class="btn btn-ghost mg-btn" data-mg-action="reset">重置本局</button>
      </div>
    `;
  }
  if (interaction.game === 'wires') {
    const labels = Array.isArray(config.labels) ? config.labels : [];
    const count = Array.isArray(config.targets) ? config.targets.length : 3;
    const starts = Array.isArray(config.starts) ? config.starts : [];
    const rows = Array.from({ length: count }, (_, index) => {
      const value = starts[index] ?? (index % 2 === 0 ? 24 : 76);
      return `
        <label class="mg-control">
          <span>${escapeHtml(labels[index] || `${index + 1} 号纳米丝`)}</span>
          <input type="range" data-wire="${index}" min="4" max="96" step="0.5" value="${value}" />
          <output data-out="wire-${index}"></output>
        </label>`;
    }).join('');
    return `
      <div class="mg-control-grid">${rows}</div>
      <div class="mg-actions">
        <button type="button" class="btn btn-primary mg-btn" data-mg-action="cut">切割（空格）</button>
        <button type="button" class="btn btn-ghost mg-btn" data-mg-action="reset">重置本局</button>
      </div>
    `;
  }
  if (interaction.game === 'aim') {
    return `
      <div class="mg-actions">
        <button type="button" class="btn btn-primary mg-btn mg-hold-btn" data-mg-hold="charge">
          按住充能 · 松开发射
        </button>
        <button type="button" class="btn btn-ghost mg-btn" data-mg-action="reset">重置本局</button>
      </div>
    `;
  }
  if (interaction.game === 'locate') {
    const stars = Array.isArray(config.stars) ? config.stars : [];
    return `
      <div class="mg-control-grid mg-star-buttons">
        ${stars
          .map(
            (star) =>
              `<button type="button" class="mg-chip" data-star="${escapeHtml(star.id)}">${escapeHtml(
                star.label
              )} · ${escapeHtml(star.coord)}</button>`
          )
          .join('')}
      </div>
      <div class="mg-actions">
        <button type="button" class="btn btn-ghost mg-btn" data-mg-action="reset">重置本局</button>
      </div>
    `;
  }
  if (interaction.game === 'steer') {
    return `
      <div class="mg-actions">
        <button type="button" class="btn btn-ghost mg-btn mg-hold-btn" data-mg-key="up">↑ 上移</button>
        <button type="button" class="btn btn-ghost mg-btn mg-hold-btn" data-mg-key="down">↓ 下移</button>
        <button type="button" class="btn btn-ghost mg-btn" data-mg-action="reset">重置本局</button>
      </div>
    `;
  }
  if (interaction.game === 'ledger') {
    const items = Array.isArray(config.items) ? config.items : [];
    const rows = items
      .map(
        (item) => `
          <div class="mg-ledger-row" data-ledger-item="${escapeHtml(item.id)}">
            <span class="mg-ledger-name">${escapeHtml(item.label)}</span>
            <span class="mg-ledger-actions">
              <button type="button" class="mg-chip" data-assign="${escapeHtml(item.id)}" data-zone="return" aria-pressed="false">归还</button>
              <button type="button" class="mg-chip" data-assign="${escapeHtml(item.id)}" data-zone="keep" aria-pressed="false">保留</button>
            </span>
          </div>`
      )
      .join('');
    return `
      <div class="mg-ledger-controls">${rows}</div>
      <div class="mg-actions">
        <button type="button" class="btn btn-primary mg-btn" data-mg-action="submit" disabled>${escapeHtml(
          config.submitLabel || '归还并广播'
        )}</button>
        <button type="button" class="btn btn-ghost mg-btn" data-mg-action="reset">重置本局</button>
      </div>
    `;
  }
  return '';
}

function visibleHudText(game) {
  const view = game.view();
  if (view.kind === 'tune') {
    const labels = view.labels;
    return `${labels.freq} ${view.freq.toFixed(1)}（${view.freqOk ? '已对准' : '调整中'}） · ${labels.phase} ${view.phase.toFixed(
      1
    )}（${view.phaseOk ? '已对准' : '调整中'}） · 锁定 ${Math.round(view.hold * 100)}%`;
  }
  if (view.kind === 'wires') {
    return `已对准 ${view.alignedCount}/${view.total} · 剩余 ${Math.ceil(view.timeLeft)} 秒`;
  }
  if (view.kind === 'aim') {
    return `蓄能 ${Math.round(view.charge * 100)}% · 剩余 ${Math.ceil(view.timeLeft)} 秒${
      view.inTolerance ? ' · 准星已进入目标容差' : ''
    }`;
  }
  if (view.kind === 'locate') {
    const hovered = view.stars.find((star) => star.id === view.hoverId);
    return `剩余 ${Math.ceil(view.timeLeft)} 秒 · ${hovered ? `准星已对准 ${hovered.label}` : '移动准星寻找恒星'}`;
  }
  if (view.kind === 'steer') {
    if (view.variant === 'escape') {
      return `领先二维化边界 ${view.lead.toFixed(1)} · 航程 ${Math.round(clamp(view.progress / view.goal, 0, 1) * 100)}%`;
    }
    return `已穿过缺口 ${view.gatesPassed}/${view.totalGates} · 航程 ${Math.round(
      clamp(view.progress / view.goal, 0, 1) * 100
    )}%`;
  }
  if (view.kind === 'ledger') {
    return `已归位 ${view.assigned}/${view.total} · 已归还质量 ${view.returnedMass}`;
  }
  return '';
}

function announceMilestone(game, previous, announce) {
  const view = game.view();
  if (view.kind === 'tune') {
    const key = `tune:${view.freqOk && view.phaseOk}`;
    if (key !== previous.key) {
      previous.key = key;
      if (view.freqOk && view.phaseOk) announce('两个参数都已进入容差，保持锁定。');
    }
  } else if (view.kind === 'wires') {
    const key = `wires:${view.alignedCount}`;
    if (key !== previous.key) {
      previous.key = key;
      announce(
        view.alignedCount === view.total
          ? '全部纳米丝已对准，可以切割。'
          : `已对准 ${view.alignedCount}/${view.total} 根纳米丝。`
      );
    }
  } else if (view.kind === 'aim') {
    const ready = view.charging && view.charge >= view.minCharge;
    const key = `aim:${ready}:${view.inTolerance}`;
    if (key !== previous.key) {
      previous.key = key;
      if (ready && view.inTolerance) announce('蓄能已满且准星对准目标，可以发射。');
      else if (ready) announce('蓄能已满，准星尚未对准目标。');
    }
  } else if (view.kind === 'steer') {
    const key = `steer:${view.gatesPassed}`;
    if (key !== previous.key) {
      previous.key = key;
      if (view.gatesPassed > 0) announce(`已穿过第 ${view.gatesPassed} 个缺口。`);
    }
    if (view.variant === 'escape' && view.lead < view.maxLead * 0.35 && !previous.leadWarned) {
      previous.leadWarned = true;
      announce('二维化边界正在逼近。');
    }
  } else if (view.kind === 'ledger') {
    const key = `ledger:${view.assigned}`;
    if (key !== previous.key) {
      previous.key = key;
      if (view.assigned === view.total) announce('全部物品已归位，可以提交账本。');
    }
  }
}

export function createMinigameView(interaction, callbacks = {}) {
  const game = createMinigame(interaction);
  let container = null;
  let canvas = null;
  let ctx = null;
  let controlsFieldset = null;
  let hudEl = null;
  let liveEl = null;
  let resultEl = null;
  let attached = false;
  let destroyed = false;
  let raf = 0;
  let lastTs = 0;
  let clock = 0;
  let lastStatus = game.status;
  let failureRecorded = false;
  let winTimer = 0;
  let winNotified = false;
  let lastHud = '';
  let lastLive = '';
  const milestoneState = { key: '', leadWarned: false };
  let lastLedgerSignature = '';
  let chargingByButton = false;
  let heldButtons = new Set();
  let reduceMotion = false;
  let mediaQuery = null;
  let lastBoundsKey = '';

  function isPlaying() {
    return game.status === 'playing';
  }

  function announce(message) {
    if (!liveEl) return;
    if (!message || message === lastLive) return;
    lastLive = message;
    liveEl.textContent = message;
  }

  function mapPointer(event) {
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * MG_WIDTH, 0, MG_WIDTH),
      y: clamp(((event.clientY - rect.top) / rect.height) * MG_HEIGHT, 0, MG_HEIGHT)
    };
  }

  function syncResultPanel() {
    if (!resultEl) return;
    if (game.status === 'failed') {
      const message = resultEl.querySelector('[data-result-message]');
      const hint = resultEl.querySelector('[data-result-hint]');
      const title = resultEl.querySelector('[data-result-title]');
      if (title) title.textContent = '操作未完成';
      if (message) message.textContent = game.message || '操作失败，再试一次。';
      if (hint) hint.textContent = interaction.hint || '';
      resultEl.hidden = false;
      resultEl.dataset.state = 'failed';
    } else if (game.status === 'won') {
      const message = resultEl.querySelector('[data-result-message]');
      const hint = resultEl.querySelector('[data-result-hint]');
      const title = resultEl.querySelector('[data-result-title]');
      if (title) title.textContent = '操作完成';
      if (message) message.textContent = interaction.success || '操作完成。';
      if (hint) hint.textContent = '正在归档场景…';
      resultEl.hidden = false;
      resultEl.dataset.state = 'won';
    } else {
      resultEl.hidden = true;
      delete resultEl.dataset.state;
    }
  }

  function scheduleWin() {
    if (winNotified || winTimer) return;
    const delay = reduceMotion ? 320 : 760;
    winTimer = window.setTimeout(() => {
      winTimer = 0;
      if (destroyed || winNotified) return;
      winNotified = true;
      if (callbacks.onWin) callbacks.onWin();
    }, delay);
  }

  function syncStatus(callFailCallback) {
    if (game.status === lastStatus) {
      if (game.status === 'won' && !winTimer && !winNotified && attached) scheduleWin();
      return;
    }
    lastStatus = game.status;
    if (game.status === 'failed') {
      if (callFailCallback !== false && !failureRecorded) {
        failureRecorded = true;
        if (callbacks.onFail) callbacks.onFail(game.message || '操作失败');
      }
      announce(`${game.message || '操作失败'} ${interaction.hint || ''}`.trim());
      syncResultPanel();
    } else if (game.status === 'won') {
      announce(interaction.success || '操作完成。');
      syncResultPanel();
      scheduleWin();
    } else {
      syncResultPanel();
    }
  }

  function runInput(fn) {
    if (!isPlaying()) return;
    fn();
    syncStatus();
    drawNow();
    syncUi();
  }

  function drawNow() {
    if (!ctx) return;
    drawMinigame(ctx, game, { time: clock, reducedMotion: reduceMotion });
  }

  function syncHud() {
    if (!hudEl) return;
    const text = visibleHudText(game);
    if (text !== lastHud) {
      lastHud = text;
      hudEl.textContent = text;
    }
  }

  function syncControls() {
    if (!controlsFieldset) return;
    const view = game.view();
    const shouldDisable = view.status !== 'playing';
    if (controlsFieldset.disabled !== shouldDisable) controlsFieldset.disabled = shouldDisable;

    if (view.kind === 'tune') {
      const freqInput = controlsFieldset.querySelector('input[data-param="freq"]');
      const phaseInput = controlsFieldset.querySelector('input[data-param="phase"]');
      const freqOut = controlsFieldset.querySelector('output[data-out="freq"]');
      const phaseOut = controlsFieldset.querySelector('output[data-out="phase"]');
      if (freqInput && document.activeElement !== freqInput) freqInput.value = view.freq.toFixed(1);
      if (phaseInput && document.activeElement !== phaseInput) phaseInput.value = view.phase.toFixed(1);
      if (freqOut) freqOut.textContent = view.freq.toFixed(1);
      if (phaseOut) phaseOut.textContent = view.phase.toFixed(1);
    } else if (view.kind === 'wires') {
      view.wires.forEach((wire) => {
        const input = controlsFieldset.querySelector(`input[data-wire="${wire.index}"]`);
        const out = controlsFieldset.querySelector(`output[data-out="wire-${wire.index}"]`);
        if (input && document.activeElement !== input) input.value = wire.value.toFixed(1);
        if (out) out.textContent = wire.aligned ? '已对准' : wire.value.toFixed(1);
      });
    } else if (view.kind === 'ledger') {
      const signature = view.items.map((item) => `${item.id}:${item.zone || '-'}`).join('|') + `|${view.canSubmit}`;
      if (signature !== lastLedgerSignature) {
        lastLedgerSignature = signature;
        controlsFieldset.querySelectorAll('button[data-assign]').forEach((button) => {
          const id = button.dataset.assign;
          const zone = button.dataset.zone;
          const item = view.items.find((entry) => entry.id === id);
          button.setAttribute('aria-pressed', String(Boolean(item && item.zone === zone)));
        });
        const submit = controlsFieldset.querySelector('[data-mg-action="submit"]');
        if (submit) submit.disabled = !view.canSubmit;
      }
    } else if (view.kind === 'locate') {
      controlsFieldset.querySelectorAll('button[data-star]').forEach((button) => {
        button.classList.toggle('selected', view.selectedId === button.dataset.star);
      });
    }
  }

  function syncUi() {
    syncHud();
    syncControls();
    if (game.status === 'playing') {
      announceMilestone(game, milestoneState, announce);
    }
  }

  // ---------- 输入事件 ----------

  function handlePointerDown(event) {
    if (!canvas || !isPlaying()) return;
    event.preventDefault();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // 某些环境不支持 pointer capture，忽略即可
    }
    canvas.focus({ preventScroll: true });
    const point = mapPointer(event);
    runInput(() => game.pointerDown(point.x, point.y));
  }

  function handlePointerMove(event) {
    if (!canvas) return;
    event.preventDefault();
    const point = mapPointer(event);
    runInput(() => game.pointerMove(point.x, point.y));
  }

  function handlePointerUp(event) {
    if (!canvas) return;
    event.preventDefault();
    const point = mapPointer(event);
    runInput(() => game.pointerUp(point.x, point.y));
  }

  function isTypingTarget(target) {
    return target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
  }

  function isNativeActivation(target, key) {
    return (
      target instanceof Element &&
      Boolean(target.closest('button, a')) &&
      (key === ' ' || key === 'Enter')
    );
  }

  function handleKeyDown(event) {
    if (!attached || destroyed) return;
    if (document.body.classList.contains('cutscene-open')) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    if (isNativeActivation(event.target, event.key)) return;
    if (!isPlaying()) return;
    const normalized = event.key === 'Spacebar' ? ' ' : event.key;
    if (HOLD_KEYS.includes(normalized) || ['Space', 'w', 'a', 's', 'd'].includes(event.key)) {
      const key = normalized === 'Space' ? ' ' : normalized;
      event.preventDefault();
      runInput(() => game.keyDown(key));
    } else if (event.key >= '1' && event.key <= '9') {
      runInput(() => game.keyDown(event.key));
    } else if (event.key === 'Escape') {
      return;
    } else if (['r', 'R'].includes(event.key)) {
      if (game.kind === 'ledger') return;
    } else {
      runInput(() => game.keyDown(normalized));
    }
  }

  function handleKeyUp(event) {
    if (!attached || destroyed) return;
    if (document.body.classList.contains('cutscene-open')) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    if (isNativeActivation(event.target, event.key)) return;
    const normalized = event.key === 'Spacebar' ? ' ' : event.key;
    if (normalized === ' ' || normalized === 'Enter' || normalized.startsWith('Arrow') || ['w', 'a', 's', 'd'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      const key = normalized === 'Space' ? ' ' : normalized;
      runInput(() => game.keyUp(key));
    }
  }

  function handleContainerInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'range') return;
    if (!isPlaying()) return;
    if (target.dataset.param) {
      runInput(() => game.action('set-param', { param: target.dataset.param, value: Number(target.value) }));
    } else if (target.dataset.wire !== undefined) {
      const index = Number(target.dataset.wire);
      runInput(() => {
        game.action('select-wire', { index });
        game.action('set-wire', { index, value: Number(target.value) });
      });
    }
  }

  function handleContainerClick(event) {
    const target = event.target instanceof Element ? event.target.closest('[data-mg-action], [data-star], [data-assign], [data-mg-retry]') : null;
    if (!target) return;
    if (target.hasAttribute('data-mg-retry')) {
      retryRun();
      return;
    }
    if (target.dataset.star) {
      runInput(() => game.action('select-star', { id: target.dataset.star }));
      return;
    }
    if (target.dataset.assign) {
      runInput(() => {
        const zone = target.dataset.zone;
        const itemId = target.dataset.assign;
        const view = game.view();
        const item = view.items.find((entry) => entry.id === itemId);
        const next = item && item.zone === zone ? null : zone;
        game.action('assign', { id: itemId, zone: next });
      });
      return;
    }
    const action = target.dataset.mgAction;
    if (action === 'reset') {
      resetRun();
    } else if (action === 'cut' || action === 'submit') {
      runInput(() => game.action(action));
    }
  }

  function bindHoldControls() {
    if (!container) return;
    container.querySelectorAll('[data-mg-hold="charge"]').forEach((button) => {
      const start = () => {
        if (!isPlaying()) return;
        chargingByButton = true;
        runInput(() => game.action('charge-start'));
      };
      const end = () => {
        if (!chargingByButton) return;
        chargingByButton = false;
        runInput(() => game.action('charge-end'));
      };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          // ignore
        }
        start();
      });
      button.addEventListener('pointerup', end);
      button.addEventListener('pointercancel', end);
      button.addEventListener('keydown', (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat) start();
      });
      button.addEventListener('keyup', (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        end();
      });
      button.addEventListener('click', (event) => {
        // 键盘/辅助技术的 click（detail=0）作为一次完整充能发射
        if (event.detail === 0 && isPlaying()) {
          runInput(() => game.action('fire'));
        }
      });
    });

    container.querySelectorAll('[data-mg-key]').forEach((button) => {
      const key = button.dataset.mgKey;
      const press = () => {
        if (!isPlaying()) return;
        heldButtons.add(key);
        runInput(() => game.action('set-key', { key, down: true }));
      };
      const release = () => {
        if (!heldButtons.has(key)) return;
        heldButtons.delete(key);
        runInput(() => game.action('set-key', { key, down: false }));
      };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          // ignore
        }
        press();
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('keydown', (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat) press();
      });
      button.addEventListener('keyup', (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        release();
      });
    });
  }

  function releaseHeld() {
    if (chargingByButton) {
      chargingByButton = false;
      if (isPlaying()) runInput(() => game.action('charge-end'));
    }
    if (heldButtons.size > 0) {
      const keys = [...heldButtons];
      heldButtons.clear();
      if (isPlaying()) {
        runInput(() => {
          keys.forEach((key) => game.action('set-key', { key, down: false }));
        });
      }
    }
  }

  function retryRun() {
    if (winTimer) {
      window.clearTimeout(winTimer);
      winTimer = 0;
    }
    failureRecorded = false;
    winNotified = false;
    if (game.retry) game.retry();
    else game.reset();
    lastStatus = game.status;
    lastLive = '';
    milestoneState.key = '';
    milestoneState.leadWarned = false;
    syncResultPanel();
    announce('重新开始。');
    drawNow();
    syncUi();
    if (canvas) canvas.focus({ preventScroll: true });
  }

  function resetRun() {
    if (winTimer) {
      window.clearTimeout(winTimer);
      winTimer = 0;
    }
    failureRecorded = false;
    winNotified = false;
    game.reset();
    lastStatus = game.status;
    lastLive = '';
    milestoneState.key = '';
    milestoneState.leadWarned = false;
    syncResultPanel();
    drawNow();
    syncUi();
    if (canvas) canvas.focus({ preventScroll: true });
  }

  // ---------- 生命周期 ----------

  function attach(nextContainer) {
    if (destroyed) return;
    if (attached) detach();
    container = nextContainer;
    if (!container) return;
    container.innerHTML = `
      <div class="mg-canvas-wrap">
        <canvas class="mg-canvas" role="img" tabindex="0" aria-label="${escapeHtml(canvasLabel(interaction))}"></canvas>
      </div>
      <div class="mg-hud" aria-hidden="true"></div>
      <div class="mg-live sr-only" aria-live="polite"></div>
      <div class="mg-result" data-mg-result hidden role="status">
        <p class="mg-result-title" data-result-title></p>
        <p class="mg-result-message" data-result-message></p>
        <p class="mg-result-hint" data-result-hint></p>
        <button type="button" class="btn btn-primary mg-btn" data-mg-retry>重新尝试</button>
      </div>
      <fieldset class="mg-controls">
        ${buildControlsHtml(interaction)}
      </fieldset>
    `;
    canvas = container.querySelector('canvas');
    ctx = canvas ? canvas.getContext('2d') : null;
    controlsFieldset = container.querySelector('.mg-controls');
    hudEl = container.querySelector('.mg-hud');
    liveEl = container.querySelector('.mg-live');
    resultEl = container.querySelector('[data-mg-result]');

    if (mediaQuery) mediaQuery.removeEventListener?.('change', onMotionChange);
    mediaQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    reduceMotion = Boolean(mediaQuery && mediaQuery.matches);
    if (mediaQuery && mediaQuery.addEventListener) mediaQuery.addEventListener('change', onMotionChange);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas) {
      canvas.width = Math.round(MG_WIDTH * dpr);
      canvas.height = Math.round(MG_HEIGHT * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointermove', handlePointerMove);
      canvas.addEventListener('pointerup', handlePointerUp);
      canvas.addEventListener('pointercancel', handlePointerUp);
    }
    container.addEventListener('input', handleContainerInput);
    container.addEventListener('click', handleContainerClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('pointerup', releaseHeld);
    window.addEventListener('pointercancel', releaseHeld);
    bindHoldControls();

    attached = true;
    lastTs = 0;
    lastHud = '';
    lastLedgerSignature = '';
    lastBoundsKey = '';
    syncResultPanel();
    syncUi();
    drawNow();

    if (game.status === 'won') scheduleWin();
    // 失败状态在重挂载时已展示面板，不重复回调
    lastStatus = game.status;
    raf = window.requestAnimationFrame(frame);
  }

  function detach() {
    if (!attached) return;
    attached = false;
    window.cancelAnimationFrame(raf);
    raf = 0;
    if (winTimer) {
      window.clearTimeout(winTimer);
      winTimer = 0;
    }
    if (canvas) {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerUp);
    }
    if (container) {
      container.removeEventListener('input', handleContainerInput);
      container.removeEventListener('click', handleContainerClick);
    }
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    window.removeEventListener('pointerup', releaseHeld);
    window.removeEventListener('pointercancel', releaseHeld);
    if (mediaQuery && mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', onMotionChange);
    mediaQuery = null;
    chargingByButton = false;
    heldButtons.clear();
    canvas = null;
    ctx = null;
    controlsFieldset = null;
    hudEl = null;
    liveEl = null;
    resultEl = null;
    container = null;
  }

  function destroy() {
    if (destroyed) return;
    detach();
    destroyed = true;
  }

  function onMotionChange(event) {
    reduceMotion = Boolean(event.matches);
    drawNow();
  }

  function frame(ts) {
    if (!attached || destroyed) return;
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    dt = clamp(dt, 0, 0.05);
    clock += dt;
    if (isPlaying()) {
      game.step(dt);
      syncStatus();
    }
    drawNow();
    syncUi();
    if (attached && !destroyed) raf = window.requestAnimationFrame(frame);
  }

  return {
    game,
    attach,
    detach,
    destroy
  };
}
