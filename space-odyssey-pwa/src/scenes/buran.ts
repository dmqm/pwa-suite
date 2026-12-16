/**
 * 暴风雪号场景：能源号芯级 + 4 台助推器 + 暴风雪号轨道器 + 跑道与侧风旗标。
 * 尺度：1 单位 = 10 m；轨道器 36 m ≈ 3.6 单位。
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
const RUNWAY_X = 20;
const RUNWAY_LENGTH = 800;
/** 星空数量：几何按高画质建，低画质用 drawRange 立即裁剪 */
const STAR_HIGH = 3000;
const STAR_LOW = 800;
/** 接地扬尘粒子数 */
const DUST_COUNT = 120;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildOrbiter(metal: THREE.Texture | null): {
  group: THREE.Group;
  plume: THREE.Group;
  gear: THREE.Group;
  chute: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'buran-orbiter';

  const white = new THREE.MeshStandardMaterial({
    map: metal ?? undefined,
    color: metal ? 0xf4f7fb : 0xe6ebf1,
    metalness: 0.35,
    roughness: 0.5
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x1a1f26,
    metalness: 0.25,
    roughness: 0.85
  });
  const tile = new THREE.MeshStandardMaterial({
    color: 0x2c333c,
    metalness: 0.2,
    roughness: 0.9
  });

  // 机身（沿 +y 为机头方向，发射时竖直）
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 2.9, 20), white);
  fuselage.position.y = 1.9;
  fuselage.castShadow = true;
  group.add(fuselage);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.34, 0.85, 20), tile);
  nose.position.y = 3.72;
  group.add(nose);

  // 三角翼（左右各一片，用三角形 BufferGeometry）
  const wingGeometry = new THREE.BufferGeometry();
  wingGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        0, 0, 0.85,
        2.1, 0, -0.9,
        0, 0, -1.05,
        0, 0.08, 0.85,
        2.1, 0.08, -0.9,
        0, 0.08, -1.05
      ],
      3
    )
  );
  wingGeometry.computeVertexNormals();
  for (const sign of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeometry.clone(), tile);
    wing.material.side = THREE.DoubleSide;
    wing.scale.x = sign;
    wing.position.set(sign * 0.2, 1.55, 0);
    group.add(wing);
  }

  // 垂尾
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 0.62), tile);
  tail.position.set(0, 2.55, -0.75);
  tail.rotation.x = -0.22;
  group.add(tail);

  // 驾驶舱窗
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.12), black);
  cockpit.position.set(0, 3.28, 0.3);
  group.add(cockpit);

  // 起落架（着陆时才放下）
  const gear = new THREE.Group();
  gear.visible = false;
  for (const [x, z] of [
    [0, 0.5],
    [-0.5, -0.7],
    [0.5, -0.7]
  ]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), black);
    strut.position.set(x, 0.1, z);
    gear.add(strut);
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f1216, roughness: 0.9 })
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, -0.08, z);
    gear.add(wheel);
  }
  group.add(gear);

  // 减速伞：拉平后展开（两个白色伞衣，向后拖曳）
  const chute = new THREE.Group();
  chute.visible = false;
  const canopyMaterial = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    side: THREE.DoubleSide,
    roughness: 0.95,
    metalness: 0
  });
  for (const sign of [-1, 1]) {
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.1, 12, 1, true), canopyMaterial);
    canopy.rotation.x = Math.PI / 2;
    canopy.position.set(sign * 0.3, 0.35, -2.6);
    chute.add(canopy);
    const line = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1 })
    );
    line.rotation.x = Math.PI / 2;
    line.position.set(sign * 0.3, 0.35, -1.7);
    chute.add(line);
  }
  group.add(chute);

  const plume = createPlume(0.32, 2.6, '#ffd0a2');
  plume.position.y = 0.35;
  group.add(plume);

  return { group, plume, gear, chute };
}

