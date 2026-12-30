/**
 * 九章数独 · 主界面与交互控制
 * 纯逻辑在 core/ 与 data/，这里负责游戏状态机、计时、渲染、弹层与本地持久化。
 */

import './js/portal-return.js';
import './styles.css';
import './extras.css';

import { DEFAULT_DIFFICULTY, DIFFICULTIES, getDifficulty } from './core/difficulty.js';
import { generatePuzzle } from './core/generator.js';
import { peersOf, rowOf, colOf, boxOf } from './core/sudoku.js';
import {
  applyHint,
  createGame,
  eraseCell,
  inputDigit,
  isComplete,
  moveSelection,
  redo,
  selectCell,
  setPaused,
  toggleNotesMode,
  undo,
} from './core/game.js';

import {
  buildBackup,
  clearAllData,
  loadCurrentGame,
  loadSettings,
  loadStats,
  restoreBackup,
  saveCurrentGame,
  saveSettings,
  saveStats,
} from './data/storage.js';
import {
  generateDailyPuzzle,
  getDailyMeta,
  getDailyRecord,
  getDailyStreak,
  getDateKey,
  getLastNDays,
} from './data/daily.js';
import { getBestMs, getWinRate, recordGameResult, recordGameStart } from './data/stats.js';
import { ACHIEVEMENTS } from './data/achievements.js';

import { createAudio, vibrate } from './audio.js';

/* ---------- 图标（静态无外部请求） ---------- */

const ICON_PAUSE =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
const ICON_PLAY =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 5.8 18 12l-9.5 6.2z"/></svg>';

const THEME_COLORS = {
  light: '#E9EFEA',
  dark: '#0F1D1E',
};

const HINT_LABELS = {
  'naked-single': '唯一候选',
  'hidden-single': '唯一位置',
  'fix-error': '先修正',
  reveal: '直接揭示',
};

const PLAY_TIP_DEFAULT = '选中空格后点数字，或直接用键盘 1–9 填写；N 可切换笔记模式。';
const PLAY_TIP_NOTES = '笔记模式：点数字记下候选数，再点一次取消；填对后同区的相关笔记会自动清除。';

/* ---------- DOM 引用 ---------- */

const $ = (id) => document.getElementById(id);

const el = {};
let cellEls = [];
let numKeys = [];
let diffOptions = [];
let themeRadios = [];

/* ---------- 运行时状态 ---------- */

let settings = null;
let stats = null;
let game = null;
let audio = null;

let runningSince = null;
let clockHandle = null;
let toastTimer = 0;
let cellAnimTimer = 0;
let hintIndex = null;
let revealWrong = false;
let winDialogHandled = false;
let selectedNewDifficulty = DEFAULT_DIFFICULTY;
let dailyDialogDateKey = null;
let confirmAction = null;
let lastPauseState = null;

