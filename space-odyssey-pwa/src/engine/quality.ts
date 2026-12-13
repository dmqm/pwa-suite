/**
 * 画质档：high / low，auto 档在持续低帧率时自动降级（只降不升，避免抖动）。
 * 每 3 秒一个采样窗口；连续两个窗口平均帧率 < 45 即从 high 降到 low。
 */

import type { QualityPref } from '../storage.ts';

export type QualityLevel = 'high' | 'low';

export const DOWNGRADE_FPS = 45;
export const DOWNGRADE_WINDOWS = 2;

export class QualityManager {
  private pref: QualityPref;
  private level: QualityLevel;
  private lowWindows = 0;
  private downgraded = false;
  private readonly onDowngrade: (level: QualityLevel) => void;

  constructor(pref: QualityPref, onDowngrade: (level: QualityLevel) => void) {
    this.pref = pref;
    this.level = pref === 'low' ? 'low' : 'high';
    this.onDowngrade = onDowngrade;
  }

  get current(): QualityLevel {
    return this.level;
  }

  get preference(): QualityPref {
    return this.pref;
  }

  setPreference(pref: QualityPref): QualityLevel {
    this.pref = pref;
    if (pref === 'low') this.level = 'low';
    if (pref === 'high') this.level = 'high';
    return this.level;
  }

  /** 帧率采样入口；返回本次是否发生了自动降级 */
  sampleFps(fps: number): boolean {
    if (this.pref !== 'auto' || this.level === 'low') return false;
    if (fps < DOWNGRADE_FPS) {
      this.lowWindows += 1;
    } else {
      this.lowWindows = 0;
    }
    if (this.lowWindows >= DOWNGRADE_WINDOWS && !this.downgraded) {
      this.downgraded = true;
      this.level = 'low';
      this.onDowngrade(this.level);
      return true;
    }
    return false;
  }
}
