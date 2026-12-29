/**
 * 启动与游戏循环：idle → swapping → resolving → settling → idle，结算期间锁输入。
 * 难度决定目标分、步数上限与每关品种数；品种子集由「主题 + 关卡 + 启用数量」确定性推导。
 */

import './js/portal-return.js';
import './styles.css';
import { isAdjacent, planSwap, swapCells } from './game/board.js';
import { findMove, generateBoard, hasMove, shuffleBoard } from './game/level.js';
import { getDifficulty, levelParams } from './game/difficulty.js';
import { layerScore } from './game/scoring.js';
import { THEMES, activeSpecies, getTheme, themeIds } from './assets/themes/index.js';
import { speciesSvg } from './assets/svg.js';
import { loadProgress, loadSettings, saveProgress, saveSettings } from './storage.js';
import { createRenderer } from './ui/render.js';
import { bindBoardInput } from './ui/input.js';
import { buildThemeCards } from './ui/themePicker.js';
import { buildDifficultyCards } from './ui/difficultyPicker.js';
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
  best: document.getElementById('hud-best'),
  guideCount: document.getElementById('guide-count'),
  speciesGuide: document.getElementById('species-guide'),
  playTip: document.getElementById('play-tip'),
  btnHint: document.getElementById('btn-hint'),
  combo: document.getElementById('combo'),
  toast: document.getElementById('toast'),
  btnRestart: document.getElementById('btn-restart'),
  btnDifficulty: document.getElementById('btn-difficulty'),
  difficultyName: document.getElementById('difficulty-name'),
  btnTheme: document.getElementById('btn-theme'),
  themeIcon: document.getElementById('theme-icon'),
  themeName: document.getElementById('theme-name'),
  btnSound: document.getElementById('btn-sound'),
  soundIcon: document.getElementById('sound-icon'),
  pick: document.getElementById('overlay-pick'),
  pickCards: document.getElementById('pick-cards'),
  themePanel: document.getElementById('overlay-theme'),
  themeCards: document.getElementById('theme-cards'),
  themeStats: document.getElementById('theme-stats'),
  themeClose: document.getElementById('theme-close'),
  difficultyPanel: document.getElementById('overlay-difficulty'),
  difficultyCards: document.getElementById('difficulty-cards'),
  difficultyStats: document.getElementById('difficulty-stats'),
  difficultyClose: document.getElementById('difficulty-close'),
  confirm: document.getElementById('overlay-confirm'),
  confirmTitle: document.getElementById('confirm-title'),
  confirmText: document.getElementById('confirm-text'),
  confirmRestart: document.getElementById('confirm-restart'),
  confirmLater: document.getElementById('confirm-later'),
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
  difficulty: progress.difficulty,
  /** 待生效难度：玩家改档后先记在这里，重开本关 / 重试 / 下一关时套用 */
  pendingDifficulty: null,
  params: null,
  board: null,
  score: 0,
  movesLeft: 0,
  bestScore: progress.bestScore,
  cleared: progress.cleared,
  theme: null,
  activeSpecies: [],
  selection: null,
};

let comboTimer = 0;
let toastTimer = 0;
let hintTimer = 0;
let guideSeq = 0;
let hasSwapped = false;

/* ---------- 展示 ---------- */

function updateHud() {
  el.level.textContent = String(state.level);
  el.target.textContent = String(state.params ? state.params.target : 0);
  el.score.textContent = String(state.score);
  el.moves.textContent = String(state.movesLeft);

  const pct = state.params ? Math.min(100, (state.score / state.params.target) * 100) : 0;
  el.scoreFill.style.width = `${pct.toFixed(1)}%`;
  el.scoreBar.setAttribute('aria-valuenow', String(Math.round(pct)));

  el.best.textContent = `最高分 ${state.bestScore} · 已通关 ${state.cleared} 关`;
}

/** 顶部三个入口：难度、主题、音效，文案与当前设置保持一致 */
function updateChips() {
  const active = getDifficulty(state.difficulty);
  const pending = state.pendingDifficulty ? getDifficulty(state.pendingDifficulty) : null;
  el.difficultyName.textContent = pending ? `${active.name} → ${pending.name}` : active.name;
  el.btnDifficulty.setAttribute(
    'aria-label',
    pending ? `当前难度 ${active.name}，下一关起 ${pending.name}，点击修改难度` : `当前难度 ${active.name}，点击修改难度`
  );
  el.themeIcon.textContent = state.theme ? state.theme.icon || '' : '';
  el.themeName.textContent = state.theme ? state.theme.name : '主题';
  el.soundIcon.textContent = prefs.sound ? '🔊' : '🔇';
  el.btnSound.setAttribute('aria-pressed', String(Boolean(prefs.sound)));
  el.btnSound.setAttribute('aria-label', prefs.sound ? '音效已开启' : '音效已关闭');
}

