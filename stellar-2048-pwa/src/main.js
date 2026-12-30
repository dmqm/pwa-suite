/* 星合 2048 · 界面控制器
 * 负责主状态机、星块渲染与动画编排、多通道输入、弹层、设置、备份与持久化。
 * 不依赖第三方库；所有存储读写经 src/data/*，棋盘规则经 src/core/*。
 */
import './js/portal-return.js';
import './styles.css';

import {
  createInitialState,
  move,
  acknowledgeWin,
  restoreGameState,
  cloneState,
  HISTORY_LIMIT,
  SIZE,
} from './core/engine.js';
import {
  TILE_RANKS,
  tileClassFor,
  getNextRank,
  rankProgress,
  formatRankName,
} from './core/ranks.js';
import {
  loadData,
  saveData,
  defaultData,
  buildBackup,
  restoreBackup,
  clearAllData,
} from './data/storage.js';
import {
  getDateKey,
  getDailySeed,
  getDailyMeta,
  getWeekdayLabel,
  formatDateLabel,
  isDailyCompleted,
  getDailyStreak,
  getLastNDays,
  recordDailyProgress,
} from './data/daily.js';
import {
  recordClassicStart,
  recordClassicProgress,
  recordClassicWin,
} from './data/stats.js';
import { ACHIEVEMENTS, findNewAchievements } from './data/achievements.js';
import { createAudio, vibrate } from './audio.js';
import { createBoardEffects } from './effects.js';

const SESSION_MODE_KEY = 'stellar-2048.mode';
const SLIDE_MS = 150;
const SWIPE_THRESHOLD = 24;
const TOAST_MS = 2200;
const ACHIEVEMENT_TOAST_MS = 2600;
const BUMP_MS = 160;
const COMBO_MS = 900;
const SCORE_GAIN_MS = 900;
const CELL_COUNT = SIZE * SIZE;

const DIR_LABELS = { left: '左', right: '右', up: '上', down: '下' };
const KEY_DIRECTIONS = {
  arrowleft: 'left',
  arrowright: 'right',
  arrowup: 'up',
  arrowdown: 'down',
  a: 'left',
  d: 'right',
  w: 'up',
  s: 'down',
};

// ---------------------------------------------------------------------------
// 运行时状态
// ---------------------------------------------------------------------------

let data = null;
let mode = 'classic';
let game = null;

let audio = null;
let fx = null;
let motionQuery = null;
let darkQuery = null;
let reducedMotion = false;

// 动画锁与令牌：任何延迟回调都必须校验令牌，防止过期回调解锁/改写新状态
let animating = false;
let animationToken = 0;
let animationTimer = null;
let animationSafetyTimer = null;
let pendingAnimation = null;
let animationEndsAt = 0;

// 弹层展示标记
let winDialogShown = false;
let overDialogShown = false;
let lastWinContext = { record: false, achievements: [] };
let lastOverContext = { achievements: [] };
let reopenPendingAfterStats = false;
let confirmResolver = null;

// 各类反馈定时器与队列
let toastTimer = null;
let achievementToastTimer = null;
let achievementQueue = [];
let achievementToastShowing = false;
let bumpTimer = null;
let scoreGainTimer = null;
let comboTimer = null;

// 指针滑动
let pointerState = null;
let gestureUnlocked = false;

// ---------------------------------------------------------------------------
// DOM 与基础工具
// ---------------------------------------------------------------------------

function byId(id) {
  return document.getElementById(id);
}

function all(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

function setText(id, text) {
  const el = byId(id);
  if (el) el.textContent = String(text);
}

function clamp01(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function bindClick(id, handler) {
  const el = byId(id);
  if (el) el.addEventListener('click', handler);
}

function safeStoreRead(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return '';
    const value = window.sessionStorage.getItem(key);
    return typeof value === 'string' ? value : '';
  } catch (err) {
    return '';
  }
}

function safeStoreWrite(key, value) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, String(value));
  } catch (err) {
    /* 不可用时静默 */
  }
}

function readSessionMode() {
  return safeStoreRead(SESSION_MODE_KEY) === 'daily' ? 'daily' : 'classic';
}

function writeSessionMode(nextMode) {
  safeStoreWrite(SESSION_MODE_KEY, nextMode === 'daily' ? 'daily' : 'classic');
}

function getValidState(raw) {
  if (!raw) return null;
  try {
    return restoreGameState(raw);
  } catch (err) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 主题、音效、特效设置
// ---------------------------------------------------------------------------

function initMediaQueries() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    reducedMotion = Boolean(motionQuery && motionQuery.matches);
  } else {
    motionQuery = null;
    darkQuery = null;
    reducedMotion = false;
  }
}

function resolveTheme(theme) {
  if (theme === 'light' || theme === 'dark') return theme;
  if (!darkQuery) return 'light';
  return darkQuery.matches ? 'dark' : 'light';
}

function applyTheme() {
  if (!data) return;
  const resolved = resolveTheme(data.settings.theme);
  document.documentElement.dataset.theme = resolved;
  const meta = byId('theme-color');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#090D24' : '#EEF1FB');
}

function applySoundSetting() {
  if (!data) return;
  const enabled = Boolean(data.settings.sound);
  if (audio && typeof audio.setEnabled === 'function') {
    try {
      audio.setEnabled(enabled);
    } catch (err) {
      /* 静默 */
    }
  }
  const checkbox = byId('setting-sound');
  if (checkbox) checkbox.checked = enabled;
  syncSoundButton();
}

function applyEffectsSetting() {
  if (!data) return;
  const effectsMode = data.settings.effects === 'lite' ? 'lite' : 'full';
  document.documentElement.dataset.effects = effectsMode;
  const enabled = effectsMode === 'full' && !reducedMotion;
  if (fx && typeof fx.setEnabled === 'function') {
    try {
      fx.setEnabled(enabled);
    } catch (err) {
      /* 静默 */
    }
  }
  const checkbox = byId('setting-effects');
  if (checkbox) checkbox.checked = effectsMode === 'full';
}

function syncSettingsForm() {
  if (!data) return;
  const settings = data.settings;
  for (const radio of all('input[name="theme"]')) {
    radio.checked = radio.value === settings.theme;
  }
  const soundEl = byId('setting-sound');
  if (soundEl) soundEl.checked = Boolean(settings.sound);
  const hapticsEl = byId('setting-haptics');
  if (hapticsEl) hapticsEl.checked = Boolean(settings.haptics);
  const effectsEl = byId('setting-effects');
  if (effectsEl) effectsEl.checked = settings.effects === 'full';
}

function applySettings() {
  if (!data) return;
  syncSettingsForm();
  applyTheme();
  applySoundSetting();
  applyEffectsSetting();
}

function syncSoundButton() {
  const btn = byId('btn-sound');
  if (!btn) return;
  const on = Boolean(data && data.settings && data.settings.sound);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', on ? '音效：开' : '音效：关');
  btn.classList.toggle('is-muted', !on);
}

function toggleSound(notify = true) {
  if (!data) return;
  data.settings.sound = !data.settings.sound;
  applySoundSetting();
  saveData(data);
  if (notify) showToast(data.settings.sound ? '音效已开启' : '音效已关闭');
  if (data.settings.sound) {
    unlockAudio();
    playSound('tap');
  }
}

function bindMediaListeners() {
  if (motionQuery) {
    const onMotionChange = (event) => {
      reducedMotion = Boolean(event && event.matches);
      applyEffectsSetting();
    };
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', onMotionChange);
    } else if (typeof motionQuery.addListener === 'function') {
      motionQuery.addListener(onMotionChange);
    }
  }
  if (darkQuery) {
    const onDarkChange = () => {
      if (data && data.settings.theme === 'system') applyTheme();
    };
    if (typeof darkQuery.addEventListener === 'function') {
      darkQuery.addEventListener('change', onDarkChange);
    } else if (typeof darkQuery.addListener === 'function') {
      darkQuery.addListener(onDarkChange);
    }
  }
}

// ---------------------------------------------------------------------------
// 音频与特效封装
// ---------------------------------------------------------------------------

function setupAudioAndEffects() {
  try {
    audio = createAudio();
  } catch (err) {
    audio = null;
  }
  const canvas = byId('fx-canvas');
  if (canvas) {
    try {
      fx = createBoardEffects(canvas);
    } catch (err) {
      fx = null;
    }
  }
  if (fx && typeof fx.resize === 'function') {
    try {
      fx.resize();
    } catch (err) {
      /* 静默 */
    }
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        try {
          if (fx && typeof fx.resize === 'function') fx.resize();
        } catch (err) {
          /* 静默 */
        }
      });
    }
  }
}

