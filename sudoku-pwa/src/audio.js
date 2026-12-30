/**
 * 轻量 Web Audio 音效：全部本地合成，无外部素材。
 * 浏览器禁止自动播放，AudioContext 在首次用户操作触发时才创建/恢复。
 */

let context = null;

function getContext() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!context) context = new AudioCtor();
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  } catch {
    return null;
  }
}

function tone(ctx, freq, offset, duration, { type = 'sine', gain = 0.04 } = {}) {
  const startAt = ctx.currentTime + offset;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  // 柔和起落，避免突兀的点击声
  amp.gain.setValueAtTime(0.0001, startAt);
  amp.gain.exponentialRampToValueAtTime(gain, startAt + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

const SOUNDS = {
  place: (ctx) => tone(ctx, 523.25, 0, 0.08, { type: 'triangle', gain: 0.035 }),
  note: (ctx) => tone(ctx, 740, 0, 0.045, { type: 'sine', gain: 0.022 }),
  erase: (ctx) => tone(ctx, 300, 0, 0.06, { type: 'sine', gain: 0.028 }),
  wrong: (ctx) => {
    tone(ctx, 233.08, 0, 0.1, { type: 'triangle', gain: 0.045 });
    tone(ctx, 185, 0.07, 0.12, { type: 'triangle', gain: 0.04 });
  },
  hint: (ctx) => {
    tone(ctx, 659.25, 0, 0.08, { type: 'sine', gain: 0.035 });
    tone(ctx, 880, 0.07, 0.12, { type: 'sine', gain: 0.032 });
  },
  win: (ctx) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
      tone(ctx, freq, index * 0.095, 0.28, { type: 'triangle', gain: 0.045 });
    });
    tone(ctx, 1318.51, 0.38, 0.4, { type: 'sine', gain: 0.028 });
  },
};

export function createAudio(isEnabled) {
  return {
    play(name) {
      if (!isEnabled()) return;
      const make = SOUNDS[name];
      if (!make) return;
      try {
        const ctx = getContext();
        if (!ctx) return;
        make(ctx);
      } catch {
        /* 音频不可用时静默降级，不影响玩法 */
      }
    },
  };
}

export function vibrate(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* 部分浏览器会抛错，忽略 */
  }
}
