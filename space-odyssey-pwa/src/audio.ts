/**
 * WebAudio 合成音效：发动机轰鸣（双锯齿 + 低通）、倒计时/节点提示音、捕获与着陆提示。
 * AudioContext 在首次用户手势后创建，刷新后静音状态从存档恢复；不加载任何音频文件。
 */

type Cue = 'separation' | 'contact' | 'capture' | 'alarm' | 'success' | 'fail' | 'beep';

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineLevel = 0;
  private muted: boolean;
  private readonly onMutedChange?: (muted: boolean) => void;

  constructor(muted: boolean, onMutedChange?: (muted: boolean) => void) {
    this.muted = muted;
    this.onMutedChange = onMutedChange;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get isReady(): boolean {
    return this.ctx !== null;
  }

  /** 首次用户手势时调用；重复调用安全 */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor =
      typeof window === 'undefined'
        ? undefined
        : window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.8;
      master.connect(ctx.destination);

      // 发动机：两层锯齿波 + 低通 + 缓慢颤音
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.9;
      engineGain.connect(filter);
      filter.connect(master);

      for (const [freq, detune] of [
        [54, 0],
        [81, 7]
      ] as Array<[number, number]>) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(engineGain);
        osc.start();
      }

      this.ctx = ctx;
      this.master = master;
      this.engineGain = engineGain;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
    }
    this.onMutedChange?.(muted);
  }

  /** level 0~1，内部做平滑 */
  setEngine(level: number): void {
    const clamped = Math.min(1, Math.max(0, level));
    this.engineLevel = clamped;
    if (!this.ctx || !this.engineGain) return;
    const target = this.muted ? 0 : clamped * 0.16;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  get engine(): number {
    return this.engineLevel;
  }

  cue(kind: Cue): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const tone = (
      freq: number,
      start: number,
      duration: number,
      type: OscillatorType,
      peak: number
    ): void => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + start);
      gain.gain.linearRampToValueAtTime(peak, now + start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(gain);
      gain.connect(this.master as GainNode);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    };

    switch (kind) {
      case 'separation':
        tone(170, 0, 0.35, 'sawtooth', 0.22);
        tone(120, 0.08, 0.4, 'triangle', 0.18);
        break;
      case 'contact':
        tone(660, 0, 0.12, 'triangle', 0.25);
        tone(880, 0.1, 0.18, 'triangle', 0.22);
        break;
      case 'capture':
        tone(520, 0, 0.1, 'triangle', 0.22);
        tone(780, 0.1, 0.1, 'triangle', 0.22);
        tone(1040, 0.2, 0.22, 'triangle', 0.2);
        break;
      case 'alarm':
        tone(1000, 0, 0.09, 'square', 0.14);
        tone(1000, 0.16, 0.09, 'square', 0.14);
        break;
      case 'success':
        tone(523, 0, 0.16, 'triangle', 0.2);
        tone(659, 0.14, 0.16, 'triangle', 0.2);
        tone(784, 0.28, 0.32, 'triangle', 0.22);
        break;
      case 'fail':
        tone(320, 0, 0.2, 'sawtooth', 0.18);
        tone(200, 0.18, 0.4, 'sawtooth', 0.18);
        break;
      case 'beep':
      default:
        tone(880, 0, 0.07, 'square', 0.12);
        break;
    }
  }

  dispose(): void {
    this.setEngine(0);
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