function unlockAudio() {
  if (!audio || typeof audio.unlock !== 'function') return;
  try {
    audio.unlock();
  } catch (err) {
    /* 静默 */
  }
}

function playSound(name, detail = {}) {
  if (!data || !data.settings || !data.settings.sound) return;
  if (!audio || typeof audio.play !== 'function') return;
  try {
    audio.play(name, detail);
  } catch (err) {
    /* 静默 */
  }
}

function haptic(pattern = 12) {
  if (!data || !data.settings || !data.settings.haptics) return;
  try {
    vibrate(pattern);
  } catch (err) {
    /* 静默 */
  }
}

function canUseFx() {
  return Boolean(fx && data && data.settings && data.settings.effects === 'full' && !reducedMotion);
}

function safeFxAction(action) {
  if (!fx) return;
  try {
    action(fx);
  } catch (err) {
    /* 特效异常不影响玩法 */
  }
}

function pointForIndex(index) {
  const canvasEl = byId('fx-canvas');
  if (!canvasEl) return null;
  const canvasRect = canvasEl.getBoundingClientRect();
  if (!canvasRect || canvasRect.width <= 0 || canvasRect.height <= 0) return null;
  const safeIndex = Number.isFinite(index) ? index : 0;
  const bg = byId('board-bg');
  const cell = bg && bg.children[safeIndex] ? bg.children[safeIndex] : null;
  if (cell) {
    const rect = cell.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left - canvasRect.left + rect.width / 2,
        y: rect.top - canvasRect.top + rect.height / 2,
      };
    }
  }
  const col = safeIndex % SIZE;
  const row = Math.floor(safeIndex / SIZE);
  return {
    x: ((col + 0.5) * canvasRect.width) / SIZE,
    y: ((row + 0.5) * canvasRect.height) / SIZE,
  };
}

// ---------------------------------------------------------------------------
// 棋盘、星块 DOM 与动画
// ---------------------------------------------------------------------------

function buildBoardBackground() {
  const bg = byId('board-bg');
  if (!bg) return;
  bg.textContent = '';
  const frag = document.createDocumentFragment();
  for (let i = 0; i < CELL_COUNT; i += 1) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.index = String(i);
    frag.appendChild(cell);
  }
  bg.appendChild(frag);
}

function createTileElement(tile, index, extraClass = '') {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const el = document.createElement('div');
  el.className = `tile ${tileClassFor(tile.value)}${extraClass ? ` ${extraClass}` : ''}`;
  el.dataset.id = String(tile.id);
  el.dataset.value = String(tile.value);
  el.style.setProperty('--row', String(row));
  el.style.setProperty('--col', String(col));
  el.setAttribute('role', 'gridcell');
  el.setAttribute('aria-label', `第 ${row + 1} 行第 ${col + 1} 列，星块 ${tile.value}`);
  const num = document.createElement('span');
  num.className = 'tile-num';
  num.textContent = String(tile.value);
  el.appendChild(num);
  return el;
}

function rebuildTiles(state, { restored = false } = {}) {
  const layer = byId('tile-layer');
  if (!layer) return;
  layer.textContent = '';
  if (!state || !Array.isArray(state.grid)) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < state.grid.length; i += 1) {
    const tile = state.grid[i];
    if (!tile) continue;
    frag.appendChild(createTileElement(tile, i, restored ? 'tile-restored' : ''));
  }
  layer.appendChild(frag);
}

function reconcileTilesAfterMove(state, result) {
  const layer = byId('tile-layer');
  if (!layer) return;
  const mergedIds = new Set((result.merges || []).map((item) => String(item.id)));
  const existing = new Map();
  for (const el of Array.from(layer.children)) {
    const id = el.getAttribute('data-id');
    if (id) existing.set(String(id), el);
  }
  const wanted = new Map();
  for (let i = 0; i < state.grid.length; i += 1) {
    const tile = state.grid[i];
    if (tile) wanted.set(String(tile.id), { tile, index: i });
  }
  // 移除新状态中不存在的旧星块（含 .tile-ghost 合并旧块）
  for (const [id, el] of existing) {
    if (!wanted.has(id)) {
      if (el.parentNode) el.parentNode.removeChild(el);
    }
  }
  const frag = document.createDocumentFragment();
  let createdAny = false;
  for (const [id, entry] of wanted) {
    const { tile, index } = entry;
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    const old = existing.get(id);
    if (old && old.parentNode) {
      old.style.setProperty('--row', String(row));
      old.style.setProperty('--col', String(col));
      old.dataset.value = String(tile.value);
      old.setAttribute('aria-label', `第 ${row + 1} 行第 ${col + 1} 列，星块 ${tile.value}`);
      old.classList.remove('tile-ghost');
      continue;
    }
    let extra = '';
    if (mergedIds.has(id)) extra = 'tile-merged';
    else if (result.spawned && String(result.spawned.id) === id) extra = 'tile-new';
    frag.appendChild(createTileElement(tile, index, extra));
    createdAny = true;
  }
  if (createdAny) layer.appendChild(frag);
}

function getSlideMs() {
  return reducedMotion ? 0 : SLIDE_MS;
}

function flushExpiredAnimation() {
  if (!animating || !pendingAnimation) return;
  if (Date.now() >= animationEndsAt) {
    const { token, payload } = pendingAnimation;
    completeMoveAnimation(token, payload);
  }
}

function cancelAnimation() {
  animationToken += 1;
  if (animationTimer) {
    clearTimeout(animationTimer);
    animationTimer = null;
  }
  if (animationSafetyTimer) {
    clearTimeout(animationSafetyTimer);
    animationSafetyTimer = null;
  }
  animating = false;
  pendingAnimation = null;
  animationEndsAt = 0;
}

function beginMoveAnimation(result, nextState, options = {}) {
  animationToken += 1;
  const token = animationToken;
  animating = true;
  const slideMs = getSlideMs();
  const payload = {
    result,
    nextState,
    isRecord: Boolean(options.isRecord),
    newAchievements: Array.isArray(options.newAchievements) ? options.newAchievements : [],
    announce: options.announce || '',
  };
  animationEndsAt = Date.now() + slideMs;
  pendingAnimation = { token, payload };

  // 1. 旧星块按 slides 滑向目标格；被合并的旧块标记为 ghost
  const layer = byId('tile-layer');
  if (layer) {
    const byIdMap = new Map();
    for (const el of Array.from(layer.children)) {
      const id = el.getAttribute('data-id');
      if (id) byIdMap.set(String(id), el);
    }
    for (const slide of result.slides || []) {
      const el = byIdMap.get(String(slide.id));
      if (!el) continue;
      const row = Math.floor(slide.to / SIZE);
      const col = slide.to % SIZE;
      el.style.setProperty('--row', String(row));
      el.style.setProperty('--col', String(col));
      if (slide.merged) el.classList.add('tile-ghost');
    }
  }
  renderControls();

  if (slideMs <= 0) {
    completeMoveAnimation(token, payload);
    return;
  }

  if (animationTimer) clearTimeout(animationTimer);
  animationTimer = setTimeout(() => {
    if (token !== animationToken) return;
    completeMoveAnimation(token, payload);
  }, slideMs);

  // 兜底定时器：即便主定时器被节流或异常，也能在稍后解锁
  if (animationSafetyTimer) clearTimeout(animationSafetyTimer);
  animationSafetyTimer = setTimeout(() => {
    if (token !== animationToken) return;
    completeMoveAnimation(token, payload);
  }, slideMs + 500);
}

function completeMoveAnimation(token, payload) {
  if (token !== animationToken) return;
  if (!animating) return;
  try {
    const current = game && game.state ? game.state : null;
    if (!current || current !== payload.nextState) return;
    reconcileTilesAfterMove(current, payload.result);
    renderAll();
    if (payload.announce) setSrStatus(payload.announce);
    maybeShowStateDialogs({
      record: payload.isRecord,
      achievements: payload.newAchievements,
    });
  } catch (err) {
    console.warn('移动动画收尾失败', err);
  } finally {
    if (token === animationToken) {
      if (animationTimer) {
        clearTimeout(animationTimer);
        animationTimer = null;
      }
      if (animationSafetyTimer) {
        clearTimeout(animationSafetyTimer);
        animationSafetyTimer = null;
      }
      animating = false;
      pendingAnimation = null;
      animationEndsAt = 0;
      renderControls();
    }
  }
}

// ---------------------------------------------------------------------------
// 反馈：轻推、飘分、连合、toast、成就提示
// ---------------------------------------------------------------------------

