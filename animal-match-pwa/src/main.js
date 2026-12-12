/**
 * 启动与游戏循环：idle → swapping → resolving → settling → idle，结算期间锁输入。
 */

import './styles.css';
import { collapseAndRefill, findMatches, isAdjacent, swapCells } from './game/board.js';
import { generateBoard, hasMove, levelParams, shuffleBoard } from './game/level.js';
import { layerScore } from './game/scoring.js';
import { THEMES, getTheme, themeIds } from './assets/themes/index.js';
import { loadProgress, loadSettings, saveProgress, saveSettings } from './storage.js';
import { createRenderer } from './ui/render.js';
import { bindBoardInput } from './ui/input.js';
import { buildThemeCards } from './ui/themePicker.js';
import { createAudio } from './audio.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const el = {
  board: document.getElementById('board'),
  level: document.getElementById('hud-level'),
  target: document.getElementById('hud-target'),
  score: document.getElementById('hud-score'),
  moves: document.getElementById('hud-moves'),
  scoreBar: document.getElementById('score-bar'),
  scoreFill: document.getElementById('score-fill'),
  combo: document.getElementById('combo'),
  toast: document.getElementById('toast'),
  btnRestart: document.getElementById('btn-restart'),
  btnSettings: document.getElementById('btn-settings'),
  btnBest: document.getElementById('btn-best'),
  pick: document.getElementById('overlay-pick'),
  pickCards: document.getElementById('pick-cards'),
  settings: document.getElementById('overlay-settings'),
  settingsThemes: document.getElementById('settings-themes'),
  settingsStats: document.getElementById('settings-stats'),
  settingsClose: document.getElementById('settings-close'),
  soundToggle: document.getElementById('sound-toggle'),
  result: document.getElementById('overlay-result'),
  resultTitle: document.getElementById('result-title'),
  resultText: document.getElementById('result-text'),
  resultPrimary: document.getElementById('result-primary'),
  resultSecondary: document.getElementById('result-secondary'),
};

const progress = loadProgress(themeIds());
const prefs = loadSettings();
const audio = createAudio(() => prefs.sound);
const renderer = createRenderer(el.board);

const state = {
  phase: 'idle',
  level: progress.level,
  params: null,
  board: null,
  score: 0,
  movesLeft: 0,
  bestScore: progress.bestScore,
  cleared: progress.cleared,
  theme: null,
  selection: null,
};

let comboTimer = 0;
let toastTimer = 0;

/* ---------- 展示 ---------- */

function updateHud() {
  el.level.textContent = String(state.level);
  el.target.textContent = String(state.params ? state.params.target : 0);
  el.score.textContent = String(state.score);
  el.moves.textContent = String(state.movesLeft);

  const pct = state.params ? Math.min(100, (state.score / state.params.target) * 100) : 0;
  el.scoreFill.style.width = `${pct.toFixed(1)}%`;
  el.scoreBar.setAttribute('aria-valuenow', String(Math.round(pct)));

  el.btnBest.textContent = `最高分 ${state.bestScore}`;
  if (!el.settings.hidden) refreshSettings();
}

function showToast(text) {
  el.toast.textContent = text;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
}

function showCombo(layer) {
  el.combo.textContent = `连击 ×${Math.min(layer, 8)}`;
  el.combo.classList.add('show');
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => el.combo.classList.remove('show'), 900);
}

function setSelection(index) {
  state.selection = Number.isInteger(index) ? index : null;
  renderer.setSelection(state.selection);
}

/* ---------- 存档 ---------- */

function persist(extra = {}) {
  saveProgress({
    theme: state.theme ? state.theme.id : null,
    level: state.level,
    bestScore: state.bestScore,
    cleared: state.cleared,
    ...extra,
  });
}

/* ---------- 主题 ---------- */

function applyTheme(id, { silent = false } = {}) {
  const theme = getTheme(id);
  if (!theme) return false;
  if (!silent && state.phase !== 'idle') {
    showToast('等棋盘结算完再换主题');
    return false;
  }
  state.theme = theme;
  renderer.setTheme(theme);
  if (state.board) renderer.render(state.board);
  return true;
}