/* ---------- 通用小工具 ---------- */

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatTime(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

function formatLong(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  if (total === 0) return '—';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} 小时 ${m} 分`;
  if (m > 0) return `${m} 分 ${s} 秒`;
  return `${s} 秒`;
}

function showToast(message, duration = 2200) {
  if (!el.toast) return;
  window.clearTimeout(toastTimer);
  el.toast.textContent = message;
  el.toast.hidden = false;
  el.toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => {
    el.toast.classList.remove('is-visible');
    el.toast.hidden = true;
  }, duration);
}

function setBackupStatus(message, isError = false) {
  if (!el.backupStatus) return;
  el.backupStatus.textContent = message;
  el.backupStatus.classList.toggle('is-error', Boolean(isError));
  el.backupStatus.classList.toggle('is-success', Boolean(message) && !isError);
}

function syncModalClass() {
  const anyOpen = Boolean(document.querySelector('dialog[open]'));
  document.documentElement.classList.toggle('modal-open', anyOpen);
}

function openDialog(dialog) {
  if (!dialog) return;
  if (!dialog.open) dialog.showModal();
  syncModalClass();
}

function closeDialog(dialog) {
  if (dialog && dialog.open) dialog.close();
  syncModalClass();
}

function closeAllDialogs() {
  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  syncModalClass();
}

function bindBackdropClose(dialog, customClose) {
  if (!dialog) return;
  let downTarget = null;
  dialog.addEventListener('pointerdown', (event) => {
    downTarget = event.target;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog || downTarget !== dialog) {
      downTarget = null;
      return;
    }
    downTarget = null;
    if (customClose) customClose();
    else closeDialog(dialog);
  });
  dialog.addEventListener('close', syncModalClass);
}

/* ---------- 计时 ---------- */

function currentElapsed() {
  if (!game) return 0;
  return game.elapsedMs + (runningSince !== null ? Date.now() - runningSince : 0);
}

function updateTimerDisplay() {
  if (el.timer && game) el.timer.textContent = formatTime(currentElapsed());
}

function startClock() {
  if (!game || game.status !== 'playing' || game.paused || runningSince !== null) return;
  runningSince = Date.now();
  if (!clockHandle) clockHandle = window.setInterval(updateTimerDisplay, 250);
  updateTimerDisplay();
}

function commitClock() {
  if (game && runningSince !== null) {
    game.elapsedMs += Date.now() - runningSince;
    runningSince = null;
  }
  updateTimerDisplay();
}

function stopClock() {
  commitClock();
  if (clockHandle) {
    window.clearInterval(clockHandle);
    clockHandle = null;
  }
}

function saveCurrent() {
  if (!game) return;
  const snapshot = { ...game, elapsedMs: currentElapsed() };
  saveCurrentGame(snapshot);
}

/* ---------- 主题 ---------- */

function effectiveTheme() {
  const pref = settings?.theme || 'system';
  if (pref === 'light' || pref === 'dark') return pref;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme() {
  const theme = effectiveTheme();
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themePref = settings?.theme || 'system';
  const meta = $('theme-color');
  if (meta) meta.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.light);
}

/* ---------- 棋盘 ---------- */

function initBoard() {
  if (!el.board) return;
  const fragment = document.createDocumentFragment();
  cellEls = [];
  for (let i = 0; i < 81; i += 1) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cell';
    btn.setAttribute('role', 'gridcell');
    btn.dataset.index = String(i);
    btn.dataset.row = String(rowOf(i));
    btn.dataset.col = String(colOf(i));
    btn.dataset.box = String(boxOf(i));

    const valueEl = document.createElement('span');
    valueEl.className = 'cell-value';

    const notesBox = document.createElement('span');
    notesBox.className = 'cell-notes';
    notesBox.setAttribute('aria-hidden', 'true');
    const noteEls = [];
    for (let n = 1; n <= 9; n += 1) {
      const note = document.createElement('span');
      note.className = 'note';
      note.dataset.note = String(n);
      notesBox.append(note);
      noteEls.push(note);
    }

    btn.append(valueEl, notesBox);
    fragment.append(btn);
    cellEls.push({ btn, valueEl, notesBox, noteEls });
  }
  el.board.replaceChildren(fragment);
}

function buildCellLabel(index, { given, value, notesMask, error, selected, isHint, paused }) {
  const parts = [`第 ${rowOf(index) + 1} 行第 ${colOf(index) + 1} 列`];
  if (given) parts.push('给定数字');
  if (value) {
    parts.push(String(value));
    if (!given) parts.push('已填');
  } else {
    parts.push('空');
    if (notesMask) {
      const notes = [];
      for (let n = 1; n <= 9; n += 1) {
        if (notesMask & (1 << (n - 1))) notes.push(String(n));
      }
      if (notes.length) parts.push(`笔记 ${notes.join(' ')}`);
    }
  }
  if (error) parts.push('错误');
  if (isHint) parts.push('提示位置');
  if (selected) parts.push('已选中');
  if (paused) parts.push('已暂停');
  return parts.join('，');
}

function renderBoard() {
  if (!el.board || !game) return;
  const selected = game.selected;
  const selectedValue = selected != null ? game.board[selected] : 0;
  const peerSet = selected != null ? new Set(peersOf(selected)) : null;
  const flashWrong = revealWrong && !settings.autoCheck;

  for (let i = 0; i < 81; i += 1) {
    const refs = cellEls[i];
    if (!refs) continue;
    const value = game.board[i];
    const given = game.puzzle[i] !== 0;
    const notesMask = value ? 0 : game.notes[i] || 0;
    const isSelected = selected === i;
    const isPeer = Boolean(peerSet && peerSet.has(i)) && !isSelected;
    const isSame = selectedValue > 0 && value === selectedValue && !isSelected;
    const wrong = value !== 0 && value !== game.solution[i];
    const isError = wrong && (settings.autoCheck || flashWrong);
    const isHint = hintIndex === i && !game.paused;

    refs.btn.classList.toggle('is-given', given);
    refs.btn.classList.toggle('is-user', !given && value !== 0);
    refs.btn.classList.toggle('has-value', value !== 0);
    refs.btn.classList.toggle('is-empty', value === 0);
    refs.btn.classList.toggle('is-selected', isSelected);
    refs.btn.classList.toggle('is-peer', isPeer);
    refs.btn.classList.toggle('is-same', isSame);
    refs.btn.classList.toggle('is-error', isError);
    refs.btn.classList.toggle('is-hint', isHint);

    refs.valueEl.textContent = value ? String(value) : '';
    for (let n = 1; n <= 9; n += 1) {
      const on = Boolean(notesMask & (1 << (n - 1)));
      const noteEl = refs.noteEls[n - 1];
      noteEl.classList.toggle('is-on', on);
      noteEl.textContent = on ? String(n) : '';
    }

    refs.btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    refs.btn.tabIndex = (selected == null ? i === 0 : isSelected) ? 0 : -1;
    refs.btn.setAttribute(
      'aria-label',
      buildCellLabel(i, {
        given,
        value,
        notesMask,
        error: isError,
        selected: isSelected,
        isHint,
        paused: game.paused,
      }),
    );
  }

  el.board.classList.toggle('is-complete', game.status === 'won');
  el.board.classList.toggle('is-note-mode', Boolean(game.notesMode));
  el.board.setAttribute('aria-busy', 'false');

  if (el.boardFrame) el.boardFrame.classList.toggle('is-paused', Boolean(game.paused));
  if (el.pauseLayer) el.pauseLayer.hidden = !game.paused;
}

function popCell(index) {
  const refs = cellEls[index];
  if (!refs) return;
  refs.btn.classList.remove('is-pop');
  // 强制重排以便连续落子也能重播动画
  void refs.btn.offsetWidth;
  refs.btn.classList.add('is-pop');
  window.clearTimeout(cellAnimTimer);
  cellAnimTimer = window.setTimeout(() => refs.btn.classList.remove('is-pop'), 300);
}

function shakeCell(index) {
  const refs = cellEls[index];
  if (!refs) return;
  refs.btn.classList.remove('is-shaking');
  void refs.btn.offsetWidth;
  refs.btn.classList.add('is-shaking');
  window.setTimeout(() => refs.btn.classList.remove('is-shaking'), 380);
}

/* ---------- 顶栏 / 控件渲染 ---------- */

function syncPauseButton() {
  if (!el.btnPause || !game) return;
  const paused = Boolean(game.paused);
  const stateKey = game.status === 'won' ? 'won' : paused ? 'paused' : 'playing';
  if (lastPauseState !== stateKey) {
    el.btnPause.innerHTML = stateKey === 'paused' ? ICON_PLAY : ICON_PAUSE;
    lastPauseState = stateKey;
  }
  el.btnPause.disabled = game.status === 'won';
  el.btnPause.setAttribute('aria-pressed', paused ? 'true' : 'false');
  const label = game.status === 'won' ? '本局已完成' : paused ? '继续推演' : '暂停';
  el.btnPause.setAttribute('aria-label', label);
  el.btnPause.title = label;
  el.btnPause.classList.toggle('is-paused', paused);
}

function renderGameBar() {
  if (!game) return;
  const diff = getDifficulty(game.difficulty);
  if (el.difficultyLabel) el.difficultyLabel.textContent = diff.name;
  if (el.btnDifficulty) {
    el.btnDifficulty.dataset.level = diff.id;
    el.btnDifficulty.setAttribute(
      'aria-label',
      `当前难度 ${diff.name}，点击切换难度或开始新局`,
    );
  }
  if (el.modeLabel) {
    el.modeLabel.hidden = game.mode !== 'daily';
    if (game.mode === 'daily') {
      el.modeLabel.textContent = '每日一题';
      el.modeLabel.title = `每日一题 ${game.date || ''}`;
    } else {
      el.modeLabel.removeAttribute('title');
    }
  }
  if (el.mistakes) el.mistakes.textContent = settings.autoCheck ? String(game.mistakes) : '—';
  if (el.mistakeMetric) {
    el.mistakeMetric.title = settings.autoCheck
      ? '本局填错次数'
      : '已关闭即时判错，本局不计失误';
    el.mistakeMetric.setAttribute(
      'aria-label',
      settings.autoCheck ? `失误 ${game.mistakes} 次` : '失误未统计',
    );
    el.mistakeMetric.classList.toggle('is-muted', !settings.autoCheck);
    el.mistakeMetric.classList.toggle('has-mistakes', settings.autoCheck && game.mistakes > 0);
  }
  updateTimerDisplay();
  syncPauseButton();
}

function renderControls() {
  if (!game) return;
  const locked = Boolean(game.paused) || game.status !== 'playing';
  const selected = game.selected;
  const cellValue = selected != null ? game.board[selected] : 0;
  const cellNotes = selected != null ? game.notes[selected] : 0;
  const selectedGiven = selected != null && game.puzzle[selected] !== 0;

  if (el.btnUndo) el.btnUndo.disabled = locked || game.history.length === 0;
  if (el.btnRedo) el.btnRedo.disabled = locked || game.future.length === 0;
  if (el.btnErase) {
    el.btnErase.disabled = locked || selected == null || selectedGiven || (cellValue === 0 && !cellNotes);
  }
  if (el.btnHint) {
    el.btnHint.disabled = locked || isComplete(game.board, game.solution);
    el.btnHint.setAttribute('aria-label', `提示，本局已使用 ${game.hintsUsed || 0} 次`);
  }
  if (el.hintCount) {
    const used = game.hintsUsed || 0;
    el.hintCount.textContent = String(used);
    el.hintCount.classList.toggle('has-hints', used > 0);
  }
  if (el.btnNotes) {
    el.btnNotes.disabled = locked;
    el.btnNotes.classList.toggle('is-active', Boolean(game.notesMode));
    el.btnNotes.setAttribute('aria-pressed', game.notesMode ? 'true' : 'false');
    el.btnNotes.setAttribute('aria-label', game.notesMode ? '笔记模式已开启，点击关闭' : '切换笔记模式');
  }

  const counts = new Array(10).fill(0);
  for (let i = 0; i < 81; i += 1) {
    const v = game.board[i];
    if (v > 0 && v === game.solution[i]) counts[v] += 1;
  }
  for (const key of numKeys) {
    const digit = Number(key.dataset.digit);
    const remaining = Math.max(0, 9 - counts[digit]);
    key.disabled = locked || remaining === 0;
    key.classList.toggle('is-exhausted', remaining === 0);
    key.classList.toggle('is-active', !locked && cellValue === digit);
    key.setAttribute('aria-label', `填入 ${digit}，剩余 ${remaining} 个`);
    const countEl = key.querySelector('.num-count');
    if (countEl) countEl.textContent = String(remaining);
  }
}

function renderSidePanel() {
  if (!game) return;
  const todayKey = getDateKey();
  const meta = getDailyMeta(todayKey);
  const completed = stats?.daily?.completed || {};
  const record = getDailyRecord(stats, todayKey);
  const streak = getDailyStreak(completed, todayKey);
  const diff = getDifficulty(game.difficulty);
  const best = getBestMs(stats, game.difficulty);
  const rate = getWinRate(stats);

  if (el.sideDifficulty) {
    el.sideDifficulty.textContent = game.mode === 'daily' ? `${diff.name} · 每日一题` : diff.name;
  }
  if (el.sideBest) el.sideBest.textContent = best == null ? '—' : formatTime(best);
  if (el.sideDailyStreak) {
    el.sideDailyStreak.textContent = streak.todayDone
      ? `今日已解 · 连续 ${streak.current} 天`
      : `连续 ${streak.current} 天`;
  }
  if (el.dailyDate) el.dailyDate.textContent = `${meta.displayDate} · ${meta.weekday}`;
  if (el.dailyStatus) {
    el.dailyStatus.textContent = record
      ? `已完成 · 最佳 ${formatTime(record.timeMs)}`
      : '今日未完成 · 进阶';
  }
  if (el.btnSideDaily) el.btnSideDaily.textContent = record ? '重玩今日一题' : '去挑战';
  if (el.dailyDot) el.dailyDot.hidden = Boolean(record);

  if (el.sideWon) el.sideWon.textContent = `完成 ${stats.games.won} 局`;
  if (el.sideWinrate) {
    el.sideWinrate.textContent = `完成率 ${rate == null ? '—' : `${Math.round(rate)}%`}`;
  }
  if (el.sideBestStreak) el.sideBestStreak.textContent = `最长每日连胜 ${streak.best} 天`;
}

function updatePlayTip() {
  if (!el.playTip || !game) return;
  if (game.status === 'won') el.playTip.textContent = '本局已完成 · 可复盘盘面，或点「新局」继续推演。';
  else if (game.paused) el.playTip.textContent = '已暂停 · 计时已停止，点击棋盘上的「继续推演」接着来。';
  else if (game.notesMode) el.playTip.textContent = PLAY_TIP_NOTES;
  else el.playTip.textContent = PLAY_TIP_DEFAULT;
}

function renderAll() {
  if (!game) return;
  renderGameBar();
  renderBoard();
  renderControls();
  renderSidePanel();
  updatePlayTip();
}

/* ---------- 提示卡 ---------- */

function clearHint() {
  hintIndex = null;
  document.documentElement.classList.remove('has-hint');
  if (el.hintCard) el.hintCard.hidden = true;
}

function showHintCard(hint) {
  if (!el.hintCard || !hint) return;
  hintIndex = hint.index;
  if (el.hintTechnique) el.hintTechnique.textContent = HINT_LABELS[hint.technique] || '提示';
  if (el.hintTitle) el.hintTitle.textContent = hint.title || '提示';
  if (el.hintText) el.hintText.textContent = hint.explanation || '';
  el.hintCard.hidden = false;
  document.documentElement.classList.add('has-hint');
}

/* ---------- 操作 ---------- */

function selectNewDifficulty(id) {
  if (!DIFFICULTIES.some((d) => d.id === id)) return;
  selectedNewDifficulty = id;
  syncNewDialog();
}

function syncNewDialog() {
  const hasProgress =
    Boolean(game) &&
    game.status === 'playing' &&
    (game.board.some((v, i) => v !== game.puzzle[i]) ||
      game.notes.some((m) => m !== 0) ||
      game.mistakes > 0 ||
      game.hintsUsed > 0 ||
      currentElapsed() > 3000);
  if (el.newWarning) el.newWarning.hidden = !hasProgress;

  for (const btn of diffOptions) {
    const id = btn.dataset.difficulty;
    const selected = id === selectedNewDifficulty;
    btn.classList.toggle('is-selected', selected);
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    const best = getBestMs(stats, id);
    const bestEl = btn.querySelector(`[data-best="${id}"]`) || btn.querySelector('.diff-best');
    if (bestEl) bestEl.textContent = best == null ? '最佳 —' : `最佳 ${formatTime(best)}`;
  }
}

function openNewDialog() {
  if (!game) return;
  selectedNewDifficulty = DIFFICULTIES.some((d) => d.id === game.difficulty)
    ? game.difficulty
    : DEFAULT_DIFFICULTY;
  syncNewDialog();
  openDialog(el.newDialog);
}

function startNewGame(difficultyId, mode = 'classic', options = {}) {
  const diff = getDifficulty(difficultyId);
  stopClock();
  const previousGame = game;
  let nextGame = null;
  try {
    if (mode === 'daily') {
      const dateKey = options.dateKey || getDateKey();
      const data = generateDailyPuzzle(dateKey);
      nextGame = createGame(data, { mode: 'daily', date: dateKey });
    } else {
      const data = generatePuzzle({ difficulty: diff.id });
      nextGame = createGame(data, { mode: 'classic', date: null });
    }
  } catch (error) {
    console.error('[九章数独] 出题失败', error);
    game = previousGame;
    if (game && game.status === 'playing' && !game.paused) startClock();
    showToast('出题失败，请再试一次');
    return;
  }

  closeAllDialogs();
  game = nextGame;
  winDialogHandled = false;
  revealWrong = false;
  lastPauseState = null;
  clearHint();

  const firstEmpty = game.board.findIndex((v) => v === 0);
  if (firstEmpty >= 0) {
    const selected = selectCell(game, firstEmpty);
    if (selected) game = selected;
  }

  if (options.recordStart !== false) {
    stats = recordGameStart(stats, game.difficulty);
    saveStats(stats);
  }

  saveCurrent();
  renderAll();
  startClock();
  if (options.toast !== false) {
    showToast(
      mode === 'daily'
        ? '今日一题已就绪 · 进阶'
        : `新局已开始 · ${getDifficulty(game.difficulty).name}`,
    );
  }
}

function onCellClick(index) {
  if (!game || game.paused) return;
  if (!Number.isInteger(index) || index < 0 || index > 80) return;
  const next = selectCell(game, index);
  if (next) game = next;
  revealWrong = false;
  clearHint();
  renderBoard();
  renderControls();
  saveCurrent();
}

function moveBoardSelection(dr, dc) {
  if (!game || game.paused) return;
  const before = game.selected;
  const next = moveSelection(game, dr, dc);
  if (!next) return;
  game = next;
  revealWrong = false;
  clearHint();
  renderBoard();
  renderControls();
  saveCurrent();
  if (game.selected != null && game.selected !== before) {
    cellEls[game.selected]?.btn.focus({ preventScroll: true });
  }
}

function handleDigit(digit) {
  if (!game || game.paused) return;
  if (game.status === 'won') {
    showToast('本局已完成，点「新局」再来一盘');
    return;
  }
  if (game.selected == null) {
    showToast('先点选一个格子，再填数字');
    return;
  }
  const index = game.selected;
  if (game.puzzle[index] !== 0) {
    showToast('这是题目给定的数字，不能修改');
    shakeCell(index);
    return;
  }
  if (game.notesMode && game.board[index] !== 0) {
    showToast('笔记模式只能标记空格');
    shakeCell(index);
    return;
  }

  const result = inputDigit(game, digit, {
    autoCheck: settings.autoCheck,
    autoCleanNotes: settings.autoCleanNotes,
  });
  if (!result || !result.state || !result.event) return;
  const { state, event } = result;
  if (event.type === 'ignored') return;

  game = state;
  revealWrong = false;
  clearHint();

  if (event.completed || event.type === 'completed') {
    renderAll();
    saveCurrent();
    handleWin();
    return;
  }

  if (event.type === 'wrong') {
    audio.play('wrong');
    if (settings.haptics) vibrate(26);
    renderAll();
    saveCurrent();
    if (event.fullWrong) {
      shakeCell(index);
      showToast('盘面已满，但还有数字不正确，再检查一下');
    } else {
      shakeCell(index);
    }
    return;
  }

  if (event.fullWrong) {
    // 关闭即时判错时，只在盘面填满但未解出时临时标出错误格
    revealWrong = true;
    audio.play('wrong');
    if (settings.haptics) vibrate([16, 28, 16]);
    renderAll();
    saveCurrent();
    showToast('盘面已满，但还有数字不正确，已标出错误格');
    return;
  }

  if (event.type === 'note') {
    audio.play('note');
    if (settings.haptics) vibrate(6);
  } else {
    audio.play('place');
    if (settings.haptics) vibrate(8);
    popCell(index);
  }
  renderAll();
  saveCurrent();
}

function handleErase() {
  if (!game || game.paused || game.status === 'won') return;
  if (game.selected == null) {
    showToast('先选中一个格子');
    return;
  }
  const index = game.selected;
  if (game.puzzle[index] !== 0) {
    showToast('题目给定的数字不能擦除');
    shakeCell(index);
    return;
  }
  const result = eraseCell(game);
  if (!result || !result.state || !result.event) return;
  if (result.event.type === 'ignored') return;
  game = result.state;
  revealWrong = false;
  clearHint();
  audio.play('erase');
  if (settings.haptics) vibrate(8);
  renderAll();
  saveCurrent();
}

function doUndo() {
  if (!game || game.paused || game.status === 'won') return;
  if (!game.history || game.history.length === 0) return;
  const next = undo(game);
  if (!next) return;
  game = next;
  revealWrong = false;
  clearHint();
  audio.play('erase');
  renderAll();
  saveCurrent();
}

function doRedo() {
  if (!game || game.paused || game.status === 'won') return;
  if (!game.future || game.future.length === 0) return;
  const next = redo(game);
  if (!next) return;
  game = next;
  revealWrong = false;
  clearHint();
  audio.play('note');
  renderAll();
  saveCurrent();
}

function toggleNotes() {
  if (!game || game.paused || game.status === 'won') return;
  const next = toggleNotesMode(game);
  if (!next) return;
  game = next;
  audio.play('note');
  if (settings.haptics) vibrate(6);
  renderAll();
  saveCurrent();
}

function handleHint() {
  if (!game || game.paused || game.status === 'won') return;
  clearHint();
  revealWrong = false;
  const result = applyHint(game, { autoCleanNotes: settings.autoCleanNotes });
  if (!result || !result.state || !result.hint) {
    showToast('当前盘面没有可提示的格子');
    return;
  }
  game = result.state;
  const hint = result.hint;
  showHintCard(hint);
  renderAll();
  saveCurrent();
  audio.play('hint');
  if (settings.haptics) vibrate(12);
  if (game.status === 'won') {
    handleWin();
  } else {
    popCell(hint.index);
  }
}

function pauseGame(options = {}) {
  if (!game || game.status !== 'playing' || game.paused) return;
  stopClock();
  const next = setPaused(game, true);
  if (next) game = next;
  clearHint();
  saveCurrent();
  renderAll();
  if (!options.silent) audio.play('note');
}

function resumeGame() {
  if (!game || game.status !== 'playing' || !game.paused) return;
  const next = setPaused(game, false);
  if (next) game = next;
  saveCurrent();
  startClock();
  renderAll();
  audio.play('note');
  if (settings.haptics) vibrate(6);
  window.requestAnimationFrame(() => {
    const target = el.board?.querySelector('.cell.is-selected') || el.board?.querySelector('.cell');
    if (target) target.focus({ preventScroll: true });
  });
}

function togglePause() {
  if (!game || game.status !== 'playing') return;
  if (game.paused) resumeGame();
  else pauseGame();
}

/* ---------- 结算 ---------- */

function fillWinDialog(outcome, result) {
  const diff = getDifficulty(game.difficulty);
  if (el.winKicker) {
    el.winKicker.textContent = `${diff.name} · ${game.mode === 'daily' ? '每日一题' : '经典模式'}`;
  }
  if (el.winTime) el.winTime.textContent = formatTime(result.timeMs);
  if (el.winMistakes) el.winMistakes.textContent = settings.autoCheck ? String(result.mistakes) : '—';
  if (el.winHints) el.winHints.textContent = String(result.hintsUsed);
  if (el.winDifficulty) el.winDifficulty.textContent = diff.name;
  if (el.winRecord) el.winRecord.hidden = !outcome.isBest;

  const newIds = Array.isArray(outcome.newAchievements) ? outcome.newAchievements : [];
  if (el.winAchievements) {
    el.winAchievements.replaceChildren();
    el.winAchievements.hidden = newIds.length === 0;
    if (newIds.length) {
      const title = document.createElement('p');
      title.className = 'win-achievements-title';
      title.textContent = '新解锁成就';
      el.winAchievements.append(title);
      for (const id of newIds) {
        const meta = ACHIEVEMENTS.find((item) => item.id === id);
        if (!meta) continue;
        const chip = document.createElement('span');
        chip.className = 'win-achievement';
        const glyph = document.createElement('span');
        glyph.className = 'ach-glyph';
        glyph.textContent = meta.glyph || '章';
        const name = document.createElement('span');
        name.textContent = meta.name;
        chip.append(glyph, name);
        el.winAchievements.append(chip);
      }
    }
  }

  if (el.winDailyNote) {
    const showDaily = game.mode === 'daily' && outcome.daily;
    el.winDailyNote.hidden = !showDaily;
    if (showDaily) {
      const current = outcome.daily.streak?.current ?? 0;
      el.winDailyNote.textContent = `每日一题已记入 · 连续 ${current} 天`;
    }
  }
}

function handleWin() {
  if (!game || game.status !== 'won' || winDialogHandled) return;
  winDialogHandled = true;
  stopClock();
  if (!game.completedAt) game.completedAt = Date.now();
  clearHint();

  const result = {
    difficulty: game.difficulty,
    mode: game.mode || 'classic',
    date: game.date || null,
    timeMs: game.elapsedMs,
    mistakes: game.mistakes || 0,
    hintsUsed: game.hintsUsed || 0,
  };
  const outcome = recordGameResult(stats, result);
  stats = outcome.stats;
  saveStats(stats);
  saveCurrent();
  renderAll();
  fillWinDialog(outcome, result);
  audio.play('win');
  if (settings.haptics) vibrate([18, 40, 28]);
  openDialog(el.winDialog);
}

function closeWinReview() {
  closeDialog(el.winDialog);
  renderAll();
}

/* ---------- 每日一题 ---------- */

function renderWeek(container, days) {
  if (!container) return;
  container.replaceChildren();
  for (const day of days) {
    const item = document.createElement('div');
    item.className = 'week-day';
    item.classList.toggle('is-done', Boolean(day.done));
    item.classList.toggle('is-today', Boolean(day.isToday));
    item.setAttribute(
      'aria-label',
      `${day.displayDate || day.dateKey}：${day.done ? '已完成' : '未完成'}${day.isToday ? '，今天' : ''}`,
    );
    item.title = `${day.displayDate || day.dateKey} · ${day.done ? '已完成' : '未完成'}`;

    const label = document.createElement('span');
    label.className = 'week-label';
    const wd = String(day.weekday || '');
    label.textContent = day.isToday ? '今天' : wd.startsWith('周') ? wd : `周${wd}`;

    const dot = document.createElement('span');
    dot.className = 'week-dot';
    const dayNumber = day.dayNumber ?? Number(String(day.dateKey || '').slice(-2));
    dot.textContent = day.done ? '✓' : Number.isFinite(dayNumber) ? String(dayNumber) : '';

    item.append(label, dot);
    container.append(item);
  }
}

function openDailyDialog() {
  dailyDialogDateKey = getDateKey();
  const meta = getDailyMeta(dailyDialogDateKey);
  const completed = stats?.daily?.completed || {};
  const record = getDailyRecord(stats, dailyDialogDateKey);
  const sameDailyPlaying =
    Boolean(game) && game.mode === 'daily' && game.date === dailyDialogDateKey && game.status === 'playing';

  if (el.dailyDialogDate) el.dailyDialogDate.textContent = `${meta.displayDate} · ${meta.weekday}`;
  if (el.dailyDialogStatus) {
    el.dailyDialogStatus.textContent = record
      ? `今日已完成 · 最佳 ${formatTime(record.timeMs)}`
      : '今日尚未完成 · 进阶难度';
  }
  renderWeek(el.dailyWeek, getLastNDays(completed, dailyDialogDateKey, 7));
  if (el.btnDailyStart) {
    el.btnDailyStart.textContent = sameDailyPlaying
      ? '继续今日挑战'
      : record
        ? '再玩一次'
        : '开始今日挑战';
  }
  openDialog(el.dailyDialog);
}

function startDailyFromDialog() {
  const dateKey = dailyDialogDateKey || getDateKey();
  closeDialog(el.dailyDialog);
  if (
    game &&
    game.mode === 'daily' &&
    game.date === dateKey &&
    game.status === 'playing'
  ) {
    if (game.paused) {
      const next = setPaused(game, false);
      if (next) game = next;
      saveCurrent();
    }
    startClock();
    renderAll();
    showToast('继续今日一题');
    return;
  }
  startNewGame('medium', 'daily', { dateKey });
}

/* ---------- 统计与成就 ---------- */

function fillStatsDialog() {
  const completed = stats?.daily?.completed || {};
  const todayKey = getDateKey();
  const streak = getDailyStreak(completed, todayKey);
  const rate = getWinRate(stats);

  if (el.statsWon) el.statsWon.textContent = String(stats.games.won);
  if (el.statsPlayed) el.statsPlayed.textContent = String(stats.games.played);
  if (el.statsWinrate) el.statsWinrate.textContent = rate == null ? '—' : `${Math.round(rate)}%`;
  if (el.statsTotalTime) el.statsTotalTime.textContent = formatLong(stats.games.totalMs);

  if (el.statsBestList) {
    el.statsBestList.replaceChildren();
    for (const diff of DIFFICULTIES) {
      const row = stats.games.byDifficulty?.[diff.id] || { played: 0, won: 0, bestMs: null };
      const li = document.createElement('li');
      li.className = 'best-row';
      const name = document.createElement('span');
      name.className = 'best-name';
      name.textContent = diff.name;
      const meta = document.createElement('span');
      meta.className = 'best-meta';
      meta.textContent = `完成 ${row.won} / ${row.played} 局`;
      const time = document.createElement('strong');
      time.className = 'best-time';
      time.textContent = row.bestMs == null ? '—' : formatTime(row.bestMs);
      li.append(name, meta, time);
      el.statsBestList.append(li);
    }
  }

  const totalDays = Object.keys(completed).length;
  if (el.statsDailySummary) {
    el.statsDailySummary.textContent = `连续 ${streak.current} 天 · 最长 ${streak.best} 天 · 累计完成 ${totalDays} 天`;
  }
  renderWeek(el.statsDailyWeek, getLastNDays(completed, todayKey, 7));

  if (el.achievementsList) {
    el.achievementsList.replaceChildren();
    for (const ach of ACHIEVEMENTS) {
      const unlocked = Boolean(stats.achievements?.[ach.id]);
      const card = document.createElement('div');
      card.className = `achievement-card ${unlocked ? 'is-unlocked' : 'is-locked'}`;
      card.title = ach.description;
      const glyph = document.createElement('span');
      glyph.className = 'achievement-glyph';
      glyph.textContent = ach.glyph || '章';
      const body = document.createElement('span');
      body.className = 'achievement-body';
      const name = document.createElement('strong');
      name.className = 'achievement-name';
      name.textContent = ach.name;
      const desc = document.createElement('span');
      desc.className = 'achievement-desc';
      desc.textContent = ach.description;
      body.append(name, desc);
      const state = document.createElement('span');
      state.className = 'achievement-state';
      state.textContent = unlocked ? '已解锁' : '未解锁';
      card.append(glyph, body, state);
      el.achievementsList.append(card);
    }
  }
}

function openStatsDialog() {
  fillStatsDialog();
  openDialog(el.statsDialog);
}

/* ---------- 设置与备份 ---------- */

function syncSettingsUI() {
  for (const radio of themeRadios) {
    radio.checked = radio.value === (settings?.theme || 'system');
  }
  if (el.settingAutoCheck) el.settingAutoCheck.checked = Boolean(settings?.autoCheck);
  if (el.settingAutoClean) el.settingAutoClean.checked = Boolean(settings?.autoCleanNotes);
  if (el.settingSound) el.settingSound.checked = Boolean(settings?.sound);
  if (el.settingHaptics) el.settingHaptics.checked = Boolean(settings?.haptics);
}

function openSettingsDialog() {
  syncSettingsUI();
  setBackupStatus('');
  openDialog(el.settingsDialog);
}

function openHelpDialog() {
  if (el.settingsDialog?.open) closeDialog(el.settingsDialog);
  openDialog(el.helpDialog);
}

function updateSetting(patch, options = {}) {
  settings = { ...settings, ...patch };
  saveSettings(settings);
  if (options.theme) applyTheme();
  renderAll();
  syncSettingsUI();
}

function exportBackup() {
  saveCurrent();
  const backup = buildBackup();
  try {
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jiuzhang-sudoku-backup-${getDateKey()}.json`;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setBackupStatus('备份已导出：包含设置、统计、成就与当前棋局。');
    showToast('已导出备份文件');
  } catch (error) {
    console.error('[九章数独] 导出失败', error);
    setBackupStatus('导出失败，请检查浏览器下载权限。', true);
  }
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const result = restoreBackup(text);
    if (!result || !result.ok) {
      setBackupStatus(`导入失败：${result?.error || '备份文件格式不正确'}`, true);
      showToast('导入失败：备份文件不合法');
      return;
    }
    stopClock();
    runningSince = null;
    clearHint();
    revealWrong = false;
    winDialogHandled = false;
    lastPauseState = null;

    settings = loadSettings();
    stats = loadStats();
    applyTheme();
    syncSettingsUI();

    const restoredGame = loadCurrentGame();
    closeAllDialogs();
    if (restoredGame) {
      game = restoredGame;
      winDialogHandled = game.status === 'won';
      if (game.status === 'playing' && !game.paused) startClock();
      else stopClock();
      renderAll();
      openDialog(el.settingsDialog);
    } else {
      // 备份本身没有当前对局：自动开一局入门题供继续游玩，但不能改动备份里的统计
      game = null;
      startNewGame(DEFAULT_DIFFICULTY, 'classic', { recordStart: false, toast: false });
      openDialog(el.settingsDialog);
    }
    setBackupStatus('备份已导入：设置、统计、成就与棋局已恢复。');
    showToast('导入成功');
  } catch (error) {
    console.error('[九章数独] 导入失败', error);
    setBackupStatus('导入失败：无法读取该文件。', true);
    showToast('导入失败：无法读取文件');
  } finally {
    if (el.inputImportBackup) el.inputImportBackup.value = '';
  }
}