function bumpBoard(direction) {
  const frame = byId('board-frame');
  if (!frame) return;
  const classes = ['is-bump-left', 'is-bump-right', 'is-bump-up', 'is-bump-down'];
  frame.classList.remove(...classes);
  const cls = `is-bump-${direction}`;
  if (!classes.includes(cls)) return;
  void frame.offsetWidth;
  frame.classList.add(cls);
  if (bumpTimer) clearTimeout(bumpTimer);
  bumpTimer = setTimeout(() => {
    frame.classList.remove(...classes);
    bumpTimer = null;
  }, BUMP_MS);
}

function showScoreGain(amount) {
  const el = byId('score-gain');
  if (!el || !amount) return;
  el.textContent = `+${amount}`;
  el.classList.remove('is-show');
  void el.offsetWidth;
  el.classList.add('is-show');
  if (scoreGainTimer) clearTimeout(scoreGainTimer);
  scoreGainTimer = setTimeout(() => {
    el.classList.remove('is-show');
    scoreGainTimer = null;
  }, SCORE_GAIN_MS);
}

function showCombo(count) {
  const badge = byId('combo-badge');
  if (!badge) return;
  setText('combo-count', String(count));
  // 通过 hidden 切换强制重触发 CSS 弹出动画
  badge.hidden = true;
  badge.classList.remove('is-show');
  void badge.offsetWidth;
  badge.hidden = false;
  badge.classList.add('is-show');
  if (comboTimer) clearTimeout(comboTimer);
  comboTimer = setTimeout(() => {
    badge.classList.remove('is-show');
    badge.hidden = true;
    comboTimer = null;
  }, COMBO_MS);
}

function showToast(message, duration = TOAST_MS) {
  const el = byId('toast');
  if (!el) return;
  el.textContent = String(message);
  el.hidden = false;
  el.classList.remove('is-show');
  void el.offsetWidth;
  el.classList.add('is-show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastTimer = null;
    el.classList.remove('is-show');
    el.hidden = true;
  }, duration);
}

function pumpAchievementQueue() {
  if (achievementToastShowing) return;
  const toast = byId('achievement-toast');
  if (!toast) {
    achievementQueue = [];
    return;
  }
  const nextId = achievementQueue.shift();
  if (!nextId) return;
  const ach = ACHIEVEMENTS.find((item) => item.id === nextId);
  if (!ach) {
    pumpAchievementQueue();
    return;
  }
  achievementToastShowing = true;
  setText('achievement-toast-glyph', ach.glyph || '★');
  setText('achievement-toast-name', ach.name);
  toast.hidden = false;
  toast.classList.remove('is-show');
  void toast.offsetWidth;
  toast.classList.add('is-show');
  playSound('achievement');
  if (achievementToastTimer) clearTimeout(achievementToastTimer);
  achievementToastTimer = setTimeout(() => {
    achievementToastTimer = null;
    toast.classList.remove('is-show');
    toast.hidden = true;
    achievementToastShowing = false;
    pumpAchievementQueue();
  }, ACHIEVEMENT_TOAST_MS);
}

function enqueueAchievementToasts(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  for (const id of ids) achievementQueue.push(id);
  pumpAchievementQueue();
}

function clearAchievementToasts() {
  achievementQueue = [];
  achievementToastShowing = false;
  if (achievementToastTimer) {
    clearTimeout(achievementToastTimer);
    achievementToastTimer = null;
  }
  const toast = byId('achievement-toast');
  if (toast) {
    toast.classList.remove('is-show');
    toast.hidden = true;
  }
}

function setSrStatus(text) {
  setText('sr-status', text || '');
}

function describeMove(direction, result, state) {
  const label = DIR_LABELS[direction] || '';
  const mergeCount = Array.isArray(result.merges) ? result.merges.length : 0;
  if (mergeCount > 0) {
    return `向${label}移动，合并 ${mergeCount} 次，得分 +${result.gained || 0}，当前分数 ${state.score}。`;
  }
  return `向${label}移动，当前分数 ${state.score}。`;
}

// ---------------------------------------------------------------------------
// 模式判定与数据辅助
// ---------------------------------------------------------------------------

function getCompletedDates() {
  const dailyStats = data && data.stats && data.stats.daily ? data.stats.daily : null;
  return dailyStats && Array.isArray(dailyStats.completedDates) ? dailyStats.completedDates : [];
}

function isTodayLit(todayKey = getDateKey()) {
  if (!todayKey) return false;
  const dailyStats = data && data.stats && data.stats.daily ? data.stats.daily : {};
  if (Array.isArray(dailyStats.completedDates) && dailyStats.completedDates.includes(todayKey)) return true;
  if (data && data.daily && data.daily.dateKey === todayKey && isDailyCompleted(data.daily.state)) return true;
  return false;
}

function getDailyStatusText(todayKey = getDateKey()) {
  if (!isTodayLit(todayKey)) return '今日尚未点亮';
  const dailyStats = data && data.stats && data.stats.daily ? data.stats.daily : {};
  const records = dailyStats.records && typeof dailyStats.records === 'object' ? dailyStats.records : {};
  const record = records[todayKey];
  let best = 0;
  if (record && Number.isFinite(record.score)) {
    best = record.score;
  } else if (
    data.daily &&
    data.daily.dateKey === todayKey &&
    data.daily.state &&
    Number.isFinite(data.daily.state.score)
  ) {
    best = data.daily.state.score;
  } else if (Number.isFinite(dailyStats.bestScore)) {
    best = dailyStats.bestScore;
  }
  return `今日已点亮 · 最佳分数 ${best}`;
}

function getDailyStartLabel(todayKey = getDateKey()) {
  const dailyStats = data && data.stats && data.stats.daily ? data.stats.daily : {};
  const todayGame = data && data.daily && data.daily.dateKey === todayKey ? data.daily.state : null;
  const lit = isTodayLit(todayKey);
  if (!todayGame && !lit) return '开始今日星图';
  const records = dailyStats.records && typeof dailyStats.records === 'object' ? dailyStats.records : {};
  const record = records[todayKey];
  const maxToday = Math.max(
    todayGame ? todayGame.maxTile || 0 : 0,
    record ? record.maxTile || 0 : 0,
  );
  if (maxToday >= 2048) return '重温今日星图';
  if (lit) return '继续冲击 2048';
  return '继续今日星图';
}

function computeMaxEver() {
  const classicBest = data && data.stats && data.stats.classic ? data.stats.classic.bestTile || 0 : 0;
  const dailyBest = data && data.stats && data.stats.daily ? data.stats.daily.bestTile || 0 : 0;
  const current = game && game.state ? game.state.maxTile || 0 : 0;
  return Math.max(classicBest, dailyBest, current);
}

function getDisplayBestScore() {
  if (!data) return 0;
  const stats = data.stats || {};
  const classicBest = stats.classic ? stats.classic.bestScore || 0 : 0;
  const dailyBest = stats.daily ? stats.daily.bestScore || 0 : 0;
  const current = game && game.state ? game.state.score || 0 : 0;
  if (mode === 'daily') return Math.max(dailyBest, current);
  return Math.max(classicBest, current);
}

function countUnlockedRanks(maxEver) {
  let count = 0;
  for (const rank of TILE_RANKS) {
    if (maxEver >= rank) count += 1;
  }
  return count;
}

// ---------------------------------------------------------------------------
// 渲染：周轨迹、图鉴、成就、进度、HUD、侧栏、弹层
// ---------------------------------------------------------------------------

function renderWeekTrack(container, days) {
  if (!container) return;
  container.textContent = '';
  const frag = document.createDocumentFragment();
  for (const day of days || []) {
    const wrap = document.createElement('div');
    wrap.className = 'week-day';
    if (day.done) wrap.classList.add('is-done');
    if (day.isToday) wrap.classList.add('is-today');
    wrap.setAttribute(
      'aria-label',
      `${day.weekdayLabel} ${day.dayNumber} 日${day.done ? '，已点亮' : '，未点亮'}${day.isToday ? '，今日' : ''}`,
    );

    const dow = document.createElement('span');
    dow.className = 'week-dow';
    dow.textContent = day.isToday ? '今日' : day.weekdayLabel;

    const dot = document.createElement('span');
    dot.className = 'week-dot';
    dot.setAttribute('aria-hidden', 'true');

    const num = document.createElement('span');
    num.className = 'week-num';
    num.textContent = String(day.dayNumber);

    wrap.append(dow, dot, num);
    frag.appendChild(wrap);
  }
  container.appendChild(frag);
}

