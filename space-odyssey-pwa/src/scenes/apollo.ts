/**
 * 阿波罗登月场景：登月舱（八棱下降级 + 球形上升级 + 着陆腿）、月面（球面地平线 +
 * 环形山/碎石）、远处指令舱与土星五号末级、着陆点标记。
 * 尺度：1 单位 = 5 m；月面用半径 20,000 单位的球面，近处按球面高度贴合。
 */

import * as THREE from 'three';
import type { LevelScene, SceneBuildOptions, SceneState } from './types.ts';
import type { StageAction } from '../missions/types.ts';
import type { QualityLevel } from '../engine/quality.ts';
import { makeFraming } from '../engine/camera.ts';
import { setSunShadowBounds } from '../engine/lights.ts';
import {
  createEarth,
  createGlowTexture,
  createMoonTexture,
  createPlume,
  createStarfield,
  disposeObject3D,
  mulberry32
} from './common.ts';

const SCALE = 0.2;
const MOON_RADIUS = 20000;
const LANDING_SITE_X = 2212;
/** 星空与扬尘数量：几何按高画质建，低画质用 drawRange 立即裁剪 */
const STAR_HIGH = 3000;
const STAR_LOW = 800;
const DUST_HIGH = 600;
const DUST_LOW = 150;

function surfaceY(x: number, z: number): number {
  const r2 = x * x + z * z;
  return -MOON_RADIUS + Math.sqrt(Math.max(0, MOON_RADIUS * MOON_RADIUS - r2));
}

function buildLander(): { group: THREE.Group; plume: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'lunar-module';

  const goldFoil = new THREE.MeshStandardMaterial({
    color: 0xc9a227,
    metalness: 0.85,
    roughness: 0.45
  });
  const silver = new THREE.MeshStandardMaterial({
    color: 0xb9c0c8,
    metalness: 0.8,
    roughness: 0.35
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.4, roughness: 0.7 });

  // 下降级：八棱柱
  const descent = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.52, 8), goldFoil);
  descent.position.y = 0.62;
  descent.castShadow = true;
  group.add(descent);

  // 下降发动机喷管
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.3, 12, 1, true), dark);
  bell.position.y = 0.28;
  bell.material.side = THREE.DoubleSide;
  group.add(bell);

  // 着陆腿 + 脚垫
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 6), silver);
    leg.position.set(Math.cos(angle) * 0.52, 0.4, Math.sin(angle) * 0.52);
    leg.rotation.z = Math.cos(angle) * 0.42;
    leg.rotation.x = -Math.sin(angle) * 0.42;
    group.add(leg);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), silver);
    pad.position.set(Math.cos(angle) * 0.74, 0.02, Math.sin(angle) * 0.74);
    group.add(pad);
  }

  // 上升级：球形舱体 + 前脸
  const ascent = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), silver);
  ascent.position.y = 1.12;
  ascent.scale.set(1, 0.86, 1.05);
  ascent.castShadow = true;
  group.add(ascent);

  const facePlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.1), dark);
  facePlate.position.set(0, 1.16, 0.46);
  group.add(facePlate);

  // 舷窗（两个三角窗用薄盒近似）
  for (const sign of [-1, 1]) {
    const window = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.09, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x0b1220,
        metalness: 0.2,
        roughness: 0.1,
        emissive: new THREE.Color(0x11304a)
      })
    );
    window.position.set(sign * 0.13, 1.22, 0.5);
    window.rotation.z = sign * 0.18;
    group.add(window);
  }

  // 天线
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), silver);
  mast.position.set(0.2, 1.5, 0);
  group.add(mast);
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 12, 1, true), silver);
  dish.position.set(0.2, 1.72, 0);
  dish.rotation.x = Math.PI;
  group.add(dish);

  const plume = createPlume(0.22, 1.4, '#cfe3ff');
  plume.position.y = 0.1;
  group.add(plume);

  return { group, plume };
}

