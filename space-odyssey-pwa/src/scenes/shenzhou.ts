/**
 * 神舟十二号场景：近地轨道上的天和核心舱 + 神舟飞船 + 地球弧线/大气辉光/云层。
 *
 * 尺度：1 单位 ≈ 2 m（天和核心舱 16.6 m ≈ 8.3 单位，神舟飞船约 9 m ≈ 4.5 单位）；
 * 相对距离（停泊点/最终逼近）与地球半径/轨道高度按视觉压缩，注释中标注。
 * 动作（由任务阶段 actions 触发）：ignition/liftoff、ship-sep、solar-deploy、
 * orbit-adjust、approach、dock、hatch-open、crew-enter；其余表现随时钟/遥测驱动。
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
  disposeObject3D,
  mulberry32
} from './common.ts';

/** 1 场景单位 ≈ 2 m（仅在几何建模时使用；相对距离与地球另行压缩） */
const METERS_PER_UNIT = 2;
/** 神舟飞船半长：约 4.8 m → 2.4 单位 */
const SHENZHOU_HALF = 4.8 / METERS_PER_UNIT;
/** 天和核心舱在场景中的位置（视觉压缩后的远距离起点） */
const TIANHE_Z = -320;
/** 天和对接环端面相对舱体原点的 z（节点舱朝 +z） */
const DOCK_PORT_Z = 4.8;
/** 停泊前起点间距：让飞船在船箭分离时正好位于发射位置附近（z ≈ 0） */
const FAR_GAP = -(TIANHE_Z + DOCK_PORT_Z + SHENZHOU_HALF);
/** 对接锁紧后的贴合间隙（单位） */
const CONTACT_GAP = 0.06;
/** 地球球体半径（视觉压缩：半径 4200 单位，舱体在其上方约 20~330 单位） */
const EARTH_RADIUS = 4200;
/** 星空与 RCS 粒子：几何按高画质建，低画质用 drawRange 立即裁剪 */
const STAR_HIGH = 3600;
const STAR_LOW = 900;
const RCS_HIGH = 220;
const RCS_LOW = 60;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** 时钟 → 飞船对接环与天和对接环之间的间距（视觉单位；真实约 5 km 停泊点被压缩到约 60 单位） */
function gapFor(clock: number): number {
  if (clock <= 150) return FAR_GAP;
  if (clock < 330) return THREE.MathUtils.lerp(FAR_GAP, 60, smoothstep(150, 330, clock));
  if (clock < 450) return THREE.MathUtils.lerp(60, 48, smoothstep(330, 450, clock));
  if (clock < 540) return THREE.MathUtils.lerp(48, 2.2, smoothstep(450, 540, clock));
  return 2.2;
}

/** 时钟 → 接近走廊里的横向/纵向偏移（视觉单位，最终逼近时收敛到 0） */
function lateralFor(clock: number): { x: number; y: number } {
  if (clock <= 150) return { x: 0, y: 0 };
  if (clock < 330) {
    const k = smoothstep(150, 330, clock);
    return {
      x: Math.sin(k * Math.PI) * 10 * (1 - k) + 1.2 * k,
      y: 0.6 * (1 - k)
    };
  }
  if (clock < 450) {
    const k = smoothstep(330, 450, clock);
    return { x: THREE.MathUtils.lerp(1.2, 0.6, k), y: THREE.MathUtils.lerp(0.5, 0.15, k) };
  }
  if (clock < 540) {
    const k = smoothstep(450, 540, clock);
    return { x: THREE.MathUtils.lerp(0.6, 0.06, k), y: THREE.MathUtils.lerp(0.15, 0.02, k) };
  }
  return { x: 0.06, y: 0.02 };
}

interface SceneMaterials {
  hull: THREE.MeshStandardMaterial;
  hullDark: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  solar: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
}

