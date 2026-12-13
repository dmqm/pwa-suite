/**
 * 相机机位：跟随 / 追尾 / 塔架固定 / 舱内 / 电影预设。
 *
 * 所有机位都由「当前飞行器目标点」驱动，位置与注视点分别做阻尼插值，
 * 因此结构上不会丢失目标（不会只剩天空或地面）。
 */

import * as THREE from 'three';
import type { CameraShot } from '../missions/types.ts';

/** 电影机位的最长保持时间（秒）：超过后自动回到跟随视角（一次性运镜） */
const CINEMATIC_HOLD = 7;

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
  /** 当前机位已持续的时间（秒）：电影机位是一次性运镜，超时自动回跟随 */
  private shotAge = 0;
  private readonly lookTarget = new THREE.Vector3();
  private readonly desiredPosition = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  /** 跟随类机位相对飞行器的偏移（阻尼后），保证高速段不落后 */
  private readonly smoothedOffset = new THREE.Vector3();
  private initialized = false;
  private offsetValid = false;

  constructor(camera: THREE.PerspectiveCamera, framing: SceneFraming) {
    this.camera = camera;
    this.framing = framing;
  }

  setFraming(framing: SceneFraming): void {
    this.framing = framing;
    this.initialized = false;
    this.offsetValid = false;
  }

  setShot(shot: CameraShot, name?: string): void {
    if (shot !== this.shot || name !== this.shotName) this.shotAge = 0;
    this.shot = shot;
    this.shotName = name;
  }

  get currentShot(): { shot: CameraShot; name?: string } {
    return { shot: this.shot, name: this.shotName };
  }

  /** 换关/重开时立即对齐，避免长时间飞掠 */
  reset(): void {
    this.initialized = false;
    this.offsetValid = false;
  }

  update(focus: THREE.Object3D, dt: number): void {
    const f = this.framing;
    const focusPos = focus.getWorldPosition(new THREE.Vector3());
    const lookHeightOffset = new THREE.Vector3(0, f.lookHeight, 0);

    // 电影机位是一次性运镜：超时（CINEMATIC_HOLD 秒）自动回跟随，避免阶段结束后仍停在特写
    this.shotAge += Math.max(dt, 0);
    if (this.shot === 'cinematic' && this.shotAge > CINEMATIC_HOLD) {
      this.shot = 'follow';
      this.shotName = undefined;
      this.shotAge = 0;
    }

    // 跟随类机位插值「相对飞行器的偏移量」而不是绝对位置：
    // 高速段（星舰上升到 66 km 时每秒移动上百单位）绝对位置插值会把镜头甩在箭体后面，
    // 导致飞行器漂到画面边缘。偏移量收敛后相机与飞行器刚性同步，目标永远在画面中心。
    let offset: THREE.Vector3 | null = null;
    switch (this.shot) {
      case 'follow':
        offset = f.follow;
        break;
      case 'chase':
        offset = f.chase;
        break;
      case 'cinematic':
        offset = (this.shotName ? f.cinematics[this.shotName] : undefined) ?? f.cinematic;
        break;
      case 'cockpit':
        this.desiredPosition.copy(focusPos).add(f.cockpit);
        this.desiredLook.copy(focusPos).add(f.cockpitLook);
        this.camera.position.copy(this.desiredPosition);
        this.lookTarget.copy(this.desiredLook);
        this.camera.lookAt(this.lookTarget);
        return;
      case 'pad':
        this.desiredPosition.copy(f.pad);
        this.desiredLook.copy(focusPos).add(lookHeightOffset);
        break;
      case 'tower':
        // 世界坐标固定机位：机位不动，注视点取「飞行器 ↔ 塔架中心」的中点，
        // 这样箭体下降到捕获高度时，塔架桁架与筷子臂会同时入画。
        this.desiredPosition.copy(f.tower ? f.tower.position : f.pad);
        this.desiredLook.copy(f.tower ? focusPos.clone().lerp(f.tower.look, 0.5) : focusPos.add(lookHeightOffset));
        break;
    }

    if (offset) {
      if (!this.initialized) {
        this.smoothedOffset.copy(offset);
        this.initialized = true;
        this.offsetValid = true;
      } else {
        // 从世界机位切回跟随机位时，先从「当前视点相对飞行器的偏移」起步，
        // 再阻尼到目标偏移：换机位平滑不跳切；跟随时偏移恒定，不落后于高速箭体。
        if (!this.offsetValid) {
          this.smoothedOffset.copy(this.camera.position).sub(focusPos);
          this.offsetValid = true;
        }
        const alpha = 1 - Math.exp(-5 * Math.max(dt, 0));
        this.smoothedOffset.lerp(offset, alpha);
      }
      this.desiredPosition.copy(focusPos).add(this.smoothedOffset);
      this.desiredLook.copy(focusPos).add(lookHeightOffset);
      this.camera.position.copy(this.desiredPosition);
      this.lookTarget.copy(this.desiredLook);
    } else if (!this.initialized) {
      this.camera.position.copy(this.desiredPosition);
      this.lookTarget.copy(this.desiredLook);
      this.initialized = true;
    } else {
      // 世界机位（塔架/发射台）：绝对位置阻尼
      const distance = this.camera.position.distanceTo(this.desiredPosition);
      const posRate = THREE.MathUtils.clamp(2.6 + distance / 260, 2.6, 14);
      const lookRate = 4.5;
      const posAlpha = 1 - Math.exp(-posRate * Math.max(dt, 0));
      const lookAlpha = 1 - Math.exp(-lookRate * Math.max(dt, 0));
      this.camera.position.lerp(this.desiredPosition, posAlpha);
      this.lookTarget.lerp(this.desiredLook, lookAlpha);
    }

    // 最小距离钳制，避免镜头钻进飞行器
    const toFocus = this.camera.position.clone().sub(focusPos);
    const length = toFocus.length();
    if (length > 0 && length < f.minDistance) {
      toFocus.setLength(f.minDistance);
      this.camera.position.copy(focusPos).add(toFocus);
    }

    this.camera.lookAt(this.lookTarget);

    // 目标保持：机位切换/固定机位可能把飞行器投出画面，越界就收拢注视点，
    // 仍越界则把相机拉回「飞行器 + 目标偏移」的理想位置（规格：目标不得移出画面）。
    if (!this.focusVisible(focusPos)) {
      this.lookTarget.copy(focusPos).add(lookHeightOffset);
      this.camera.lookAt(this.lookTarget);
      if (!this.focusVisible(focusPos)) {
        const fallback = offset ?? f.cinematic;
        this.camera.position.copy(focusPos).add(fallback);
        this.smoothedOffset.copy(fallback);
        this.lookTarget.copy(focusPos).add(lookHeightOffset);
        this.camera.lookAt(this.lookTarget);
      }
    }
  }

  /** 飞行器是否落在画面安全区（NDC 0.95）内 */
  private focusVisible(focusPos: THREE.Vector3): boolean {
    this.camera.updateMatrixWorld(true);
    const ndc = focusPos.clone().project(this.camera);
    return Math.abs(ndc.x) <= 0.95 && Math.abs(ndc.y) <= 0.95 && ndc.z <= 1 && ndc.z >= -1;
  }
}