function openConfirm({ title, text, okText = '确认', danger = false, onOk }) {
  if (el.confirmTitle) el.confirmTitle.textContent = title || '请确认';
  if (el.confirmText) el.confirmText.textContent = text || '';
  if (el.btnConfirmOk) {
    el.btnConfirmOk.textContent = okText;
    el.btnConfirmOk.classList.toggle('btn-danger', Boolean(danger));
  }
  confirmAction = typeof onOk === 'function' ? onOk : null;
  openDialog(el.confirmDialog);
}

function cancelConfirm() {
  confirmAction = null;
  closeDialog(el.confirmDialog);
}

function acceptConfirm() {
  const action = confirmAction;
  confirmAction = null;
  closeDialog(el.confirmDialog);
  if (action) action();
}

function requestResetData() {
  openConfirm({
    title: '清空全部本地数据？',
    text: '将删除当前棋局、全部统计、成就与设置，且无法撤销。已导出的备份文件不受影响。',
    okText: '清空全部数据',
    danger: true,
    onOk: () => {
      stopClock();
      clearAllData();
      settings = loadSettings();
      saveSettings(settings);
      stats = loadStats();
      applyTheme();
      syncSettingsUI();
      game = null;
      startNewGame(DEFAULT_DIFFICULTY, 'classic', { recordStart: true, toast: false });
      openDialog(el.settingsDialog);
      setBackupStatus('已清空全部本地数据，并重新开始一局入门题。');
      showToast('本地数据已清空');
    },
  });
}

