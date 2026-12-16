/** 场景层接口：只负责表现，不参与判定。 */

import type * as THREE from 'three';
import type { SceneFraming } from '../engine/camera.ts';
import type { QualityLevel } from '../engine/quality.ts';
import type { LightRig } from '../engine/lights.ts';
import type { Telemetry } from '../flight/profile.ts';
import type { StageAction } from '../missions/types.ts';
import type { PilotSnapshot } from '../missions/pilot.ts';

export interface SceneState {
  /** 任务时钟（秒，暂停时冻结） */
  clock: number;
  telemetry: Telemetry;
  paused: boolean;
  /** 当前手操阶段实时状态；没有手操阶段时为 null */
  pilot?: PilotSnapshot | null;
}

export interface SceneBuildOptions {
  quality: QualityLevel;
  /** 跨关卡复用的全局灯光 */
  lights: LightRig;
}

export interface LevelScene {
  /** 场景根节点（换关时整棵释放） */
  root: THREE.Object3D;
  /** 相机注视目标（飞行器） */
  focus: THREE.Object3D;
  framing: SceneFraming;
  /** 该关需要的雾（有大气时用），换关时由宿主挂到 scene.fog */
  fog?: THREE.FogExp2 | null;
  update(state: SceneState, dt: number): void;
  /** 阶段通过时触发的一次性动作（点火/分离/捕获/着陆…） */
  action(action: StageAction): void;
  /** 重玩/重新进入本关时清掉一次性动画状态（场景对象被会话内复用） */
  reset(): void;
  setQuality(level: QualityLevel): void;
  dispose(): void;
  /** 场景初始化完成后的静态说明（调试与降级简报用） */
  describe(): string;
}