function renderTileDex(container, maxEver) {
  if (!container) return;
  container.textContent = '';
  const frag = document.createDocumentFragment();
  for (const rank of TILE_RANKS) {
    const unlocked = maxEver >= rank;
    const item = document.createElement('div');
    item.className = `dex-tile ${tileClassFor(rank)} ${unlocked ? 'is-unlocked' : 'is-locked'}`;
    item.setAttribute('aria-label', `${rank} ${formatRankName(rank)}，${unlocked ? '已点亮' : '未点亮'}`);

    const num = document.createElement('span');
    num.className = 'dex-num';
    num.textContent = String(rank);

    const name = document.createElement('span');
    name.className = 'dex-name';
    name.textContent = formatRankName(rank);

    item.append(num, name);
    frag.appendChild(item);
  }
  container.appendChild(frag);
}

function renderAchievements() {
  const container = byId('achievements-list');
  const unlocked = (data && data.achievements) || {};
  if (container) {
    container.textContent = '';
    const frag = document.createDocumentFragment();
    for (const ach of ACHIEVEMENTS) {
      const isUnlocked = Boolean(unlocked[ach.id]);
      const card = document.createElement('div');
      card.className = `achievement-card ${isUnlocked ? 'is-unlocked' : 'is-locked'}`;

      const glyph = document.createElement('span');
      glyph.className = 'achievement-glyph';
      glyph.textContent = ach.glyph || '★';
      glyph.setAttribute('aria-hidden', 'true');

      const copy = document.createElement('div');
      copy.className = 'achievement-copy';
      const strong = document.createElement('strong');
      strong.textContent = ach.name;
      const p = document.createElement('p');
      p.textContent = ach.description;
      const small = document.createElement('small');
      small.textContent = isUnlocked ? '已解锁' : '未解锁';

      copy.append(strong, p, small);
      card.append(glyph, copy);
      frag.appendChild(card);
    }
    container.appendChild(frag);
  }
  const count = ACHIEVEMENTS.filter((ach) => unlocked[ach.id]).length;
  setText('stats-achievement-count', `${count} / ${ACHIEVEMENTS.length}`);
}

function renderProgress(state) {
  // 进度条与星阶图鉴同口径：按历史最高星块（含当前局与两种模式最佳）计算，
  // 这样即便当前是低分新局，历史达到 4096 后仍显示已达最高星阶。
  void state;
  const maxTile = computeMaxEver();
  let label = '下一星阶';
  let text = '—';
  let percent = 0;
  if (maxTile >= 4096) {
    label = '已达最高星阶';
    text = formatRankName(4096);
    percent = 100;
  } else {
    let nextRank = null;
    let ratio = 0;
    try {
      nextRank = getNextRank(maxTile);
      const progress = rankProgress(maxTile);
      ratio = progress && typeof progress.ratio === 'number' ? progress.ratio : 0;
    } catch (err) {
      nextRank = null;
      ratio = 0;
    }
    percent = Math.round(clamp01(ratio) * 100);
    text = nextRank ? formatRankName(nextRank) : formatRankName(4096);
  }
  setText('progress-label', label);
  setText('progress-text', text);
  const fill = byId('progress-fill');
  if (fill) fill.style.width = `${percent}%`;
  const track = byId('progress-track');
  if (track) {
    track.setAttribute('aria-valuenow', String(percent));
    track.setAttribute('aria-valuetext', `${label}：${text}，${percent}%`);
  }
}

function renderModeChip() {
  const chip = byId('mode-chip');
  if (!chip) return;
  const isDaily = mode === 'daily';
  chip.classList.toggle('is-daily', isDaily);
  if (isDaily) chip.dataset.mode = 'daily';
  else {
    try {
      delete chip.dataset.mode;
    } catch (err) {
      /* 忽略 */
    }
  }
  if (isDaily) {
    chip.disabled = false;
    chip.textContent = '← 返回经典';
    chip.setAttribute('aria-label', '返回经典模式');
  } else {
    chip.disabled = true;
    chip.textContent = '经典模式';
    chip.setAttribute('aria-label', '经典模式');
  }
}

function renderControls() {
  const undoBtn = byId('btn-undo');
  const count = game && Array.isArray(game.history) ? game.history.length : 0;
  setText('undo-count', String(count));
  if (undoBtn) undoBtn.disabled = animating || count === 0;
  syncSoundButton();
}

function renderDailyDot() {
  const dot = byId('daily-dot');
  if (!dot) return;
  dot.hidden = isTodayLit(getDateKey());
}

function renderDailyCard() {
  const todayKey = getDateKey();
  const meta = getDailyMeta(todayKey, todayKey);
  setText('side-daily-date', meta.fullLabel || '—');
  setText('side-daily-status', getDailyStatusText(todayKey));
  renderWeekTrack(byId('side-daily-week'), getLastNDays(getCompletedDates(), todayKey, 7));
}

function renderDailyDialog() {
  const todayKey = getDateKey();
  const meta = getDailyMeta(todayKey, todayKey);
  setText('daily-dialog-date', meta.fullLabel || '—');
  setText('daily-dialog-status', getDailyStatusText(todayKey));
  const completedDates = getCompletedDates();
  renderWeekTrack(byId('daily-week'), getLastNDays(completedDates, todayKey, 7));
  const dailyStats = data && data.stats && data.stats.daily ? data.stats.daily : {};
  const streak = getDailyStreak(completedDates, todayKey);
  const best = Math.max(streak.best || 0, dailyStats.bestStreak || 0);
  setText('daily-dialog-streak', String(streak.current || 0));
  setText('daily-dialog-best', String(best));
  setText('btn-daily-start', getDailyStartLabel(todayKey));
}

function renderDailyRecords(container, completedDates, records) {
  if (!container) return;
  container.textContent = '';
  const recordMap = records && typeof records === 'object' && !Array.isArray(records) ? records : {};
  const dates = Array.from(
    new Set([
      ...(Array.isArray(completedDates) ? completedDates : []),
      ...Object.keys(recordMap),
    ]),
  )
    .filter((key) => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key))
    .sort()
    .reverse();

  if (dates.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'stats-record-empty';
    empty.textContent = '尚未点亮每日星图，合成 256 即可留下第一条记录。';
    container.appendChild(empty);
    return;
  }

  const MAX_ITEMS = 8;
  for (const dateKey of dates.slice(0, MAX_ITEMS)) {
    const rec = recordMap[dateKey];
    const item = document.createElement('li');
    item.className = 'stats-record';

    const date = document.createElement('span');
    date.className = 'stats-record-date';
    let dateLabel = dateKey;
    try {
      dateLabel = `${formatDateLabel(dateKey)} · ${getWeekdayLabel(dateKey)}`;
    } catch (err) {
      /* 保留日期键兜底 */
    }
    date.textContent = dateLabel;

    const main = document.createElement('span');
    main.className = 'stats-record-main';
    main.textContent = rec
      ? `星块 ${rec.maxTile || '—'} · 得分 ${rec.score || 0} · ${rec.moves || 0} 步`
      : '已点亮';

    item.append(date, main);
    container.appendChild(item);
  }

  if (dates.length > MAX_ITEMS) {
    const more = document.createElement('li');
    more.className = 'stats-record-more';
    more.textContent = `另有 ${dates.length - MAX_ITEMS} 天更早记录`;
    container.appendChild(more);
  }
}

function renderStatsDialog() {
  const stats = (data && data.stats) || {};
  const classic = stats.classic || {};
  const daily = stats.daily || {};
  const todayKey = getDateKey();
  const maxEver = computeMaxEver();
  const completedDates = getCompletedDates();
  const streak = getDailyStreak(completedDates, todayKey);
  const bestStreak = Math.max(streak.best || 0, daily.bestStreak || 0);

  setText('stats-best-score', String(classic.bestScore || 0));
  setText('stats-best-tile', classic.bestTile ? String(classic.bestTile) : '—');
  setText('stats-played', String(classic.gamesPlayed || 0));
  setText('stats-wins', String(classic.wins || 0));
  setText('stats-total-moves', String(classic.totalMoves || 0));
  setText('stats-total-merges', String(classic.totalMerges || 0));
  setText('stats-highest-combo', String(classic.highestCombo || 0));
  setText('stats-daily-best-score', String(daily.bestScore || 0));
  setText('stats-daily-best-tile', daily.bestTile ? String(daily.bestTile) : '—');
  setText('stats-daily-streak', `${streak.current || 0} 天`);
  setText('stats-daily-best-streak', `${bestStreak} 天`);
  setText('stats-daily-completed-count', `${completedDates.length} 天`);
  renderWeekTrack(byId('stats-daily-week'), getLastNDays(completedDates, todayKey, 7));
  renderDailyRecords(byId('stats-daily-records'), completedDates, daily.records);
  renderTileDex(byId('stats-tile-dex'), maxEver);
  renderAchievements();
}

