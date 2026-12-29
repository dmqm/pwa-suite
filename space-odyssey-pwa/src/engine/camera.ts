/**
 * 相机机位：跟随 / 追尾 / 塔架固定 / 舱内 / 电影预设。
 *
 * 所有机位都由「当前飞行器目标点」驱动，位置与注视点分别做阻尼插值，
 * 因此结构上不会丢失目标（不会只剩天空或地面）。
 * 相对机位（follow / chase / cinematic / cockpit）阻尼「相对飞行器的偏移」，
 * 世界机位（pad / tower）阻尼绝对位置；两类机位互切时从当前视点起步连续过渡。
 */

import * as THREE from 'three';
import type { CameraShot } from '../missions/types.ts';

/** 相对机位偏移与注视点偏移的阻尼速率（1/秒） */
const RELATIVE_DAMP_RATE = 5;

export interface SceneFraming {
  /** 侧后方跟拍（相对飞行器） */
  follow: THREE.Vector3;
  /** 正后方追尾 */
  chase: THREE.Vector3;
  /** 默认电影机位 */
  cinematic: THREE.Vector3;
  /** 塔架/发射台固定机位（世界坐标） */
  pad: THREE.Vector3;
  /** 舱内视角（相对飞行器） */
  cockpit: THREE.Vector3;
  /** 舱内注视方向（相对飞行器） */
  cockpitLook: THREE.Vector3;
  /** 命名电影机位，例如 separation / capture / touchdown */
  cinematics: Record<string, THREE.Vector3>;
  /** 结构物固定机位（世界坐标）：机位在 `position`，注视点取飞行器与 `look` 的中点 */
  tower?: { position: THREE.Vector3; look: THREE.Vector3 };
  /** 注视点相对飞行器的高度偏移（单位） */
  lookHeight: number;
  /** 与飞行器的最小距离，防止穿模 */
  minDistance: number;
}

