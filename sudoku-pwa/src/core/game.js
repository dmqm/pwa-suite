// 对局状态机：所有操作返回新 state，不修改入参；撤销/重做基于快照栈。

import { findHint } from './hints.js';
import { parseGrid, isValidSolved, peersOf } from './sudoku.js';
import { getDifficulty } from './difficulty.js';

/** 撤销/重做栈的最大长度。 */
export const HISTORY_LIMIT = 200;

const ALL_DIGITS = 0x1ff;

function countClues(puzzle) {
  let n = 0;
  for (let i = 0; i < 81; i++) if (puzzle[i] !== 0) n++;
  return n;
}

function rowOf(i) {
  return Math.floor(i / 9);
}

function colOf(i) {
  return i % 9;
}

function boxOf(i) {
  const r = Math.floor(i / 9);
  const c = i % 9;
  return Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

function snapshotOf(state) {
  return {
    board: state.board.slice(),
    notes: state.notes.slice(),
    mistakes: state.mistakes,
    hintsUsed: state.hintsUsed,
  };
}

function pushSnapshot(stack, snapshot) {
  const next = stack.concat([snapshot]);
  if (next.length > HISTORY_LIMIT) next.splice(0, next.length - HISTORY_LIMIT);
  return next;
}

function pushHistory(state) {
  return pushSnapshot(state.history, snapshotOf(state));
}

/** 统一事件形状：mistake / completed / fullWrong 永远是布尔值。 */
function makeEvent(type, index, digit, fields = {}) {
  return {
    type,
    index: index === undefined ? null : index,
    digit: digit === undefined ? null : digit,
    mistake: false,
    completed: false,
    fullWrong: false,
    correct: null,
    ...fields,
  };
}

/** 判断盘面是否与唯一解逐格相等。 */
export function isComplete(board, solution) {
  if (!Array.isArray(board) || !Array.isArray(solution)) return false;
  if (board.length !== 81 || solution.length !== 81) return false;
  for (let i = 0; i < 81; i++) {
    if (board[i] !== solution[i]) return false;
  }
  return true;
}

/* ---------- 创建对局 ---------- */

/**
 * 由题目数据创建新对局。
 * puzzleData 至少包含 { puzzle, solution, difficulty }，可带 id / seed / clues。
 * options 可带 { mode='classic', date=null, elapsedMs=0, paused=false }。
 */
export function createGame(puzzleData, options = {}) {
  if (!puzzleData || typeof puzzleData !== 'object') {
    throw new Error('createGame 需要包含 puzzle 与 solution 的题目对象');
  }
  let puzzle;
  let solution;
  try {
    puzzle = parseGrid(puzzleData.puzzle);
    solution = parseGrid(puzzleData.solution);
  } catch (err) {
    throw new Error(`题目数据格式错误：${err instanceof Error ? err.message : String(err)}`);
  }
  if (!isValidSolved(solution)) {
    throw new Error('题目的 solution 不是合法的完整数独解');
  }
  for (let i = 0; i < 81; i++) {
    if (puzzle[i] !== 0 && puzzle[i] !== solution[i]) {
      throw new Error(`题目的 puzzle 第 ${i + 1} 格与 solution 不一致`);
    }
  }

  const opts = options && typeof options === 'object' ? options : {};
  const difficulty = getDifficulty(puzzleData.difficulty).id;
  const mode = typeof opts.mode === 'string' && opts.mode ? opts.mode : 'classic';
  const date = opts.date === undefined ? null : opts.date;
  const elapsedRaw = Number(opts.elapsedMs);
  const elapsedMs = Number.isFinite(elapsedRaw) && elapsedRaw > 0 ? Math.floor(elapsedRaw) : 0;
  const board = puzzle.slice();
  const now = Date.now();
  const won = isComplete(board, solution);

  return {
    puzzle,
    solution,
    board,
    notes: new Array(81).fill(0),
    difficulty,
    mode,
    date,
    puzzleId: puzzleData.id === undefined ? null : puzzleData.id,
    seed: puzzleData.seed === undefined ? null : puzzleData.seed,
    clues: countClues(puzzle),
    selected: null,
    notesMode: false,
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs,
    paused: won ? false : opts.paused === true,
    status: won ? 'won' : 'playing',
    startedAt: now,
    completedAt: won ? now : null,
    history: [],
    future: [],
    lastAction: null,
  };
}

/* ---------- 选中与光标 ---------- */

export function selectCell(state, index) {
  if (!state || state.status === 'won' || state.paused) return state;
  if (!Number.isInteger(index) || index < 0 || index > 80) return state;
  return { ...state, selected: index };
}

export function moveSelection(state, dr = 0, dc = 0) {
  if (!state || state.status === 'won' || state.paused) return state;
  const rowStep = Number.isFinite(dr) ? Math.trunc(dr) : 0;
  const colStep = Number.isFinite(dc) ? Math.trunc(dc) : 0;
  const selected = state.selected;
  if (!Number.isInteger(selected) || selected < 0 || selected > 80) {
    // 无选中：从左上找最近的空格；没有空格时选 0
    let target = 0;
    for (let i = 0; i < 81; i++) {
      if (state.board[i] === 0) {
        target = i;
        break;
      }
    }
    return { ...state, selected: target };
  }
  const r = Math.min(8, Math.max(0, rowOf(selected) + rowStep));
  const c = Math.min(8, Math.max(0, colOf(selected) + colStep));
  return { ...state, selected: r * 9 + c };
}

export function toggleNotesMode(state) {
  if (!state) return state;
  return { ...state, notesMode: !state.notesMode };
}

export function setPaused(state, paused) {
  if (!state) return state;
  if (state.status === 'won') return { ...state, paused: false };
  return { ...state, paused: Boolean(paused) };
}

/* ---------- 填数、笔记、擦除 ---------- */

/**
 * 输入数字。
 * options: { autoCheck = true, autoCleanNotes = true }
 * 返回 { state, event }，event 始终含 { type, index, digit, mistake, completed, fullWrong, correct }。
 */
export function inputDigit(state, digit, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const autoCheck = opts.autoCheck !== false;
  const autoCleanNotes = opts.autoCleanNotes !== false;
  const selected = state && Number.isInteger(state.selected) ? state.selected : null;
  const digitOut = Number.isInteger(digit) ? digit : null;

  if (!state || state.status === 'won' || state.paused) {
    return { state, event: makeEvent('ignored', selected, digitOut) };
  }
  if (selected === null || selected < 0 || selected > 80) {
    return { state, event: makeEvent('ignored', selected, digitOut) };
  }
  if (!Number.isInteger(digit) || digit < 1 || digit > 9) {
    return { state, event: makeEvent('ignored', selected, digitOut) };
  }
  if (state.puzzle[selected] !== 0) {
    // 给定格不可修改
    return { state, event: makeEvent('ignored', selected, digit) };
  }

  const index = selected;
  const bit = 1 << (digit - 1);

  // 笔记模式：仅空格可切换笔记位
  if (state.notesMode) {
    if (state.board[index] !== 0) {
      return { state, event: makeEvent('ignored', index, digit) };
    }
    const notes = state.notes.slice();
    notes[index] = (notes[index] ^ bit) & ALL_DIGITS;
    const noteOn = (notes[index] & bit) !== 0;
    const next = {
      ...state,
      notes,
      history: pushHistory(state),
      future: [],
      lastAction: { type: 'note', index, digit },
    };
    return { state: next, event: makeEvent('note', index, digit, { noteOn }) };
  }

  if (state.board[index] === digit) {
    // 盘面已是该数字，无需重复落子
    return { state, event: makeEvent('ignored', index, digit) };
  }

  const correct = state.solution[index] === digit;
  const board = state.board.slice();
  board[index] = digit;
  const notes = state.notes.slice();
  notes[index] = 0;
  if (correct && autoCleanNotes) {
    for (const peer of peersOf(index)) {
      notes[peer] &= ~bit;
    }
  }

  const mistake = !correct && autoCheck;
  const mistakes = mistake ? state.mistakes + 1 : state.mistakes;
  const completed = isComplete(board, state.solution);
  let full = !completed;
  if (full) {
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0) {
        full = false;
        break;
      }
    }
  }
  const fullWrong = full;

  let type = 'placed';
  if (completed) type = 'completed';
  else if (mistake) type = 'wrong';

  const next = {
    ...state,
    board,
    notes,
    mistakes,
    history: pushHistory(state),
    future: [],
    lastAction: { type, index, digit },
  };
  if (completed) {
    next.status = 'won';
    next.completedAt = Date.now();
  }

  const event = makeEvent(type, index, digit, { mistake, completed, fullWrong, correct });
  return { state: next, event };
}

