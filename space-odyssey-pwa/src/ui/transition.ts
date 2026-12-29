/**
 * 场景切换过渡遮罩控制器。
 *
 * 淡入/淡出由本控制器按墙钟时间（performance.now + setTimeout）直接驱动内联 opacity，
 * 不依赖 CSS transition 的帧时间线：
 * - `cover()` 同步把 opacity 推到 1 后才 resolve，确保场景/相机/界面切换
 *   永远发生在遮罩完全不透明之后（低帧率设备上也不会提前揭开或未覆盖就提交）；
 * - `reveal()` 等到 opacity 淡到 0 后才 resolve；
 * 重复调用合并等待；方向被反向调用打断时旧等待者立即 resolve；
 * `reset()` 立即撤销遮罩并放行等待者；
 * prefers-reduced-motion: reduce 时同步切换并立即 resolve。
 */

export type TransitionPhase = 'open' | 'covering' | 'covered' | 'revealing';

/** 淡入/淡出时长（毫秒） */
const COVER_MS = 220;
const REVEAL_MS = 260;
/** 动画步进间隔（毫秒） */
const TICK_MS = 16;

export class SceneTransition {
  private readonly el: HTMLElement;
  private readonly reducedQuery: MediaQueryList | null;
  private currentPhase: TransitionPhase = 'open';
  private opacity = 0;
  private timer: number | null = null;
  private animKind: 'cover' | 'reveal' | null = null;
  private waiters: Array<() => void> = [];

  constructor(el: HTMLElement) {
    this.el = el;
    this.reducedQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this.el.dataset.covered = 'false';
    this.applyOpacity();
  }

  get phase(): TransitionPhase {
    return this.currentPhase;
  }

  /** 淡入遮罩，完全不透明（或被 reduced 短路）后 resolve */
  cover(): Promise<void> {
    if (this.isReduced()) {
      this.stop();
      this.resolveAll();
      this.setCovered(true);
      this.opacity = 1;
      this.applyOpacity();
      this.currentPhase = 'covered';
      return Promise.resolve();
    }
    if (this.currentPhase === 'covered') return Promise.resolve();
    if (this.currentPhase === 'covering') return this.wait();

    // open → covering，或 revealing 被打断 → 重新 covering
    this.stop();
    this.resolveAll();
    this.setCovered(true);
    this.currentPhase = 'covering';
    const promise = this.wait();
    this.animateTo(1, COVER_MS, 'covered');
    return promise;
  }

  /** 淡出遮罩，完全透明（或被 reduced 短路）后 resolve */
  reveal(): Promise<void> {
    if (this.isReduced()) {
      this.stop();
      this.resolveAll();
      this.setCovered(false);
      this.opacity = 0;
      this.applyOpacity();
      this.currentPhase = 'open';
      return Promise.resolve();
    }
    if (this.currentPhase === 'open') return Promise.resolve();
    if (this.currentPhase === 'revealing') return this.wait();

    // covered → revealing，或 covering 被打断 → 重新 revealing
    this.stop();
    this.resolveAll();
    this.setCovered(false);
    this.currentPhase = 'revealing';
    const promise = this.wait();
    this.animateTo(0, REVEAL_MS, 'open');
    return promise;
  }

  /** 立即撤销遮罩与动画（上下文丢失降级等），并放行所有等待者 */
  reset(): void {
    this.stop();
    this.resolveAll();
    this.setCovered(false);
    this.opacity = 0;
    this.applyOpacity();
    this.currentPhase = 'open';
  }

  private isReduced(): boolean {
    return this.reducedQuery?.matches === true;
  }

  private setCovered(covered: boolean): void {
    this.el.dataset.covered = covered ? 'true' : 'false';
  }

  private applyOpacity(): void {
    this.el.style.opacity = this.opacity <= 0 ? '0' : this.opacity >= 1 ? '1' : this.opacity.toFixed(3);
  }

  /**
   * 按墙钟时间把 opacity 从当前值推进到 target，结束后设置阶段并放行等待者。
   * style.opacity 在结束回调里同步写为精确 1/0，不依赖浏览器帧是否及时渲染。
   */
  private animateTo(target: 0 | 1, duration: number, endPhase: 'covered' | 'open'): void {
    const startOpacity = this.opacity;
    const startedAt = performance.now();
    const kind = endPhase === 'covered' ? 'cover' : 'reveal';
    this.animKind = kind;

    const step = (): void => {
      if (this.animKind !== kind) return;
      const elapsed = performance.now() - startedAt;
      const t = duration <= 0 ? 1 : Math.min(1, elapsed / duration);
      const eased = t * (2 - t);
      this.opacity = startOpacity + (target - startOpacity) * eased;
      this.applyOpacity();
      if (t >= 1) {
        this.timer = null;
        this.animKind = null;
        this.opacity = target;
        this.applyOpacity();
        this.currentPhase = endPhase;
        this.resolveAll();
        return;
      }
      this.timer = window.setTimeout(step, TICK_MS);
    };
    step();
  }

  private wait(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.waiters.push(resolve);
    });
  }

  private resolveAll(): void {
    if (this.waiters.length === 0) return;
    const pending = this.waiters;
    this.waiters = [];
    for (const resolve of pending) resolve();
  }

  private stop(): void {
    this.animKind = null;
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    this.timer = null;
  }
}
