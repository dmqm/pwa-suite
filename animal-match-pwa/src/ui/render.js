/**
 * DOM 渲染：64 个绝对定位棋子格，transform 做交换/下落动画。
 * 动画只负责表现，判定一律以数据层结果为准；每段动画都有 transitionend + 超时兜底。
 */

import { CELLS, colOf, rowOf } from '../game/board.js';
import { speciesOf } from '../assets/themes/index.js';
import { speciesSvg } from '../assets/svg.js';

const SWAP_MS = 170;
const CLEAR_MS = 150;
const DROP_MS = 210;
const SHUFFLE_MS = 180;
const SHAKE_MS = 280;

function waitFor(elements, ms) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      for (const el of elements) el.removeEventListener('transitionend', finish);
      resolve();
    };
    for (const el of elements) el.addEventListener('transitionend', finish);
    setTimeout(finish, ms + 60);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createRenderer(boardEl) {
  const tiles = [];
  let theme = null;
  let active = [];
  let clipSeq = 0;
  const templates = new Map();

  for (let i = 0; i < CELLS; i += 1) {
    const el = document.createElement('div');
    el.className = 'tile';
    el.classList.toggle('alt', (rowOf(i) + colOf(i)) % 2 === 1);
    el.dataset.index = String(i);
    el.style.setProperty('--row', String(rowOf(i)));
    el.style.setProperty('--col', String(colOf(i)));
    el.setAttribute('role', 'gridcell');
    const art = document.createElement('div');
    art.className = 'art';
    el.appendChild(art);
    boardEl.appendChild(el);
    tiles.push({ el, art });
  }

  function setVars(el, row, col) {
    el.style.setProperty('--row', String(row));
    el.style.setProperty('--col', String(col));
  }

  /** 棋盘只存局部索引 0..kinds-1，这里映射到本关启用的品种 */
  function speciesFor(kind) {
    return active[kind] || speciesOf(theme, kind);
  }

  function svgFor(kind) {
    const species = speciesFor(kind);
    const key = `${theme ? theme.id : 'none'}:${kind}:${species ? species.id : 'none'}`;
    let template = templates.get(key);
    if (!template) {
      template = speciesSvg(species, theme ? theme.id : 'cat', '__CLIP__');
      templates.set(key, template);
    }
    clipSeq += 1;
    return template.replaceAll('__CLIP__', `amclip${clipSeq}`);
  }

  function paint(tile, kind) {
    tile.art.innerHTML = svgFor(kind);
    tile.art.dataset.kind = String(kind);
  }

  function setTheme(next) {
    theme = next;
    templates.clear();
  }

  /** 本关启用的品种（顺序即局部索引） */
  function setActiveSpecies(list) {
    active = Array.isArray(list) ? list : [];
    templates.clear();
  }

  /** 整盘对齐数据：位置与内容一次性同步，不触发过渡 */
  function render(board) {
    setHint(null);
    boardEl.classList.add('no-anim');
    for (let i = 0; i < CELLS; i += 1) {
      const tile = tiles[i];
      setVars(tile.el, rowOf(i), colOf(i));
      tile.art.className = 'art';
      paint(tile, board[i]);
    }
    void boardEl.offsetWidth;
    boardEl.classList.remove('no-anim');
  }

  /** 视觉上交出两格（数据交换前后各调用一次含义不同，由调用方保证顺序） */
  function swapVisual(a, b) {
    setVars(tiles[a].el, rowOf(b), colOf(b));
    setVars(tiles[b].el, rowOf(a), colOf(a));
  }

  /** 视觉上退回原位 */
  function swapVisualBack(a, b) {
    setVars(tiles[a].el, rowOf(a), colOf(a));
    setVars(tiles[b].el, rowOf(b), colOf(b));
  }

  function settleSwap(a, b) {
    return waitFor([tiles[a].el, tiles[b].el], SWAP_MS);
  }

  async function animateClear(indices) {
    for (const i of indices) tiles[i].art.classList.add('clearing');
    await waitFor(indices.map((i) => tiles[i].art), CLEAR_MS);
    for (const i of indices) tiles[i].art.classList.remove('clearing');
  }

  /**
   * 下落动画：被移动/补充的格子先瞬移到起点（上一行或棋盘上方），再过渡到目标格。
   * @param {Array<{from:number,to:number}>} drops
   * @param {Array<{to:number,kind:number}>} fills
   * @param {Uint8Array} board 已经结算过的新棋盘
   */
  async function animateDrop(drops, fills, board) {
    const origins = new Map();
    for (const drop of drops) origins.set(drop.to, rowOf(drop.from));
    let extra = 0;
    for (const fill of fills) {
      origins.set(fill.to, -1 - (extra % 3) * 0.34);
      extra += 1;
    }
    if (origins.size === 0) return;

    const moved = [];
    boardEl.classList.add('no-anim');
    for (const [to, originRow] of origins) {
      const tile = tiles[to];
      paint(tile, board[to]);
      setVars(tile.el, originRow, colOf(to));
      moved.push(tile.el);
    }
    void boardEl.offsetWidth;
    boardEl.classList.remove('no-anim');
    for (const to of origins.keys()) setVars(tiles[to].el, rowOf(to), colOf(to));

    await waitFor(moved, DROP_MS);
  }

  async function animateShuffle(board) {
    for (const tile of tiles) tile.art.classList.add('fading');
    await waitFor(tiles.map((tile) => tile.art), SHUFFLE_MS);
    boardEl.classList.add('no-anim');
    for (let i = 0; i < CELLS; i += 1) {
      paint(tiles[i], board[i]);
      tiles[i].art.classList.remove('fading');
    }
    void boardEl.offsetWidth;
    boardEl.classList.remove('no-anim');
    await sleep(30);
  }

  function shake(a, b) {
    for (const i of [a, b]) {
      const art = tiles[i].art;
      art.classList.remove('shake');
      void art.offsetWidth;
      art.classList.add('shake');
      setTimeout(() => art.classList.remove('shake'), SHAKE_MS);
    }
  }

  function setSelection(index) {
    for (const tile of tiles) tile.el.classList.toggle('selected', false);
    if (Number.isInteger(index) && index >= 0 && index < CELLS) {
      tiles[index].el.classList.add('selected');
    }
  }

  /** 用描边与角标标出一组提示交换；传 null 清除 */
  function setHint(pair) {
    for (const tile of tiles) tile.el.classList.remove('hint');
    if (!pair) return;
    for (const index of [pair.from, pair.to]) {
      if (Number.isInteger(index) && index >= 0 && index < CELLS) {
        tiles[index].el.classList.add('hint');
      }
    }
  }

  function lock(on) {
    boardEl.classList.toggle('locked', Boolean(on));
  }

  return {
    setTheme,
    setActiveSpecies,
    render,
    swapVisual,
    swapVisualBack,
    settleSwap,
    animateClear,
    animateDrop,
    animateShuffle,
    shake,
    setSelection,
    setHint,
    lock,
  };
}
