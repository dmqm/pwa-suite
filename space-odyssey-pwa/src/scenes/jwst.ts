/**
 * 詹姆斯·韦伯太空望远镜场景：金色 18 段六边形主镜 + 三脚支架次镜 +
 * 五层菱形银色遮阳罩 + 航天器平台/太阳翼/推进舱 + L2 点火尾焰。
 *
 * 尺度：1 单位 = 1 m（主镜口径 6.5 m ≈ 6.5 单位，遮阳罩约 21.2 m × 14.2 m）。
 * 地球与 L2 的真实距离约 150 万 km，场景只保留远景地球，不按真实轨道比例。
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
  createMetalTexture,
  createNoiseTexture,
  createPlume,
  createStarfield,
  disposeObject3D
} from './common.ts';

const STAR_HIGH = 3200;
const STAR_LOW = 900;
/** 六边形镜段尺寸与蜂窝排布（主镜外接宽度约 6.5 单位） */
const HEX_RADIUS = 0.66;
const X_STEP = 1.3;
const Y_STEP = 1.15;
const WING_FOLD = 2.6;
/** 适配器与航天器平台基准位置 */
const ADAPTER_BASE_Y = -6.0;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeStrut(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const direction = end.clone().sub(start);
  const length = direction.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 6), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

interface HexCell {
  x: number;
  y: number;
  wing: 'left' | 'right' | 'center';
}

/** 18 块六边形镜段：半径 2 的蜂窝盘去掉中心格（中央通光孔），左右各 3 块为镜翼 */
function hexCells(): HexCell[] {
  const cells: HexCell[] = [];
  const rows: Array<{ y: number; xs: number[] }> = [
    { y: -2 * Y_STEP, xs: [-X_STEP, 0, X_STEP] },
    { y: -Y_STEP, xs: [-1.5 * X_STEP, -0.5 * X_STEP, 0.5 * X_STEP, 1.5 * X_STEP] },
    { y: 0, xs: [-2 * X_STEP, -X_STEP, X_STEP, 2 * X_STEP] },
    { y: Y_STEP, xs: [-1.5 * X_STEP, -0.5 * X_STEP, 0.5 * X_STEP, 1.5 * X_STEP] },
    { y: 2 * Y_STEP, xs: [-X_STEP, 0, X_STEP] }
  ];
  for (const row of rows) {
    for (const x of row.xs) {
      const wing = x <= -1.5 * X_STEP ? 'left' : x >= 1.5 * X_STEP ? 'right' : 'center';
      cells.push({ x, y: row.y, wing });
    }
  }
  return cells;
}

interface MirrorRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  segments: Array<{ group: THREE.Group; index: number }>;
}

function buildMirror(
  gold: THREE.MeshStandardMaterial,
  darkGold: THREE.MeshStandardMaterial,
  frame: THREE.MeshStandardMaterial,
  detailObjects: THREE.Object3D[]
): MirrorRig {
  const group = new THREE.Group();
  group.name = 'primary-mirror';
  group.position.set(0, 0.4, 0);

  const center = new THREE.Group();
  const leftWing = new THREE.Group();
  leftWing.position.set(-1.1 * X_STEP, 0, 0);
  leftWing.rotation.y = -WING_FOLD;
  const rightWing = new THREE.Group();
  rightWing.position.set(1.1 * X_STEP, 0, 0);
  rightWing.rotation.y = WING_FOLD;
  group.add(center, leftWing, rightWing);

  const segments: Array<{ group: THREE.Group; index: number }> = [];
  // 平顶六边形：绕柱轴旋转 90° 后与蜂窝排布对齐
  const backingGeometry = new THREE.CylinderGeometry(HEX_RADIUS, HEX_RADIUS, 0.07, 6);
  backingGeometry.rotateY(Math.PI / 2);
  const tileGeometry = new THREE.CylinderGeometry(
    HEX_RADIUS - 0.045,
    HEX_RADIUS - 0.045,
    0.1,
    6
  );
  tileGeometry.rotateY(Math.PI / 2);
  const actuatorGeometry = new THREE.CylinderGeometry(0.07, 0.07, 0.32, 5);
  actuatorGeometry.rotateX(Math.PI / 2);

  hexCells().forEach((cell, index) => {
    const segment = new THREE.Group();
    segment.name = `mirror-segment-${index + 1}`;

    const backing = new THREE.Mesh(backingGeometry, darkGold);
    backing.rotation.x = Math.PI / 2;
    backing.position.z = -0.08;
    backing.castShadow = true;
    backing.receiveShadow = true;
    segment.add(backing);

    const tile = new THREE.Mesh(tileGeometry, gold);
    tile.rotation.x = Math.PI / 2;
    tile.castShadow = true;
    tile.receiveShadow = true;
    segment.add(tile);

    // 镜段背后的执行器（低画质隐藏）
    const actuator = new THREE.Mesh(actuatorGeometry, frame);
    actuator.position.z = -0.3;
    segment.add(actuator);
    detailObjects.push(actuator);

    if (cell.wing === 'left') {
      segment.position.set(cell.x + 1.1 * X_STEP, cell.y, 0);
      leftWing.add(segment);
    } else if (cell.wing === 'right') {
      segment.position.set(cell.x - 1.1 * X_STEP, cell.y, 0);
      rightWing.add(segment);
    } else {
      segment.position.set(cell.x, cell.y, 0);
      center.add(segment);
    }
    segments.push({ group: segment, index });
  });

  return { group, leftWing, rightWing, segments };
}