export function makeFraming(partial: Partial<SceneFraming> = {}): SceneFraming {
  return {
    follow: new THREE.Vector3(60, 30, 90),
    chase: new THREE.Vector3(0, 14, -70),
    cinematic: new THREE.Vector3(90, 40, -60),
    pad: new THREE.Vector3(40, 25, 120),
    cockpit: new THREE.Vector3(0, 2, 1),
    cockpitLook: new THREE.Vector3(0, -1, 18),
    cinematics: {},
    lookHeight: 6,
    minDistance: 12,
    ...partial
  };
}

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;

  private framing: SceneFraming;
  private shot: CameraShot = 'follow';
  private shotName: string | undefined;
  private readonly lookTarget = new THREE.Vector3();
  private readonly desiredPosition = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  /** 相对机位：相机相对飞行器的目标偏移 / 阻尼后的偏移 */
  private readonly targetOffset = new THREE.Vector3();
  private readonly smoothedOffset = new THREE.Vector3();
  /** 相对机位：注视点相对飞行器的目标偏移 / 阻尼后的偏移 */
  private readonly targetLookOffset = new THREE.Vector3();
  private readonly smoothedLookOffset = new THREE.Vector3();
  private initialized = false;
  /** 上一帧是否为相对机位（null 表示尚未更新）；用于世界机位 → 相对机位时播种当前视点 */
  private lastRelative: boolean | null = null;
  /** 舱内切回相对机位后的混合期：朝向仍在从 cockpitLook 阻尼回跟随，暂不触发目标可见性兜底 */
  private cockpitBlend = false;

  constructor(camera: THREE.PerspectiveCamera, framing: SceneFraming) {
    this.camera = camera;
    this.framing = framing;
  }

  setFraming(framing: SceneFraming): void {
    this.framing = framing;
    this.initialized = false;
    this.lastRelative = null;
    this.cockpitBlend = false;
  }

  setShot(shot: CameraShot, name?: string): void {
    const wasCockpit = this.shot === 'cockpit';
    const nextRelative =
      shot === 'follow' || shot === 'chase' || shot === 'cinematic' || shot === 'cockpit';
    this.shot = shot;
    this.shotName = name;
    if (shot === 'cockpit') {
      this.cockpitBlend = false;
    } else if (wasCockpit && nextRelative && this.initialized) {
      // 舱内切回跟随/追尾/电影机位：朝向需要连续插值回目标，期间豁免可见性兜底
      this.cockpitBlend = true;
    }
  }

  /** 相对机位（跟随/追尾/电影/舱内）：阻尼相对飞行器的偏移 */
  private isRelativeShot(shot: CameraShot): boolean {
    return shot === 'follow' || shot === 'chase' || shot === 'cinematic' || shot === 'cockpit';
  }

  get currentShot(): { shot: CameraShot; name?: string } {
    return { shot: this.shot, name: this.shotName };
  }

  /** 换关/重开时在遮罩下立即对齐起始机位，避免长时间飞掠 */
  reset(): void {
    this.initialized = false;
    this.lastRelative = null;
    this.cockpitBlend = false;
  }

  update(focus: THREE.Object3D, dt: number): void {
    const f = this.framing;
    const step = Math.max(dt, 0);
    const focusPos = focus.getWorldPosition(new THREE.Vector3());
    const lookHeightOffset = new THREE.Vector3(0, f.lookHeight, 0);
    const relative = this.isRelativeShot(this.shot);

    if (relative) {
      switch (this.shot) {
        case 'follow':
          this.targetOffset.copy(f.follow);
          this.targetLookOffset.copy(lookHeightOffset);
          break;
        case 'chase':
          this.targetOffset.copy(f.chase);
          this.targetLookOffset.copy(lookHeightOffset);
          break;
        case 'cinematic':
          this.targetOffset.copy(
            (this.shotName ? f.cinematics[this.shotName] : undefined) ?? f.cinematic
          );
          this.targetLookOffset.copy(lookHeightOffset);
          break;
        default:
          // 舱内视角：同样走偏移阻尼，进入/离开连续过渡而不瞬移
          this.targetOffset.copy(f.cockpit);
          this.targetLookOffset.copy(f.cockpitLook);
          break;
      }

      if (!this.initialized) {
        this.smoothedOffset.copy(this.targetOffset);
        this.smoothedLookOffset.copy(this.targetLookOffset);
        this.initialized = true;
      } else {
        // 世界机位切回相对机位：从当前相机与注视点相对飞行器的偏移起步，再阻尼到目标偏移
        if (this.lastRelative !== true) {
          this.smoothedOffset.copy(this.camera.position).sub(focusPos);
          this.smoothedLookOffset.copy(this.lookTarget).sub(focusPos);
        }
        const alpha = 1 - Math.exp(-RELATIVE_DAMP_RATE * step);
        const beforeLength = this.smoothedOffset.length();
        this.smoothedOffset.lerp(this.targetOffset, alpha);
        this.smoothedLookOffset.lerp(this.targetLookOffset, alpha);
        // 最小距离只防止从「已在最小距离之外」的位置继续贴近飞行器；
        // 从舱内等更近处自然拉远时不做硬拉，避免一帧从 2.2 弹到 12。
        if (
          this.shot !== 'cockpit' &&
          beforeLength >= f.minDistance &&
          this.smoothedOffset.length() < f.minDistance &&
          this.smoothedOffset.lengthSq() > 1e-12
        ) {
          this.smoothedOffset.setLength(f.minDistance);
        }
        // 离开舱内：朝向阻尼收敛到目标后恢复正常的目标可见性兜底
        if (
          this.cockpitBlend &&
          this.smoothedLookOffset.distanceTo(this.targetLookOffset) < 0.5
        ) {
          this.cockpitBlend = false;
        }
      }

      this.camera.position.copy(focusPos).add(this.smoothedOffset);
      this.lookTarget.copy(focusPos).add(this.smoothedLookOffset);
      this.lastRelative = true;
    } else {
      // 世界机位（塔架/发射台）：绝对位置与注视点阻尼
      if (this.shot === 'pad') {
        this.desiredPosition.copy(f.pad);
        this.desiredLook.copy(focusPos).add(lookHeightOffset);
      } else {
        // 世界坐标固定机位：机位不动，注视点取「飞行器 ↔ 塔架中心」的中点，
        // 这样箭体下降到捕获高度时，塔架桁架与筷子臂会同时入画。
        this.desiredPosition.copy(f.tower ? f.tower.position : f.pad);
        this.desiredLook.copy(
          f.tower ? focusPos.clone().lerp(f.tower.look, 0.5) : focusPos.clone().add(lookHeightOffset)
        );
      }

      if (!this.initialized) {
        this.camera.position.copy(this.desiredPosition);
        this.lookTarget.copy(this.desiredLook);
        this.initialized = true;
      } else {
        const distance = this.camera.position.distanceTo(this.desiredPosition);
        const posRate = THREE.MathUtils.clamp(2.6 + distance / 260, 2.6, 14);
        const lookRate = 4.5;
        const posAlpha = 1 - Math.exp(-posRate * step);
        const lookAlpha = 1 - Math.exp(-lookRate * step);
        this.camera.position.lerp(this.desiredPosition, posAlpha);
        this.lookTarget.lerp(this.desiredLook, lookAlpha);
      }
      // 世界机位同样保持最小距离，防止镜头穿入飞行器
      const away = this.camera.position.clone().sub(focusPos);
      const dist = away.length();
      if (dist > 1e-3 && dist < f.minDistance) {
        away.setLength(f.minDistance);
        this.camera.position.copy(focusPos).add(away);
      }
      this.lastRelative = false;
    }

    this.camera.lookAt(this.lookTarget);

    // 冻结帧（dt=0）：未初始化时仍按上面分支对齐，初始化后不再执行可见性兜底、不改位置朝向
    if (step <= 0) return;

    // 舱内视角有意前视、进出舱内混合期间允许目标暂时移出画面；其余机位保证飞行器留在画面内
    if (this.shot === 'cockpit' || this.cockpitBlend || this.focusVisible(focusPos)) return;

    // 1) 先把注视点精确收向飞行器（不动相机位置）
    this.lookTarget.copy(focusPos);
    this.camera.lookAt(this.lookTarget);
    if (this.focusVisible(focusPos)) return;

    // 2) 仍不可见：相对机位同步回到本机位目标偏移；世界机位保持机位只看飞行器
    if (relative) {
      this.smoothedOffset.copy(this.targetOffset);
      this.smoothedLookOffset.copy(this.targetLookOffset);
      this.camera.position.copy(focusPos).add(this.smoothedOffset);
      this.lookTarget.copy(focusPos).add(this.smoothedLookOffset);
      this.camera.lookAt(this.lookTarget);
    } else {
      const away = this.camera.position.clone().sub(focusPos);
      if (away.length() < 1e-3) {
        // 相机几乎与焦点重合：沿原视线反向推到最小距离，避免退化视线
        const dir = this.camera.getWorldDirection(new THREE.Vector3());
        if (dir.lengthSq() > 1e-12) away.copy(dir).multiplyScalar(-1);
        else away.set(0, 1, 0);
        away.setLength(Math.max(f.minDistance, 1e-3));
        this.camera.position.copy(focusPos).add(away);
      }
      this.lookTarget.copy(focusPos);
      this.camera.lookAt(this.lookTarget);
    }
  }

  /** 飞行器是否落在画面安全区（NDC 0.95）内 */
  private focusVisible(focusPos: THREE.Vector3): boolean {
    this.camera.updateMatrixWorld(true);
    const ndc = focusPos.clone().project(this.camera);
    return Math.abs(ndc.x) <= 0.95 && Math.abs(ndc.y) <= 0.95 && ndc.z <= 1 && ndc.z >= -1;
  }
}