/**
 * 本关图鉴：用与棋盘相同的 SVG 生成器，保证小头像和棋子完全一致。
 * 只显示头像（名称放进 title / aria-label，点按用 toast 显示），避免窄屏截断三字品种名。
 */
function updateGuide() {
  const list = Array.isArray(state.activeSpecies) ? state.activeSpecies : [];
  const themeId = state.theme ? state.theme.id : 'cat';
  el.guideCount.textContent = `${list.length} 种`;
  const cards = list.map((species) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'species-chip';
    chip.title = species.name;
    chip.setAttribute('aria-label', species.name);
    chip.addEventListener('click', () => showToast(species.name));

    const art = document.createElement('span');
    art.className = 'species-mini';
    guideSeq += 1;
    art.innerHTML = speciesSvg(species, themeId, `guide${guideSeq}`);

    chip.append(art);
    return chip;
  });
  el.speciesGuide.replaceChildren(...cards);
}

function basePlayTip() {
  return hasSwapped ? '三只同品种连成一线就会消除；连锁越高分越多' : '点击相邻两枚动物，或直接滑动交换';
}

function setPlayTip(text = basePlayTip()) {
  el.playTip.textContent = text;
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

/* ---------- 提示 ---------- */

function clearHint() {
  clearTimeout(hintTimer);
  hintTimer = 0;
  renderer.setHint(null);
}

function scheduleHint(delay = 5000) {
  clearHint();
  if (
    !state.board ||
    state.phase !== 'idle' ||
    state.selection !== null ||
    activeModal ||
    document.hidden
  ) {
    return;
  }
  hintTimer = setTimeout(() => {
    hintTimer = 0;
    if (state.phase !== 'idle' || state.selection !== null || activeModal || document.hidden) return;
    const pair = findMove(state.board);
    if (!pair) return;
    renderer.setHint(pair);
    setPlayTip('没有头绪时，亮起的动物就是一步可消交换');
  }, delay);
}

function showManualHint() {
  clearHint();
  if (state.phase !== 'idle' || !state.board) {
    showToast('等棋盘结算完再看提示');
    return;
  }
  const pair = findMove(state.board);
  if (!pair) {
    showToast('这一步暂时没有可消除交换，棋盘会自动洗牌');
    return;
  }
  renderer.setHint(pair);
  setPlayTip('已标出一组可消除交换，不扣步数');
  showToast('亮起的动物可以交换，不扣步数');
}

/* ---------- 存档 ---------- */

function persist(extra = {}) {
  saveProgress({
    theme: state.theme ? state.theme.id : null,
    level: state.level,
    bestScore: state.bestScore,
    cleared: state.cleared,
    // 存档记「玩家最后选的档」：待生效档也一并保存，重开应用后直接按它开局
    difficulty: state.pendingDifficulty || state.difficulty,
    ...extra,
  });
}

/* ---------- 主题 ---------- */

/** 主题只换外观：局部索引不变，只换到另一套主题同位置的品种 */
function applyTheme(id, { silent = false } = {}) {
  const theme = getTheme(id);
  if (!theme) return false;
  if (!silent && state.phase !== 'idle') {
    showToast('等棋盘结算完再换主题');
    return false;
  }
  state.theme = theme;
  renderer.setTheme(theme);
  if (state.board && state.params) {
    state.activeSpecies = activeSpecies(theme, state.level, state.params.kinds);
    renderer.setActiveSpecies(state.activeSpecies);
    renderer.render(state.board);
    updateGuide();
  }
  updateChips();
  if (state.phase === 'idle') scheduleHint();
  return true;
}

/* ---------- 弹层 ---------- */

const OVERLAYS = () => [el.pick, el.themePanel, el.difficultyPanel, el.confirm, el.result];
const appRoot = document.querySelector('.app');

/** 弹层期间锁住背景：背景 inert（不可聚焦、不可点击），Tab 只在弹层内循环 */
let activeModal = null;
let lastFocused = null;

function focusableIn(root) {
  return [...root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((node) => !node.hidden && node.offsetParent !== null);
}

function openOverlay(target, { onEscape = null } = {}) {
  clearHint();
  // 只在焦点位于页面本体时记录「关闭后该回到哪」；若焦点已在本层/其它层内，
  // 保留上一次记录的入口，避免关闭后把焦点还给已经被隐藏的按钮。
  const current = document.activeElement;
  const insideOverlay = OVERLAYS().some((overlay) => overlay.contains(current));
  if (!insideOverlay && current instanceof HTMLElement) lastFocused = current;

  for (const overlay of OVERLAYS()) overlay.hidden = overlay !== target;
  target.hidden = false;
  activeModal = { el: target, onEscape };
  // 背景整体锁死：鼠标与键盘都进不去（inert 同时屏蔽焦点与指针）
  appRoot.inert = true;
  const first = focusableIn(target)[0] || target;
  if (typeof first.focus === 'function') first.focus();
}

/** 唯一的关闭入口：隐藏、解锁背景、清 activeModal、把焦点还给打开它的入口 */
function closeOverlay(target) {
  target.hidden = true;
  const wasActive = Boolean(activeModal && activeModal.el === target);
  if (wasActive) activeModal = null;
  // 先解锁再还焦点：inert 子树里的元素聚焦会被浏览器忽略
  if (!OVERLAYS().some((overlay) => !overlay.hidden)) appRoot.inert = false;
  if (wasActive && lastFocused && document.contains(lastFocused)) lastFocused.focus();
  if (!OVERLAYS().some((overlay) => !overlay.hidden) && state.phase === 'idle') scheduleHint();
}

function handleModalKeydown(event) {
  if (!activeModal) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    const escape = activeModal.onEscape;
    if (typeof escape === 'function') escape();
    return;
  }
  if (event.key !== 'Tab') return;
  const list = focusableIn(activeModal.el);
  if (list.length === 0) {
    event.preventDefault();
    return;
  }
  const first = list[0];
  const last = list[list.length - 1];
  const current = document.activeElement;
  if (!activeModal.el.contains(current)) {
    event.preventDefault();
    first.focus();
    return;
  }
  if (event.shiftKey && current === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && current === last) {
    event.preventDefault();
    first.focus();
  }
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
  const escapeAction = () => {
    if (secondary) secondary.onClick();
    else closeOverlay(el.result);
  };
  openOverlay(el.result, { onEscape: escapeAction });
}

/* ---------- 难度 ---------- */

function refreshDifficultyPanel() {
  el.difficultyCards.replaceChildren(
    buildDifficultyCards({
      currentId: state.difficulty,
      onSelect: (id) => selectDifficulty(id),
    })
  );
  const preset = getDifficulty(state.difficulty);
  const pending = state.pendingDifficulty ? getDifficulty(state.pendingDifficulty) : null;
  el.difficultyStats.textContent = pending
    ? `当前：${preset.name} · 下一关起：${pending.name}（点同一档可取消待生效）`
    : `当前：${preset.name} · 目标分系数 ${preset.targetFactor} · ${preset.kinds} 种品种`;
}

/**
 * 改难度：只改「待生效档」，当前棋盘参数冻结不动；
 * 然后问玩家要不要重开本关。选「稍后」则当前盘面与生效档都不变，
 * 待生效档在下次重开 / 重试 / 下一关时套用。再选回当前档则清掉待生效档。
 */
function selectDifficulty(id) {
  if (state.phase !== 'idle') {
    showToast('等棋盘结算完再改难度');
    return;
  }
  const nextId = getDifficulty(id).id;
  closeOverlay(el.difficultyPanel);
  if (nextId === state.difficulty) {
    state.pendingDifficulty = null;
    persist();
    updateChips();
    showToast(`难度仍是「${getDifficulty(state.difficulty).name}」，已取消待生效的改动`);
    return;
  }
  state.pendingDifficulty = nextId;
  persist();
  updateChips();
  showRestartPrompt();
}

function showRestartPrompt() {
  const pending = getDifficulty(state.pendingDifficulty || state.difficulty);
  const active = getDifficulty(state.difficulty);
  el.confirmTitle.textContent = '重开本关生效';
  el.confirmText.textContent =
    `难度已改为「${pending.name}」。重开本关后按新难度发牌；选「稍后」保留当前棋盘（${active.name}：目标 ${state.params.target} 分 / ${state.params.moves} 步），` +
    `新难度从下次重开、重试或下一关起生效。最高分与已通关数不会丢。`;
  el.confirmRestart.onclick = () => {
    closeOverlay(el.confirm);
    startLevel(state.level);
    persist();
    showToast(`已按「${pending.name}」重开第 ${state.level} 关`);
  };
  el.confirmLater.onclick = () => {
    closeOverlay(el.confirm);
    showToast(`下一关起按「${pending.name}」计算目标与步数`);
  };
  openOverlay(el.confirm, { onEscape: () => el.confirmLater.onclick() });
}

/* ---------- 关卡 ---------- */

function startLevel(level) {
  // 待生效难度在这里套用：重开本关、重试、进入下一关都走这一个入口
  if (state.pendingDifficulty) {
    state.difficulty = state.pendingDifficulty;
    state.pendingDifficulty = null;
  }
  state.level = Math.max(1, Math.min(9999, Math.floor(Number(level)) || 1));
  state.params = levelParams(state.level, state.difficulty);
  state.board = generateBoard(state.params.kinds);
  state.score = 0;
  state.movesLeft = state.params.moves;
  state.phase = 'idle';
  setSelection(null);
  renderer.lock(false);
  state.activeSpecies = activeSpecies(state.theme, state.level, state.params.kinds);
  renderer.setActiveSpecies(state.activeSpecies);
  renderer.render(state.board);
  if (!el.result.hidden) closeOverlay(el.result);
  updateHud();
  updateChips();
  updateGuide();
  setPlayTip();
  scheduleHint();
}

function onWin() {
  clearHint();
  state.phase = 'levelEnd';
  state.cleared = Math.max(state.cleared, state.level);
  // 立刻把关卡推进记录下来，避免过关后关掉应用又回到本关
  persist({ level: state.level + 1 });
  audio.play('win');
  updateHud();
  const next = levelParams(state.level + 1, state.pendingDifficulty || state.difficulty);

  showResult({
    title: `第 ${state.level} 关通关`,
    text: `本关 ${state.score} 分，达成目标 ${state.params.target} 分。下一关目标 ${next.target} 分 / ${next.moves} 步。`,
    primary: {
      label: `进入第 ${state.level + 1} 关`,
      onClick: () => {
        closeOverlay(el.result);
        startLevel(state.level + 1);
        persist();
      },
    },
    secondary: {
      label: '重玩本关',
      onClick: () => {
        closeOverlay(el.result);
        startLevel(state.level);
        persist();
      },
    },
  });
}

function onLose() {
  clearHint();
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
        closeOverlay(el.result);
        // 重试同样套用待生效难度：上一局若选过「稍后」，这里按新难度重置
        startLevel(state.level);
        persist();
      },
    },
    secondary: { label: '查看棋盘', onClick: () => closeOverlay(el.result) },
  });
}