/** 擦除选中格的用户数字与笔记；给定格、空格、暂停或已完成时忽略。 */
export function eraseCell(state) {
  if (!state || state.status === 'won' || state.paused) {
    return { state, event: { type: 'ignored', index: null, digit: null } };
  }
  const index = Number.isInteger(state.selected) && state.selected >= 0 && state.selected <= 80 ? state.selected : null;
  if (index === null) {
    return { state, event: { type: 'ignored', index: null, digit: null } };
  }
  if (state.puzzle[index] !== 0) {
    return { state, event: { type: 'ignored', index, digit: null } };
  }
  if (state.board[index] === 0 && state.notes[index] === 0) {
    return { state, event: { type: 'ignored', index, digit: null } };
  }
  const board = state.board.slice();
  const notes = state.notes.slice();
  const oldValue = board[index];
  board[index] = 0;
  notes[index] = 0;
  const next = {
    ...state,
    board,
    notes,
    history: pushHistory(state),
    future: [],
    lastAction: { type: 'erased', index, digit: null },
  };
  return { state: next, event: { type: 'erased', index, digit: oldValue || null } };
}

/* ---------- 撤销 / 重做 ---------- */

export function undo(state) {
  if (!state || state.status === 'won' || state.paused) return state;
  if (!Array.isArray(state.history) || state.history.length === 0) return state;
  const history = state.history.slice();
  const previous = history.pop();
  const future = pushSnapshot(state.future, snapshotOf(state));
  return {
    ...state,
    board: previous.board.slice(),
    notes: previous.notes.slice(),
    mistakes: previous.mistakes,
    hintsUsed: previous.hintsUsed,
    history,
    future,
    lastAction: null,
  };
}

