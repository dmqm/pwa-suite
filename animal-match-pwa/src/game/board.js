/**
 * 棋盘纯逻辑：8×8、匹配检测、相邻交换、消除集合、下落与顶部补充。
 * 只存品种索引（0–5），不涉及 DOM、主题与分数。
 */

export const SIZE = 8;
export const CELLS = SIZE * SIZE;

/**
 * 一步交换最多能结算多少层连锁。
 * 生产（src/main.js 的结算）与校准（tools/calibrate.mjs）都引用这一个常量，
 * 不允许任何地方再写一份数字，否则模拟与实跑会在退化序列上分叉。
 */
export const MAX_CASCADE_LAYERS = 40;

export const rowOf = (i) => Math.floor(i / SIZE);
export const colOf = (i) => i % SIZE;
export const indexOf = (r, c) => r * SIZE + c;

/** 两格是否横向或纵向相邻（同格、越界、对角都算非法） */
export function isAdjacent(a, b) {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a < 0 || a >= CELLS || b < 0 || b >= CELLS || a === b) return false;
  return Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b)) === 1;
}

export function createBoard(fill = 0) {
  return new Uint8Array(CELLS).fill(fill);
}

export function cloneBoard(board) {
  return Uint8Array.from(board);
}

/** 由二维数组构造棋盘（测试与脚本用） */
export function boardFrom(rows) {
  if (!Array.isArray(rows) || rows.length !== SIZE) {
    throw new Error(`棋盘必须是 ${SIZE} 行`);
  }
  const board = createBoard();
  rows.forEach((row, r) => {
    if (!Array.isArray(row) || row.length !== SIZE) {
      throw new Error(`棋盘每行必须是 ${SIZE} 列`);
    }
    row.forEach((value, c) => {
      board[indexOf(r, c)] = value;
    });
  });
  return board;
}

export function swapCells(board, a, b) {
  const tmp = board[a];
  board[a] = board[b];
  board[b] = tmp;
}

/** 在一维序列里找长度 ≥3 的连续同值段，把命中下标交给 mark */
function markRuns(values, mark) {
  let start = 0;
  for (let i = 1; i <= values.length; i += 1) {
    if (i < values.length && values[i] === values[start]) continue;
    if (i - start >= 3) {
      for (let k = start; k < i; k += 1) mark(k);
    }
    start = i;
  }
}

/** 找出所有横向/纵向连续 ≥3 同品种的格子（去重、行优先升序） */
export function findMatches(board) {
  const marked = new Uint8Array(CELLS);
  const line = new Array(SIZE);

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) line[c] = board[indexOf(r, c)];
    markRuns(line, (c) => {
      marked[indexOf(r, c)] = 1;
    });
  }

  for (let c = 0; c < SIZE; c += 1) {
    for (let r = 0; r < SIZE; r += 1) line[r] = board[indexOf(r, c)];
    markRuns(line, (r) => {
      marked[indexOf(r, c)] = 1;
    });
  }

  const hits = [];
  for (let i = 0; i < CELLS; i += 1) if (marked[i]) hits.push(i);
  return hits;
}

export function hasMatches(board) {
  return findMatches(board).length > 0;
}

/**
 * 消除指定格子，让上方棋子下落，并在顶部补新棋子（原地修改 board）。
 * @returns {{ drops: Array<{from:number,to:number}>, fills: Array<{to:number,kind:number}> }}
 */
export function collapseAndRefill(board, removed, kindCount, rng = Math.random) {
  const dead = new Set(removed);
  const drops = [];
  const fills = [];

  for (let c = 0; c < SIZE; c += 1) {
    let write = SIZE - 1;
    for (let r = SIZE - 1; r >= 0; r -= 1) {
      const from = indexOf(r, c);
      if (dead.has(from)) continue;
      const to = indexOf(write, c);
      if (to !== from) {
        board[to] = board[from];
        drops.push({ from, to });
      }
      write -= 1;
    }
    for (let r = write; r >= 0; r -= 1) {
      const kind = Math.floor(rng() * kindCount) % kindCount;
      const to = indexOf(r, c);
      board[to] = kind;
      fills.push({ to, kind });
    }
  }

  return { drops, fills };
}

/**
 * 反复「找三连 → 消除 → 下落补充」直到棋盘稳定。
 * @returns {Array<{removed:number[]}>} 每层的消除格子，下标 0 即第 1 层
 */
export function resolveAll(board, kindCount, rng = Math.random, maxLayers = MAX_CASCADE_LAYERS) {
  const layers = [];
  let matches = findMatches(board);
  let guard = 0;

  while (matches.length > 0 && guard < maxLayers) {
    layers.push({ removed: matches });
    collapseAndRefill(board, matches, kindCount, rng);
    matches = findMatches(board);
    guard += 1;
  }

  return layers;
}

/**
 * 结算一步交换，**不修改入参棋盘**：在副本上反复「消除 → 下落补充」，最多 MAX_CASCADE_LAYERS 层，
 * 记录每层的消除格、下落/补货以及该层结算后的棋盘快照。
 * 生产（src/main.js）与校准（tools/calibrate.mjs）都调这一个函数，结算上限同源，
 * 因此同一初始棋盘 + 同一补货随机序列必然得到完全相同的层数与总分。
 *
 * @returns {{ok:true, layers:Array<{removed:number[],drops:Array,fills:Array,board:Uint8Array}>, board:Uint8Array, leftover:number}
 *          | {ok:false, reason:'not-adjacent'|'no-match'}}
 */
export function planSwap(input, a, b, kindCount, rng = Math.random) {
  if (!isAdjacent(a, b)) return { ok: false, reason: 'not-adjacent' };

  const board = cloneBoard(input);
  swapCells(board, a, b);
  if (findMatches(board).length === 0) return { ok: false, reason: 'no-match' };

  const layers = [];
  let matches = findMatches(board);
  let guard = 0;

  while (matches.length > 0 && guard < MAX_CASCADE_LAYERS) {
    const { drops, fills } = collapseAndRefill(board, matches, kindCount, rng);
    layers.push({ removed: matches, drops, fills, board: cloneBoard(board) });
    matches = findMatches(board);
    guard += 1;
  }

  return { ok: true, layers, board, leftover: findMatches(board).length };
}

/**
 * 交换相邻两枚棋子并结算（工具与断言用；生产走 planSwap 以便逐层播放动画）。
 * - 不相邻：棋盘不变，reason = 'not-adjacent'
 * - 相邻但无消除：交换回原位，不扣步，reason = 'no-match'
 * - 有消除：把结算结果提交回入参棋盘，返回各层消除记录
 */
export function applySwap(board, a, b, kindCount, rng = Math.random) {
  const plan = planSwap(board, a, b, kindCount, rng);
  if (!plan.ok) return { ok: false, reason: plan.reason };
  board.set(plan.board);
  return { ok: true, layers: plan.layers, leftover: plan.leftover };
}
