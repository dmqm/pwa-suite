/**
 * 指针输入：一次按下 + 一次抬起 = 最多一次交换判定。
 * 位移超过格宽 1/3 视为滑动交换，否则视为点击选中。
 */

import { SIZE, colOf, indexOf, rowOf } from '../game/board.js';

export function bindBoardInput(root, { canInteract, onTap, onSwipe, onFirstGesture }) {
  let start = null;

  function tileIndexFromEvent(event) {
    const target = event.target instanceof Element ? event.target : null;
    const tile = target ? target.closest('.tile') : null;
    if (!tile || !root.contains(tile)) return -1;
    const index = Number(tile.dataset.index);
    return Number.isInteger(index) ? index : -1;
  }

  root.addEventListener('pointerdown', (event) => {
    if (typeof onFirstGesture === 'function') onFirstGesture();
    if (!canInteract()) return;
    if (start) return;
    const index = tileIndexFromEvent(event);
    if (index < 0) return;
    start = { index, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    try {
      root.setPointerCapture(event.pointerId);
    } catch {
      /* 不支持指针捕获时仍由 window 监听兜底 */
    }
    event.preventDefault();
  });

  function endPointer(event, cancelled) {
    if (!start || event.pointerId !== start.pointerId) return;
    const { index, x, y } = start;
    start = null;
    if (cancelled || !canInteract()) return;

    // 手势必须在棋盘内结束；在棋盘外松开不判定交换，避免悬置起点产生幻影操作
    const rect = root.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) return;

    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const cell = root.getBoundingClientRect().width / SIZE || 40;
    const threshold = cell / 3;

    if (Math.max(Math.abs(dx), Math.abs(dy)) >= threshold) {
      const stepRow = Math.abs(dy) >= Math.abs(dx) ? Math.sign(dy) : 0;
      const stepCol = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
      const r = rowOf(index) + stepRow;
      const c = colOf(index) + stepCol;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return;
      onSwipe(index, indexOf(r, c));
      return;
    }

    onTap(index);
  }

  window.addEventListener('pointerup', (event) => endPointer(event, false));
  window.addEventListener('pointercancel', (event) => endPointer(event, true));

  root.addEventListener('contextmenu', (event) => event.preventDefault());
}
