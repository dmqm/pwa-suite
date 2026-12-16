/**
 * 天问一号 · 祝融号火星着陆场景：
 * 赭红色火星地表与尘霾天空、环形山/岩石/远山、着陆平台（着陆巡视器）、
 * 祝融号火星车（车体、蝴蝶形太阳翼、桅杆相机、六轮）、进入段的防热大底与背罩/降落伞、
 * 悬停反推火焰与着陆扬尘。
 *
 * 尺度：1 单位 = 5 m（着陆巡视器约 3 m 级，适度放大细节以便辨识）；
 * 高度按 SCALE = 0.2 单位/米 压缩，航程按 DR_SCALE = 0.002 单位/米 另行压缩，
 * 着陆点定在 x = 0（对应剖面末段 downrange = 310000 m）。
 * 场景外观与动作均由任务时钟、遥测（高度/速度/俯仰/航程）与阶段动作共同驱动。
 */

import * as THREE from 'three';
import type { LevelScene, SceneBuildOptions, SceneState } from './types.ts';
import type { StageAction } from '../missions/types.ts';
import type { QualityLevel } from '../engine/quality.ts';
import { makeFraming } from '../engine/camera.ts';
import { setSunShadowBounds } from '../engine/lights.ts';
import {
  createGlowTexture,
  createPlume,
  createStarfield,
  disposeObject3D,
  mulberry32
} from './common.ts';

const SCALE = 0.2;
const DR_SCALE = 0.002;
/** 与 missions/tianwen.ts 剖面末段 downrange 一致：着陆时场景 x = 0 */
const LANDING_DOWNRANGE = 310000;
/** 星空与扬尘数量：几何按高画质建，低画质用 drawRange 立即裁剪 */
const STAR_HIGH = 1200;
const STAR_LOW = 300;
const DUST_HIGH = 360;
const DUST_LOW = 90;
const ROCK_HIGH = 90;
const ROCK_LOW = 28;
const CRATER_COUNT = 20;
const CRATER_LOW = 8;
/** 祝融号在着陆平台上的初始位置与驶上火星表面后的高度（相对着陆器局部坐标） */
const ROVER_DECK_Y = 0.56;
/** 着陆器模型整体下沉 0.1，使着陆（高度 0.5 m ≈ 0.1 单位）时脚垫/车轮正好贴地 */
const LANDER_DROP = -0.1;

