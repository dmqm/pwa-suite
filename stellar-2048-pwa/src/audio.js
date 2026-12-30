/**
 * 星合 2048 · Web Audio 合成音效（零外部资源、零依赖）
 *
 * - 惰性创建 AudioContext（首次 unlock() / play()），手势内 resume() 解锁。
 * - 全部音效由 OscillatorNode / 轻噪声 + GainNode / BiquadFilter 实时合成。
 * - 主输出增益保守：master 0.8，单声部峰值 ≤ 0.09，叠加后整体峰值 ≤ 0.15。
 * - 任何不支持、被策略拦截或异常情况全部 try/catch 静默，不抛到调用方。
 */

/** 主输出增益（保守，配合各声部峰值保证整体 ≤ 0.15） */
const MASTER_GAIN = 0.8;
/** 单个声部的峰值上限（叠加后仍不超过整体上限） */
const MAX_VOICE_PEAK = 0.09;

const SOUND_NAMES = ['move', 'merge', 'spawn', 'undo', 'win', 'over', 'achievement', 'daily', 'tap'];

/** 五声音阶（大调五声：宫商角徵羽）半音表，用于 merge 音高随星阶上行 */
const PENTATONIC = [0, 2, 4, 7, 9];
const BASE_MERGE_FREQ = 392; // G4，对应最小星阶 2

function clamp(n, min, max) {
  return n < min ? min : n > max ? max : n;
}

function getAudioContextCtor() {
  try {
    if (typeof window !== 'undefined') {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (typeof Ctor === 'function') return Ctor;
    }
  } catch {
    /* 静默 */
  }
  try {
    const g = typeof globalThis !== 'undefined' ? globalThis : null;
    if (g) {
      const Ctor = g.AudioContext || g.webkitAudioContext;
      if (typeof Ctor === 'function') return Ctor;
    }
  } catch {
    /* 静默 */
  }
  return null;
}

/**
 * 星块合成数值 → 五声音阶音高（level 0..12）。
 * 2→level0(G4) … 2048→level10 … 4096+→level12，逐档升高且不刺耳。
 */
function mergeLevelOf(detail) {
  const d = detail && typeof detail === 'object' ? detail : {};
  const lv = Number(d.level);
  if (Number.isFinite(lv)) return clamp(Math.round(lv), 0, 12);
  const v = Number(d.value);
  if (Number.isFinite(v) && v > 0) {
    const level = Math.round(Math.log2(Math.max(2, v))) - 2;
    return clamp(level, 0, 12);
  }
  return 1; // 默认按合成出 4 音高
}

function mergeFreqOf(level) {
  const l = clamp(Math.round(Number(level) || 0), 0, 12);
  const octave = Math.floor(l / 5);
  const semis = PENTATONIC[l % 5] + octave * 12;
  return BASE_MERGE_FREQ * Math.pow(2, semis / 12);
}

/**
 * 创建音效控制器。
 * @returns {{ setEnabled(enabled: boolean): void, play(name: string, detail?: object): void, unlock(): void }}
 */