function renderGameUI() {
  const state = game && game.state ? game.state : null;
  const score = state ? state.score || 0 : 0;
  const maxEver = computeMaxEver();
  setText('score', String(score));
  setText('best-score', String(getDisplayBestScore()));
  setText('best-tile-chip', `最高星块 ${maxEver}`);
  setText('side-mode', mode === 'daily' ? '每日星图' : '经典模式');
  setText('side-max-tile', state ? String(state.maxTile || 0) : '—');
  setText('side-moves', String(state ? state.moves || 0 : 0));
  renderModeChip();
  renderProgress(state);
  renderControls();
  renderDailyDot();
  renderDailyCard();
  const frame = byId('board-frame');
  if (frame) frame.classList.toggle('is-2048', Boolean(state && state.maxTile >= 2048));
  const dexCount = countUnlockedRanks(maxEver);
  setText('dex-note', `已点亮 ${dexCount} / ${TILE_RANKS.length} 星阶`);
}

function renderDailySurfaces() {
  renderDailyCard();
  renderDailyDot();
  renderDailyDialog();
}

function renderAll() {
  renderGameUI();
  renderDailyDialog();
  renderStatsDialog();
  const maxEver = computeMaxEver();
  renderTileDex(byId('tile-dex'), maxEver);
}

// ---------------------------------------------------------------------------
// 弹层通用
// ---------------------------------------------------------------------------

function anyDialogOpen() {
  return Boolean(document.querySelector('dialog[open]'));
}

function openDialog(dialog, { focus } = {}) {
  if (!dialog) return;
  if (!dialog.open) {
    try {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } catch (err) {
      try {
        dialog.setAttribute('open', '');
      } catch (err2) {
        /* 忽略 */
      }
    }
  }
  if (focus && typeof focus.focus === 'function') {
    try {
      focus.focus({ preventScroll: true });
    } catch (err) {
      try {
        focus.focus();
      } catch (err2) {
        /* 忽略 */
      }
    }
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  const isOpen = Boolean(dialog.open) || dialog.hasAttribute('open');
  if (!isOpen) return;
  try {
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  } catch (err) {
    try {
      dialog.removeAttribute('open');
    } catch (err2) {
      /* 忽略 */
    }
  }
}

function bindBackdropClose(dialog, customHandler) {
  if (!dialog) return;
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    if (typeof customHandler === 'function') customHandler(event);
    else closeDialog(dialog);
  });
}

function askConfirm({ title = '确认', text = '', okText = '确认' } = {}) {
  const dialog = byId('dialog-confirm');
  if (!dialog) return Promise.resolve(false);
  if (confirmResolver) {
    const previous = confirmResolver;
    confirmResolver = null;
    try {
      previous(false);
    } catch (err) {
      /* 忽略 */
    }
  }
  setText('confirm-title', title);
  setText('confirm-text', text);
  const okBtn = byId('btn-confirm-ok');
  if (okBtn) okBtn.textContent = okText || '确认';
  const cancelBtn = byId('btn-confirm-cancel');
  if (cancelBtn) cancelBtn.textContent = '取消';
  return new Promise((resolve) => {
    confirmResolver = resolve;
    openDialog(dialog, { focus: cancelBtn || okBtn });
  });
}

function finishConfirm(value) {
  const resolve = confirmResolver;
  confirmResolver = null;
  closeDialog(byId('dialog-confirm'));
  if (resolve) {
    try {
      resolve(Boolean(value));
    } catch (err) {
      /* 忽略 */
    }
  }
}

function resetDialogFlags() {
  winDialogShown = false;
  overDialogShown = false;
  lastWinContext = { record: false, achievements: [] };
  lastOverContext = { achievements: [] };
  reopenPendingAfterStats = false;
}

function renderResultAchievements(container, ids) {
  if (!container) return;
  container.textContent = '';
  const items = (Array.isArray(ids) ? ids : [])
    .map((id) => ACHIEVEMENTS.find((ach) => ach.id === id))
    .filter(Boolean);
  if (items.length === 0) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  for (const ach of items) {
    const item = document.createElement('span');
    item.className = 'win-achievement-chip';
    item.textContent = `${ach.glyph || '★'} ${ach.name}`;
    container.appendChild(item);
  }
}

function openWinDialog({ record = false, achievements = [] } = {}) {
  const dialog = byId('dialog-win');
  if (!dialog) return;
  const state = game && game.state;
  if (!state) return;
  lastWinContext = {
    record: Boolean(record),
    achievements: Array.isArray(achievements) ? achievements.slice() : [],
  };
  setText('win-kicker', '星合达成');
  setText('win-score', String(state.score || 0));
  setText('win-max-tile', String(state.maxTile || 0));
  setText('win-moves', String(state.moves || 0));
  const recordEl = byId('win-record');
  if (recordEl) recordEl.hidden = !lastWinContext.record;
  renderResultAchievements(byId('win-achievements'), lastWinContext.achievements);
  winDialogShown = true;
  if (dialog.open) return;
  openDialog(dialog, { focus: byId('btn-win-continue') });
  playSound('win');
}

function openOverDialog({ achievements = [] } = {}) {
  const dialog = byId('dialog-over');
  if (!dialog) return;
  const state = game && game.state;
  if (!state) return;
  lastOverContext = {
    achievements: Array.isArray(achievements) ? achievements.slice() : [],
  };
  setText('over-score', String(state.score || 0));
  setText('over-max-tile', String(state.maxTile || 0));
  setText('over-moves', String(state.moves || 0));
  renderResultAchievements(byId('over-achievements'), lastOverContext.achievements);
  overDialogShown = true;
  if (dialog.open) return;
  openDialog(dialog, { focus: byId('btn-over-retry') });
  playSound('over');
}

function maybeShowStateDialogs(options = {}) {
  if (!game || !game.state) return;
  if (anyDialogOpen()) return;
  const state = game.state;
  const achievements = Array.isArray(options.achievements) ? options.achievements : [];
  if (state.winPending) {
    if (!winDialogShown) {
      openWinDialog({ record: Boolean(options.record), achievements });
    }
    return;
  }
  if (state.over && !overDialogShown) {
    openOverDialog({ achievements });
  }
}

function resumePendingDialogs() {
  if (anyDialogOpen()) return;
  if (!game || !game.state) return;
  const state = game.state;
  if (state.winPending) {
    if (!winDialogShown) openWinDialog(lastWinContext);
    return;
  }
  if (state.over && !overDialogShown) {
    openOverDialog(lastOverContext);
  }
}

function openDailyDialog() {
  unlockAudio();
  refreshTodayState();
  renderDailyDialog();
  openDialog(byId('dialog-daily'), { focus: byId('btn-daily-start') });
  playSound('tap');
}

function openStatsDialog() {
  unlockAudio();
  renderStatsDialog();
  openDialog(byId('dialog-stats'), { focus: byId('btn-stats-done') });
  playSound('tap');
}

function openSettingsDialog() {
  unlockAudio();
  syncSettingsForm();
  setBackupStatus('', '');
  openDialog(byId('dialog-settings'), { focus: byId('btn-settings-close') });
  playSound('tap');
}

function openHelpDialog() {
  unlockAudio();
  openDialog(byId('dialog-help'), { focus: byId('btn-help-done') });
  playSound('tap');
}

function onSettingsClosed() {
  saveData(data);
  resumePendingDialogs();
}

function onStatsClosed() {
  reopenPendingAfterStats = false;
  // 无论是从胜利/结束弹层进入统计，还是移动动画期间打开了统计，关闭后都要补弹待处理结算
  resumePendingDialogs();
}

// ---------------------------------------------------------------------------
// 对局状态管理
// ---------------------------------------------------------------------------

function createTodayDaily(dateKey = getDateKey()) {
  const state = createInitialState({ seed: getDailySeed(dateKey) });
  data.daily = {
    dateKey,
    state,
    history: [],
    usedUndo: false,
    winCredited: false,
    savedAt: Date.now(),
  };
  return data.daily;
}

function ensureClassic() {
  const existing = data.classic;
  if (existing && existing.state) {
    const valid = getValidState(existing.state);
    if (valid) {
      existing.state = valid;
      if (!Array.isArray(existing.history)) existing.history = [];
      existing.usedUndo = Boolean(existing.usedUndo);
      existing.winCredited = Boolean(existing.winCredited);
      return existing;
    }
  }
  const state = createInitialState();
  data.classic = {
    state,
    history: [],
    usedUndo: false,
    winCredited: false,
    savedAt: Date.now(),
  };
  data.stats = recordClassicStart(data.stats);
  saveData(data);
  return data.classic;
}

