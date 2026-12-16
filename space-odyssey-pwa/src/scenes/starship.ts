/**
 * 星舰场景：不锈钢超重型助推器 + 星舰上面级 + 发射塔与「筷子」捕获臂 + 海面平台。
 * 尺度：1 单位 = 10 m（助推器 71 m ≈ 7.1 单位），高度按剖面值 × 0.1。
 */

import * as THREE from 'three';
import type { LevelScene, SceneBuildOptions, SceneState } from './types.ts';
import type { StageAction } from '../missions/types.ts';
import type { QualityLevel } from '../engine/quality.ts';
import { makeFraming } from '../engine/camera.ts';
import { setSunShadowBounds } from '../engine/lights.ts';
import {
  createEarth,
  createMetalTexture,
  createNoiseTexture,
  createPlume,
  createStarfield,
  disposeObject3D
} from './common.ts';

const SCALE = 0.1;
const BOOSTER_HEIGHT = 7.1;
const BOOSTER_RADIUS = 0.45;
/** 捕获高度（米）：剖面在 T+06:54 降到 80 m，筷子臂在此高度合拢 */
const CAPTURE_ALTITUDE = 100;
/** 星空数量：几何按高画质建，低画质用 drawRange 裁剪 */
const STAR_HIGH = 3000;
const STAR_LOW = 800;

function buildBooster(quality: QualityLevel, metal: THREE.Texture | null): {
  group: THREE.Group;
  plume: THREE.Group;
  enginesHigh: THREE.Group;
  enginesLow: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'super-heavy';

  const hullMaterial = new THREE.MeshStandardMaterial({
    map: metal ?? undefined,
    color: metal ? 0xeef3f8 : 0xc9d2db,
    metalness: 0.62,
    roughness: 0.42
  });
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(BOOSTER_RADIUS, BOOSTER_RADIUS, BOOSTER_HEIGHT, 28, 1, false),
    hullMaterial
  );
  body.position.y = BOOSTER_HEIGHT / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 助推器顶部热分离环（略宽、颜色更暗）
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(BOOSTER_RADIUS * 1.04, BOOSTER_RADIUS * 1.04, 0.22, 28),
    new THREE.MeshStandardMaterial({ color: 0x2f3a45, metalness: 0.7, roughness: 0.5 })
  );
  ring.position.y = BOOSTER_HEIGHT - 0.11;
  group.add(ring);

  // 栅格舵（4 片）
  const finMaterial = new THREE.MeshStandardMaterial({
    color: 0x8c98a4,
    metalness: 0.8,
    roughness: 0.4,
    side: THREE.DoubleSide
  });
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.5), finMaterial);
    fin.position.set(
      Math.cos(angle) * (BOOSTER_RADIUS + 0.06),
      BOOSTER_HEIGHT - 0.85,
      Math.sin(angle) * (BOOSTER_RADIUS + 0.06)
    );
    fin.rotation.y = -angle;
    group.add(fin);
  }

  // 33 台猛禽：高画质逐台，低画质用一圈发光面
  const enginesHigh = new THREE.Group();
  const bellMaterial = new THREE.MeshStandardMaterial({
    color: 0x2b3238,
    metalness: 0.9,
    roughness: 0.35
  });
  const rings: Array<{ count: number; radius: number }> = [
    { count: 3, radius: 0.12 },
    { count: 10, radius: 0.26 },
    { count: 20, radius: 0.39 }
  ];
  for (const ringDef of rings) {
    for (let i = 0; i < ringDef.count; i += 1) {
      const angle = (i / ringDef.count) * Math.PI * 2;
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 8), bellMaterial);
      bell.position.set(
        Math.cos(angle) * ringDef.radius,
        0.02,
        Math.sin(angle) * ringDef.radius
      );
      bell.rotation.x = Math.PI;
      enginesHigh.add(bell);
    }
  }
  enginesHigh.visible = quality === 'high';
  group.add(enginesHigh);

  const enginesLow = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(BOOSTER_RADIUS * 0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.55 })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.01;
  enginesLow.add(disc);
  enginesLow.visible = quality !== 'high';
  group.add(enginesLow);

  const plume = createPlume(BOOSTER_RADIUS * 0.92, 4.6, '#ffd3a0');
  plume.position.y = 0.02;
  group.add(plume);

  return { group, plume, enginesHigh, enginesLow };
}

