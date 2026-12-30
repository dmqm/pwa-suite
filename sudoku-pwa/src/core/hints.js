// 提示引擎：优先指出错误格，其次裸单 / 隐性唯一，最后回退到直接揭示。

import { rowOf, colOf, boxOf, peersOf, parseGrid } from './sudoku.js';

const ALL_DIGITS = 0x1ff;

const POPCOUNT = new Uint8Array(512);
const BIT_TO_DIGIT = new Uint8Array(512);
for (let m = 1; m < 512; m++) POPCOUNT[m] = POPCOUNT[m >> 1] + (m & 1);
for (let d = 1; d <= 9; d++) BIT_TO_DIGIT[1 << (d - 1)] = d;

function rowCells(r) {
  const out = [];
  for (let c = 0; c < 9; c++) out.push(r * 9 + c);
  return out;
}

function colCells(c) {
  const out = [];
  for (let r = 0; r < 9; r++) out.push(r * 9 + c);
  return out;
}

function boxCells(b) {
  const br = Math.floor(b / 3) * 3;
  const bc = (b % 3) * 3;
  const out = [];
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) out.push((br + dr) * 9 + bc + dc);
  }
  return out;
}

/** 全部 27 个单元（9 行、9 列、9 宫），附带人类可读的位置说明。 */
const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push({ kind: 'row', index: r, cells: rowCells(r) });
for (let c = 0; c < 9; c++) UNITS.push({ kind: 'col', index: c, cells: colCells(c) });
for (let b = 0; b < 9; b++) UNITS.push({ kind: 'box', index: b, cells: boxCells(b) });

/** 按当前盘面已填数字计算每个空格的候选位掩码。 */
function computeCandidates(board) {
  const usedRow = new Int32Array(9);
  const usedCol = new Int32Array(9);
  const usedBox = new Int32Array(9);
  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (v >= 1 && v <= 9) {
      const bit = 1 << (v - 1);
      usedRow[rowOf(i)] |= bit;
      usedCol[colOf(i)] |= bit;
      usedBox[boxOf(i)] |= bit;
    }
  }
  const cand = new Int32Array(81);
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    cand[i] = ALL_DIGITS & ~(usedRow[rowOf(i)] | usedCol[colOf(i)] | usedBox[boxOf(i)]);
  }
  return cand;
}

function posText(index) {
  return `第 ${rowOf(index) + 1} 行第 ${colOf(index) + 1} 列`;
}

/**
 * 根据当前盘面与唯一解给出下一步提示。
 * 返回 null（已完成）或 { index, value, technique, title, explanation, highlights }。
 * 不修改入参。
 */
export function findHint(grid, solution) {
  let board;
  let answer;
  try {
    board = parseGrid(grid);
    answer = Array.isArray(solution) ? solution.slice() : parseGrid(solution);
  } catch {
    return null;
  }
  if (answer.length !== 81) return null;

  // 1. 已完成：逐格与唯一解相同
  let complete = true;
  for (let i = 0; i < 81; i++) {
    if (board[i] !== answer[i]) {
      complete = false;
      break;
    }
  }
  if (complete) return null;

  // 2. 优先定位错误格（已填但与唯一解不符）
  for (let i = 0; i < 81; i++) {
    const cur = board[i];
    const v = answer[i];
    if (cur !== 0 && cur !== v) {
      const r = rowOf(i) + 1;
      const c = colOf(i) + 1;
      return {
        index: i,
        value: v,
        technique: 'fix-error',
        title: '先修正这一格',
        explanation: `第 ${r} 行第 ${c} 列当前填的是 ${cur}，与唯一解不符，应改为 ${v}。`,
        highlights: [i],
      };
    }
  }

  // 3. 逻辑提示：裸单 / 隐性唯一
  const cand = computeCandidates(board);

  // 3.1 裸单：某空格只剩一个候选数
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    const mask = cand[i];
    if (POPCOUNT[mask] !== 1) continue;
    const value = BIT_TO_DIGIT[mask];
    if (value !== answer[i]) continue; // 与唯一解不符（异常盘面）时跳过
    const r = rowOf(i) + 1;
    const c = colOf(i) + 1;
    const others = [];
    for (let d = 1; d <= 9; d++) if (d !== value) others.push(d);
    return {
      index: i,
      value,
      technique: 'naked-single',
      title: `唯一候选：第 ${r} 行第 ${c} 列只能填 ${value}`,
      explanation: `第 ${r} 行第 ${c} 列的空格只剩 ${value} 这一个候选数：同行、同列或同宫已经出现了 ${others.join('、')}，把这些数字排除后只剩 ${value}。`,
      highlights: [i, ...peersOf(i)],
    };
  }

  // 3.2 隐性唯一：某行 / 某列 / 某宫里的某个数字只有唯一可放位置
  for (const unit of UNITS) {
    let present = 0;
    for (const i of unit.cells) {
      const v = board[i];
      if (v >= 1 && v <= 9) present |= 1 << (v - 1);
    }
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << (d - 1);
      if (present & bit) continue; // 该单元已有此数字
      let found = -1;
      let count = 0;
      for (const i of unit.cells) {
        if (board[i] === 0 && (cand[i] & bit)) {
          found = i;
          count++;
          if (count > 1) break;
        }
      }
      if (count !== 1 || found === -1) continue;
      if (answer[found] !== d) continue;
      const r = rowOf(found) + 1;
      const c = colOf(found) + 1;
      let title;
      let explanation;
      if (unit.kind === 'row') {
        title = `隐性唯一：第 ${r} 行只有这里能填 ${d}`;
        explanation = `第 ${r} 行中，数字 ${d} 只有第 ${c} 列这一格可以放：该行其它空格所在的列或宫都已经排除了 ${d}，所以第 ${r} 行第 ${c} 列必为 ${d}。`;
      } else if (unit.kind === 'col') {
        title = `隐性唯一：第 ${c} 列只有这里能填 ${d}`;
        explanation = `第 ${c} 列中，数字 ${d} 只有第 ${r} 行这一格可以放：该列其它空格所在的行或宫都已经排除了 ${d}，所以第 ${r} 行第 ${c} 列必为 ${d}。`;
      } else {
        const b = unit.index;
        const r1 = Math.floor(b / 3) * 3 + 1;
        const c1 = (b % 3) * 3 + 1;
        title = `隐性唯一：第 ${b + 1} 宫只有这里能填 ${d}`;
        explanation = `第 ${b + 1} 宫（第 ${r1}–${r1 + 2} 行、第 ${c1}–${c1 + 2} 列）中，数字 ${d} 只有第 ${r} 行第 ${c} 列这一格可以放：该宫其它空格所在的行或列都已经排除了 ${d}，所以这一格必为 ${d}。`;
      }
      return {
        index: found,
        value: d,
        technique: 'hidden-single',
        title,
        explanation,
        highlights: unit.cells.slice(),
      };
    }
  }

  // 4. 回退：直接揭示一个空格
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    const value = answer[i];
    if (!(value >= 1 && value <= 9)) continue;
    return {
      index: i,
      value,
      technique: 'reveal',
      title: '直接揭示',
      explanation: `当前盘面无法用裸单或隐性唯一继续推进，直接揭示${posText(i)}的答案：${value}。`,
      highlights: [i],
    };
  }

  return null;
}