export function redo(state) {
  if (!state || state.status === 'won' || state.paused) return state;
  if (!Array.isArray(state.future) || state.future.length === 0) return state;
  const future = state.future.slice();
  const target = future.pop();
  const history = pushSnapshot(state.history, snapshotOf(state));
  return {
    ...state,
    board: target.board.slice(),
    notes: target.notes.slice(),
    mistakes: target.mistakes,
    hintsUsed: target.hintsUsed,
    history,
    future,
    lastAction: null,
  };
}

/* ---------- 提示 ---------- */

/**
 * 应用一步提示：把提示值填入目标格（错误值会被覆盖），hintsUsed + 1。
 * options: { autoCleanNotes = true }
 * 返回 { state, hint }；无提示或暂停/已完成时 hint 为 null。
 */
export function applyHint(state, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const autoCleanNotes = opts.autoCleanNotes !== false;
  if (!state || state.status === 'won' || state.paused) return { state, hint: null };
  const hint = findHint(state.board, state.solution);
  if (!hint) return { state, hint: null };

  const board = state.board.slice();
  const notes = state.notes.slice();
  board[hint.index] = hint.value;
  notes[hint.index] = 0;
  if (autoCleanNotes) {
    const bit = 1 << (hint.value - 1);
    for (const peer of peersOf(hint.index)) {
      notes[peer] &= ~bit;
    }
  }
  const completed = isComplete(board, state.solution);
  const next = {
    ...state,
    board,
    notes,
    hintsUsed: state.hintsUsed + 1,
    selected: hint.index,
    history: pushHistory(state),
    future: [],
    lastAction: { type: 'hint', index: hint.index, digit: hint.value },
  };
  if (completed) {
    next.status = 'won';
    next.completedAt = Date.now();
  }
  return { state: next, hint: { ...hint, completed } };
}

/* ---------- 自动笔记 ---------- */

/**
 * 为所有空格写入按当前盘面计算的合法候选位掩码。
 * 返回 { state, event }，event.type 为 'notes-filled' 或 'ignored'，含 updated（变化格数）。
 */