function buildEnergia(metal: THREE.Texture | null): {
  core: THREE.Group;
  boosters: THREE.Group[];
} {
  const core = new THREE.Group();
  core.name = 'energia-core';
  const coreMaterial = new THREE.MeshStandardMaterial({
    map: metal ?? undefined,
    color: metal ? 0xdfe5ec : 0xc6cdd5,
    metalness: 0.6,
    roughness: 0.45
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 4.4, 20), coreMaterial);
  body.position.y = 2.2;
  body.castShadow = true;
  core.add(body);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 20), coreMaterial);
  nose.position.y = 5.1;
  core.add(nose);

  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.52, 0.5, 20),
    new THREE.MeshStandardMaterial({ color: 0x39424c, metalness: 0.6, roughness: 0.6 })
  );
  skirt.position.y = 0.25;
  core.add(skirt);

  const corePlume = createPlume(0.45, 3.4, '#ffd8ab');
  core.add(corePlume);

  const boosters: THREE.Group[] = [];
  const boosterMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.55,
    roughness: 0.5
  });
  const positions: Array<[number, number]> = [
    [0, 0.95],
    [0, -0.95],
    [0.95, 0],
    [-0.95, 0]
  ];
  for (const [x, z] of positions) {
    const booster = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 3.2, 14), boosterMaterial);
    tube.position.y = 1.7;
    booster.add(tube);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 14), boosterMaterial);
    cone.position.y = 3.65;
    booster.add(cone);
    const nozzle = createPlume(0.18, 1.8, '#ffd8ab');
    booster.add(nozzle);
    booster.position.set(x, 0, z);
    core.add(booster);
    boosters.push(booster);
  }

  return { core, boosters };
}