/* ---------- 结算 ---------- */

/**
 * 播放一次已经算好的结算（planSwap 的结果）：逐层计分、清屏动画、提交该层棋盘快照、下落动画。
 * 结算本身（层数上限、消除与补货）全部由 board.js 的 planSwap 决定，这里只负责表现与计分。
 */
async function playPlan(plan) {
  clearHint();
  state.phase = 'resolving';
  let layer = 1;
  for (const step of plan.layers) {
    state.score += layerScore(step.removed.length, layer);
    updateHud();
    audio.play(layer > 1 ? 'combo' : 'match');
    if (layer >= 2) showCombo(layer);

    await renderer.animateClear(step.removed);
    state.board.set(step.board);
    await renderer.animateDrop(step.drops, step.fills, state.board);
    layer += 1;
  }
}

async function resolveBoard(plan) {
  await playPlan(plan);
  state.board.set(plan.board);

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
  scheduleHint();
}

async function attemptSwap(a, b) {
  if (state.phase !== 'idle' || !state.board) return;
  clearHint();
  setPlayTip();
  if (!isAdjacent(a, b)) {
    setSelection(null);
    return;
  }

  state.phase = 'swapping';
  setSelection(null);
  renderer.lock(true);

  renderer.swapVisual(a, b);
  await renderer.settleSwap(a, b);

  // 结算在副本上算好（planSwap），再按层播放动画；生产与校准用同一个结算函数与层数上限
  const plan = planSwap(state.board, a, b, state.params.kinds);
  if (!plan.ok) {
    renderer.swapVisualBack(a, b);
    await renderer.settleSwap(a, b);
    renderer.render(state.board);
    renderer.shake(a, b);
    audio.play('invalid');
    showToast('这一步没有消除，换个方向试试');
    state.phase = 'idle';
    renderer.lock(false);
    scheduleHint(3200);
    return;
  }

  hasSwapped = true;
  setPlayTip();
  swapCells(state.board, a, b);
  state.movesLeft = Math.max(0, state.movesLeft - 1);
  audio.play('swap');
  updateHud();
  await resolveBoard(plan);
}