function createMaterials(metal: THREE.Texture | null): SceneMaterials {
  return {
    hull: new THREE.MeshStandardMaterial({
      map: metal ?? undefined,
      color: metal ? 0xf4f6fa : 0xe8ecf2,
      metalness: 0.35,
      roughness: 0.48
    }),
    hullDark: new THREE.MeshStandardMaterial({
      color: 0x5b6572,
      metalness: 0.55,
      roughness: 0.52
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xc9a227,
      metalness: 0.8,
      roughness: 0.42
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x232930,
      metalness: 0.45,
      roughness: 0.7
    }),
    solar: new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      metalness: 0.35,
      roughness: 0.35,
      emissive: new THREE.Color(0x0b1d4d),
      emissiveIntensity: 0.45
    }),
    red: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.2,
      roughness: 0.65
    }),
    window: new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      metalness: 0.2,
      roughness: 0.15,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.85
    })
  };
}

interface TianheParts {
  group: THREE.Group;
  wingGroups: THREE.Group[];
  dockPort: THREE.Group;
  hatchRing: THREE.Mesh;
  hatchGlow: THREE.Sprite;
  lockLight: THREE.Mesh;
}

function buildTianheWing(sign: number, m: SceneMaterials): THREE.Group {
  const wing = new THREE.Group();
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.14), m.hullDark);
  boom.position.x = sign * 0.45;
  wing.add(boom);
  // 柔性太阳翼：两段蓝色帆板
  for (let i = 0; i < 2; i += 1) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 2.2), m.solar);
    panel.position.x = sign * (1.05 + i * 2.3);
    panel.castShadow = true;
    wing.add(panel);
  }
  return wing;
}

/** 天和核心舱：大柱段 + 小柱段 + 节点舱 + 对接机构 + 柔性太阳翼（沿 +z 朝前） */
function buildTianhe(m: SceneMaterials): TianheParts {
  const group = new THREE.Group();
  group.name = 'tianhe';
  group.position.z = TIANHE_Z;

  // 大柱段（后半段，直径约 4.2 m ≈ 2.1 单位）
  const big = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.6, 24), m.hull);
  big.rotation.x = Math.PI / 2;
  big.position.z = -2.1;
  big.castShadow = true;
  group.add(big);

  // 大柱段尾部端盖
  const tailCap = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.5, 0.5, 20), m.hullDark);
  tailCap.rotation.x = Math.PI / 2;
  tailCap.position.z = -4.15;
  group.add(tailCap);

  // 红色识别带
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.12, 0.18, 24), m.red);
  band.rotation.x = Math.PI / 2;
  band.position.z = -3.2;
  group.add(band);

  // 上下散热板
  for (const sign of [-1, 1]) {
    const radiator = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 2.2), m.hull);
    radiator.position.set(0, sign * 2.15, -2.1);
    group.add(radiator);
  }

  // 小柱段（直径约 2.8 m ≈ 1.4 单位）
  const small = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.6, 20), m.hull);
  small.rotation.x = Math.PI / 2;
  small.position.z = 1.0;
  small.castShadow = true;
  group.add(small);

  // 节点舱（直径约 3.2 m）
  const node = new THREE.Mesh(new THREE.SphereGeometry(1.6, 22, 16), m.hull);
  node.position.z = 2.9;
  node.castShadow = true;
  group.add(node);

  // 舷窗（节点舱两侧 + 小柱段上下）
  for (const sign of [-1, 1]) {
    const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.52), m.window);
    sideWindow.position.set(sign * 1.56, 0.25, 2.55);
    group.add(sideWindow);
    const topWindow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.5), m.window);
    topWindow.position.set(0, sign * 1.38, 1.0);
    group.add(topWindow);
  }

  // 前向对接机构：适配段 + 对接环 + 导向瓣
  const dockPort = new THREE.Group();
  dockPort.position.z = 4.4;
  const adapter = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.35, 16), m.hullDark);
  adapter.rotation.x = Math.PI / 2;
  adapter.position.z = 0.18;
  dockPort.add(adapter);
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.075, 8, 20), m.dark);
  dockRing.position.z = 0.38;
  dockPort.add(dockRing);
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.16), m.hullDark);
    petal.position.set(Math.cos(angle) * 0.5, Math.sin(angle) * 0.5, 0.37);
    petal.rotation.z = angle;
    dockPort.add(petal);
  }
  group.add(dockPort);

  // 舱门环与暖色提示光（舱门开启时点亮）
  const hatchRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.055, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  );
  hatchRing.position.z = 4.45;
  group.add(hatchRing);

  const glowTexture = createGlowTexture('#ffd7a8', 0.8);
  const hatchGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture ?? undefined,
      color: 0xffe2b8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  hatchGlow.position.set(0, 0, 4.75);
  hatchGlow.scale.set(2.4, 2.4, 1);
  group.add(hatchGlow);

  // 状态指示灯（对接锁紧后变绿）
  const lockLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  );
  lockLight.position.set(1.05, 0.95, 3.35);
  group.add(lockLight);

  // 两侧柔性太阳翼
  const wingGroups: THREE.Group[] = [];
  for (const sign of [-1, 1]) {
    const wing = buildTianheWing(sign, m);
    wing.position.set(sign * 2.1, 0, -2.1);
    group.add(wing);
    wingGroups.push(wing);
  }

  return { group, wingGroups, dockPort, hatchRing, hatchGlow, lockLight };
}