export function createApolloScene(options: SceneBuildOptions): LevelScene {
  const { quality } = options;
  const root = new THREE.Group();
  root.name = 'scene-apollo';

  const stars = createStarfield(STAR_HIGH, 60000, 1969);
  root.add(stars);

  const earth = createEarth(320, new THREE.Vector3(-9000, 3200, -14000));
  root.add(earth);

  // 月面球体
  const moonTexture = createMoonTexture();
  const surfaceMaterial = new THREE.MeshStandardMaterial({
    map: moonTexture ?? undefined,
    color: moonTexture ? 0xbab8b2 : 0x9ca3af,
    roughness: 1,
    metalness: 0
  });
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(MOON_RADIUS, 96, 48),
    surfaceMaterial
  );
  moon.position.y = -MOON_RADIUS;
  moon.receiveShadow = true;
  root.add(moon);

  const rand = mulberry32(11);
  // 环形山（近处与中景）
  const craterMaterial = new THREE.MeshStandardMaterial({
    color: 0x6f6d68,
    roughness: 1,
    metalness: 0
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6d3cc,
    roughness: 1,
    metalness: 0
  });
  const craters = new THREE.Group();
  for (let i = 0; i < 16; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 90 + rand() * 1400;
    const x = LANDING_SITE_X + Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = surfaceY(x, z);
    const radius = 12 + rand() * 46;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), craterMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, y + 0.15, z);
    craters.add(floor);
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.92, radius, 20), rimMaterial);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(x, y + 0.22, z);
    craters.add(rim);
  }
  root.add(craters);

  // 碎石
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x8d8b86,
    roughness: 1,
    flatShading: true
  });
  const rocks = new THREE.Group();
  const rockCount = quality === 'high' ? 90 : 30;
  for (let i = 0; i < rockCount; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 12 + rand() * 260;
    const x = LANDING_SITE_X + Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const size = 0.4 + rand() * 2.6;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), rockMaterial);
    rock.position.set(x, surfaceY(x, z) + size * 0.45, z);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.castShadow = true;
    rocks.add(rock);
  }
  root.add(rocks);

  // 着陆点标记：十字与四条边
  const marker = new THREE.Group();
  const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  for (const rotation of [0, Math.PI / 2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 0.35), markerMaterial);
    bar.rotation.y = rotation;
    marker.add(bar);
  }
  marker.position.set(LANDING_SITE_X, surfaceY(LANDING_SITE_X, 0) + 0.3, 0);
  root.add(marker);

  // 远处指令/服务舱（哥伦比亚）
  const csm = new THREE.Group();
  const csmBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xd6dbe2, metalness: 0.7, roughness: 0.4 })
  );
  csmBody.rotation.z = Math.PI / 2;
  csm.add(csmBody);
  const csmCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.8, 1.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.5 })
  );
  csmCone.rotation.z = -Math.PI / 2;
  csmCone.position.x = 1.8;
  csm.add(csmCone);
  csm.position.set(2600, 640, -3400);
  csm.scale.setScalar(3);
  root.add(csm);

  // 土星五号 S-IVB 末级（远景，任务后抛弃）
  const ivb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 5.4, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8ced6, metalness: 0.7, roughness: 0.45 })
  );
  ivb.position.set(-4200, 1200, -5600);
  ivb.rotation.z = 1.1;
  root.add(ivb);

  // 灯光由渲染上下文全局复用：这里只接管太阳方向（跟随下降的登月舱）
  const { sun } = options.lights;
  const applyLighting = (): void => {
    sun.intensity = 1.9;
    sun.color.set('#fffdf5');
    sun.target.position.set(LANDING_SITE_X, 0, 0);
    // 月面场地尺度大，阴影范围回到全局默认值
    setSunShadowBounds(options.lights, 260, 320, -60);
  };
  applyLighting();

  const landerParts = buildLander();
  const lander = landerParts.group;
  root.add(lander);

  // 着陆扬尘（按高画质上限建，低画质用 drawRange 裁剪）
  const dustGeometry = new THREE.BufferGeometry();
  const dustCount = DUST_HIGH;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = rand() * 4;
    dustPositions[i * 3] = Math.cos(angle) * radius;
    dustPositions[i * 3 + 1] = rand() * 1.2;
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustTexture = createGlowTexture('#d8d4c8', 0.75);
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xd8d4c8,
      size: 0.3,
      map: dustTexture ?? undefined,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  );
  root.add(dust);

  let dustTimer = 0;
  let localTime = 0;
  let pilotOffset = 0;

  const framing = makeFraming({
    follow: new THREE.Vector3(4.6, 2.4, 6.4),
    chase: new THREE.Vector3(0, 1.7, -5.2),
    cinematic: new THREE.Vector3(3.4, 1.7, 4.8),
    pad: new THREE.Vector3(6.5, 2.4, 8.5),
    cockpit: new THREE.Vector3(0.26, 0.96, 0.24),
    cockpitLook: new THREE.Vector3(0.25, -0.7, 3.6),
    cinematics: {
      alarm: new THREE.Vector3(3.2, 1.5, 4.4),
      touchdown: new THREE.Vector3(3.2, 1.1, 3.8)
    },
    lookHeight: 0.75,
    minDistance: 2.2
  });

  return {
    root,
    focus: lander,
    framing,
    update(state: SceneState, dt: number): void {
      localTime += dt;
      const { telemetry, clock } = state;
      const x = telemetry.downrange * SCALE;
      const ground = surfaceY(x, 0);
      const y = ground + telemetry.altitude * SCALE;
      const pilotTarget = state.pilot?.active ? (state.pilot.axes[0]?.offset ?? 0) : 0;
      if (!state.paused) pilotOffset = THREE.MathUtils.damp(pilotOffset, pilotTarget, 8, dt);

      lander.position.set(x, y, pilotOffset * 3.2);
      lander.rotation.z = -THREE.MathUtils.degToRad(telemetry.pitch);
      lander.rotation.x = pilotOffset * 0.12;

      // 下降发动机只在动力下降段工作
      const powered = clock >= 0 && clock < 752;
      landerParts.plume.visible = powered;
      if (powered) {
        const throttle = THREE.MathUtils.clamp(telemetry.fuel / 100 + 0.35, 0.4, 1.1);
        landerParts.plume.scale.set(0.8 + throttle * 0.3, 0.6 + throttle * 0.9, 0.8 + throttle * 0.3);
      }

      // 太阳跟随（保证着陆点始终有正确的方向光与阴影）
      sun.position.set(x - 320, y + 420, 260);
      sun.target.position.set(x, y - 40, 0);
      sun.target.updateMatrixWorld();

      if (dustTimer > 0) {
        dustTimer = Math.max(0, dustTimer - dt * 0.55);
        const material = dust.material as THREE.PointsMaterial;
        material.opacity = Math.min(0.75, dustTimer);
        dust.scale.setScalar(1 + (1 - dustTimer) * 2.4);
        dust.position.set(x, ground + 0.1, 0);
      } else {
        (dust.material as THREE.PointsMaterial).opacity = 0;
      }

      stars.rotation.y = localTime * 0.003;
    },
    action(action: StageAction): void {
      if (action === 'touchdown' || action === 'engine-stop') {
        dustTimer = 1;
        dust.position.set(lander.position.x, lander.position.y - 0.2, 0);
        dust.scale.setScalar(1);
      }
    },
    reset(): void {
      dustTimer = 0;
      pilotOffset = 0;
      (dust.material as THREE.PointsMaterial).opacity = 0;
      landerParts.plume.visible = false;
      // 重挂时恢复本关太阳方向与阴影视锥
      applyLighting();
    },
    setQuality(level: QualityLevel): void {
      // 低画质只保留近处碎石，减少 draw call
      rocks.visible = level === 'high';
      // 星空与扬尘立即裁剪（不等下次建关）
      stars.geometry.setDrawRange(0, level === 'high' ? STAR_HIGH : STAR_LOW);
      dust.geometry.setDrawRange(0, level === 'high' ? DUST_HIGH : DUST_LOW);
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    },
    describe(): string {
      return '阿波罗登月 · 登月舱 + 月面地形与着陆点（程序化建模）';
    }
  };
}