/* ---------- 键盘快捷键 ---------- */

function isTypingTarget(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

function isInteractiveTarget(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('button, a, input, select, textarea, [contenteditable="true"]'));
}

function onKeydown(event) {
  if (document.querySelector('dialog[open]')) return;
  if (isTypingTarget(event.target)) return;
  const key = event.key;
  const lower = key.toLowerCase();

  if (event.altKey) return;
  if ((event.ctrlKey || event.metaKey) && lower === 'z') {
    event.preventDefault();
    if (event.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && lower === 'y') {
    event.preventDefault();
    doRedo();
    return;
  }
  if (event.ctrlKey || event.metaKey) return;

  if (key >= '1' && key <= '9') {
    event.preventDefault();
    handleDigit(Number(key));
    return;
  }
  if (key === '0' || key === 'Backspace' || key === 'Delete') {
    event.preventDefault();
    handleErase();
    return;
  }
  if (key.startsWith('Arrow')) {
    event.preventDefault();
    const moves = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const move = moves[key];
    if (move) moveBoardSelection(move[0], move[1]);
    return;
  }
  if (lower === 'n') {
    event.preventDefault();
    toggleNotes();
    return;
  }
  if (lower === 'h') {
    event.preventDefault();
    handleHint();
    return;
  }
  if (lower === 'z') {
    event.preventDefault();
    if (event.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if (lower === 'y') {
    event.preventDefault();
    doRedo();
    return;
  }
  if (key === ' ' || key === 'Spacebar') {
    // 暂停中按 Space 始终继续（即使焦点还停留在棋盘格上）；游玩中把 Space 让给聚焦的按钮
    if (game && !game.paused && isInteractiveTarget(event.target)) return;
    event.preventDefault();
    togglePause();
    return;
  }
  if (lower === 'p') {
    event.preventDefault();
    togglePause();
    return;
  }
  if (key === '?' || key === '/') {
    event.preventDefault();
    openHelpDialog();
    return;
  }
  if (key === 'Escape' && el.hintCard && !el.hintCard.hidden) {
    event.preventDefault();
    clearHint();
    renderAll();
  }
}

/* ---------- 事件绑定 ---------- */

function cacheElements() {
  const ids = [
    'board',
    'board-frame',
    'pause-layer',
    'timer',
    'mistakes',
    'mistake-metric',
    'difficulty-label',
    'mode-label',
    'btn-difficulty',
    'btn-new',
    'btn-daily',
    'btn-stats',
    'btn-settings',
    'daily-dot',
    'btn-pause',
    'btn-resume',
    'btn-undo',
    'btn-redo',
    'btn-erase',
    'btn-hint',
    'hint-count',
    'btn-notes',
    'numpad',
    'play-tip',
    'hint-card',
    'hint-technique',
    'hint-title',
    'hint-text',
    'hint-close',
    'side-difficulty',
    'side-best',
    'side-daily-streak',
    'btn-side-new',
    'btn-side-daily',
    'btn-side-stats',
    'daily-date',
    'daily-status',
    'side-won',
    'side-winrate',
    'side-best-streak',
    'dialog-new',
    'new-difficulty-list',
    'new-warning',
    'btn-new-close',
    'btn-new-cancel',
    'btn-new-start',
    'dialog-daily',
    'daily-dialog-date',
    'daily-dialog-status',
    'daily-week',
    'btn-daily-close',
    'btn-daily-cancel',
    'btn-daily-start',
    'dialog-stats',
    'btn-stats-close',
    'stats-won',
    'stats-played',
    'stats-winrate',
    'stats-total-time',
    'stats-best-list',
    'stats-daily-summary',
    'stats-daily-week',
    'achievements-list',
    'btn-stats-done',
    'dialog-settings',
    'btn-settings-close',
    'btn-settings-done',
    'setting-auto-check',
    'setting-auto-clean',
    'setting-sound',
    'setting-haptics',
    'btn-export-backup',
    'btn-import-backup',
    'input-import-backup',
    'backup-status',
    'btn-reset-data',
    'btn-open-help',
    'dialog-help',
    'btn-help-close',
    'btn-help-done',
    'dialog-win',
    'win-kicker',
    'win-time',
    'win-mistakes',
    'win-hints',
    'win-difficulty',
    'win-record',
    'win-achievements',
    'win-daily-note',
    'btn-win-again',
    'btn-win-review',
    'btn-win-stats',
    'dialog-confirm',
    'confirm-title',
    'confirm-text',
    'btn-confirm-cancel',
    'btn-confirm-ok',
    'toast',
  ];
  for (const id of ids) {
    const key = id.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    el[key] = $(id);
  }
  // 弹层引用统一使用 xxxDialog 别名，避免与 dialog-xxx 的自动键名错位
  el.newDialog = el.dialogNew;
  el.dailyDialog = el.dialogDaily;
  el.statsDialog = el.dialogStats;
  el.settingsDialog = el.dialogSettings;
  el.helpDialog = el.dialogHelp;
  el.winDialog = el.dialogWin;
  el.confirmDialog = el.dialogConfirm;
  el.themeColor = $('theme-color');
}

function bindEvents() {
  numKeys = Array.from(document.querySelectorAll('#numpad .num-key[data-digit]'));
  diffOptions = Array.from(document.querySelectorAll('#new-difficulty-list .difficulty-option'));
  themeRadios = Array.from(document.querySelectorAll('input[name="theme"]'));

  // 顶栏与面板入口
  el.btnNew?.addEventListener('click', openNewDialog);
  el.btnSideNew?.addEventListener('click', openNewDialog);
  el.btnDifficulty?.addEventListener('click', openNewDialog);
  el.btnDaily?.addEventListener('click', openDailyDialog);
  el.btnSideDaily?.addEventListener('click', openDailyDialog);
  el.btnStats?.addEventListener('click', openStatsDialog);
  el.btnSideStats?.addEventListener('click', openStatsDialog);
  el.btnSettings?.addEventListener('click', openSettingsDialog);

  // 棋盘
  el.board?.addEventListener('click', (event) => {
    const cell = event.target instanceof Element ? event.target.closest('.cell') : null;
    if (!cell || !el.board.contains(cell)) return;
    onCellClick(Number(cell.dataset.index));
  });

  // 数字与工具
  el.numpad?.addEventListener('click', (event) => {
    const key = event.target instanceof Element ? event.target.closest('[data-digit]') : null;
    if (!key || !el.numpad.contains(key) || key.disabled) return;
    handleDigit(Number(key.dataset.digit));
  });
  el.btnNotes?.addEventListener('click', toggleNotes);
  el.btnUndo?.addEventListener('click', doUndo);
  el.btnRedo?.addEventListener('click', doRedo);
  el.btnErase?.addEventListener('click', handleErase);
  el.btnHint?.addEventListener('click', handleHint);
  el.hintClose?.addEventListener('click', () => {
    clearHint();
    renderAll();
  });

  // 暂停
  el.btnPause?.addEventListener('click', togglePause);
  el.btnResume?.addEventListener('click', resumeGame);

  // 新局弹层
  el.newDifficultyList?.addEventListener('click', (event) => {
    const option = event.target instanceof Element ? event.target.closest('.difficulty-option') : null;
    if (!option) return;
    selectNewDifficulty(option.dataset.difficulty);
  });
  el.btnNewStart?.addEventListener('click', () => {
    closeDialog(el.newDialog);
    startNewGame(selectedNewDifficulty, 'classic');
  });
  el.btnNewCancel?.addEventListener('click', () => closeDialog(el.newDialog));
  el.btnNewClose?.addEventListener('click', () => closeDialog(el.newDialog));

  // 每日一题弹层
  el.btnDailyStart?.addEventListener('click', startDailyFromDialog);
  el.btnDailyCancel?.addEventListener('click', () => closeDialog(el.dailyDialog));
  el.btnDailyClose?.addEventListener('click', () => closeDialog(el.dailyDialog));

  // 统计弹层
  el.btnStatsClose?.addEventListener('click', () => closeDialog(el.statsDialog));
  el.btnStatsDone?.addEventListener('click', () => closeDialog(el.statsDialog));

  // 设置弹层
  el.btnSettingsClose?.addEventListener('click', () => closeDialog(el.settingsDialog));
  el.btnSettingsDone?.addEventListener('click', () => closeDialog(el.settingsDialog));
  for (const radio of themeRadios) {
    radio.addEventListener('change', () => {
      if (radio.checked) updateSetting({ theme: radio.value }, { theme: true });
    });
  }
  el.settingAutoCheck?.addEventListener('change', () => {
    updateSetting({ autoCheck: el.settingAutoCheck.checked });
  });
  el.settingAutoClean?.addEventListener('change', () => {
    updateSetting({ autoCleanNotes: el.settingAutoClean.checked });
  });
  el.settingSound?.addEventListener('change', () => {
    updateSetting({ sound: el.settingSound.checked });
    if (el.settingSound.checked) audio.play('note');
  });
  el.settingHaptics?.addEventListener('change', () => {
    updateSetting({ haptics: el.settingHaptics.checked });
    if (el.settingHaptics.checked) vibrate(12);
  });
  el.btnExportBackup?.addEventListener('click', exportBackup);
  el.btnImportBackup?.addEventListener('click', () => el.inputImportBackup?.click());
  el.inputImportBackup?.addEventListener('change', () => {
    const file = el.inputImportBackup.files?.[0];
    if (file) handleImportFile(file);
  });
  el.btnResetData?.addEventListener('click', requestResetData);
  el.btnOpenHelp?.addEventListener('click', openHelpDialog);

  // 玩法弹层
  el.btnHelpClose?.addEventListener('click', () => closeDialog(el.helpDialog));
  el.btnHelpDone?.addEventListener('click', () => closeDialog(el.helpDialog));

  // 结算弹层
  el.btnWinAgain?.addEventListener('click', () => {
    const difficulty = game?.difficulty || DEFAULT_DIFFICULTY;
    closeDialog(el.winDialog);
    startNewGame(difficulty, 'classic');
  });
  el.btnWinReview?.addEventListener('click', closeWinReview);
  el.btnWinStats?.addEventListener('click', () => {
    closeDialog(el.winDialog);
    openStatsDialog();
  });
  el.winDialog?.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeWinReview();
  });
  el.winDialog?.addEventListener('close', syncModalClass);

  // 确认弹层
  el.btnConfirmCancel?.addEventListener('click', cancelConfirm);
  el.btnConfirmOk?.addEventListener('click', acceptConfirm);
  el.confirmDialog?.addEventListener('cancel', (event) => {
    event.preventDefault();
    cancelConfirm();
  });
  el.confirmDialog?.addEventListener('close', () => {
    confirmAction = null;
    syncModalClass();
  });

  // 遮罩点击关闭
  bindBackdropClose(el.newDialog);
  bindBackdropClose(el.dailyDialog);
  bindBackdropClose(el.statsDialog);
  bindBackdropClose(el.settingsDialog);
  bindBackdropClose(el.helpDialog);
  bindBackdropClose(el.confirmDialog, cancelConfirm);
  bindBackdropClose(el.winDialog, closeWinReview);
  for (const dialog of [el.statsDialog, el.settingsDialog, el.helpDialog, el.dailyDialog, el.newDialog]) {
    dialog?.addEventListener('close', syncModalClass);
  }

  // 键盘与页面生命周期
  window.addEventListener('keydown', onKeydown);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (game && game.status === 'playing' && !game.paused) {
        pauseGame({ silent: true });
      } else if (game) {
        commitClock();
        saveCurrent();
      }
    }
  });
  window.addEventListener('pagehide', () => {
    if (!game) return;
    stopClock();
    saveCurrent();
  });
  window.addEventListener('pageshow', () => {
    if (game && game.status === 'playing' && !game.paused) startClock();
  });
  try {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if ((settings?.theme || 'system') === 'system') applyTheme();
    };
    if (typeof media.addEventListener === 'function') media.addEventListener('change', onChange);
    else if (typeof media.addListener === 'function') media.addListener(onChange);
  } catch {
    /* 忽略媒体查询不可用 */
  }
}

/* ---------- 启动 ---------- */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(new URL('./sw.js', document.baseURI).href, { updateViaCache: 'none' })
      .catch(() => {});
  });
}

function init() {
  cacheElements();
  settings = loadSettings();
  stats = loadStats();
  audio = createAudio(() => Boolean(settings?.sound));
  initBoard();
  bindEvents();
  applyTheme();
  syncSettingsUI();

  const saved = loadCurrentGame();
  if (saved) {
    game = saved;
    winDialogHandled = game.status === 'won';
    revealWrong = false;
    clearHint();
    if (game.status === 'playing' && !game.paused) startClock();
    else stopClock();
    renderAll();
  } else {
    startNewGame(DEFAULT_DIFFICULTY, 'classic', { recordStart: true, toast: false });
  }
  registerServiceWorker();
}

init();