function cleanupExpiredDailyOnBoot() {
  if (data.daily && data.daily.dateKey !== getDateKey()) {
    data.daily = null;
    saveData(data);
  }
}

function chooseInitialMode() {
  ensureClassic();
  const todayKey = getDateKey();
  const savedMode = readSessionMode();
  if (savedMode === 'daily' && data.daily && data.daily.dateKey === todayKey) {
    const valid = getValidState(data.daily.state);
    if (valid) {
      data.daily.state = valid;
      if (!Array.isArray(data.daily.history)) data.daily.history = [];
      data.daily.usedUndo = Boolean(data.daily.usedUndo);
      data.daily.winCredited = Boolean(data.daily.winCredited);
      mode = 'daily';
      game = data.daily;
      writeSessionMode('daily');
      return;
    }
    data.daily = null;
    saveData(data);
  }
  mode = 'classic';
  game = data.classic;
  writeSessionMode('classic');
}

function activateMode(nextMode) {
  const target = nextMode === 'daily' ? 'daily' : 'classic';
  cancelAnimation();
  if (target === 'daily') {
    const todayKey = getDateKey();
    const valid = data.daily && data.daily.dateKey === todayKey ? getValidState(data.daily.state) : null;
    if (valid) {
      data.daily.state = valid;
      if (!Array.isArray(data.daily.history)) data.daily.history = [];
      data.daily.usedUndo = Boolean(data.daily.usedUndo);
      data.daily.winCredited = Boolean(data.daily.winCredited);
    } else {
      if (data.daily && data.daily.dateKey !== todayKey) data.daily = null;
      createTodayDaily(todayKey);
    }
    mode = 'daily';
    game = data.daily;
  } else {
    ensureClassic();
    mode = 'classic';
    game = data.classic;
  }
  writeSessionMode(mode);
  resetDialogFlags();
  game.savedAt = Date.now();
  saveData(data);
  rebuildTiles(game.state, { restored: true });
  renderAll();
  playSound('tap');
  maybeShowStateDialogs();
}

function switchToClassic() {
  if (mode !== 'daily') return;
  unlockAudio();
  activateMode('classic');
}

function handleDailyStart() {
  unlockAudio();
  refreshTodayState();
  const todayKey = getDateKey();
  const valid = data.daily && data.daily.dateKey === todayKey ? getValidState(data.daily.state) : null;
  if (!valid) {
    createTodayDaily(todayKey);
    saveData(data);
  }
  closeDialog(byId('dialog-daily'));
  activateMode('daily');
}

function refreshTodayState() {
  if (!data) return false;
  const todayKey = getDateKey();
  let changed = false;
  if (data.daily && data.daily.dateKey !== todayKey) {
    data.daily = null;
    changed = true;
  }
  if (mode === 'daily' && (!data.daily || data.daily.dateKey !== todayKey)) {
    cancelAnimation();
    closeDialog(byId('dialog-win'));
    closeDialog(byId('dialog-over'));
    createTodayDaily(todayKey);
    game = data.daily;
    resetDialogFlags();
    rebuildTiles(game.state, { restored: true });
    changed = true;
  }
  if (changed) {
    saveData(data);
    renderAll();
  } else {
    renderDailySurfaces();
  }
  return changed;
}

// ---------------------------------------------------------------------------
// 移动、撤销、新局
// ---------------------------------------------------------------------------

function emitMergeEffects(merges) {
  if (!canUseFx()) return;
  for (const merge of merges || []) {
    const point = pointForIndex(merge.index);
    if (!point) continue;
    const level = Math.max(1, Math.round(Math.log2(merge.value || 2)));
    const count = Math.min(18, 10 + Math.max(0, level - 1));
    safeFxAction((effects) => effects.emit(point.x, point.y, { value: merge.value, count }));
  }
}

function handleMove(direction) {
  if (!DIR_LABELS[direction]) return;
  if (!game || !game.state) return;
  flushExpiredAnimation();
  if (animating) return;
  if (anyDialogOpen()) return;

  const prev = cloneState(game.state);
  let result = null;
  try {
    result = move(game.state, direction);
  } catch (err) {
    console.warn('移动计算失败', err);
    return;
  }
  if (!result || !result.moved) {
    bumpBoard(direction);
    return;
  }
  const next = result.state;
  const merges = Array.isArray(result.merges) ? result.merges : [];
  const mergeCount = merges.length;
  const combo = mergeCount;
  const modeAtMove = mode;
  const bestBefore =
    modeAtMove === 'classic'
      ? (data.stats.classic && data.stats.classic.bestScore) || 0
      : (data.stats.daily && data.stats.daily.bestScore) || 0;

  // 撤销栈：仅保存有效移动前的完整快照，最多 HISTORY_LIMIT 条
  if (!Array.isArray(game.history)) game.history = [];
  game.history.push(prev);
  if (game.history.length > HISTORY_LIMIT) {
    game.history.splice(0, game.history.length - HISTORY_LIMIT);
  }
  game.state = next;

  let newlyLit = false;
  try {
    if (modeAtMove === 'classic') {
      data.stats = recordClassicProgress(data.stats, { state: next, merges: mergeCount, combo });
      if (!prev.won && next.won && !game.winCredited) {
        data.stats = recordClassicWin(data.stats);
        game.winCredited = true;
      }
    } else {
      const dailyStatsBefore = data.stats.daily || {};
      const dateKey = game.dateKey || getDateKey();
      const wasCompletedDate =
        Array.isArray(dailyStatsBefore.completedDates) && dailyStatsBefore.completedDates.includes(dateKey);
      const previouslyCompleted = wasCompletedDate || isDailyCompleted(prev);
      const todayKeyNow = getDateKey();
      data.stats = recordDailyProgress(data.stats, dateKey, next, {
        merges: mergeCount,
        combo,
        todayKey: todayKeyNow,
      });
      if (!prev.won && next.won && !game.winCredited) {
        game.winCredited = true; // 每日不计经典胜场
      }
      newlyLit = !previouslyCompleted && isDailyCompleted(next);
    }
  } catch (err) {
    console.warn('统计更新失败', err);
  }

  // 成就判定与解锁
  const newAchievementIds = [];
  if (!data.achievements || typeof data.achievements !== 'object') data.achievements = {};
  try {
    const candidates = findNewAchievements(data.stats, data.achievements, {
      state: next,
      mode: modeAtMove,
      merges: mergeCount,
      combo,
      usedUndo: Boolean(game.usedUndo),
    });
    for (const id of candidates || []) {
      if (!id || data.achievements[id]) continue;
      data.achievements[id] = Date.now();
      newAchievementIds.push(id);
    }
  } catch (err) {
    console.warn('成就判定失败', err);
  }

  game.savedAt = Date.now();
  saveData(data);

  // 即时视觉/听觉反馈
  playSound('move');
  if (mergeCount > 0) {
    haptic(10);
    for (const merge of merges) {
      playSound('merge', { value: merge.value, combo });
    }
  }
  if (result.gained > 0) showScoreGain(result.gained);
  if (mergeCount >= 2) showCombo(mergeCount);
  if (result.spawned) playSound('spawn');
  emitMergeEffects(merges);

  if (newlyLit) {
    showToast('今日星标已点亮');
    if (canUseFx()) safeFxAction((effects) => effects.celebrate());
    playSound('daily');
    haptic([16, 36, 16]);
  }
  if (newAchievementIds.length > 0) enqueueAchievementToasts(newAchievementIds);

  const isRecord = next.score > bestBefore;
  const baseAnnounce = describeMove(direction, result, next);
  const announce = newlyLit ? `${baseAnnounce} 今日星标已点亮。` : baseAnnounce;

  beginMoveAnimation(result, next, {
    isRecord,
    newAchievements: newAchievementIds,
    announce,
  });
}

function handleUndo() {
  if (!game || !game.state) return;
  flushExpiredAnimation();
  if (animating) return;
  if (anyDialogOpen()) return;
  if (!Array.isArray(game.history) || game.history.length === 0) return;

  unlockAudio();
  cancelAnimation();
  const snapshot = game.history.pop();
  const restored = getValidState(snapshot) || cloneState(snapshot);
  if (!restored) return;
  game.state = restored;
  game.usedUndo = true;
  game.savedAt = Date.now();
  winDialogShown = false;
  overDialogShown = false;
  saveData(data);
  rebuildTiles(game.state, { restored: true });
  renderAll();
  playSound('undo');
  setSrStatus(`已撤销一步，当前分数 ${game.state.score}。`);
}