function buildShip(metal: THREE.Texture | null): { group: THREE.Group; plume: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'starship-upper';

  const hullMaterial = new THREE.MeshStandardMaterial({
    map: metal ?? undefined,
    color: metal ? 0xf2f7fb : 0xd4dce4,
    metalness: 0.62,
    roughness: 0.38
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 26), hullMaterial);
  body.position.y = 1.6;
  group.add(body);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 26), hullMaterial);
  nose.position.y = 3.95;
  group.add(nose);

  // 前襟翼
  const flapMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b4650,
    metalness: 0.5,
    roughness: 0.6,
    side: THREE.DoubleSide
  });
  for (const sign of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.06), flapMaterial);
    flap.position.set(sign * 0.85, 3.0, 0);
    flap.rotation.z = sign * 0.25;
    group.add(flap);
  }

  const plume = createPlume(0.42, 3.4, '#cfe8ff');
  plume.position.y = 0.02;
  group.add(plume);

  return { group, plume };
}

function buildTower(): {
  group: THREE.Group;
  arms: THREE.Group[];
} {
  const group = new THREE.Group();
  group.name = 'launch-tower';
  group.position.set(4.4, 0, 0);

  const steel = new THREE.MeshStandardMaterial({
    color: 0x4d5561,
    metalness: 0.75,
    roughness: 0.45
  });

  const height = 14.6;
  const half = 1.5;
  // 四根主弦杆
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.3, height, 0.3), steel);
      column.position.set(sx * half, height / 2, sz * half);
      column.castShadow = true;
      group.add(column);
    }
  }
  // 横梁
  for (let y = 1.2; y < height; y += 2.1) {
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.16, 0.16), steel);
      beam.position.set(0, y, sz * half);
      group.add(beam);
    }
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, half * 2), steel);
      beam.position.set(sx * half, y, 0);
      group.add(beam);
    }
  }
  // 斜撑（线框桁架）
  const points: number[] = [];
  for (let y = 0; y < height - 2.1; y += 2.1) {
    for (const sz of [-1, 1]) {
      points.push(-half, y, sz * half, half, y + 2.1, sz * half);
      points.push(half, y, sz * half, -half, y + 2.1, sz * half);
    }
  }
  const braceGeometry = new THREE.BufferGeometry();
  braceGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const braces = new THREE.LineSegments(
    braceGeometry,
    new THREE.LineBasicMaterial({ color: 0x6b7683, transparent: true, opacity: 0.6 })
  );
  group.add(braces);

  // 顶部吊臂
  const crane = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.22), steel);
  crane.position.set(-1.4, height + 0.4, 0);
  group.add(crane);

  // 「筷子」捕获臂：两根绕 Y 轴旋转的横梁
  const arms: THREE.Group[] = [];
  const armMaterial = new THREE.MeshStandardMaterial({
    color: 0x76818f,
    metalness: 0.65,
    roughness: 0.5
  });
  for (const sign of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0.2, 9.6, sign * 0.95);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.5, 1.2), armMaterial);
    arm.position.set(-2.15, 0, 0);
    arm.castShadow = true;
    pivot.add(arm);
    // 捕获臂上的夹持垫
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 1.5), armMaterial);
    pad.position.set(-4.15, 0, 0);
    pivot.add(pad);
    pivot.rotation.y = sign * 0.42;
    group.add(pivot);
    arms.push(pivot);
  }

  return { group, arms };
}