/* ---------- 输入 ---------- */

function handleTap(index) {
  if (state.phase !== 'idle' || !state.theme) return;
  clearHint();
  setPlayTip();
  if (state.selection === null) {
    setSelection(index);
    return;
  }
  if (state.selection === index) {
    setSelection(null);
    scheduleHint();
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
  scheduleHint();
}

/* ---------- 首次主题选择 ---------- */

function showPicker() {
  el.pickCards.replaceChildren(
    buildThemeCards(THEMES, {
      currentId: null,
      previewCount: 4,
      onSelect: (id) => {
        if (!applyTheme(id, { silent: true })) return;
        closeOverlay(el.pick);
        startLevel(state.level);
        persist();
      },
    })
  );
  openOverlay(el.pick);
}

/* ---------- 事件绑定 ---------- */

function bindEvents() {
  bindBoardInput(el.board, {
    canInteract: () => state.phase === 'idle',
    onFirstGesture: () => audio.unlock(),
    onTap: handleTap,
    onSwipe: (from, to) => {
      clearHint();
      attemptSwap(from, to);
    },
  });

  el.btnHint.addEventListener('click', showManualHint);

  el.btnRestart.addEventListener('click', () => {
    if (state.phase !== 'idle' && state.phase !== 'levelEnd') return;
    startLevel(state.level);
    persist();
    showToast(`已重开第 ${state.level} 关`);
  });

  el.btnDifficulty.addEventListener('click', () => {
    if (state.phase !== 'idle') {
      showToast('等棋盘结算完再改难度');
      return;
    }
    refreshDifficultyPanel();
    openOverlay(el.difficultyPanel, { onEscape: () => closeOverlay(el.difficultyPanel) });
  });

  el.difficultyClose.addEventListener('click', () => {
    closeOverlay(el.difficultyPanel);
  });

  el.btnTheme.addEventListener('click', () => {
    if (state.phase !== 'idle') {
      showToast('等棋盘结算完再换主题');
      return;
    }
    refreshThemePanel();
    openOverlay(el.themePanel, { onEscape: () => closeOverlay(el.themePanel) });
  });

  el.themeClose.addEventListener('click', () => {
    closeOverlay(el.themePanel);
  });

  // 点遮罩（面板外的空白）等价于关闭：确认层等价「稍后」，其它面板直接关；首次选主题必须选一个
  for (const overlay of OVERLAYS()) {
    overlay.addEventListener('click', (event) => {
      if (event.target !== overlay) return;
      if (overlay === el.pick) return;
      if (activeModal && activeModal.el === overlay && typeof activeModal.onEscape === 'function') {
        activeModal.onEscape();
        return;
      }
      closeOverlay(overlay);
    });
  }

  el.btnSound.addEventListener('click', () => {
    prefs.sound = !prefs.sound;
    saveSettings({ sound: prefs.sound });
    updateChips();
    if (prefs.sound) {
      audio.unlock();
      audio.play('match');
    }
  });

  document.addEventListener('keydown', handleModalKeydown);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearHint();
    else if (state.phase === 'idle') scheduleHint();
  });
}

function refreshThemePanel() {
  el.themeCards.replaceChildren(
    buildThemeCards(THEMES, {
      currentId: state.theme ? state.theme.id : null,
      previewCount: 4,
      onSelect: (id) => {
        if (state.phase !== 'idle') {
          showToast('等棋盘结算完再换主题');
          return;
        }
        // 主题只换外观：立即重绘，不提示、不重开
        if (applyTheme(id)) {
          persist();
          refreshThemePanel();
        }
      },
    })
  );
  el.themeStats.textContent = `最高分 ${state.bestScore} · 已通关 ${state.cleared} 关 · 当前第 ${state.level} 关`;
}

/* ---------- 启动 ---------- */

function boot() {
  bindEvents();

  const savedTheme = progress.theme && THEMES.some((theme) => theme.id === progress.theme)
    ? progress.theme
    : null;

  applyTheme(savedTheme || THEMES[0].id, { silent: true });
  startLevel(state.level);
  updateChips();

  if (!savedTheme) showPicker();
  else persist();
}

boot();