function startNewGame() {
  cancelAnimation();
  if (mode === 'daily') {
    const todayKey = getDateKey();
    createTodayDaily(todayKey);
    game = data.daily;
  } else {
    const state = createInitialState();
    data.classic = {
      state,
      history: [],
      usedUndo: false,
      winCredited: false,
      savedAt: Date.now(),
    };
    data.stats = recordClassicStart(data.stats);
    game = data.classic;
  }
  resetDialogFlags();
  if (game) game.savedAt = Date.now();
  saveData(data);
  rebuildTiles(game.state, { restored: true });
  renderAll();
  playSound('tap');
  setSrStatus(mode === 'daily' ? '已开始今日每日星图新对局。' : '已开始经典模式新对局。');
}

function requestNewGame() {
  if (!game || !game.state) return;
  flushExpiredAnimation();
  if (animating) return;
  if (anyDialogOpen()) return;
  unlockAudio();
  const state = game.state;
  if (!state || state.moves <= 0) {
    startNewGame();
    return;
  }
  const isDaily = mode === 'daily';
  askConfirm({
    title: isDaily ? '重新开始今日星图？' : '重新开始当前对局？',
    text: isDaily
      ? '今日星图将使用同一日期种子重新开局，当前进度会被替换；今日已点亮记录与最佳成绩保留。'
      : '当前对局的棋盘、分数与撤销历史会被替换，且无法恢复。',
    okText: '重新开始',
  }).then((confirmed) => {
    if (!confirmed) return;
    startNewGame();
  });
}

// ---------------------------------------------------------------------------
// 胜利 / 结束弹层动作
// ---------------------------------------------------------------------------

function handleWinContinue() {
  const dialog = byId('dialog-win');
  if (!game || !game.state || !game.state.winPending) {
    winDialogShown = true;
    closeDialog(dialog);
    return;
  }
  let next = null;
  try {
    next = acknowledgeWin(game.state);
  } catch (err) {
    console.warn('继续挑战失败', err);
    return;
  }
  if (!next) return;
  game.state = next;
  game.savedAt = Date.now();
  saveData(data);
  winDialogShown = true;
  const achievements = lastWinContext && Array.isArray(lastWinContext.achievements) ? lastWinContext.achievements : [];
  lastWinContext = { record: false, achievements: [] };
  closeDialog(dialog);
  renderAll();
  playSound('tap');
  if (game.state.over && !overDialogShown) {
    openOverDialog({ achievements });
  }
}

function handleWinAgain() {
  closeDialog(byId('dialog-win'));
  startNewGame();
}

function handleWinStats() {
  winDialogShown = false;
  closeDialog(byId('dialog-win'));
  openStatsDialog();
  reopenPendingAfterStats = true;
}

function handleOverRetry() {
  closeDialog(byId('dialog-over'));
  startNewGame();
}

function handleOverStats() {
  overDialogShown = false;
  closeDialog(byId('dialog-over'));
  openStatsDialog();
  reopenPendingAfterStats = true;
}

// ---------------------------------------------------------------------------
// 设置：主题、音效、震动、特效、备份、清空
// ---------------------------------------------------------------------------

function setBackupStatus(message, kind = '') {
  const el = byId('backup-status');
  if (!el) return;
  el.textContent = message ? String(message) : '';
  el.classList.toggle('is-error', kind === 'error');
  el.classList.toggle('is-ok', kind === 'ok');
  if (kind) el.dataset.status = kind;
  else {
    try {
      delete el.dataset.status;
    } catch (err) {
      /* 忽略 */
    }
  }
}

function readFileText(file) {
  if (file && typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('读取失败'));
      reader.readAsText(file);
    } catch (err) {
      reject(err);
    }
  });
}

function handleExportBackup() {
  try {
    const backup = buildBackup(data);
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    if (!url) throw new Error('无法创建下载链接');
    const link = document.createElement('a');
    link.href = url;
    link.download = `stellar-2048-backup-${getDateKey()}.json`;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        /* 忽略 */
      }
    }, 1500);
    setBackupStatus('已导出备份', 'ok');
    playSound('tap');
  } catch (err) {
    setBackupStatus('导出备份失败', 'error');
  }
}

function applyImportedData(imported) {
  cancelAnimation();
  clearAchievementToasts();
  data = imported || defaultData();
  const base = defaultData();
  if (!data.settings) data.settings = base.settings;
  if (!data.stats) data.stats = base.stats;
  if (!data.achievements || typeof data.achievements !== 'object') data.achievements = {};

  const todayKey = getDateKey();
  if (data.daily && data.daily.dateKey !== todayKey) data.daily = null;
  if (data.daily) {
    const validDaily = getValidState(data.daily.state);
    if (validDaily) data.daily.state = validDaily;
    else data.daily = null;
  }
  ensureClassic();

  const keepDaily = Boolean(
    mode === 'daily' && data.daily && data.daily.dateKey === todayKey && data.daily.state,
  );
  mode = keepDaily ? 'daily' : 'classic';
  game = mode === 'daily' ? data.daily : data.classic;
  writeSessionMode(mode);
  resetDialogFlags();
  applySettings();
  saveData(data);
  rebuildTiles(game.state, { restored: true });
  renderAll();
}

async function handleImportFile(event) {
  const input = event && (event.currentTarget || event.target);
  try {
    const file = input && input.files ? input.files[0] : null;
    if (!file) return;
    let text;
    try {
      text = await readFileText(file);
    } catch (err) {
      setBackupStatus('读取备份文件失败', 'error');
      return;
    }
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (err) {
      setBackupStatus('备份文件不是合法的 JSON', 'error');
      return;
    }
    let result;
    try {
      result = restoreBackup(raw);
    } catch (err) {
      setBackupStatus('备份文件无效', 'error');
      return;
    }
    if (!result || !result.ok) {
      setBackupStatus((result && result.error) || '备份文件无效', 'error');
      return;
    }
    applyImportedData(result.data);
    setBackupStatus('备份已导入', 'ok');
    showToast('备份已导入');
    playSound('tap');
  } catch (err) {
    console.warn('导入备份失败', err);
    setBackupStatus('导入备份失败', 'error');
  } finally {
    if (input) input.value = '';
  }
}

async function handleResetData() {
  const confirmed = await askConfirm({
    title: '清空所有数据',
    text: '设置、统计、成就与两种模式的对局都会被清除，且无法恢复。',
    okText: '清空',
  });
  if (!confirmed) return;
  cancelAnimation();
  clearAchievementToasts();
  clearAllData();
  data = defaultData();
  const state = createInitialState();
  data.classic = {
    state,
    history: [],
    usedUndo: false,
    winCredited: false,
    savedAt: Date.now(),
  };
  data.stats = recordClassicStart(data.stats);
  data.daily = null;
  mode = 'classic';
  game = data.classic;
  writeSessionMode('classic');
  resetDialogFlags();
  saveData(data);
  applySettings();
  rebuildTiles(game.state, { restored: true });
  renderAll();
  setBackupStatus('', '');
  closeDialog(byId('dialog-settings'));
  showToast('已清空全部数据');
  playSound('tap');
}

// ---------------------------------------------------------------------------
// 输入：键盘、指针滑动、首手势解锁
// ---------------------------------------------------------------------------

function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (typeof target.closest === 'function') {
    try {
      return Boolean(
        target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'),
      );
    } catch (err) {
      return false;
    }
  }
  return false;
}

function onKeyDown(event) {
  if (!event || event.defaultPrevented) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (anyDialogOpen()) return;
  if (isEditableTarget(event.target)) return;
  const key = typeof event.key === 'string' ? event.key : '';
  if (!key) return;
  const lower = key.toLowerCase();
  const dir = KEY_DIRECTIONS[lower];
  if (dir) {
    event.preventDefault();
    unlockAudio();
    handleMove(dir);
    return;
  }
  if (event.repeat) return;
  if (lower === 'z') {
    event.preventDefault();
    unlockAudio();
    handleUndo();
    return;
  }
  if (lower === 'n') {
    event.preventDefault();
    unlockAudio();
    requestNewGame();
    return;
  }
  if (lower === 'm') {
    event.preventDefault();
    unlockAudio();
    toggleSound(true);
    return;
  }
  if (key === '?' || key === '/' || lower === '?') {
    event.preventDefault();
    unlockAudio();
    openHelpDialog();
  }
}