function refreshSettings() {
  const locked = state.phase !== 'idle';
  el.settingsThemes.replaceChildren(
    buildThemeCards(THEMES, {
      currentId: state.theme ? state.theme.id : null,
      previewCount: 3,
      onSelect: (id) => {
        if (state.phase !== 'idle') {
          showToast('等棋盘结算完再换主题');
          return;
        }
        if (applyTheme(id)) {
          persist();
          refreshSettings();
        }
      },
    })
  );
  for (const card of el.settingsThemes.querySelectorAll('.theme-card')) card.disabled = locked;
  el.soundToggle.checked = prefs.sound;
  el.settingsStats.textContent = `最高分 ${state.bestScore} · 已通关 ${state.cleared} 关 · 当前第 ${state.level} 关`;
}

/* ---------- 弹层 ---------- */

function hideResult() {
  el.result.hidden = true;
}

function showResult({ title, text, primary, secondary }) {
  el.resultTitle.textContent = title;
  el.resultText.textContent = text;
  el.resultPrimary.textContent = primary.label;
  el.resultPrimary.onclick = primary.onClick;
  if (secondary) {
    el.resultSecondary.hidden = false;
    el.resultSecondary.textContent = secondary.label;
    el.resultSecondary.onclick = secondary.onClick;
  } else {
    el.resultSecondary.hidden = true;
    el.resultSecondary.onclick = null;
  }
  el.result.hidden = false;
}

/* ---------- 关卡 ---------- */

function startLevel(level) {
  state.level = Math.max(1, Math.min(9999, Math.floor(Number(level)) || 1));
  state.params = levelParams(state.level);
  state.board = generateBoard(state.params.kinds);
  state.score = 0;
  state.movesLeft = state.params.moves;
  state.phase = 'idle';
  setSelection(null);
  renderer.lock(false);
  renderer.render(state.board);
  hideResult();
  updateHud();
}

function onWin() {
  state.phase = 'levelEnd';
  state.cleared = Math.max(state.cleared, state.level);
  // 立刻把关卡推进记录下来，避免过关后关掉应用又回到本关
  persist({ level: state.level + 1 });
  audio.play('win');
  updateHud();
  const next = levelParams(state.level + 1);

  showResult({
    title: `第 ${state.level} 关通关`,
    text: `本关 ${state.score} 分，达成目标 ${state.params.target} 分。下一关目标 ${next.target} 分 / ${next.moves} 步。`,
    primary: {
      label: `进入第 ${state.level + 1} 关`,
      onClick: () => {
        hideResult();
        startLevel(state.level + 1);
        persist();
      },
    },
    secondary: {
      label: '重玩本关',
      onClick: () => {
        hideResult();
        startLevel(state.level);
        persist();
      },
    },
  });
}

function onLose() {
  state.phase = 'levelEnd';
  persist();
  audio.play('fail');
  updateHud();

  showResult({
    title: '步数用尽',
    text: `本关 ${state.score} 分，还差 ${Math.max(0, state.params.target - state.score)} 分。最高分 ${state.bestScore} 与已通关数已保留。`,
    primary: {
      label: '重试本关',
      onClick: () => {
        hideResult();
        startLevel(state.level);
        persist();
      },
    },
    secondary: { label: '查看棋盘', onClick: () => hideResult() },
  });
}

/* ---------- 结算 ---------- */