interface ShenzhouParts {
  group: THREE.Group;
  wingGroups: THREE.Group[];
  rcs: THREE.Points;
}

/** 神舟飞船：推进舱 + 返回舱 + 轨道舱 + 对接环 + 两对太阳翼（沿 +y 为对接端） */
function buildShenzhou(m: SceneMaterials, quality: QualityLevel): ShenzhouParts {
  const group = new THREE.Group();
  group.name = 'shenzhou';

  // 推进舱
  const propulsion = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.5, 20), m.hull);
  propulsion.position.y = -1.4;
  propulsion.castShadow = true;
  group.add(propulsion);

  const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(1.37, 1.37, 0.55, 20), m.gold);
  goldBand.position.y = -1.55;
  group.add(goldBand);

  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 12, 1, true), m.dark);
  nozzle.position.y = -2.3;
  nozzle.rotation.x = Math.PI;
  group.add(nozzle);

  // 返回舱（钟形钝头体）
  const capsule = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.3, 1.3, 20), m.hullDark);
  capsule.position.y = 0.05;
  capsule.castShadow = true;
  group.add(capsule);

  const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.08, 20), m.dark);
  heatShield.position.y = -0.62;
  group.add(heatShield);

  // 轨道舱
  const orbital = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.5, 20), m.hull);
  orbital.position.y = 1.45;
  orbital.castShadow = true;
  group.add(orbital);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.1, 20), m.dark);
  collar.position.y = 0.72;
  group.add(collar);

  // 对接环（对接端）
  const dockAdapter = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.26, 16), m.hullDark);
  dockAdapter.position.y = 2.28;
  group.add(dockAdapter);
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 8, 18), m.dark);
  dockRing.rotation.x = Math.PI / 2;
  dockRing.position.y = 2.42;
  group.add(dockRing);

  // 轨道舱舷窗
  for (const sign of [-1, 1]) {
    const window = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.06), m.window);
    window.position.set(0, 1.75, sign * 1.03);
    group.add(window);
  }

  // 两对太阳翼（推进舱一对 + 轨道舱一对），折叠时 scale.x = 0.08
  const wingGroups: THREE.Group[] = [];
  for (const y of [-1.4, 1.45]) {
    for (const sign of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(sign * 1.18, y, 0);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.1), m.hullDark);
      boom.position.x = sign * 0.22;
      wing.add(boom);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 1.15), m.solar);
      panel.position.x = sign * 1.25;
      wing.add(panel);
      wing.scale.x = 0.08;
      group.add(wing);
      wingGroups.push(wing);
    }
  }

  // RCS 姿控喷流粒子（轨道调整/最终逼近时轻微闪烁）
  const rand = mulberry32(20210617);
  const rcsPositions = new Float32Array(RCS_HIGH * 3);
  for (let i = 0; i < RCS_HIGH; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 1.5 + rand() * 1.3;
    rcsPositions[i * 3] = Math.cos(angle) * radius;
    rcsPositions[i * 3 + 1] = -2 + rand() * 4.2;
    rcsPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const rcsGeometry = new THREE.BufferGeometry();
  rcsGeometry.setAttribute('position', new THREE.BufferAttribute(rcsPositions, 3));
  const rcs = new THREE.Points(
    rcsGeometry,
    new THREE.PointsMaterial({
      color: 0xbfe6ff,
      size: 0.07,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  rcs.frustumCulled = false;
  rcs.geometry.setDrawRange(0, quality === 'high' ? RCS_HIGH : RCS_LOW);
  group.add(rcs);

  return { group, wingGroups, rcs };
}

interface LauncherParts {
  group: THREE.Group;
  plumes: THREE.Group[];
}

/** 长征二号F 简化箭体：芯级 + 四枚助推器 + 尾焰（船箭分离后坠落隐藏） */
function buildLauncher(m: SceneMaterials): LauncherParts {
  const group = new THREE.Group();
  group.name = 'cz-2f';
  const plumes: THREE.Group[] = [];

  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 8, 20), m.hull);
  core.position.y = -6;
  core.castShadow = true;
  group.add(core);
  const corePlume = createPlume(0.7, 3.4, '#ffd7a8');
  corePlume.position.y = -10;
  group.add(corePlume);
  plumes.push(corePlume);

  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(angle) * 1.58;
    const z = Math.sin(angle) * 1.58;
    const booster = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.2, 12), m.hullDark);
    booster.position.set(x, -5.6, z);
    group.add(booster);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 12), m.hullDark);
    nose.position.set(x, -3.1, z);
    group.add(nose);
    const plume = createPlume(0.32, 2.2, '#ffd7a8');
    plume.position.set(x, -7.7, z);
    group.add(plume);
    plumes.push(plume);
  }

  return { group, plumes };
}