function bindBoardPointer() {
  const board = byId('board');
  if (!board) return;
  board.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (
      event.target &&
      typeof event.target.closest === 'function' &&
      event.target.closest('button, a, input, select, textarea')
    ) {
      return;
    }
    if (anyDialogOpen()) return;
    unlockAudio();
    flushExpiredAnimation();
    if (animating) return;
    if (anyDialogOpen()) return;
    if (pointerState) return;
    pointerState = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try {
      if (typeof board.setPointerCapture === 'function' && event.pointerId !== undefined) {
        board.setPointerCapture(event.pointerId);
      }
    } catch (err) {
      /* 忽略 */
    }
  });

  const onPointerUp = (event) => {
    if (!pointerState) return;
    if (
      pointerState.id !== undefined &&
      event.pointerId !== undefined &&
      pointerState.id !== event.pointerId
    ) {
      return;
    }
    const dx = event.clientX - pointerState.x;
    const dy = event.clientY - pointerState.y;
    pointerState = null;
    try {
      if (typeof board.releasePointerCapture === 'function' && event.pointerId !== undefined) {
        board.releasePointerCapture(event.pointerId);
      }
    } catch (err) {
      /* 忽略 */
    }
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const major = Math.max(absX, absY);
    if (major < SWIPE_THRESHOLD) return;
    if (absX === absY) return;
    if (absX > absY) handleMove(dx > 0 ? 'right' : 'left');
    else handleMove(dy > 0 ? 'down' : 'up');
  };

  const onPointerCancel = (event) => {
    if (!pointerState) return;
    if (
      pointerState.id !== undefined &&
      event.pointerId !== undefined &&
      pointerState.id !== event.pointerId
    ) {
      return;
    }
    pointerState = null;
  };

  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  board.addEventListener('pointercancel', onPointerCancel);
}

function bindFirstGestureUnlock() {
  const handler = () => {
    if (gestureUnlocked) return;
    gestureUnlocked = true;
    unlockAudio();
  };
  document.addEventListener('pointerdown', handler, { passive: true });
  document.addEventListener('keydown', handler, { passive: true });
}

// ---------------------------------------------------------------------------
// 事件绑定
// ---------------------------------------------------------------------------

function onThemeChange(event) {
  const radio = event && (event.currentTarget || event.target);
  if (!radio || !radio.checked) return;
  const value = radio.value;
  if (value !== 'system' && value !== 'light' && value !== 'dark') return;
  if (data.settings.theme === value) return;
  data.settings.theme = value;
  applyTheme();
  saveData(data);
  playSound('tap');
}

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    saveData(data);
    return;
  }
  refreshTodayState();
}

function bindEvents() {
  // 顶栏按钮
  bindClick('btn-daily', () => openDailyDialog());
  bindClick('btn-stats', () => openStatsDialog());
  bindClick('btn-settings', () => openSettingsDialog());

  // HUD 模式切换
  const modeChip = byId('mode-chip');
  if (modeChip) modeChip.addEventListener('click', switchToClassic);

  // 操作区
  bindClick('btn-undo', () => {
    unlockAudio();
    handleUndo();
  });
  bindClick('btn-new', () => {
    unlockAudio();
    requestNewGame();
  });
  bindClick('btn-side-new', () => {
    unlockAudio();
    requestNewGame();
  });
  bindClick('btn-sound', () => {
    unlockAudio();
    toggleSound(true);
  });
  bindClick('btn-side-daily', () => openDailyDialog());

  for (const dpad of all('.dpad-btn')) {
    dpad.addEventListener('click', () => {
      unlockAudio();
      const dir = dpad.dataset ? dpad.dataset.dir : dpad.getAttribute('data-dir');
      if (dir) handleMove(dir);
    });
  }

  bindBoardPointer();
  document.addEventListener('keydown', onKeyDown);
  bindFirstGestureUnlock();

  // 每日弹层
  const dailyDialog = byId('dialog-daily');
  if (dailyDialog) {
    bindClick('btn-daily-close', () => closeDialog(dailyDialog));
    bindClick('btn-daily-cancel', () => closeDialog(dailyDialog));
    bindClick('btn-daily-start', handleDailyStart);
    bindBackdropClose(dailyDialog);
    dailyDialog.addEventListener('close', resumePendingDialogs);
  }

  // 统计弹层
  const statsDialog = byId('dialog-stats');
  if (statsDialog) {
    bindClick('btn-stats-close', () => closeDialog(statsDialog));
    bindClick('btn-stats-done', () => closeDialog(statsDialog));
    bindBackdropClose(statsDialog);
    statsDialog.addEventListener('close', onStatsClosed);
  }

  // 设置弹层
  const settingsDialog = byId('dialog-settings');
  if (settingsDialog) {
    bindClick('btn-settings-close', () => closeDialog(settingsDialog));
    bindClick('btn-settings-done', () => closeDialog(settingsDialog));
    bindBackdropClose(settingsDialog);
    settingsDialog.addEventListener('close', onSettingsClosed);
  }
  for (const radio of all('input[name="theme"]')) {
    radio.addEventListener('change', onThemeChange);
  }
  const soundSetting = byId('setting-sound');
  if (soundSetting) {
    soundSetting.addEventListener('change', () => {
      data.settings.sound = Boolean(soundSetting.checked);
      applySoundSetting();
      saveData(data);
      if (data.settings.sound) {
        unlockAudio();
        playSound('tap');
      }
    });
  }
  const hapticsSetting = byId('setting-haptics');
  if (hapticsSetting) {
    hapticsSetting.addEventListener('change', () => {
      data.settings.haptics = Boolean(hapticsSetting.checked);
      saveData(data);
      if (data.settings.haptics) haptic(12);
    });
  }
  const effectsSetting = byId('setting-effects');
  if (effectsSetting) {
    effectsSetting.addEventListener('change', () => {
      data.settings.effects = effectsSetting.checked ? 'full' : 'lite';
      applyEffectsSetting();
      saveData(data);
      if (data.settings.effects === 'full') playSound('tap');
    });
  }
  bindClick('btn-export-backup', () => {
    unlockAudio();
    handleExportBackup();
  });
  bindClick('btn-import-backup', () => {
    unlockAudio();
    const input = byId('input-import-backup');
    if (input) {
      input.value = '';
      input.click();
    }
  });
  const importInput = byId('input-import-backup');
  if (importInput) importInput.addEventListener('change', handleImportFile);
  bindClick('btn-reset-data', () => {
    unlockAudio();
    handleResetData();
  });
  bindClick('btn-open-help', () => openHelpDialog());

  // 帮助弹层
  const helpDialog = byId('dialog-help');
  if (helpDialog) {
    bindClick('btn-help-close', () => closeDialog(helpDialog));
    bindClick('btn-help-done', () => closeDialog(helpDialog));
    bindBackdropClose(helpDialog);
    helpDialog.addEventListener('close', resumePendingDialogs);
  }

  // 胜利弹层
  const winDialog = byId('dialog-win');
  if (winDialog) {
    bindClick('btn-win-continue', handleWinContinue);
    bindClick('btn-win-again', handleWinAgain);
    bindClick('btn-win-stats', handleWinStats);
    winDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      handleWinContinue();
    });
    bindBackdropClose(winDialog, handleWinContinue);
  }

  // 结束弹层
  const overDialog = byId('dialog-over');
  if (overDialog) {
    bindClick('btn-over-retry', handleOverRetry);
    bindClick('btn-over-stats', handleOverStats);
    bindBackdropClose(overDialog);
  }

  // 确认弹层
  const confirmDialog = byId('dialog-confirm');
  if (confirmDialog) {
    bindClick('btn-confirm-ok', () => finishConfirm(true));
    bindClick('btn-confirm-cancel', () => finishConfirm(false));
    confirmDialog.addEventListener('click', (event) => {
      if (event.target === confirmDialog) finishConfirm(false);
    });
    confirmDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finishConfirm(false);
    });
    confirmDialog.addEventListener('close', () => {
      if (confirmResolver) finishConfirm(false);
    });
  }

  // 页面生命周期
  document.addEventListener('visibilitychange', onVisibilityChange);
  const saveOnExit = () => {
    if (data) saveData(data);
  };
  window.addEventListener('pagehide', saveOnExit);
  window.addEventListener('beforeunload', saveOnExit);
}

// ---------------------------------------------------------------------------
// Service Worker 与启动
// ---------------------------------------------------------------------------

function registerServiceWorker() {
  const isProd = Boolean(import.meta.env && import.meta.env.PROD);
  if (!isProd) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const register = () => {
    try {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
    } catch (err) {
      /* 静默 */
    }
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function init() {
  initMediaQueries();
  data = loadData();
  cleanupExpiredDailyOnBoot();
  applyTheme();
  buildBoardBackground();
  setupAudioAndEffects();
  bindEvents();
  bindMediaListeners();
  applySettings();
  chooseInitialMode();
  rebuildTiles(game.state);
  renderAll();
  maybeShowStateDialogs();
  registerServiceWorker();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