export function createBuranScene(options: SceneBuildOptions): LevelScene {
  const { quality } = options;
  const root = new THREE.Group();
  root.name = 'scene-buran';

  const metal = createMetalTexture(31);
  const grassTexture = createNoiseTexture('#2c3d31', 0.09, 47, 256);

  const stars = createStarfield(STAR_HIGH, 90000, 1988);
  (stars.material as THREE.PointsMaterial).fog = false;
  stars.geometry.setDrawRange(0, quality === 'high' ? STAR_HIGH : STAR_LOW);
  root.add(stars);

  const earth = createEarth(6000, new THREE.Vector3(-40000, 9000, -60000));
  (earth.material as THREE.MeshStandardMaterial).fog = false;
  root.add(earth);

  if (grassTexture) grassTexture.repeat.set(10, 10);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60000, 60000),
    new THREE.MeshStandardMaterial({
      map: grassTexture ?? undefined,
      color: grassTexture ? 0xffffff : 0x28382c,
      metalness: 0.05,
      roughness: 0.95
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // 跑道
  const runway = new THREE.Mesh(
    new THREE.BoxGeometry(RUNWAY_LENGTH, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b434d, roughness: 0.8 })
  );
  runway.position.set(RUNWAY_X, 0.06, 0);
  runway.receiveShadow = true;
  root.add(runway);

  // 中线虚线
  const dashGeometry = new THREE.BoxGeometry(6, 0.02, 0.35);
  const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (let i = -RUNWAY_LENGTH / 2 + 8; i < RUNWAY_LENGTH / 2; i += 22) {
    const dash = new THREE.Mesh(dashGeometry, dashMaterial);
    dash.position.set(RUNWAY_X + i, 0.14, 0);
    root.add(dash);
  }

  // 跑道边灯：让进场与着陆在夜间也能看清跑道
  const lightGeometry = new THREE.BoxGeometry(1.6, 0.12, 0.4);
  const lightMaterial = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const thresholdMaterial = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = -RUNWAY_LENGTH / 2; i <= RUNWAY_LENGTH / 2; i += 40) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(lightGeometry, lightMaterial);
      lamp.position.set(RUNWAY_X + i, 0.2, side * 5.4);
      root.add(lamp);
    }
  }
  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 9.4), thresholdMaterial);
    bar.position.set(RUNWAY_X - RUNWAY_LENGTH / 2 - 1.5, 0.2, side * 0);
    root.add(bar);
  }

  // 侧风旗标
  const flags: THREE.Group[] = [];
  for (let i = 0; i < 4; i += 1) {
    const flag = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xb8c0c9, metalness: 0.7, roughness: 0.4 })
    );
    pole.position.y = 4;
    flag.add(pole);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 1.6),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xf97316 : 0xf8fafc,
        side: THREE.DoubleSide,
        roughness: 0.9,
        metalness: 0
      })
    );
    cloth.position.set(2.5, 7.2, 0);
    flag.add(cloth);
    flag.position.set(RUNWAY_X + (i - 1.5) * 180, 0, (i % 2 === 0 ? -1 : 1) * 22);
    flag.rotation.y = 0.3;
    root.add(flag);
    flags.push(flag);
  }

  const stack = buildEnergia(metal);
  const core = stack.core;
  root.add(core);

  const orbiterParts = buildOrbiter(metal);
  const orbiter = orbiterParts.group;
  root.add(orbiter);

  // 灯光全局复用：太阳跟随飞行器，保证进场/着陆时阴影方向正确
  const { sun } = options.lights;
  const applyLighting = (): void => {
    sun.intensity = 2.1;
    sun.color.set('#fff8ea');
    // 本关尺度大（跑道 800 单位），阴影范围回到全局默认值
    setSunShadowBounds(options.lights, 260, 320, -60);
  };
  applyLighting();

  const fog = new THREE.FogExp2(0x0c1a28, 0.00025);

  // 接地扬尘（跑道上方的一小团 Points，触地时闪一下）
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 2.4;
    dustPositions[i * 3] = Math.cos(angle) * radius;
    dustPositions[i * 3 + 1] = Math.random() * 0.6;
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.25, transparent: true, opacity: 0, depthWrite: false })
  );
  root.add(dust);

  let chuteGrow = 0;
  let touchdownFlash = 0;
  let pilotOffset = 0;

  let localTime = 0;

  const framing = makeFraming({
    follow: new THREE.Vector3(11, 4.5, 16),
    chase: new THREE.Vector3(0, 3, -13),
    cinematic: new THREE.Vector3(12, 5, -10),
    pad: new THREE.Vector3(24, 18, 36),
    cockpit: new THREE.Vector3(0.2, 3.3, 0.4),
    cockpitLook: new THREE.Vector3(0, 0.4, 12),
    cinematics: {
      separation: new THREE.Vector3(11, 6, -12),
      core: new THREE.Vector3(16, 8, -9),
      reentry: new THREE.Vector3(9, 4, 13),
      approach: new THREE.Vector3(8, 3, 11),
      landing: new THREE.Vector3(9, 3, 11)
    },
    lookHeight: 1.6,
    minDistance: 4
  });

  return {
    root,
    focus: orbiter,
    framing,
    fog,
    update(state: SceneState, dt: number): void {
      localTime += dt;
      const { telemetry, clock } = state;
      const x = telemetry.downrange * SCALE;
      const y = telemetry.altitude * SCALE + 0.25;
      const pilotTarget = state.pilot?.active ? (state.pilot.axes[0]?.offset ?? 0) : 0;
      if (!state.paused) pilotOffset = THREE.MathUtils.damp(pilotOffset, pilotTarget, 8, dt);

      orbiter.position.set(x, y, pilotOffset * 2.4);
      orbiter.rotation.x = pilotOffset * 0.18;

      // 从竖直发射姿态平滑过渡到水平进场姿态（720~880 s）
      const blend = smoothstep(720, 880, clock);
      orbiter.rotation.z =
        (Math.PI / 2) * blend - THREE.MathUtils.degToRad(telemetry.pitch) * (1 - blend) * 0.7;

      // 能源号芯级：入轨前跟随，芯级分离后坠落
      const coreDrift = clock >= 510 ? (clock - 510) * 0.9 : 0;
      core.position.set(x + 0.9, y - 0.6 - coreDrift, 0);
      core.rotation.z = orbiter.rotation.z * 0.9;
      core.visible = clock < 560;

      // 四台助推器：分离后向外飞散
      const sep = clock >= 140 ? THREE.MathUtils.clamp((clock - 140) / 40, 0, 1) : 0;
      stack.boosters.forEach((booster, index) => {
        const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
        booster.position.set(
          Math.cos(angle) * (0.95 + sep * 16),
          sep * 3 + (1 - sep) * 0,
          Math.sin(angle) * (0.95 + sep * 16)
        );
        booster.visible = sep < 0.98;
      });

      // 尾焰：起飞与芯级工作阶段
      const powered = clock >= 0 && clock < 540;
      orbiterParts.plume.visible = powered;
      if (powered) {
        const throttle = THREE.MathUtils.clamp(telemetry.fuel / 100 + 0.4, 0.4, 1.1);
        orbiterParts.plume.scale.set(0.8, 0.6 + throttle * 1.1, 0.8);
      }

      // 侧风旗摆动
      flags.forEach((flag, index) => {
        flag.rotation.y = 0.3 + Math.sin(localTime * 2.1 + index) * 0.22;
      });

      // 轨道段：地球自转 + 轨道器缓慢滚转，配合剖面里推进的 downrange 表现绕地两圈
      if (clock > 520 && clock < 700) {
        earth.rotation.y += dt * 0.4;
        orbiter.rotation.y = Math.sin(((clock - 520) / 180) * Math.PI * 2) * 0.18;
      } else {
        orbiter.rotation.y = 0;
      }

      // 拉平后减速伞张开
      if (chuteGrow > 0 && chuteGrow < 1) {
        chuteGrow = Math.min(1, chuteGrow + dt * 1.6);
        orbiterParts.chute.visible = true;
        orbiterParts.chute.scale.setScalar(0.45 + chuteGrow * 0.55);
      }

      // 接地扬尘
      if (touchdownFlash > 0) {
        touchdownFlash = Math.max(0, touchdownFlash - dt * 1.4);
        const material = dust.material as THREE.PointsMaterial;
        material.opacity = touchdownFlash * 0.85;
        dust.position.set(x, 0.15, 0);
        dust.scale.setScalar(1 + (1 - touchdownFlash) * 2.2);
      }

      sun.position.set(x - 900, y + 1300, 800);
      sun.target.position.set(x, y, 0);
      sun.target.updateMatrixWorld();

      stars.rotation.y = localTime * 0.002;
      // 低空时地球不应挂在天上；进入轨道段后再显形
      earth.visible = telemetry.altitude > 60000;
    },
    action(action: StageAction): void {
      if (action === 'flare') {
        orbiterParts.gear.visible = true;
        chuteGrow = 0.01;
        orbiterParts.chute.visible = true;
        orbiterParts.chute.scale.setScalar(0.45);
      }
      if (action === 'touchdown') {
        touchdownFlash = 1;
      }
    },
    reset(): void {
      orbiterParts.plume.visible = false;
      orbiterParts.gear.visible = false;
      orbiterParts.chute.visible = false;
      orbiterParts.chute.scale.setScalar(0.45);
      chuteGrow = 0;
      touchdownFlash = 0;
      pilotOffset = 0;
      (dust.material as THREE.PointsMaterial).opacity = 0;
      // 重挂时恢复本关太阳方向与阴影视锥
      applyLighting();
    },
    setQuality(level: QualityLevel): void {
      // 降档立即裁剪已加载星空（自动降级要立刻生效）
      stars.geometry.setDrawRange(0, level === 'high' ? STAR_HIGH : STAR_LOW);
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    },
    describe(): string {
      return '暴风雪号 · 能源号芯级 + 4 助推器 + 轨道器 + 跑道与侧风旗标（程序化建模）';
    }
  };
}