interface ShieldLayer {
  mesh: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshStandardMaterial>;
  material: THREE.MeshStandardMaterial;
  baseY: number;
}

interface ShieldRig {
  group: THREE.Group;
  layers: ShieldLayer[];
  booms: THREE.Group;
  battens: THREE.Group;
}

function buildSunshield(strutMaterial: THREE.Material, detailObjects: THREE.Object3D[]): ShieldRig {
  const group = new THREE.Group();
  group.name = 'sunshield';

  // 菱形遮阳罩：约 21.2 m × 14.2 m
  const shape = new THREE.Shape();
  shape.moveTo(0, 7.1);
  shape.lineTo(8.6, 3.6);
  shape.lineTo(10.6, 0);
  shape.lineTo(8.6, -3.6);
  shape.lineTo(0, -7.1);
  shape.lineTo(-8.6, -3.6);
  shape.lineTo(-10.6, 0);
  shape.lineTo(-8.6, 3.6);
  shape.closePath();

  const colors = [0xdbe3ec, 0xd0d9e4, 0xc6d0dc, 0xbcc7d5, 0xb2bece];
  const layers: ShieldLayer[] = [];
  for (let i = 0; i < 5; i += 1) {
    const material = new THREE.MeshStandardMaterial({
      color: colors[i],
      metalness: 0.86,
      roughness: 0.28,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25
    });
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), material);
    mesh.name = `sunshield-layer-${i + 1}`;
    mesh.rotation.x = -Math.PI / 2;
    const baseY = -4.3 - i * 0.62;
    mesh.position.set(0, baseY, 2.0);
    mesh.scale.set(0.1, 0.1, 1);
    mesh.visible = false;
    mesh.castShadow = i === 0;
    mesh.receiveShadow = true;
    group.add(mesh);
    layers.push({ mesh, material, baseY });
  }

  // 两根长伸缩杆与中央支撑塔
  const booms = new THREE.Group();
  booms.name = 'sunshield-booms';
  for (const x of [-3.6, 3.6]) {
    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 13.5, 6),
      strutMaterial
    );
    boom.rotation.x = Math.PI / 2;
    boom.position.set(x, -3.95, 2.0);
    booms.add(boom);
  }
  booms.scale.z = 0.08;
  group.add(booms);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.8, 8), strutMaterial);
  tower.position.set(0, -2.6, 2.0);
  tower.castShadow = true;
  group.add(tower);

  // 高画质细节：五层边缘压条（随遮阳罩展开伸缩）
  const battens = new THREE.Group();
  battens.name = 'sunshield-battens';
  battens.position.set(0, 0, 2.0);
  battens.scale.set(0.12, 1, 0.08);
  battens.visible = false;
  for (let i = 0; i < 5; i += 1) {
    const batten = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 13.6), strutMaterial);
    batten.position.set(i % 2 === 0 ? -5.4 : 5.4, -4.25 - i * 0.62, 0);
    battens.add(batten);
    detailObjects.push(batten);
  }
  group.add(battens);

  return { group, layers, booms, battens };
}

