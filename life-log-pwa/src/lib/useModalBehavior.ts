import { useEffect, useRef, type RefObject } from 'react';

/**
 * 统一模块弹层行为：
 * - 锁定生活簿主滚动容器，关闭时恢复原滚动位置；
 * - Escape 关闭（捕获阶段，避免被内部控件吞掉）；
 * - Tab 焦点圈定在当前弹层内，关闭后把焦点归还给打开前的元素。
 *
 * 用法：把返回的 ref 挂到弹层容器（带 role="dialog" 的节点）上，并传入稳定的关闭回调。
 */
export function useModalBehavior<T extends HTMLElement = HTMLDivElement>(
  onClose: () => void,
  active = true,
): RefObject<T | null> {
  const containerRef = useRef<T | null>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!active) return;
    const main = document.querySelector<HTMLElement>('.ll-main');
    const previousOverflow = main?.style.overflowY ?? '';
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (main) main.style.overflowY = 'hidden';

    const focusableSelector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const container = containerRef.current;
      if (!container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(focusableSelector),
      ).filter((node) => !node.hasAttribute('aria-hidden') && node.offsetParent !== null);
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || !container.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !container.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      if (main) main.style.overflowY = previousOverflow;
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [active]);

  return containerRef;
}