async function resolveBoard() {
  state.phase = 'resolving';
  let layer = 1;
  let matches = findMatches(state.board);
  let guard = 0;

  while (matches.length > 0 && guard < 40) {
    guard += 1;
    state.score += layerScore(matches.length, layer);
    updateHud();
    audio.play(layer > 1 ? 'combo' : 'match');
    if (layer >= 2) showCombo(layer);

    await renderer.animateClear(matches);
    const { drops, fills } = collapseAndRefill(state.board, matches, state.params.kinds);
    await renderer.animateDrop(drops, fills, state.board);

    matches = findMatches(state.board);
    layer += 1;
  }

  state.phase = 'settling';
  renderer.render(state.board);

  if (!hasMove(state.board)) {
    showToast('没有可消的组合，自动洗牌（不扣步数）');
    await sleep(160);
    state.board = shuffleBoard(state.board, state.params.kinds);
    audio.play('shuffle');
    await renderer.animateShuffle(state.board);
    renderer.render(state.board);
  }

  if (state.score > state.bestScore) state.bestScore = state.score;
  persist();
  updateHud();

  if (state.score >= state.params.target) {
    await sleep(180);
    onWin();
    return;
  }
  if (state.movesLeft <= 0) {
    await sleep(180);
    onLose();
    return;
  }

  state.phase = 'idle';
  renderer.lock(false);
}

async function attemptSwap(a, b) {
  if (state.phase !== 'idle' || !state.board) return;
  if (!isAdjacent(a, b)) {
    setSelection(null);
    return;
  }

  state.phase = 'swapping';
  setSelection(null);
  renderer.lock(true);

  renderer.swapVisual(a, b);
  await renderer.settleSwap(a, b);
  swapCells(state.board, a, b);

  if (findMatches(state.board).length === 0) {
    renderer.swapVisualBack(a, b);
    await renderer.settleSwap(a, b);
    swapCells(state.board, a, b);
    renderer.render(state.board);
    renderer.shake(a, b);
    audio.play('invalid');
    showToast('这一步没有消除，换个方向试试');
    state.phase = 'idle';
    renderer.lock(false);
    return;
  }

  state.movesLeft = Math.max(0, state.movesLeft - 1);
  audio.play('swap');
  updateHud();
  await resolveBoard();
}

/* ---------- 输入 ---------- */

function handleTap(index) {
  if (state.phase !== 'idle' || !state.theme) return;
  if (state.selection === null) {
    setSelection(index);
    return;
  }
  if (state.selection === index) {
    setSelection(null);
    return;
  }
  if (isAdjacent(state.selection, index)) {
    const from = state.selection;
    setSelection(null);
    attemptSwap(from, index);
    return;
  }
  // 非相邻：按规格只取消选中，棋盘与步数都不变
  setSelection(null);
}

/* ---------- 首次主题选择 ---------- */

function showPicker() {
  el.pickCards.replaceChildren(
    buildThemeCards(THEMES, {
      currentId: null,
      previewCount: 3,
      onSelect: (id) => {
        if (!applyTheme(id, { silent: true })) return;
        el.pick.hidden = true;
        startLevel(state.level);
        persist();
      },
    })
  );
  el.pick.hidden = false;
}

/* ---------- 事件绑定 ---------- */

function bindEvents() {
  bindBoardInput(el.board, {
    canInteract: () => state.phase === 'idle',
    onFirstGesture: () => audio.unlock(),
    onTap: handleTap,
    onSwipe: (from, to) => {
      attemptSwap(from, to);
    },
  });

  el.btnRestart.addEventListener('click', () => {
    if (state.phase !== 'idle' && state.phase !== 'levelEnd') return;
    startLevel(state.level);
    persist();
    showToast(`已重开第 ${state.level} 关`);
  });

  el.btnSettings.addEventListener('click', () => {
    refreshSettings();
    el.settings.hidden = false;
  });

  el.settingsClose.addEventListener('click', () => {
    el.settings.hidden = true;
  });

  el.btnBest.addEventListener('click', () => {
    showToast(`最高分 ${state.bestScore} · 已通关 ${state.cleared} 关`);
  });

  el.soundToggle.addEventListener('change', () => {
    prefs.sound = el.soundToggle.checked;
    saveSettings({ sound: prefs.sound });
    if (prefs.sound) {
      audio.unlock();
      audio.play('match');
    }
  });
}

/* ---------- 启动 ---------- */

function boot() {
  bindEvents();

  const savedTheme = progress.theme && THEMES.some((theme) => theme.id === progress.theme)
    ? progress.theme
    : null;

  applyTheme(savedTheme || THEMES[0].id, { silent: true });
  startLevel(state.level);

  if (!savedTheme) showPicker();
  else persist();
}

boot();