export function createJwstScene(options: SceneBuildOptions): LevelScene {
  const { quality } = options;
  const root = new THREE.Group();
  root.name = 'scene-jwst';

  const metal = createMetalTexture(53);
  const panelTexture = createNoiseTexture('#17356b', 0.18, 61, 128);
  if (panelTexture) panelTexture.repeat.set(2, 1);

  // 灯光由渲染上下文全局复用：本关挂载/重挂时重设太阳方向与阴影视锥
  const { sun } = options.lights;
  const applyLighting = (): void => {
    sun.intensity = 2.3;
    sun.color.set('#fff6e6');
    sun.position.set(-36, 44, 22);
    sun.target.position.set(0, 0.6, 2);
    sun.target.updateMatrixWorld();
    setSunShadowBounds(options.lights, 30, 36, -24);
  };
  applyLighting();

  const stars = createStarfield(STAR_HIGH, 60000, 2021);
  (stars.material as THREE.PointsMaterial).fog = false;
  stars.geometry.setDrawRange(0, quality === 'high' ? STAR_HIGH : STAR_LOW);
  root.add(stars);

  const earth = createEarth(620, new THREE.Vector3(-3600, 900, -5600));
  (earth.material as THREE.MeshStandardMaterial).fog = false;
  earth.scale.setScalar(1.8);
  root.add(earth);

  // 太阳光晕（远景辉光）
  const sunGlowTexture = createGlowTexture('#fff0c4', 0.72);
  const sunGlowMaterial = sunGlowTexture
    ? new THREE.SpriteMaterial({
        map: sunGlowTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.85
      })
    : null;
  if (sunGlowMaterial) {
    const sunGlow = new THREE.Sprite(sunGlowMaterial);
    sunGlow.position.set(9000, 2800, -14000);
    sunGlow.scale.set(5200, 5200, 1);
    root.add(sunGlow);
  }

  const detailObjects: THREE.Object3D[] = [];

  // 共享材质
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd8a43c,
    metalness: 0.94,
    roughness: 0.24,
    emissive: new THREE.Color('#2a1d06'),
    emissiveIntensity: 0.15
  });
  const darkGold = new THREE.MeshStandardMaterial({
    color: 0x5f4a1f,
    metalness: 0.82,
    roughness: 0.42
  });
  const frame = new THREE.MeshStandardMaterial({
    color: 0x252a30,
    metalness: 0.72,
    roughness: 0.42
  });
  const foil = new THREE.MeshStandardMaterial({
    color: 0xc9a24a,
    metalness: 0.88,
    roughness: 0.32
  });
  const strutMaterial = new THREE.MeshStandardMaterial({
    color: 0x343b44,
    metalness: 0.85,
    roughness: 0.34
  });
  const busMaterial = new THREE.MeshStandardMaterial({
    map: metal ?? undefined,
    color: metal ? 0xbcc4cc : 0xaeb6c0,
    metalness: 0.7,
    roughness: 0.4
  });
  const solarMaterial = new THREE.MeshStandardMaterial({
    map: panelTexture ?? undefined,
    color: panelTexture ? 0xffffff : 0x1e3a8a,
    metalness: 0.38,
    roughness: 0.44,
    emissive: new THREE.Color('#0a1a3a'),
    emissiveIntensity: 0.3
  });

  const craft = new THREE.Group();
  craft.name = 'jwst-observatory';
  root.add(craft);

  const mirrorRig = buildMirror(gold, darkGold, frame, detailObjects);
  craft.add(mirrorRig.group);

  const shield = buildSunshield(strutMaterial, detailObjects);
  craft.add(shield.group);

  // 航天器平台（ISIM / 总线）
  const bus = new THREE.Group();
  bus.name = 'spacecraft-bus';
  bus.position.set(0, -1.4, 3.6);
  const busBox = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.0, 2.6), busMaterial);
  busBox.castShadow = true;
  busBox.receiveShadow = true;
  bus.add(busBox);

  const foilStrip = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.5, 2.7), foil);
  foilStrip.position.y = 0.85;
  foilStrip.castShadow = true;
  bus.add(foilStrip);

  for (const sign of [-1, 1]) {
    const radiator = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.5, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x15191f, metalness: 0.35, roughness: 0.82 })
    );
    radiator.position.set(sign * 1.76, -0.08, 0);
    bus.add(radiator);
  }

  // 推进舱与喷口
  const propulsion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.9, 1.1, 16),
    frame
  );
  propulsion.rotation.x = Math.PI / 2;
  propulsion.position.set(0, 0.1, 1.7);
  propulsion.castShadow = true;
  bus.add(propulsion);
  for (const sign of [-1, 1]) {
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 10), frame);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(sign * 0.42, 0.1, 2.35);
    bus.add(nozzle);
  }
  craft.add(bus);

  // 太阳翼（分离后展开）
  const solar = new THREE.Group();
  solar.name = 'solar-array';
  solar.position.set(1.72, -0.9, 3.3);
  const panel1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 1.1), solarMaterial);
  panel1.position.x = 0.95;
  const panel2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 1.1), solarMaterial);
  panel2.position.x = 2.8;
  solar.add(panel1, panel2);
  const solarArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), strutMaterial);
  solarArm.rotation.z = Math.PI / 2;
  solarArm.position.x = 0.2;
  solar.add(solarArm);
  solar.scale.set(0.08, 1, 0.12);
  craft.add(solar);

  // 次镜与三脚支架（先折叠为短桩，展开时沿 z 伸出）
  const secondaryRig = new THREE.Group();
  secondaryRig.name = 'secondary-rig';
  secondaryRig.scale.z = 0.04;
  secondaryRig.visible = false;
  const secondaryMirror = new THREE.Group();
  secondaryMirror.position.set(0, 0.4, 8.6);
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: 0xd8b24e,
    metalness: 0.9,
    roughness: 0.25
  });
  const secondaryDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.24, 6), secondaryMat);
  secondaryDisc.rotation.x = Math.PI / 2;
  secondaryDisc.castShadow = true;
  secondaryMirror.add(secondaryDisc);
  const secondaryBack = new THREE.Mesh(
    new THREE.CylinderGeometry(1.08, 1.08, 0.12, 6),
    frame
  );
  secondaryBack.rotation.x = Math.PI / 2;
  secondaryBack.position.z = 0.18;
  secondaryMirror.add(secondaryBack);
  secondaryRig.add(secondaryMirror);

  const strutAngles = [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6];
  for (const angle of strutAngles) {
    const base = new THREE.Vector3(Math.cos(angle) * 2.55, 0.4 + Math.sin(angle) * 2.55, 0);
    const end = new THREE.Vector3(0, 0.4, 8.6);
    const strut = makeStrut(base, end, 0.07, strutMaterial);
    strut.castShadow = true;
    secondaryRig.add(strut);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), frame);
    joint.position.copy(base);
    secondaryRig.add(joint);
    detailObjects.push(joint);
  }
  craft.add(secondaryRig);

  // 低画质初始就隐藏细节（与之后 setQuality 行为一致）
  if (quality !== 'high') {
    detailObjects.forEach((object) => {
      object.visible = false;
    });
  }

  // 发射适配器与上升段尾焰（分离后漂离）
  const adapter = new THREE.Group();
  adapter.name = 'ariane-adapter';
  adapter.position.set(0, ADAPTER_BASE_Y, 2.8);
  const adapterBody = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.2, 1.2, 20),
    frame
  );
  adapterBody.castShadow = true;
  adapter.add(adapterBody);
  const adapterRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.12, 8, 24), foil);
  adapterRing.rotation.x = Math.PI / 2;
  adapterRing.position.y = 0.62;
  adapter.add(adapterRing);
  const launchPlume = createPlume(1.45, 7.5, '#ffd7a6');
  launchPlume.position.y = -0.65;
  launchPlume.visible = false;
  adapter.add(launchPlume);
  craft.add(adapter);

  // L2 轨道插入尾焰：从推进舱向 +z 喷出
  const l2Plume = createPlume(0.3, 3.4, '#bfe3ff');
  l2Plume.position.set(0, -1.3, 5.35);
  l2Plume.rotation.x = -Math.PI / 2;
  l2Plume.visible = false;
  craft.add(l2Plume);

  // 镜翼锁定/对准时的一次性闪光
  const mirrorFlashMaterial = new THREE.SpriteMaterial({
    map: createGlowTexture('#ffd27a', 0.65),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0
  });
  const mirrorFlash = new THREE.Sprite(mirrorFlashMaterial);
  mirrorFlash.scale.set(16, 16, 1);
  mirrorFlash.position.set(0, 0.4, 1.6);
  craft.add(mirrorFlash);

  const framing = makeFraming({
    follow: new THREE.Vector3(18, 9, 26),
    chase: new THREE.Vector3(0, 7, -30),
    cinematic: new THREE.Vector3(24, 13, -22),
    pad: new THREE.Vector3(0, 26, 48),
    cockpit: new THREE.Vector3(0, 0, 7),
    cockpitLook: new THREE.Vector3(0, 0, -16),
    cinematics: {
      launch: new THREE.Vector3(2, 20, 46),
      separation: new THREE.Vector3(12, 9, -24),
      sunshield: new THREE.Vector3(22, 18, 26),
      secondary: new THREE.Vector3(16, 10, 24),
      mirror: new THREE.Vector3(18, 14, 22),
      l2burn: new THREE.Vector3(-18, 10, -26),
      alignment: new THREE.Vector3(12, 9, 21)
    },
    lookHeight: 1.0,
    minDistance: 7
  });

  let localTime = 0;
  let launchArmed = false;
  let solarTarget = 0;
  let solarDeploy = 0;
  let sunshieldTarget = 0;
  let sunshieldDeploy = 0;
  let secondaryTarget = 0;
  let secondaryDeploy = 0;
  let mirrorTarget = 0;
  let mirrorDeploy = 0;
  let adapterSepTarget = 0;
  let adapterSep = 0;
  let burnTimer = 0;
  let burnLevel = 0;
  let alignTimer = 0;
  let mirrorFlashTimer = 0;
  let mirrorWasLocked = false;
  let pilotOffset = 0;

  return {
    root,
    focus: craft,
    framing,
    update(state: SceneState, dt: number): void {
      localTime += dt;
      const { clock, telemetry } = state;
      const pilotTarget = state.pilot?.active ? (state.pilot.axes[0]?.offset ?? 0) : 0;
      if (!state.paused) pilotOffset = THREE.MathUtils.damp(pilotOffset, pilotTarget, 8, dt);

      // 压缩时钟兜底：即使没有 action 也按阶段时间推进展开表现
      if (clock >= 40) {
        adapterSepTarget = 1;
        solarTarget = 1;
      }
      if (clock >= 120) sunshieldTarget = 1;
      if (clock >= 200) secondaryTarget = 1;
      if (clock >= 290) mirrorTarget = 1;

      solarDeploy = THREE.MathUtils.damp(solarDeploy, solarTarget, 1.8, dt);
      sunshieldDeploy = THREE.MathUtils.damp(sunshieldDeploy, sunshieldTarget, 0.75, dt);
      secondaryDeploy = THREE.MathUtils.damp(secondaryDeploy, secondaryTarget, 1.1, dt);
      mirrorDeploy = THREE.MathUtils.damp(mirrorDeploy, mirrorTarget, 1.4, dt);
      adapterSep = THREE.MathUtils.damp(adapterSep, adapterSepTarget, 0.9, dt);

      // 平台随俯仰轻微倾斜（遥测 pitch 0 = 竖直）
      craft.position.x = pilotOffset * 1.2;
      craft.rotation.z =
        -THREE.MathUtils.degToRad(telemetry.pitch) * 0.012 + pilotOffset * 0.03;
      craft.rotation.y = Math.sin(localTime * 0.13) * 0.02;

      // 太阳翼：分离后展开
      const solarE = smoothstep(0, 1, solarDeploy);
      solar.scale.set(0.08 + 0.92 * solarE, 1, 0.12 + 0.88 * solarE);
      solar.rotation.z = (1 - solarE) * -0.4;

      // 五层遮阳罩：逐层展开并张紧
      shield.layers.forEach((layer, index) => {
        const progress = THREE.MathUtils.clamp(
          (sunshieldDeploy - index * 0.12) / 0.52,
          0,
          1
        );
        const eased = progress * progress * (3 - 2 * progress);
        const scale = 0.1 + 0.9 * eased;
        layer.mesh.scale.set(scale, scale, 1);
        layer.material.opacity = 0.25 + 0.53 * eased;
        layer.mesh.visible = eased > 0.01;
        layer.mesh.position.y = layer.baseY;
      });
      const sunshieldE = smoothstep(0, 1, sunshieldDeploy);
      shield.booms.scale.z = 0.08 + 0.92 * sunshieldE;
      shield.battens.scale.set(
        0.12 + 0.88 * sunshieldE,
        1,
        0.08 + 0.92 * sunshieldE
      );
      shield.battens.visible = sunshieldE > 0.01;

      // 次镜三脚支架伸出
      const secondaryE = smoothstep(0, 1, secondaryDeploy);
      secondaryRig.scale.z = 0.04 + 0.96 * secondaryE;
      secondaryRig.visible = secondaryDeploy > 0.02;

      // 主镜左右镜翼展开
      const mirrorE = smoothstep(0, 1, mirrorDeploy);
      mirrorRig.leftWing.rotation.y = -WING_FOLD * (1 - mirrorE);
      mirrorRig.rightWing.rotation.y = WING_FOLD * (1 - mirrorE);

      if (alignTimer > 0) alignTimer = Math.max(0, alignTimer - dt);
      const jitter = alignTimer / 2.5;

      // 18 块六边形镜段：锁紧前略微下沉，校正时做逐渐收敛的微调抖动
      mirrorRig.segments.forEach((segment) => {
        segment.group.position.z = (1 - mirrorE) * -0.16;
        const wobble =
          jitter * 0.025 * Math.sin(localTime * 19 + segment.index * 1.7);
        segment.group.rotation.x = wobble;
        segment.group.rotation.y =
          wobble * 0.6 + pilotOffset * 0.035 * Math.sin(segment.index * 1.7);
        segment.group.rotation.z =
          jitter * 0.015 * Math.cos(localTime * 15 + segment.index);
      });

      secondaryMirror.position.x =
        jitter * 0.05 * Math.sin(localTime * 23) + pilotOffset * 0.35;
      secondaryMirror.position.y = 0.4 + jitter * 0.05 * Math.sin(localTime * 17 + 1.3);
      secondaryMirror.rotation.z = jitter * 0.04 * Math.sin(localTime * 13);

      // 镜翼锁到位时闪一下
      if (mirrorDeploy > 0.97 && !mirrorWasLocked) {
        mirrorWasLocked = true;
        mirrorFlashTimer = 1;
      }
      if (mirrorDeploy < 0.5) mirrorWasLocked = false;
      mirrorFlashTimer = Math.max(0, mirrorFlashTimer - dt * 1.8);
      mirrorFlashMaterial.opacity =
        mirrorFlashTimer * (0.55 + 0.2 * Math.sin(localTime * 26));

      // 适配器分离后下坠漂离
      adapter.position.set(
        -adapterSep * 1.5,
        ADAPTER_BASE_Y - adapterSep * 12,
        2.8 + adapterSep * 1.2
      );
      adapter.rotation.x = adapterSep * 0.9;
      adapter.rotation.z = adapterSep * 0.4;
      adapter.visible = adapterSep < 0.96;

      // 上升段尾焰（由 ignition / liftoff 解锁，0~36 s 工作）
      const launchActive = launchArmed && clock >= 0 && clock < 36 && adapterSep < 0.8;
      launchPlume.visible = launchActive;
      if (launchActive) {
        const flicker = 0.85 + Math.sin(localTime * 35) * 0.15;
        launchPlume.scale.set(
          0.8 + flicker * 0.25,
          0.6 + flicker * 0.8,
          0.8 + flicker * 0.25
        );
      }

      // L2 轨道插入尾焰：action 触发后保持约 8 秒，或落在推力窗口内
      const burnWindow = clock >= 480 && clock < 545;
      burnTimer = Math.max(0, burnTimer - dt);
      const burning = burnWindow || burnTimer > 0;
      burnLevel = THREE.MathUtils.damp(burnLevel, burning ? 1 : 0, 3, dt);
      l2Plume.visible = burnLevel > 0.03;
      if (l2Plume.visible) {
        const flicker = 0.85 + Math.sin(localTime * 40) * 0.15;
        const fuelFactor = 0.75 + telemetry.fuel / 320;
        l2Plume.scale.set(
          (0.7 + burnLevel * 0.45 * flicker) * fuelFactor,
          (0.4 + burnLevel * 1.4 * flicker) * fuelFactor,
          (0.7 + burnLevel * 0.45 * flicker) * fuelFactor
        );
      }

      // 地球与星空：近地时显得更大，飞向 L2 后恢复远景比例
      earth.rotation.y += dt * 0.003;
      const earthDistance = THREE.MathUtils.clamp(
        telemetry.altitude / 1500000000,
        0,
        1
      );
      earth.scale.setScalar(THREE.MathUtils.lerp(1.8, 1, earthDistance));
      if (sunGlowMaterial) {
        sunGlowMaterial.opacity = 0.85 + Math.sin(localTime * 0.6) * 0.05;
      }
      stars.rotation.y = localTime * 0.002;
    },
    action(action: StageAction): void {
      switch (action) {
        case 'ignition':
        case 'liftoff':
          launchArmed = true;
          break;
        case 'ariane-sep':
          adapterSepTarget = 1;
          break;
        case 'solar-deploy':
          solarTarget = 1;
          break;
        case 'sunshield-deploy':
          sunshieldTarget = 1;
          break;
        case 'secondary-deploy':
          secondaryTarget = 1;
          break;
        case 'mirror-deploy':
          mirrorTarget = 1;
          break;
        case 'l2-burn':
          burnTimer = 8;
          break;
        case 'mirror-align':
          alignTimer = 2.5;
          mirrorFlashTimer = Math.max(mirrorFlashTimer, 0.35);
          break;
        default:
          break;
      }
    },
    reset(): void {
      localTime = 0;
      launchArmed = false;
      solarTarget = 0;
      solarDeploy = 0;
      sunshieldTarget = 0;
      sunshieldDeploy = 0;
      secondaryTarget = 0;
      secondaryDeploy = 0;
      mirrorTarget = 0;
      mirrorDeploy = 0;
      adapterSepTarget = 0;
      adapterSep = 0;
      burnTimer = 0;
      burnLevel = 0;
      alignTimer = 0;
      mirrorFlashTimer = 0;
      mirrorWasLocked = false;
      pilotOffset = 0;

      craft.rotation.set(0, 0, 0);
      craft.position.x = 0;
      solar.scale.set(0.08, 1, 0.12);
      solar.rotation.z = -0.4;
      shield.layers.forEach((layer) => {
        layer.mesh.scale.set(0.1, 0.1, 1);
        layer.material.opacity = 0.25;
        layer.mesh.visible = false;
        layer.mesh.position.y = layer.baseY;
      });
      shield.booms.scale.z = 0.08;
      shield.battens.scale.set(0.12, 1, 0.08);
      shield.battens.visible = false;
      secondaryRig.scale.z = 0.04;
      secondaryRig.visible = false;
      secondaryMirror.position.set(0, 0.4, 8.6);
      secondaryMirror.rotation.set(0, 0, 0);
      mirrorRig.leftWing.rotation.y = -WING_FOLD;
      mirrorRig.rightWing.rotation.y = WING_FOLD;
      mirrorRig.segments.forEach((segment) => {
        segment.group.position.z = -0.16;
        segment.group.rotation.set(0, 0, 0);
      });
      adapter.position.set(0, ADAPTER_BASE_Y, 2.8);
      adapter.rotation.set(0, 0, 0);
      adapter.visible = true;
      launchPlume.visible = false;
      l2Plume.visible = false;
      mirrorFlashMaterial.opacity = 0;
      earth.scale.setScalar(1.8);
      applyLighting();
    },
    setQuality(level: QualityLevel): void {
      stars.geometry.setDrawRange(0, level === 'high' ? STAR_HIGH : STAR_LOW);
      detailObjects.forEach((object) => {
        object.visible = level === 'high';
      });
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    },
    describe(): string {
      return '詹姆斯·韦伯太空望远镜 · 18 段金色六边形主镜 + 次镜三脚支架 + 五层菱形遮阳罩 + L2 点火尾焰（程序化建模）';
    }
  };
}