export function fillNotes(state) {
  if (!state || state.status === 'won' || state.paused) {
    return { state, event: { type: 'ignored', updated: 0, index: null } };
  }
  const board = state.board;
  const usedRow = new Int32Array(9);
  const usedCol = new Int32Array(9);
  const usedBox = new Int32Array(9);
  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (Number.isInteger(v) && v >= 1 && v <= 9) {
      const bit = 1 << (v - 1);
      usedRow[rowOf(i)] |= bit;
      usedCol[colOf(i)] |= bit;
      usedBox[boxOf(i)] |= bit;
    }
  }
  const notes = new Array(81).fill(0);
  let updated = 0;
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) {
      if (state.notes[i] !== 0) updated++;
      continue;
    }
    notes[i] = ALL_DIGITS & ~(usedRow[rowOf(i)] | usedCol[colOf(i)] | usedBox[boxOf(i)]);
    if (notes[i] !== state.notes[i]) updated++;
  }
  if (updated === 0) {
    return { state, event: { type: 'ignored', updated: 0, index: null } };
  }
  const next = {
    ...state,
    notes,
    history: pushHistory(state),
    future: [],
    lastAction: { type: 'notes-filled', index: null, digit: null },
  };
  return { state: next, event: { type: 'notes-filled', updated, index: null } };
}

/* ---------- 序列化与恢复 ---------- */

function cloneSnapshot(snap) {
  return {
    board: snap.board.slice(),
    notes: snap.notes.slice(),
    mistakes: snap.mistakes,
    hintsUsed: snap.hintsUsed,
  };
}

/** 返回可 JSON 序列化的状态副本（数组与栈都做拷贝）。 */
export function serializeGame(state) {
  return {
    ...state,
    puzzle: state.puzzle.slice(),
    solution: state.solution.slice(),
    board: state.board.slice(),
    notes: state.notes.slice(),
    history: state.history.map(cloneSnapshot),
    future: state.future.map(cloneSnapshot),
    lastAction: state.lastAction ? { ...state.lastAction } : null,
  };
}

function readGridStrict(value) {
  if (!Array.isArray(value) || value.length !== 81) return null;
  const out = new Array(81);
  for (let i = 0; i < 81; i++) {
    const v = value[i];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 9) return null;
    out[i] = v;
  }
  return out;
}

function readGridFlexible(value) {
  if (typeof value === 'string') {
    try {
      return parseGrid(value);
    } catch {
      return null;
    }
  }
  return readGridStrict(value);
}

function sanitizeNotes(rawNotes, board) {
  const notes = new Array(81).fill(0);
  if (!Array.isArray(rawNotes)) return notes;
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) {
      notes[i] = 0;
      continue;
    }
    const v = rawNotes[i];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 511) notes[i] = v;
  }
  return notes;
}

function toNonNegInt(value, fallback = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const n = Math.floor(value);
  return n >= 0 ? n : fallback;
}

function isPositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function sanitizeSnapshot(snap, puzzle) {
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return null;
  const board = readGridStrict(snap.board);
  if (!board) return null;
  for (let i = 0; i < 81; i++) if (puzzle[i] !== 0) board[i] = puzzle[i];
  return {
    board,
    notes: sanitizeNotes(snap.notes, board),
    mistakes: toNonNegInt(snap.mistakes, 0),
    hintsUsed: toNonNegInt(snap.hintsUsed, 0),
  };
}

/**
 * 对任意输入做健壮清洗并恢复为合法对局；无法恢复时返回 null（不抛错）。
 * - puzzle / solution 非法或 puzzle 不是 solution 子集 → null
 * - board 长度或值域非法 → null；给定格强制对齐 puzzle
 * - notes 越界清 0；损坏的 history / future 快照逐条丢弃
 * - 盘面已等于 solution → status='won'，保留或补齐 completedAt
 * - 恢复后 paused 恒为 false
 */