export function createStarshipScene(options: SceneBuildOptions): LevelScene {
  const { quality } = options;
  const root = new THREE.Group();
  root.name = 'scene-starship';
  const metal = createMetalTexture(7);
  const oceanTexture = createNoiseTexture('#1c3752', 0.5, 23, 256);

  // 灯光由渲染上下文全局复用：本关挂载/重挂时都要重设自己的太阳参数与阴影视锥
  const { sun } = options.lights;
  const applyLighting = (): void => {
    sun.intensity = 2.1;
    sun.color.set('#fff8ea');
    sun.position.set(-26, 34, 18);
    sun.target.position.set(0, 4, 0);
    sun.target.updateMatrixWorld();
    setSunShadowBounds(options.lights, 16, 24, -8);
  };
  applyLighting();

  // 星空按高画质上限建一次，低画质用 drawRange 立即裁剪（自动降级能立刻生效）
  const stars = createStarfield(STAR_HIGH, 42000);
  root.add(stars);

  const earth = createEarth(1500, new THREE.Vector3(-5200, -1600, -6400));
  root.add(earth);

  // 海面平台
  const oceanMaterial = new THREE.MeshStandardMaterial({
    map: oceanTexture ?? undefined,
    color: oceanTexture ? 0xc9dced : 0x0a1e33,
    metalness: 0.45,
    roughness: 0.45
  });
  if (oceanTexture) {
    oceanTexture.repeat.set(90, 90);
  }
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), oceanMaterial);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.05;
  ocean.receiveShadow = true;
  root.add(ocean);

  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 30, 3, 32),
    new THREE.MeshStandardMaterial({ color: 0x2a3443, metalness: 0.5, roughness: 0.65 })
  );
  platform.position.y = -1.5;
  platform.receiveShadow = true;
  root.add(platform);

  const mount = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.28, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x5b6572, metalness: 0.8, roughness: 0.4 })
  );
  mount.rotation.x = Math.PI / 2;
  mount.position.y = 0.18;
  root.add(mount);

  const boosterParts = buildBooster(quality, metal);
  const booster = boosterParts.group;
  root.add(booster);

  const shipParts = buildShip(metal);
  const ship = shipParts.group;
  ship.position.y = BOOSTER_HEIGHT + 0.04;
  booster.add(ship);

  const towerParts = buildTower();
  root.add(towerParts.group);

  const captureFlash = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  captureFlash.position.set(0, 9.6, 0);
  root.add(captureFlash);

  let armsClosed = false;
  let armValue = 0;
  let flashTimer = 0;
  let localTime = 0;
  let engineOn = false;
  let pilotOffset = 0;

  const framing = makeFraming({
    follow: new THREE.Vector3(-15, 8, 23),
    chase: new THREE.Vector3(0, 4, -18),
    cinematic: new THREE.Vector3(-18, 8, -18),
    pad: new THREE.Vector3(-26, 14, 34),
    cockpit: new THREE.Vector3(0, 6.4, 0.5),
    cockpitLook: new THREE.Vector3(0, -1.5, 14),
    cinematics: {
      separation: new THREE.Vector3(-14, 8, -13),
      landing: new THREE.Vector3(-11, 2.6, 13),
      // 下降接近塔架：略微拉远，箭体降下来时塔架会进入画面
      capture: new THREE.Vector3(-13, 7, 18)
    },
    // 塔架固定机位：x=4.4 的桁架（高 14.6）与 9.6 高的筷子臂都在画面里，
    // 助推器落到捕获高度时箭体与塔架同时入画。
    tower: {
      position: new THREE.Vector3(-13.5, 10.5, 21),
      look: new THREE.Vector3(2.4, 8.2, 0)
    },
    lookHeight: 3.6,
    minDistance: 5
  });

  return {
    root,
    focus: booster,
    framing,
    update(state: SceneState, dt: number): void {
      localTime += dt;
      const { telemetry, clock } = state;
      const y = telemetry.altitude * SCALE;
      const x = telemetry.downrange * SCALE * 0.06;
      const pilotTarget = state.pilot?.active ? (state.pilot.axes[0]?.offset ?? 0) : 0;
      if (!state.paused) pilotOffset = THREE.MathUtils.damp(pilotOffset, pilotTarget, 8, dt);

      booster.position.set(x, Math.max(0, y), pilotOffset * 2.2);
      booster.rotation.z =
        -THREE.MathUtils.degToRad(telemetry.pitch) + pilotOffset * 0.16;

      // 太阳跟随助推器（只平移、不转向，保持固定的光照方向）
      const followY = Math.max(0, y);
      sun.position.set(x - 26, followY + 34, 18);
      sun.target.position.set(x, followY, 0);
      sun.target.updateMatrixWorld();

      // 上面级：热分离后逐渐离开助推器
      const separation = THREE.MathUtils.clamp((clock - 144) / 26, 0, 1);
      ship.position.y = BOOSTER_HEIGHT + 0.04 + separation * 38;
      ship.position.x = separation * 2.4;
      ship.rotation.z = -separation * 0.18;

      // 发动机/尾焰状态
      const lifting = clock >= 0 && clock < 144;
      const boostback = clock >= 170 && clock < 260;
      const landingBurn = clock >= 378;
      engineOn = lifting || boostback || landingBurn;
      const throttle = engineOn ? THREE.MathUtils.clamp(0.35 + telemetry.fuel / 140, 0.35, 1) : 0;
      boosterParts.plume.visible = engineOn;
      boosterParts.plume.scale.set(0.8 + throttle * 0.5, 0.6 + throttle * 1.1, 0.8 + throttle * 0.5);
      shipParts.plume.visible = clock >= 144 && clock < 260;
      shipParts.plume.scale.set(0.7, 0.5 + Math.max(0, 1 - (clock - 144) / 120) * 1.2, 0.7);

      // 捕获臂：助推器下降到捕获高度（≈80 m）时才合拢，判定提交后仍有一段下降演出
      if (!armsClosed && clock >= 380 && telemetry.altitude <= CAPTURE_ALTITUDE) {
        armsClosed = true;
        flashTimer = 1;
      }
      armValue = THREE.MathUtils.damp(armValue, armsClosed ? 1 : 0, 3.2, dt);
      towerParts.arms.forEach((arm, index) => {
        const sign = index === 0 ? -1 : 1;
        arm.rotation.y = sign * (0.42 - armValue * 0.42);
        arm.position.z = sign * (0.95 - armValue * 0.42);
      });

      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        const material = captureFlash.material as THREE.MeshBasicMaterial;
        material.opacity = flashTimer * 0.9;
      }

      stars.rotation.y = localTime * 0.004;
      earth.rotation.y += dt * 0.006;
    },
    action(action: StageAction): void {
      if (action === 'capture') {
        armsClosed = true;
        flashTimer = 1;
      }
      if (action === 'liftoff') {
        engineOn = true;
      }
    },
    reset(): void {
      armsClosed = false;
      armValue = 0;
      flashTimer = 0;
      engineOn = false;
      pilotOffset = 0;
      if (Array.isArray(captureFlash.material)) return;
      captureFlash.material.opacity = 0;
      // 重挂时恢复本关的太阳方向/强度与阴影视锥（灯光对象由渲染器全局共享）
      applyLighting();
    },
    setQuality(level: QualityLevel): void {
      boosterParts.enginesHigh.visible = level === 'high';
      boosterParts.enginesLow.visible = level !== 'high';
      // 降档立即裁剪已加载星空，而不是只影响下次建关
      stars.geometry.setDrawRange(0, level === 'high' ? STAR_HIGH : STAR_LOW);
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    },
    describe(): string {
      return '星舰 · 超重型助推器 + 星舰上面级 + 发射塔「筷子」捕获臂（程序化建模）';
    }
  };
}