function makeCanvas(
  size: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

/** 火星尘霾天空：顶部暗赭、地平线暖橙的竖向渐变（贴在天穹内侧） */
function createMarsSkyTexture(): THREE.Texture | null {
  const surface = makeCanvas(256);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#2c1511');
  gradient.addColorStop(0.4, '#6d311d');
  gradient.addColorStop(0.72, '#b2643c');
  gradient.addColorStop(1, '#d99562');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(415);
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(255,214,170,${0.02 + rand() * 0.04})`;
    ctx.beginPath();
    ctx.ellipse(rand() * 256, 120 + rand() * 120, 30 + rand() * 70, 4 + rand() * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 火星地表：赭红基底 + 色斑 + 颗粒 + 环形山纹理 */
function createMarsGroundTexture(): THREE.Texture | null {
  const surface = makeCanvas(512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const rand = mulberry32(2021);
  const base = ctx.createLinearGradient(0, 0, 512, 512);
  base.addColorStop(0, '#9a4526');
  base.addColorStop(0.5, '#b25a30');
  base.addColorStop(1, '#87391f');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  // 大块明暗色斑
  for (let i = 0; i < 150; i += 1) {
    const light = rand() > 0.5;
    ctx.fillStyle = light
      ? `rgba(214,132,86,${0.05 + rand() * 0.12})`
      : `rgba(86,36,20,${0.05 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(
      rand() * 512,
      rand() * 512,
      12 + rand() * 62,
      8 + rand() * 38,
      rand() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  // 细颗粒
  for (let i = 0; i < 1800; i += 1) {
    const v = rand() * 0.16;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,220,180,${v})` : `rgba(40,16,8,${v})`;
    ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 3, 1 + rand() * 3);
  }
  // 贴图上的小环形山
  for (let i = 0; i < 26; i += 1) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const r = 3 + rand() * 16;
    const rim = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.15, cx, cy, r);
    rim.addColorStop(0, 'rgba(74,30,16,0.55)');
    rim.addColorStop(0.72, 'rgba(108,46,25,0.35)');
    rim.addColorStop(0.9, 'rgba(222,150,102,0.5)');
    rim.addColorStop(1, 'rgba(222,150,102,0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(64, 64);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function smooth01(value: number): number {
  const t = THREE.MathUtils.clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

/** 着陆巡视器（着陆平台 + 坡道 + 祝融号火星车） */
function buildLander(): {
  group: THREE.Group;
  rover: THREE.Group;
  wheels: THREE.Group[];
  ramps: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'tianwen-lander';
  group.position.y = LANDER_DROP;

  const hull = new THREE.MeshStandardMaterial({ color: 0xe8dfd0, metalness: 0.35, roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9902e, metalness: 0.75, roughness: 0.42 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.75, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0.4, roughness: 0.75 });
  const solar = new THREE.MeshStandardMaterial({
    color: 0x1d3f8a,
    metalness: 0.45,
    roughness: 0.3,
    emissive: new THREE.Color(0x0a1a3a),
    emissiveIntensity: 0.35
  });

  // 着陆平台：八边形本体 + 金色顶板
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.18, 8), hull);
  platform.position.y = 0.29;
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.03, 8), gold);
  deck.position.y = 0.395;
  group.add(deck);

  // 四条着陆腿 + 脚垫（缓冲机构）
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.26, 6), silver);
    leg.position.set(Math.cos(angle) * 0.38, 0.11, Math.sin(angle) * 0.38);
    leg.rotation.z = Math.cos(angle) * 0.42;
    leg.rotation.x = -Math.sin(angle) * 0.42;
    leg.castShadow = true;
    group.add(leg);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.035, 10), silver);
    pad.position.set(Math.cos(angle) * 0.48, 0.02, Math.sin(angle) * 0.48);
    pad.castShadow = true;
    group.add(pad);
  }

  // 着陆平台反推发动机喷管（朝下）
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.17, 0.2, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x3a3430,
      metalness: 0.6,
      roughness: 0.5,
      side: THREE.DoubleSide
    })
  );
  nozzle.position.y = 0.16;
  group.add(nozzle);

  // 平台侧面金色隔热包覆与小型天线
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.465, 0.055, 8), gold);
  belt.position.y = 0.26;
  group.add(belt);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 5), silver);
  antenna.position.set(0.3, 0.48, -0.18);
  group.add(antenna);

  // 驶离坡道（着陆后才展开）
  const ramps = new THREE.Group();
  ramps.name = 'rover-ramps';
  ramps.visible = false;
  const railGeometry = new THREE.BoxGeometry(0.06, 0.025, 0.92);
  for (const sx of [-0.17, 0.17]) {
    const rail = new THREE.Mesh(railGeometry.clone(), silver);
    rail.position.set(sx, 0.21, 0.78);
    rail.rotation.x = 0.42;
    rail.castShadow = true;
    ramps.add(rail);
  }
  for (let i = 0; i < 5; i += 1) {
    const f = -0.36 + i * 0.18;
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.05), hull);
    rung.position.set(0, 0.21 - f * 0.42, 0.78 + f * 0.9);
    rung.rotation.x = 0.42;
    ramps.add(rung);
  }
  group.add(ramps);

  // 祝融号火星车：车体 + 蝴蝶形太阳翼 + 桅杆相机 + 六轮
  const rover = new THREE.Group();
  rover.name = 'zhurong-rover';
  rover.position.set(0, ROVER_DECK_Y, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.56), hull);
  body.castShadow = true;
  rover.add(body);
  const topFoil = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.48), gold);
  topFoil.position.y = 0.08;
  rover.add(topFoil);

  // 蝴蝶形太阳翼（四片）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.015, 0.24), solar);
      wing.position.set(sx * 0.32, 0.11, sz * 0.14);
      wing.rotation.z = sx * 0.2;
      wing.rotation.y = sx * sz * 0.12;
      wing.castShadow = true;
      rover.add(wing);
    }
  }

  // 桅杆与双目相机
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 6), silver);
  mast.position.set(0, 0.18, 0.2);
  rover.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.06), hull);
  head.position.set(0, 0.32, 0.21);
  rover.add(head);
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), dark);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(sx * 0.032, 0.32, 0.245);
    rover.add(lens);
  }

  // 六轮：每个轮子放在可绕轮轴滚转的 pivot 里
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x1c1a19,
    metalness: 0.3,
    roughness: 0.85
  });
  const wheels: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    for (const z of [-0.2, 0, 0.2]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.24, -0.09, z);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.055, 12), wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      pivot.add(wheel);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.02), silver);
      pivot.add(spoke);
      rover.add(pivot);
      wheels.push(pivot);
    }
  }
  group.add(rover);

  return { group, rover, wheels, ramps };
}

/** 环绕器（两器分离后逐渐远离，仅在任务前段可见） */
function buildOrbiter(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'tianwen-orbiter';
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6cbb8,
    metalness: 0.55,
    roughness: 0.45
  });
  const panelMaterial = new THREE.MeshStandardMaterial({
    color: 0x1c356e,
    metalness: 0.4,
    roughness: 0.35,
    emissive: new THREE.Color(0x081530),
    emissiveIntensity: 0.3
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12), bodyMaterial);
  body.rotation.z = Math.PI / 2;
  group.add(body);
  for (const sz of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.72), panelMaterial);
    panel.position.set(0, 0, sz * 0.62);
    group.add(panel);
  }
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.1, 12, 1, true), bodyMaterial);
  dish.position.set(0, 0.2, 0);
  dish.rotation.x = Math.PI;
  group.add(dish);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5), bodyMaterial);
  mast.position.set(0, 0.1, 0);
  group.add(mast);
  return group;
}

export function createTianwenScene(options: SceneBuildOptions): LevelScene {
  const { quality } = options;
  const root = new THREE.Group();
  root.name = 'scene-tianwen';
  const rand = mulberry32(2021);

  // ---------- 天空 / 星空 / 火星地表 ----------
  const skyTexture = createMarsSkyTexture();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60000, 32, 16),
    new THREE.MeshBasicMaterial({
      map: skyTexture ?? undefined,
      color: skyTexture ? 0xffffff : 0xb56a42,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    })
  );
  sky.name = 'mars-sky';
  sky.renderOrder = -10;
  root.add(sky);

  const stars = createStarfield(STAR_HIGH, 45000, 2021);
  const starMaterial = stars.material as THREE.PointsMaterial;
  starMaterial.transparent = true;
  starMaterial.opacity = 0;
  starMaterial.depthTest = false;
  starMaterial.depthWrite = false;
  starMaterial.fog = false;
  stars.renderOrder = -9;
  stars.visible = false;
  root.add(stars);

  const groundTexture = createMarsGroundTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80000, 80000),
    new THREE.MeshStandardMaterial({
      map: groundTexture ?? undefined,
      color: groundTexture ? 0xffffff : 0x9a4526,
      roughness: 1,
      metalness: 0
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'mars-ground';
  root.add(ground);

  // 环形山（近处与中景，避开着陆区中心半径 9 单位）
  const craterFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0x6d2f1c,
    roughness: 1,
    metalness: 0
  });
  const craterRimMaterial = new THREE.MeshStandardMaterial({
    color: 0xc57a4e,
    roughness: 1,
    metalness: 0
  });
  const craters = new THREE.Group();
  craters.name = 'craters';
  for (let i = 0; i < CRATER_COUNT; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 18 + rand() * 210;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const radius = 3 + rand() * 15;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.86, 20), craterFloorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, 0.035, z);
    floor.receiveShadow = true;
    craters.add(floor);
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.86, radius, 20),
      craterRimMaterial
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(x, 0.045, z);
    craters.add(rim);
  }
  root.add(craters);

  // 远山：低多边形锥体，靠尘霾融进地平线
  const hills = new THREE.Group();
  hills.name = 'hills';
  const hillMaterial = new THREE.MeshStandardMaterial({
    color: 0x8f4428,
    roughness: 1,
    metalness: 0,
    flatShading: true
  });
  const hillSpots: Array<[number, number, number, number]> = [
    [-340, -260, 70, 20],
    [260, -380, 95, 26],
    [430, -120, 60, 16],
    [-180, -460, 110, 24],
    [40, -540, 80, 18],
    [-520, -60, 65, 15]
  ];
  for (const [x, z, radius, height] of hillSpots) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 10), hillMaterial);
    hill.position.set(x, height / 2 - 2, z);
    hills.add(hill);
  }
  root.add(hills);

  // 岩石（InstancedMesh，低画质减少实例数）
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x7d3b24,
    roughness: 1,
    flatShading: true
  });
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, ROCK_HIGH);
  rocks.name = 'rocks';
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ROCK_HIGH; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 11 + rand() * 220;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const size = 0.16 + rand() * 0.95;
    dummy.position.set(x, size * 0.38, z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(size, size * (0.55 + rand() * 0.35), size * (0.7 + rand() * 0.5));
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  root.add(rocks);

  // ---------- 着陆巡视器 / 降落伞 / 防热大底 / 背罩 ----------
  const craft = new THREE.Group();
  craft.name = 'tianwen-entry-vehicle';
  root.add(craft);

  const shellMaterial = new THREE.MeshStandardMaterial({
    color: 0xe4d7c3,
    metalness: 0.2,
    roughness: 0.62
  });
  const backshell = new THREE.Group();
  backshell.name = 'backshell';
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 0.62, 16), shellMaterial);
  shell.position.y = 0.46;
  shell.castShadow = true;
  backshell.add(shell);
  const shellCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0xc9902e, metalness: 0.65, roughness: 0.45 })
  );
  shellCap.position.y = 0.795;
  backshell.add(shellCap);

  // 降落伞：浅穹顶伞衣 + 橙色伞缘 + 伞绳（挂在背罩顶部）
  const chute = new THREE.Group();
  chute.name = 'parachute';
  chute.visible = false;
  const canopyMaterial = new THREE.MeshStandardMaterial({
    color: 0xf3e7d2,
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide
  });
  const canopyPolar = Math.PI * 0.34;
  const canopyRadius = 1.9;
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(canopyRadius, 20, 8, 0, Math.PI * 2, 0, canopyPolar),
    canopyMaterial
  );
  canopy.scale.y = 0.5;
  canopy.position.y = 3.0;
  canopy.castShadow = true;
  chute.add(canopy);
  const rimRadius = canopyRadius * Math.sin(canopyPolar);
  const rimY = 3.0 + canopyRadius * Math.cos(canopyPolar) * 0.5;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(rimRadius, 0.05, 6, 24),
    new THREE.MeshStandardMaterial({
      color: 0xe07a3f,
      roughness: 0.85,
      metalness: 0,
      side: THREE.DoubleSide
    })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = rimY;
  chute.add(rim);
  const linePoints: number[] = [];
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    linePoints.push(Math.cos(angle) * rimRadius, rimY, Math.sin(angle) * rimRadius, 0, 0.8, 0);
  }
  const linesGeometry = new THREE.BufferGeometry();
  linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePoints, 3));
  const chuteLines = new THREE.LineSegments(
    linesGeometry,
    new THREE.LineBasicMaterial({ color: 0xd9c9b2, transparent: true, opacity: 0.8 })
  );
  chute.add(chuteLines);
  backshell.add(chute);
  craft.add(backshell);

  // 防热大底（进入段朝下，抛离后翻滚下坠）
  const heatShield = new THREE.Group();
  heatShield.name = 'heatshield';
  const heatShieldMaterial = new THREE.MeshStandardMaterial({
    color: 0x35251f,
    roughness: 0.85,
    metalness: 0.15,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0
  });
  const shieldDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.62, 0.09, 20),
    heatShieldMaterial
  );
  shieldDisc.position.y = 0.12;
  shieldDisc.castShadow = true;
  heatShield.add(shieldDisc);
  const shieldLip = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.035, 6, 24), heatShieldMaterial);
  shieldLip.rotation.x = Math.PI / 2;
  shieldLip.position.y = 0.15;
  heatShield.add(shieldLip);
  craft.add(heatShield);

  // 着陆平台 + 祝融号
  const landerParts = buildLander();
  const lander = landerParts.group;
  lander.visible = false;
  craft.add(lander);

  // 进入段等离子鞘光晕 + 上方尾迹
  const plasma = new THREE.Group();
  plasma.name = 'entry-plasma';
  plasma.visible = false;
  const plasmaTexture = createGlowTexture('#ff9a4d', 0.72);
  if (plasmaTexture) {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: plasmaTexture,
        color: 0xffc38a,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9
      })
    );
    glow.scale.set(3.2, 3.2, 1);
    glow.position.y = 0.15;
    plasma.add(glow);
  }
  const plasmaTrail = createPlume(0.5, 3.2, '#ff8a3d');
  plasmaTrail.rotation.x = Math.PI;
  plasmaTrail.position.y = 0.35;
  plasma.add(plasmaTrail);
  craft.add(plasma);

  // 反推发动机尾焰（背罩分离后工作到着陆）
  const plume = createPlume(0.3, 1.6, '#ffc27a');
  plume.position.y = 0.02;
  plume.visible = false;
  craft.add(plume);

  // 环绕器（世界坐标，与着陆巡视器分离后远离）
  const orbiter = buildOrbiter();
  root.add(orbiter);

  // 着陆扬尘（高画质几何，低画质用 drawRange 裁剪）
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(DUST_HIGH * 3);
  for (let i = 0; i < DUST_HIGH; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand()) * 2.0;
    dustPositions[i * 3] = Math.cos(angle) * radius;
    dustPositions[i * 3 + 1] = rand() * 0.45;
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustTexture = createGlowTexture('#e2b088', 0.82);
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xdba273,
      size: 0.4,
      map: dustTexture ?? undefined,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  );
  dust.name = 'landing-dust';
  dust.visible = false;
  root.add(dust);

  // 灯光：太阳跟随飞行器，按本关尺度重设阴影视锥
  const { sun } = options.lights;
  const applyLighting = (): void => {
    sun.intensity = 2.3;
    sun.color.set('#ffe2c4');
    setSunShadowBounds(options.lights, 45, 70, -25);
  };
  applyLighting();

  const fog = new THREE.FogExp2(0xc47a50, 0.00035);

  // ---------- 一次性动画状态 ----------
  let localTime = 0;
  let separated = false;
  let sepProgress = 0;
  let chuteDeployed = false;
  let chuteGrow = 0;
  let heatshieldDetached = false;
  let heatTimer = 0;
  let backshellDetached = false;
  let backTimer = 0;
  let hoverEngaged = false;
  let landed = false;
  let dustTimer = 0;
  let roverRolling = false;
  let roverProgress = 0;
  let pilotOffset = 0;

  const framing = makeFraming({
    follow: new THREE.Vector3(6.2, 2.8, 8.6),
    chase: new THREE.Vector3(0, 2.6, -7.4),
    cinematic: new THREE.Vector3(6.6, 2.6, 6.4),
    pad: new THREE.Vector3(7.5, 3.4, 9.0),
    cockpit: new THREE.Vector3(0.26, 0.78, 0.5),
    cockpitLook: new THREE.Vector3(0, -0.8, 3.0),
    cinematics: {
      separation: new THREE.Vector3(5.4, 2.4, 6.6),
      chute: new THREE.Vector3(7.0, 4.6, 7.8),
      backshell: new THREE.Vector3(6.8, 3.0, 6.6),
      hover: new THREE.Vector3(6.4, 2.4, 7.2),
      touchdown: new THREE.Vector3(5.2, 1.5, 5.8),
      rover: new THREE.Vector3(4.8, 1.9, 5.6)
    },
    lookHeight: 0.75,
    minDistance: 2.6
  });

  const applyQuality = (level: QualityLevel): void => {
    stars.geometry.setDrawRange(0, level === 'high' ? STAR_HIGH : STAR_LOW);
    dust.geometry.setDrawRange(0, level === 'high' ? DUST_HIGH : DUST_LOW);
    rocks.count = level === 'high' ? ROCK_HIGH : ROCK_LOW;
    craters.children.forEach((child, index) => {
      child.visible = level === 'high' || index < CRATER_LOW * 2;
    });
    hills.visible = level === 'high';
  };
  applyQuality(quality);

  return {
    root,
    focus: craft,
    framing,
    fog,
    update(state: SceneState, dt: number): void {
      localTime += dt;
      const { telemetry, clock } = state;
      const altitude = Math.max(0, telemetry.altitude);
      const x = (telemetry.downrange - LANDING_DOWNRANGE) * DR_SCALE;
      const y = altitude * SCALE;
      const pilotTarget = state.pilot?.active ? (state.pilot.axes[0]?.offset ?? 0) : 0;
      if (!state.paused) pilotOffset = THREE.MathUtils.damp(pilotOffset, pilotTarget, 8, dt);

      // 阶段状态：动作标记优先；从中间阶段练习进入时按任务时钟回退到对应阶段
      const pastHover = clock >= 430;
      const backDetached = backshellDetached || pastHover;
      const landedNow = landed || altitude <= 1 || clock >= 600;
      const chuteActive = chuteDeployed || clock >= 180;

      // 两器分离：环绕器平滑远离并缩小
      if (!separated && clock >= 0) sepProgress = 1;
      else sepProgress = THREE.MathUtils.damp(sepProgress, separated ? 1 : 0, 1.4, dt);

      // 降落伞打开动画
      if (chuteActive) chuteGrow = Math.min(1, chuteGrow + dt * 1.6);
      chute.visible = chuteActive && chuteGrow > 0.01;
      if (chute.visible) {
        const ease = 1 - Math.pow(1 - chuteGrow, 3);
        chute.scale.setScalar(0.35 + ease * 0.65);
      }

      // 防热大底 / 背罩分离后的翻滚与远离
      if (heatshieldDetached && heatTimer < 1) heatTimer = Math.min(1, heatTimer + dt * 0.28);
      if (backshellDetached && backTimer < 1) backTimer = Math.min(1, backTimer + dt * 0.24);
      heatShield.position.set(-heatTimer * 2.2, 0.12 - heatTimer * 7.5, heatTimer * 1.4);
      heatShield.rotation.set(heatTimer * 1.8, 0, heatTimer * 1.2);
      heatShield.visible = !pastHover && heatTimer < 0.99;
      backshell.position.set(backTimer * 2.4, backTimer * 5.5, -backTimer * 2.0);
      backshell.rotation.set(backTimer * 0.5, 0, backTimer * 0.35);
      backshell.visible = !pastHover && backTimer < 0.99;

      lander.visible = backDetached || landedNow;
      landerParts.ramps.visible = landedNow;

      // 飞行器位置、姿态（伞降段带轻微摆动；俯仰来自遥测）
      craft.position.set(x, y, pilotOffset * 2.2);
      const sway = chuteActive && !backDetached ? Math.sin(localTime * 1.5) * 0.035 : 0;
      craft.rotation.z =
        -THREE.MathUtils.degToRad(telemetry.pitch) + sway + pilotOffset * 0.08;
      craft.rotation.x = chuteActive && !backDetached ? Math.sin(localTime * 1.1 + 0.7) * 0.025 : 0;

      // 进入段等离子鞘 / 防热大底烧蚀发光
      const plasmaActive = clock >= 0 && clock < 180 && altitude > 12000 && telemetry.velocity > 600;
      plasma.visible = plasmaActive;
      if (plasmaActive) {
        const heat = THREE.MathUtils.clamp(telemetry.velocity / 4800, 0.35, 1);
        heatShieldMaterial.emissive.setRGB(1, 0.38 + heat * 0.2, 0.12);
        heatShieldMaterial.emissiveIntensity =
          0.5 + heat * 1.4 + Math.sin(localTime * 24) * 0.12;
        plasma.scale.setScalar(0.8 + heat * 0.35);
      } else {
        heatShieldMaterial.emissiveIntensity = 0;
      }

      // 悬停反推：背罩分离后点火，直到触地/关机
      const engineOn = backDetached && !landedNow;
      plume.visible = engineOn;
      if (engineOn) {
        const flicker = 0.88 + Math.sin(localTime * 32) * 0.07;
        const altitudeFactor = THREE.MathUtils.clamp(1 - altitude / 4000, 0.45, 1.15);
        plume.scale.set(
          0.8 + altitudeFactor * 0.25,
          (0.6 + altitudeFactor * 1.1) * flicker,
          0.8 + altitudeFactor * 0.25
        );
      }

      // 祝融号驶离着陆平台：沿坡道下行后驶上火星表面
      if (roverRolling && roverProgress < 1) {
        roverProgress = Math.min(1, roverProgress + dt / 3.2);
      }
      const roverTravel = smooth01(roverProgress) * 2.2;
      const rampDrop = Math.min(1, Math.max(0, (roverTravel - 0.36) / 0.84));
      const roverBottom = 0.405 - rampDrop * 0.405;
      landerParts.rover.position.set(0, roverBottom + 0.155, roverTravel);
      for (const wheel of landerParts.wheels) {
        wheel.rotation.x = roverTravel * 5;
      }

      // 着陆扬尘：近地面反推时持续扬起，触地瞬间爆发
      let dustOpacity = 0;
      if (engineOn && altitude < 140) {
        dustOpacity = THREE.MathUtils.clamp((140 - altitude) / 110, 0, 1) * 0.65;
        if (hoverEngaged) dustOpacity = Math.max(dustOpacity, 0.35);
      }
      if (dustTimer > 0) {
        dustTimer = Math.max(0, dustTimer - dt * 0.45);
        dustOpacity = Math.max(dustOpacity, Math.min(0.9, dustTimer * 0.9));
        dust.scale.setScalar(1 + (1 - dustTimer) * 2.6);
      } else {
        dust.scale.setScalar(1);
      }
      const dustMaterial = dust.material as THREE.PointsMaterial;
      dustMaterial.opacity = dustOpacity;
      dust.visible = dustOpacity > 0.01;
      dust.position.set(x, 0.16, 0);

      // 环绕器：分离前伴随飞行，分离后远离并缩小
      orbiter.position.set(
        x + 1.1 + sepProgress * 7,
        y + 0.45 + sepProgress * 2.4,
        0.5 + sepProgress * 1.5
      );
      orbiter.scale.setScalar(1 - sepProgress * 0.45);
      orbiter.rotation.y = localTime * 0.25;
      orbiter.visible = sepProgress < 0.98;

      // 太阳跟随（保证飞行器与着陆点有稳定的方向光与阴影）
      sun.position.set(x - 40, y + 55, 30);
      sun.target.position.set(x, y, 0);
      sun.target.updateMatrixWorld();

      // 高空才隐约见星空，地表被尘霾天穹遮住
      starMaterial.opacity = THREE.MathUtils.clamp((altitude - 45000) / 70000, 0, 1) * 0.35;
      stars.visible = starMaterial.opacity > 0.01;
      stars.rotation.y = localTime * 0.002;
    },
    action(action: StageAction): void {
      switch (action) {
        case 'separation':
          separated = true;
          break;
        case 'parachute':
          chuteDeployed = true;
          break;
        case 'heatshield-sep':
          heatshieldDetached = true;
          break;
        case 'backshell-sep':
          backshellDetached = true;
          break;
        case 'hover':
          hoverEngaged = true;
          break;
        case 'engine-stop':
        case 'landing':
        case 'touchdown':
          landed = true;
          dustTimer = 1;
          break;
        case 'rover-roll':
          roverRolling = true;
          break;
        default:
          // 其余动作（entry / aerobrake / freefall / entry-attitude 等）由遥测与时钟连续驱动
          break;
      }
    },
    reset(): void {
      localTime = 0;
      separated = false;
      sepProgress = 0;
      chuteDeployed = false;
      chuteGrow = 0;
      heatshieldDetached = false;
      heatTimer = 0;
      backshellDetached = false;
      backTimer = 0;
      hoverEngaged = false;
      landed = false;
      dustTimer = 0;
      roverRolling = false;
      roverProgress = 0;
      pilotOffset = 0;

      heatShield.position.set(0, 0.12, 0);
      heatShield.rotation.set(0, 0, 0);
      heatShield.visible = true;
      heatShieldMaterial.emissiveIntensity = 0;
      backshell.position.set(0, 0, 0);
      backshell.rotation.set(0, 0, 0);
      backshell.visible = true;
      chute.visible = false;
      chute.scale.setScalar(0.35);
      lander.visible = false;
      landerParts.ramps.visible = false;
      landerParts.rover.position.set(0, ROVER_DECK_Y, 0);
      for (const wheel of landerParts.wheels) wheel.rotation.x = 0;
      orbiter.visible = true;
      orbiter.scale.setScalar(1);
      plume.visible = false;
      plasma.visible = false;
      dust.visible = false;
      dust.scale.setScalar(1);
      (dust.material as THREE.PointsMaterial).opacity = 0;
      starMaterial.opacity = 0;
      stars.visible = false;
      // 重挂时恢复本关太阳方向、强度与阴影视锥
      applyLighting();
    },
    setQuality(level: QualityLevel): void {
      applyQuality(level);
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    },
    describe(): string {
      return '天问一号 · 火星着陆（着陆平台、祝融号火星车、降落伞/背罩/防热大底分离与悬停反推，程序化建模）';
    }
  };
}