export function restoreGame(raw) {
  try {
    let data = raw;
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return null;
      }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

    const solution = readGridFlexible(data.solution);
    if (!solution || !isValidSolved(solution)) return null;
    const puzzle = readGridFlexible(data.puzzle);
    if (!puzzle) return null;
    for (let i = 0; i < 81; i++) {
      if (puzzle[i] !== 0 && puzzle[i] !== solution[i]) return null;
    }
    const board = readGridStrict(data.board);
    if (!board) return null;
    for (let i = 0; i < 81; i++) if (puzzle[i] !== 0) board[i] = puzzle[i];

    const notes = sanitizeNotes(data.notes, board);
    const difficulty = getDifficulty(data.difficulty).id;
    const mode = typeof data.mode === 'string' && data.mode.trim() ? data.mode : 'classic';
    const date = typeof data.date === 'string' ? data.date : null;
    let puzzleId = null;
    if (typeof data.puzzleId === 'string' || (typeof data.puzzleId === 'number' && Number.isFinite(data.puzzleId))) {
      puzzleId = data.puzzleId;
    }
    let seed = null;
    if (typeof data.seed === 'number' && Number.isInteger(data.seed) && data.seed >= 0 && data.seed <= 0xffffffff) {
      seed = data.seed;
    }
    const selected =
      Number.isInteger(data.selected) && data.selected >= 0 && data.selected <= 80 ? data.selected : null;
    const notesMode = data.notesMode === true;
    const mistakes = toNonNegInt(data.mistakes, 0);
    const hintsUsed = toNonNegInt(data.hintsUsed, 0);
    const elapsedMs = toNonNegInt(data.elapsedMs, 0);
    const startedAt = isPositiveNumber(data.startedAt) ? data.startedAt : Date.now();

    const solved = isComplete(board, solution);
    const status = solved ? 'won' : 'playing';
    const completedAt = solved ? (isPositiveNumber(data.completedAt) ? data.completedAt : Date.now()) : null;

    const history = [];
    if (Array.isArray(data.history)) {
      for (const item of data.history) {
        const snap = sanitizeSnapshot(item, puzzle);
        if (snap) history.push(snap);
      }
      if (history.length > HISTORY_LIMIT) history.splice(0, history.length - HISTORY_LIMIT);
    }
    const future = [];
    if (Array.isArray(data.future)) {
      for (const item of data.future) {
        const snap = sanitizeSnapshot(item, puzzle);
        if (snap) future.push(snap);
      }
      if (future.length > HISTORY_LIMIT) future.splice(0, future.length - HISTORY_LIMIT);
    }

    let lastAction = null;
    if (data.lastAction && typeof data.lastAction === 'object' && typeof data.lastAction.type === 'string') {
      const idx = data.lastAction.index;
      const dig = data.lastAction.digit;
      lastAction = {
        type: data.lastAction.type,
        index: Number.isInteger(idx) && idx >= 0 && idx <= 80 ? idx : null,
        digit: Number.isInteger(dig) && dig >= 1 && dig <= 9 ? dig : null,
      };
    }

    return {
      puzzle,
      solution,
      board,
      notes,
      difficulty,
      mode,
      date,
      puzzleId,
      seed,
      clues: countClues(puzzle),
      selected,
      notesMode,
      mistakes,
      hintsUsed,
      elapsedMs,
      paused: false,
      status,
      startedAt,
      completedAt,
      history,
      future,
      lastAction,
    };
  } catch {
    return null;
  }
}

/* ---------- 查询辅助 ---------- */

/**
 * 统计盘面上 1–9 每个数字当前出现的次数（给定格 + 用户填入，包含填错的数字）。
 * 返回 { 1: n1, ..., 9: n9 }；UI 用 9 - counts[d] 得到“还未落盘的该数字个数”。
 */
export function getDigitCounts(board) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  if (!board || typeof board.length !== 'number') return counts;
  const limit = Math.min(81, board.length);
  for (let i = 0; i < limit; i++) {
    const v = board[i];
    if (Number.isInteger(v) && v >= 1 && v <= 9) counts[v]++;
  }
  return counts;
}

/**
 * 返回 1–9 每个数字的剩余数（9 - 已正确落盘数量）。
 * 可传入整个 state（使用 state.board 与 state.solution），或 (board, solution)。
 * 只统计与 solution 完全一致的格，填错的数字不计入；不传 solution 时退化为 9 - getDigitCounts(board)。
 */
export function getRemainingCounts(stateOrBoard, solutionArg) {
  let board = null;
  let solution = solutionArg || null;
  if (Array.isArray(stateOrBoard) || ArrayBuffer.isView(stateOrBoard)) {
    board = stateOrBoard;
  } else if (stateOrBoard && typeof stateOrBoard === 'object') {
    board = stateOrBoard.board || null;
    if (!solution) solution = stateOrBoard.solution || null;
  }
  const goal = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 };
  if (board && typeof board.length === 'number') {
    const limit = Math.min(81, board.length);
    if (Array.isArray(solution) && solution.length === 81) {
      for (let i = 0; i < limit; i++) {
        const v = board[i];
        if (Number.isInteger(v) && v >= 1 && v <= 9 && v === solution[i]) goal[v]--;
      }
      return goal;
    }
    const counts = getDigitCounts(board);
    for (let d = 1; d <= 9; d++) goal[d] = 9 - counts[d];
  }
  return goal;
}
