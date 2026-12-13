/**
 * 固定步长主循环：判定逻辑走 60 Hz 固定步（与渲染帧率解耦），
 * 渲染回调每帧执行。暂停时逻辑时钟完全冻结（参数计时窗口同理）。
 */

export interface LoopOptions {
  /** 判定逻辑步长（秒），默认 1/60 */
  fixedStep?: number;
  /** 单帧最多追赶的逻辑步数，防止长时间挂起后爆步 */
  maxSubSteps?: number;
  /** 逻辑步回调（dt 为固定的逻辑秒数） */
  step: (dt: number) => void;
  /** 渲染帧回调（frameDt 为真实秒数，暂停时依然调用，用于镜头/宇宙背景呼吸） */
  render: (frameDt: number) => void;
  /** 每 3 秒一次的平均帧率采样 */
  onFps?: (fps: number) => void;
}

export class GameLoop {
  private readonly options: LoopOptions;
  private readonly fixedStep: number;
  private readonly maxSubSteps: number;

  private raf = 0;
  private lastTimestamp = 0;
  private accumulator = 0;
  private running = false;

  private paused = false;
  private timeScale = 1;

  /** 已执行的逻辑步数（验证暂停是否冻结用） */
  logicSteps = 0;
  /** 累计逻辑时间（秒） */
  logicTime = 0;

  private fpsFrames = 0;
  private fpsElapsed = 0;

  constructor(options: LoopOptions) {
    this.options = options;
    this.fixedStep = options.fixedStep ?? 1 / 60;
    this.maxSubSteps = options.maxSubSteps ?? 240;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  isPaused(): boolean {
    return this.paused;
  }

  /** 时间倍率（暴风雪号「快进」与验证脚本用），1 = 正常速度 */
  setTimeScale(scale: number): void {
    this.timeScale = Math.min(120, Math.max(0.25, scale));
  }

  getTimeScale(): number {
    return this.timeScale;
  }

  private frame = (timestamp: number): void => {
    if (!this.running) return;
    if (this.lastTimestamp === 0) this.lastTimestamp = timestamp;
    // 真实帧间隔（不截断）用于帧率采样；截断后的值只用于逻辑推进，避免长卡顿后爆步
    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    const frameDt = Math.min(0.1, rawDt);
    this.lastTimestamp = timestamp;

    // 帧率采样（真实时间，不受暂停/倍率影响）
    this.fpsFrames += 1;
    this.fpsElapsed += rawDt;
    if (this.fpsElapsed >= 3) {
      this.options.onFps?.(this.fpsFrames / this.fpsElapsed);
      this.fpsFrames = 0;
      this.fpsElapsed = 0;
    }

    if (!this.paused) {
      this.accumulator += frameDt * this.timeScale;
      let steps = 0;
      while (this.accumulator >= this.fixedStep && steps < this.maxSubSteps) {
        this.options.step(this.fixedStep);
        this.accumulator -= this.fixedStep;
        this.logicTime += this.fixedStep;
        this.logicSteps += 1;
        steps += 1;
      }
      // 爆步保护：丢弃积压，避免越算越多
      if (this.accumulator > this.fixedStep * this.maxSubSteps) this.accumulator = 0;
    }

    this.options.render(frameDt);
    this.raf = requestAnimationFrame(this.frame);
  };
}