export function createShenzhouScene(options: SceneBuildOptions): LevelScene {
  const { quality } = options;
  const root = new THREE.Group();
  root.name = 'scene-shenzhou';

  // 星空
  const stars = createStarfield(STAR_HIGH, 30000, 2021);
  (stars.material as THREE.PointsMaterial).fog = false;
  stars.geometry.setDrawRange(0, quality === 'high' ? STAR_HIGH : STAR_LOW);
  root.add(stars);

  // 地球弧线（大半径球体位于舱体下方）+ 蓝色大气辉光 + 云层
  const earth = createEarth(EARTH_RADIUS, new THREE.Vector3(0, -EARTH_RADIUS, 0));
  (earth.material as THREE.MeshStandardMaterial).fog = false;
  root.add(earth);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS + 26, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0x3b8cff,
      transparent: true,
      opacity: 0.22,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  atmosphere.position.set(0, -EARTH_RADIUS, 0);
  root.add(atmosphere);

  const cloudTexture = createNoiseTexture('#bcd6f0', 0.22, 2021, 256);
  if (cloudTexture) cloudTexture.repeat.set(7, 4);
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS + 7, 48, 32),
    new THREE.MeshStandardMaterial({
      map: cloudTexture ?? undefined,
      color: cloudTexture ? 0xffffff : 0xbfd6f0,
      transparent: true,
      opacity: 0.2,
      roughness: 1,
      metalness: 0,
      depthWrite: false
    })
  );
  clouds.position.set(0, -EARTH_RADIUS, 0);
  root.add(clouds);

  const materials = createMaterials(createMetalTexture(2021));

  // 舱体组合：天和核心舱固定在远处，神舟飞船从停泊/远距离逐步平移靠拢
  const pairGroup = new THREE.Group();
  pairGroup.name = 'orbital-pair';
  root.add(pairGroup);

  const tianhe = buildTianhe(materials);
  pairGroup.add(tianhe.group);

  const shenzhouParts = buildShenzhou(materials, quality);
  const shenzhou = shenzhouParts.group;
  pairGroup.add(shenzhou);

  const launcherParts = buildLauncher(materials);
  pairGroup.add(launcherParts.group);

  // 对接闪光
  const dockFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xdff2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  dockFlash.position.set(0, 0, TIANHE_Z + DOCK_PORT_Z + 0.1);
  pairGroup.add(dockFlash);

  // 进驻乘组示意光点（舱门开启后从神舟对接端移入天和）
  const crewMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe4a3 })
  );
  crewMarker.visible = false;
  pairGroup.add(crewMarker);

  // 灯光全局复用：太阳跟随飞船，保证近地轨道段光照稳定
  const { sun } = options.lights;
  const applyLighting = (): void => {
    sun.intensity = 2.3;
    sun.color.set('#fff8ea');
    setSunShadowBounds(options.lights, 40, 60, -20);
  };
  applyLighting();

  // 一次性动画状态
  let localTime = 0;
  let engineOn = false;
  let separated = false;
  let sepDrift = 0;
  let attitudeBlend = 0;
  let deployed = false;
  let wingDeploy = 0;
  let docked = false;
  let dockProgress = 0;
  let flashTimer = 0;
  let hatchOpen = false;
  let hatchProgress = 0;
  let crewTimer = -1;
  let rcsOpacity = 0;
  let pilotX = 0;
  let pilotY = 0;

  // 复用对象
  const ascentEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const ascentQuat = new THREE.Quaternion();
  const orbitQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const focusWorld = new THREE.Vector3();
  const shenzhouHatch = new THREE.Vector3();
  const tianheHatch = new THREE.Vector3();

  const framing = makeFraming({
    follow: new THREE.Vector3(10, 5.5, 15),
    chase: new THREE.Vector3(0, 6, -12),
    cinematic: new THREE.Vector3(9, 4.5, -10),
    pad: new THREE.Vector3(18, 12, 46),
    cockpit: new THREE.Vector3(0, 1.5, 0.8),
    cockpitLook: new THREE.Vector3(0, 0.2, -12),
    cinematics: {
      separation: new THREE.Vector3(7, 4.5, 11),
      guidance: new THREE.Vector3(10, 5.5, 14),
      parking: new THREE.Vector3(7, 3.8, 11),
      approach: new THREE.Vector3(6, 3, 9.5),
      dock: new THREE.Vector3(4.5, 2.6, 7.5),
      hatch: new THREE.Vector3(5, 2.8, 8)
    },
    lookHeight: 1.4,
    minDistance: 4.5
  });

  return {
    root,
    focus: shenzhou,
    framing,
    update(state: SceneState, dt: number): void {
      localTime += dt;
      const { telemetry, clock } = state;
      const pilotTargetX = state.pilot?.active ? (state.pilot.axes[0]?.offset ?? 0) : 0;
      const pilotTargetY = state.pilot?.active ? (state.pilot.axes[1]?.offset ?? 0) : 0;
      if (!state.paused) {
        pilotX = THREE.MathUtils.damp(pilotX, pilotTargetX, 8, dt);
        pilotY = THREE.MathUtils.damp(pilotY, pilotTargetY, 8, dt);
      }

      // 练习模式从后续阶段直接开始时的兜底：按任务时钟补齐已发生的事件
      if (clock >= 160) separated = true;
      if (clock >= 210) deployed = true;
      if (clock >= 560) docked = true;

      // 轨道高度（视觉压缩）：发射时贴近地表，入轨约 390 km 对应约 334 单位
      const altitudeVisual = 22 + Math.max(0, telemetry.altitude) * 0.0008;
      pairGroup.position.set(0, altitudeVisual, 0);

      // 姿态：上升段随俯仰倾斜，船箭分离后平滑转到对接姿态（对接端朝 -z）
      ascentEuler.set(0, 0, -THREE.MathUtils.degToRad(telemetry.pitch));
      ascentQuat.setFromEuler(ascentEuler);
      attitudeBlend = THREE.MathUtils.damp(attitudeBlend, separated ? 1 : 0, 2.2, dt);
      shenzhou.quaternion.copy(ascentQuat).slerp(orbitQuat, attitudeBlend);

      // 对接/锁紧进度（驱动间距、灯色、对接环收拢）
      dockProgress = THREE.MathUtils.damp(dockProgress, docked ? 1 : 0, 2.6, dt);

      // 相对位置：远距离导引 → 停泊点 → 最终逼近 → 平移靠拢直到贴合
      const lateral = lateralFor(clock);
      const gap = THREE.MathUtils.lerp(gapFor(clock), CONTACT_GAP, dockProgress);
      if (separated) {
        shenzhou.position.set(
          lateral.x * (1 - dockProgress),
          lateral.y * (1 - dockProgress),
          gap - FAR_GAP
        );
        shenzhou.position.x += pilotX * 1.1;
        shenzhou.position.y += pilotY * 1.1;
      } else {
        shenzhou.position.set(0, 0, 0);
      }

      // 长征二号F 箭体：上升段与飞船同姿态，分离后向后下方坠落并隐藏
      if (separated) {
        sepDrift = Math.min(1, sepDrift + dt * 0.5);
        if (clock > 200 && sepDrift < 0.9) sepDrift = 0.95;
      }
      launcherParts.group.position.set(
        shenzhou.position.x - sepDrift * 4.5,
        shenzhou.position.y - sepDrift * 9,
        shenzhou.position.z + sepDrift * 6
      );
      launcherParts.group.quaternion.copy(shenzhou.quaternion);
      launcherParts.group.visible = !separated || sepDrift < 0.95;

      // 尾焰：起飞至船箭分离
      const powered = (engineOn || clock >= 0) && clock < 150 && !separated;
      for (const plume of launcherParts.plumes) {
        plume.visible = powered;
        if (powered) {
          const flicker = 0.85 + 0.15 * Math.sin(localTime * 22 + plume.position.x);
          plume.scale.setScalar(0.85 + flicker * 0.3);
        }
      }

      // 神舟太阳翼：分离后展开；天和柔性太阳翼缓慢对日转动
      wingDeploy = THREE.MathUtils.damp(wingDeploy, deployed ? 1 : 0, 2.2, dt);
      for (const wing of shenzhouParts.wingGroups) {
        wing.scale.x = 0.08 + 0.92 * wingDeploy;
      }
      tianhe.wingGroups.forEach((wing, index) => {
        wing.rotation.y = Math.sin(localTime * 0.08 + index * Math.PI) * 0.16;
      });

      // 对接机构：导向瓣旋转收拢，锁紧指示灯由青变绿
      tianhe.dockPort.rotation.z = localTime * 0.06;
      tianhe.dockPort.scale.setScalar(1 - dockProgress * 0.08);
      (tianhe.lockLight.material as THREE.MeshBasicMaterial).color.set(
        dockProgress > 0.5 ? '#4ade80' : '#7dd3fc'
      );

      // 舱门开启与乘组进驻
      hatchProgress = THREE.MathUtils.damp(hatchProgress, hatchOpen ? 1 : 0, 2.2, dt);
      tianhe.hatchRing.scale.setScalar(1 + hatchProgress * 0.35);
      (tianhe.hatchGlow.material as THREE.SpriteMaterial).opacity = hatchProgress * 0.85;
      if (crewTimer >= 0) {
        crewTimer += dt;
        const p = THREE.MathUtils.clamp(crewTimer / 2.4, 0, 1);
        const eased = p * p * (3 - 2 * p);
        crewMarker.visible = true;
        shenzhouHatch
          .set(0, SHENZHOU_HALF, 0)
          .applyQuaternion(shenzhou.quaternion)
          .add(shenzhou.position);
        tianheHatch.set(0, 0, TIANHE_Z + DOCK_PORT_Z + 0.2);
        crewMarker.position.copy(shenzhouHatch).lerp(tianheHatch, eased);
      }

      // 对接闪光
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt * 1.3);
        const flashMaterial = dockFlash.material as THREE.MeshBasicMaterial;
        flashMaterial.opacity = flashTimer * 0.9;
        dockFlash.scale.setScalar(1 + (1 - flashTimer) * 3);
      }

      // 姿控喷流粒子：远距离导引与最终逼近时可见
      const rcsOn =
        separated && ((clock >= 170 && clock < 340) || (clock >= 450 && clock < 548));
      rcsOpacity = THREE.MathUtils.damp(rcsOpacity, rcsOn ? 0.6 : 0, 4, dt);
      (shenzhouParts.rcs.material as THREE.PointsMaterial).opacity = rcsOpacity;

      // 天和在入轨后才进入视野
      tianhe.group.visible = clock >= 140;

      // 地球缓慢自转与云层漂移（表现轨道运动），星空极慢转动
      const spin = telemetry.downrange * 1.3e-8 + localTime * 0.0015;
      earth.rotation.y = spin;
      clouds.rotation.y = spin * 1.08 + localTime * 0.0006;
      stars.rotation.y = localTime * 0.0012;

      // 太阳跟随飞船
      shenzhou.getWorldPosition(focusWorld);
      sun.position.set(focusWorld.x - 420, focusWorld.y + 620, focusWorld.z + 380);
      sun.target.position.copy(focusWorld);
      sun.target.updateMatrixWorld();
    },
    action(action: StageAction): void {
      if (action === 'ignition' || action === 'liftoff') {
        engineOn = true;
      }
      if (action === 'ship-sep') {
        separated = true;
      }
      if (action === 'solar-deploy') {
        deployed = true;
      }
      if (action === 'orbit-adjust' || action === 'approach') {
        // RCS 由时钟区间驱动；同步置位以兼容练习模式从后续阶段开始
        separated = true;
      }
      if (action === 'dock') {
        docked = true;
        flashTimer = 1;
      }
      if (action === 'hatch-open') {
        hatchOpen = true;
      }
      if (action === 'crew-enter') {
        if (crewTimer < 0) crewTimer = 0;
        crewMarker.visible = true;
      }
    },
    reset(): void {
      engineOn = false;
      separated = false;
      sepDrift = 0;
      attitudeBlend = 0;
      deployed = false;
      wingDeploy = 0;
      docked = false;
      dockProgress = 0;
      flashTimer = 0;
      hatchOpen = false;
      hatchProgress = 0;
      crewTimer = -1;
      rcsOpacity = 0;
      pilotX = 0;
      pilotY = 0;
      shenzhou.quaternion.identity();
      shenzhou.position.set(0, 0, 0);
      for (const wing of shenzhouParts.wingGroups) wing.scale.x = 0.08;
      launcherParts.group.visible = true;
      launcherParts.group.position.set(0, 0, 0);
      launcherParts.group.quaternion.identity();
      for (const plume of launcherParts.plumes) plume.visible = false;
      crewMarker.visible = false;
      (dockFlash.material as THREE.MeshBasicMaterial).opacity = 0;
      dockFlash.scale.setScalar(1);
      (tianhe.hatchGlow.material as THREE.SpriteMaterial).opacity = 0;
      tianhe.hatchRing.scale.setScalar(1);
      tianhe.dockPort.scale.setScalar(1);
      (tianhe.lockLight.material as THREE.MeshBasicMaterial).color.set('#7dd3fc');
      (shenzhouParts.rcs.material as THREE.PointsMaterial).opacity = 0;
      // 重挂时恢复本关太阳方向/强度与阴影视锥（灯光对象由渲染器全局共享）
      applyLighting();
    },
    setQuality(level: QualityLevel): void {
      // 降档立即裁剪已加载的星空与 RCS 粒子（不等下次建关）
      stars.geometry.setDrawRange(0, level === 'high' ? STAR_HIGH : STAR_LOW);
      shenzhouParts.rcs.geometry.setDrawRange(0, level === 'high' ? RCS_HIGH : RCS_LOW);
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    },
    describe(): string {
      return '神舟十二号 · 天和核心舱 + 神舟飞船 + 近地轨道地球与大气辉光（程序化建模）';
    }
  };
}