export function createAudio() {
  let enabled = true;
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let silentBuffer = null;

  function ensureContext() {
    if (ctx && ctx.state !== 'closed') return ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    try {
      const next = new Ctor();
      const gain = next.createGain();
      gain.gain.value = MASTER_GAIN;
      gain.connect(next.destination);
      ctx = next;
      master = gain;
      noiseBuffer = null;
      silentBuffer = null;
      return ctx;
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  }

  function tryResume(c) {
    try {
      if (c && c.state === 'suspended' && typeof c.resume === 'function') {
        const p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      /* 静默 */
    }
  }

  /** 首次用户手势时调用：创建并恢复 AudioContext（并播放一帧静音缓冲兜底 iOS） */
  function unlock() {
    try {
      const c = ensureContext();
      if (!c) return;
      tryResume(c);
      try {
        if (!silentBuffer) {
          const sr = c.sampleRate || 22050;
          silentBuffer = c.createBuffer(1, 1, sr);
        }
        const src = c.createBufferSource();
        src.buffer = silentBuffer;
        src.connect(master);
        src.start(0);
        src.onended = () => {
          try {
            src.disconnect();
          } catch {
            /* 静默 */
          }
        };
      } catch {
        /* 静默 */
      }
    } catch {
      /* 静默 */
    }
  }

  /* ------------------------- 基础合成原语 ------------------------- */

  /**
   * 单个振荡器音符：快速 attack + 指数衰减；播放完自动停止/断开。
   */
  function tone(c, opts) {
    try {
      const o = opts || {};
      const freq = Math.max(20, Number(o.freq) || 440);
      const at = Number(o.at) || 0;
      const dur = Math.max(0.02, Number(o.dur) || 0.15);
      const type = o.type || 'sine';
      const attack = clamp(Number(o.attack) || 0.006, 0.002, dur * 0.5);
      const peak = clamp(Number(o.peak) || 0.05, 0.0002, MAX_VOICE_PEAK);
      const t0 = c.currentTime + 0.006 + Math.max(0, at);

      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (o.endFreq != null && Number.isFinite(Number(o.endFreq))) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, Number(o.endFreq)), t0 + dur);
      }
      if (o.detune) {
        try {
          osc.detune.setValueAtTime(Number(o.detune) || 0, t0);
        } catch {
          /* 静默 */
        }
      }

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          /* 静默 */
        }
      };
    } catch {
      /* 静默 */
    }
  }

  /** 短促轻噪声（气声/木屑感），经带通或高通滤波与包络整形 */
  function hiss(c, opts) {
    try {
      const o = opts || {};
      const dur = Math.max(0.02, Number(o.dur) || 0.06);
      const at = Number(o.at) || 0;
      const peak = clamp(Number(o.peak) || 0.03, 0.0002, MAX_VOICE_PEAK);

      if (!noiseBuffer) {
        const sr = c.sampleRate || 44100;
        const len = Math.max(1, Math.floor(sr * 0.25));
        const buf = c.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        let s = 0x9e3779b9;
        for (let i = 0; i < len; i++) {
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          data[i] = s / 2147483648 - 1;
        }
        noiseBuffer = buf;
      }

      const t0 = c.currentTime + 0.006 + Math.max(0, at);
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;

      const flt = c.createBiquadFilter();
      flt.type = o.filterType || 'bandpass';
      const f0 = Math.max(40, Number(o.freq) || 1500);
      flt.frequency.setValueAtTime(f0, t0);
      if (o.endFreq != null && Number.isFinite(Number(o.endFreq))) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, Number(o.endFreq)), t0 + dur);
      }
      flt.Q.value = Number.isFinite(Number(o.q)) ? Number(o.q) : 1;

      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(flt);
      flt.connect(g);
      g.connect(master);
      src.start(t0, Math.random() * 0.04);
      src.stop(t0 + dur + 0.04);
      src.onended = () => {
        try {
          src.disconnect();
          flt.disconnect();
          g.disconnect();
        } catch {
          /* 静默 */
        }
      };
    } catch {
      /* 静默 */
    }
  }

  /* ------------------------- 各音效配方 ------------------------- */

  function playMove(c) {
    // 很轻的短点 + 气声（约 60ms）
    hiss(c, { dur: 0.055, peak: 0.03, filterType: 'bandpass', freq: 1500, endFreq: 900, q: 0.9 });
    tone(c, { freq: 205, endFreq: 150, dur: 0.055, type: 'sine', peak: 0.024, attack: 0.004 });
  }

  function playMerge(c, detail) {
    const d = detail && typeof detail === 'object' ? detail : {};
    const level = mergeLevelOf(d);
    const comboNum = Math.floor(Number(d.combo) || 0);
    const combo = Number.isFinite(comboNum) && comboNum > 0 ? comboNum : 0;
    const freq = mergeFreqOf(level);

    // 高分档略增音量（峰值仍在整体上限内）
    const mainPeak = Math.min(0.082, 0.058 + level * 0.002 + (level >= 12 ? 0.006 : 0));
    // 主铃音（略长的指数衰减尾音）
    tone(c, { freq, dur: 0.2, type: 'sine', peak: mainPeak, attack: 0.005 });
    // 高八度泛音：清脆的铃音质感
    tone(c, { freq: freq * 2, dur: 0.15, type: 'sine', peak: mainPeak * 0.25, attack: 0.004, at: 0.012 });
    // 三角波低频主体，让声音更饱满
    tone(c, { freq, dur: 0.075, type: 'triangle', peak: mainPeak * 0.2, attack: 0.004 });

    if (combo >= 2) {
      // 连合 ≥ 2：叠加上行装饰音
      const grace1 = mergeFreqOf(Math.min(12, level + 2));
      tone(c, {
        freq: grace1,
        dur: 0.18,
        type: 'sine',
        peak: Math.min(0.034, 0.026 + level * 0.0006),
        attack: 0.004,
        at: 0.085,
      });
      if (combo >= 3) {
        // 更高连合再加一层更高的装饰音
        const grace2 = mergeFreqOf(Math.min(12, level + 4));
        tone(c, {
          freq: grace2,
          dur: 0.18,
          type: 'sine',
          peak: Math.min(0.026, 0.02 + level * 0.0005),
          attack: 0.004,
          at: 0.155,
        });
      }
    }
  }

  function playSpawn(c) {
    // 极短轻点，不喧宾夺主
    tone(c, { freq: 680, dur: 0.075, type: 'sine', peak: 0.021, attack: 0.004 });
    tone(c, { freq: 1360, dur: 0.055, type: 'sine', peak: 0.008, attack: 0.003, at: 0.008 });
  }

  function playUndo(c) {
    // 下行短滑音
    tone(c, { freq: 520, endFreq: 300, dur: 0.17, type: 'sine', peak: 0.056, attack: 0.006 });
    tone(c, { freq: 380, endFreq: 220, dur: 0.15, type: 'triangle', peak: 0.024, attack: 0.006, at: 0.075 });
  }

  function playTap(c) {
    tone(c, { freq: 980, endFreq: 760, dur: 0.045, type: 'triangle', peak: 0.028, attack: 0.003 });
  }

  function playAchievement(c) {
    // 铃音双音（约 0.35s）
    const notes = [
      { freq: 987.77, at: 0, dur: 0.22, peak: 0.058 },
      { freq: 1318.51, at: 0.1, dur: 0.26, peak: 0.062 },
    ];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      tone(c, { freq: n.freq, dur: n.dur, type: 'sine', peak: n.peak, attack: 0.005, at: n.at });
      tone(c, { freq: n.freq * 2, dur: n.dur * 0.8, type: 'sine', peak: n.peak * 0.28, attack: 0.004, at: n.at + 0.008 });
    }
  }

  function playDaily(c) {
    // 明亮三音（约 0.4s）
    const notes = [
      { freq: 1046.5, at: 0, dur: 0.2, peak: 0.054 },
      { freq: 1318.51, at: 0.09, dur: 0.2, peak: 0.058 },
      { freq: 1567.98, at: 0.18, dur: 0.22, peak: 0.062 },
    ];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      tone(c, { freq: n.freq, dur: n.dur, type: 'sine', peak: n.peak, attack: 0.005, at: n.at });
      tone(c, { freq: n.freq * 2, dur: n.dur * 0.75, type: 'sine', peak: n.peak * 0.24, attack: 0.004, at: n.at + 0.008 });
    }
  }

  function playWin(c) {
    // 明亮上行琶音（约 0.7s）：C5-E5-G5-C6-E6-G6
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    const step = 0.08;
    for (let i = 0; i < notes.length; i++) {
      const last = i === notes.length - 1;
      const at = i * step;
      const dur = last ? 0.36 : 0.26;
      const peak = 0.05 + i * 0.003;
      tone(c, { freq: notes[i], dur, type: 'sine', peak, attack: 0.005, at });
      tone(c, { freq: notes[i] * 2, dur: dur * 0.6, type: 'sine', peak: peak * 0.26, attack: 0.004, at: at + 0.008 });
      if (i % 2 === 0) {
        tone(c, { freq: notes[i], dur: 0.14, type: 'triangle', peak: peak * 0.28, attack: 0.004, at });
      }
    }
  }

  function playOver(c) {
    // 柔和下行三音（约 0.5s）：E5 → C5 → A4
    const notes = [
      { freq: 659.25, at: 0, dur: 0.24, peak: 0.056 },
      { freq: 523.25, at: 0.15, dur: 0.24, peak: 0.052 },
      { freq: 440.0, at: 0.3, dur: 0.28, peak: 0.048 },
    ];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      tone(c, { freq: n.freq, dur: n.dur, type: 'sine', peak: n.peak, attack: 0.01, at: n.at });
      tone(c, { freq: n.freq * 0.5, dur: n.dur * 0.8, type: 'sine', peak: n.peak * 0.22, attack: 0.012, at: n.at });
    }
  }

  /* ------------------------- 公开 API ------------------------- */

  function setEnabled(next) {
    try {
      enabled = Boolean(next);
    } catch {
      /* 静默 */
    }
  }

  function play(name, detail = {}) {
    if (!enabled) return;
    if (typeof name !== 'string' || SOUND_NAMES.indexOf(name) === -1) return;
    try {
      const c = ensureContext();
      if (!c || !master) return;
      tryResume(c);
      const d = detail && typeof detail === 'object' ? detail : {};
      switch (name) {
        case 'move':
          playMove(c);
          break;
        case 'merge':
          playMerge(c, d);
          break;
        case 'spawn':
          playSpawn(c);
          break;
        case 'undo':
          playUndo(c);
          break;
        case 'win':
          playWin(c);
          break;
        case 'over':
          playOver(c);
          break;
        case 'achievement':
          playAchievement(c);
          break;
        case 'daily':
          playDaily(c);
          break;
        case 'tap':
          playTap(c);
          break;
        default:
          break;
      }
    } catch {
      /* 静默 */
    }
  }

  return { setEnabled, play, unlock };
}

/**
 * 触发设备振动；`navigator.vibrate` 存在时调用并返回 true，否则/异常返回 false。
 * @param {number|number[]} pattern
 * @returns {boolean}
 */
export function vibrate(pattern = 12) {
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (nav && typeof nav.vibrate === 'function') {
      nav.vibrate(pattern);
      return true;
    }
  } catch {
    /* 静默 */
  }
  return false;
}

export default createAudio;
