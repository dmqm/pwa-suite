/**
 * WebAudio 合成音效：不加载任何音频文件。
 * AudioContext 在首次用户手势后创建（避免自动播放策略报错），关闭开关后立即静音。
 */

const SOUNDS = {
  swap: [{ freq: 520, type: 'triangle', dur: 0.08, gain: 0.12 }],
  invalid: [{ freq: 210, type: 'sawtooth', dur: 0.12, gain: 0.08, slide: 150 }],
  match: [
    { freq: 620, type: 'sine', dur: 0.1, gain: 0.14 },
    { freq: 880, type: 'sine', dur: 0.1, gain: 0.1, delay: 0.05 },
  ],
  combo: [
    { freq: 720, type: 'triangle', dur: 0.1, gain: 0.14 },
    { freq: 960, type: 'triangle', dur: 0.1, gain: 0.12, delay: 0.06 },
    { freq: 1200, type: 'triangle', dur: 0.1, gain: 0.1, delay: 0.12 },
  ],
  win: [
    { freq: 660, type: 'sine', dur: 0.14, gain: 0.16 },
    { freq: 880, type: 'sine', dur: 0.14, gain: 0.16, delay: 0.13 },
    { freq: 1180, type: 'sine', dur: 0.22, gain: 0.16, delay: 0.26 },
  ],
  fail: [
    { freq: 420, type: 'sine', dur: 0.16, gain: 0.14 },
    { freq: 300, type: 'sine', dur: 0.22, gain: 0.14, delay: 0.15 },
  ],
  shuffle: [
    { freq: 480, type: 'triangle', dur: 0.1, gain: 0.1, slide: 320 },
    { freq: 640, type: 'triangle', dur: 0.12, gain: 0.1, delay: 0.1, slide: 420 },
  ],
};

export function createAudio(isEnabled) {
  let ctx = null;
  let unlocked = false;

  function ensure() {
    if (ctx) return ctx;
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const audio = ensure();
    if (!audio) return;
    const suspended = audio.state === 'suspended';
    if (suspended && typeof audio.resume === 'function') {
      audio.resume().catch(() => {});
    }
    // 只在首次解锁（或从挂起恢复）时播放一个 0 增益采样，避免每次点击都建振荡器
    if (unlocked && !suspended) return;
    unlocked = true;
    try {
      const gain = audio.createGain();
      gain.gain.value = 0;
      const osc = audio.createOscillator();
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.01);
    } catch {
      /* ignore */
    }
  }

  function playNote(audio, note, base) {
    const start = base + (note.delay || 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = note.type || 'sine';
    osc.frequency.setValueAtTime(note.freq, start);
    if (note.slide) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, note.slide), start + note.dur);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(note.gain ?? 0.12, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + note.dur + 0.02);
  }

  function play(name) {
    if (!isEnabled()) return;
    const notes = SOUNDS[name];
    const audio = ensure();
    if (!notes || !audio) return;
    if (audio.state === 'suspended' && typeof audio.resume === 'function') {
      audio.resume().catch(() => {});
    }
    const base = audio.currentTime + 0.01;
    for (const note of notes) playNote(audio, note, base);
  }

  return { unlock, play };
}
