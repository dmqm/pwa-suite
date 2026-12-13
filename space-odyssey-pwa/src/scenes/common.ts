/**
 * 程序化素材与共用工具：所有贴图由 CanvasTexture 现场生成，星空用 Points，
 * 星球用带噪声的球体材质 —— 零外部模型 / 图片 / 字体下载。
 */

import * as THREE from 'three';

/** 固定种子 PRNG，保证每次场景外观一致（贴图不因刷新而跳动） */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

/** 不锈钢 / 金属拉丝贴图 */
export function createMetalTexture(seed = 7): THREE.Texture | null {
  const surface = makeCanvas(256);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const rand = mulberry32(seed);
  const gradient = ctx.createLinearGradient(0, 0, 256, 0);
  gradient.addColorStop(0, '#8f969e');
  gradient.addColorStop(0.35, '#c7ced6');
  gradient.addColorStop(0.62, '#a9b1ba');
  gradient.addColorStop(1, '#7e858d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i += 1) {
    const y = rand() * 256;
    ctx.strokeStyle = `rgba(255,255,255,${0.02 + rand() * 0.06})`;
    ctx.lineWidth = 0.6 + rand();
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (rand() - 0.5) * 6);
    ctx.stroke();
  }
  // 焊缝
  for (let ring = 0; ring < 6; ring += 1) {
    const y = 20 + ring * 42;
    ctx.strokeStyle = 'rgba(40,46,54,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 噪声（云层 / 月壤 / 海面）贴图 */
export function createNoiseTexture(
  base: string,
  spread: number,
  seed = 11,
  size = 256
): THREE.Texture | null {
  const surface = makeCanvas(size);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const rand = mulberry32(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const cell = Math.max(2, size / 64);
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const v = (rand() - 0.5) * spread;
      ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 地球：程序化海陆与极冠 */
export function createEarthTexture(): THREE.Texture | null {
  const surface = makeCanvas(512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const rand = mulberry32(1988);
  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#0b3a6b');
  ocean.addColorStop(0.5, '#0d5391');
  ocean.addColorStop(1, '#082c55');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 512, 512);

  // 陆地：随机椭圆块拼合，靠近赤道更多
  for (let i = 0; i < 46; i += 1) {
    const cx = rand() * 512;
    const cy = 90 + rand() * 330;
    const rx = 18 + rand() * 62;
    const ry = 14 + rand() * 44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `hsl(${78 + rand() * 40}, ${28 + rand() * 26}%, ${24 + rand() * 20}%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // 沙漠色斑
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = `rgba(180,150,95,${0.18 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(
      rand() * 512,
      140 + rand() * 230,
      10 + rand() * 26,
      8 + rand() * 16,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  // 极冠
  ctx.fillStyle = 'rgba(238,246,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(256, 6, 260, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(256, 506, 250, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  // 云带
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 20 + rand() * 60, 6 + rand() * 16, rand(), 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 月面：灰色基底 + 环形山 */
export function createMoonTexture(): THREE.Texture | null {
  const surface = makeCanvas(512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const rand = mulberry32(1969);
  ctx.fillStyle = '#8d8b86';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i += 1) {
    const v = rand() * 0.16;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${v})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 5, 2 + rand() * 5);
  }
  for (let i = 0; i < 90; i += 1) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const r = 3 + rand() * 26;
    const rim = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.2, cx, cy, r);
    rim.addColorStop(0, 'rgba(70,68,64,0.55)');
    rim.addColorStop(0.72, 'rgba(96,94,89,0.35)');
    rim.addColorStop(0.92, 'rgba(205,203,196,0.5)');
    rim.addColorStop(1, 'rgba(210,208,200,0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 径向发光贴图（尾焰光晕 / 引擎光斑） */
export function createGlowTexture(color = '#bfe6ff', inner = 0.9): THREE.Texture | null {
  const surface = makeCanvas(128);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.25, color);
  gradient.addColorStop(inner, 'rgba(120,190,255,0.28)');
  gradient.addColorStop(1, 'rgba(120,190,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createStarfield(count: number, radius: number, seed = 42): THREE.Points {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    // 球壳均匀分布
    const u = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const r = radius * (0.75 + rand() * 0.25);
    const s = Math.sqrt(1 - u * u);
    positions[i * 3] = r * s * Math.cos(theta);
    positions[i * 3 + 1] = r * u;
    positions[i * 3 + 2] = r * s * Math.sin(theta);
    const tint = rand();
    color.setHSL(tint > 0.85 ? 0.08 : 0.58, tint > 0.85 ? 0.4 : 0.18, 0.75 + rand() * 0.25);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 2.2,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthWrite: false
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.name = 'starfield';
  return points;
}

export function createEarth(radius: number, position: THREE.Vector3): THREE.Mesh {
  const texture = createEarthTexture();
  const geometry = new THREE.SphereGeometry(radius, 48, 32);
  const material = new THREE.MeshStandardMaterial({
    map: texture ?? undefined,
    color: texture ? 0xffffff : 0x1d4ed8,
    roughness: 0.92,
    metalness: 0.02,
    emissive: new THREE.Color('#0b2545'),
    emissiveIntensity: 0.35
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.name = 'earth';
  return mesh;
}

export function createMoon(radius: number, position: THREE.Vector3): THREE.Mesh {
  const texture = createMoonTexture();
  const geometry = new THREE.SphereGeometry(radius, 48, 32);
  const material = new THREE.MeshStandardMaterial({
    map: texture ?? undefined,
    color: texture ? 0xffffff : 0x9ca3af,
    roughness: 1,
    metalness: 0
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.name = 'moon';
  return mesh;
}

/** 尾焰：锥体 + 光晕，返回可缩放的 Group */
export function createPlume(radius: number, length: number, color = '#ffd9a0'): THREE.Group {
  const group = new THREE.Group();
  const coneGeometry = new THREE.ConeGeometry(radius, length, 14, 1, true);
  const coneMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const cone = new THREE.Mesh(coneGeometry, coneMaterial);
  cone.rotation.x = Math.PI; // 尖端朝下
  cone.position.y = -length / 2;
  group.add(cone);

  const glowTexture = createGlowTexture('#ffe3b0');
  if (glowTexture) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.85
      })
    );
    sprite.scale.set(radius * 6, radius * 6, 1);
    sprite.position.y = -length * 0.18;
    group.add(sprite);
  }
  group.name = 'plume';
  return group;
}

/** 释放整棵子树占用的几何/材质/纹理，避免重玩累积显存 */
export function disposeObject3D(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();

  root.traverse((object) => {
    const mesh = object as THREE.Mesh & { material?: THREE.Material | THREE.Material[] };
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const material of mesh.material) materials.add(material);
      } else {
        materials.add(mesh.material);
      }
    }
  });

  for (const material of materials) {
    const record = material as unknown as Record<string, unknown>;
    for (const key of [
      'map',
      'alphaMap',
      'emissiveMap',
      'bumpMap',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'aoMap'
    ]) {
      const value = record[key];
      if (value instanceof THREE.Texture) textures.add(value);
    }
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}

/** 把一段 CSS 颜色转成 rgb 分量，便于程序化配色 */
export function tintToColor(hex: string, intensity = 1): THREE.Color {
  const color = new THREE.Color(hex);
  color.multiplyScalar(intensity);
  return color;
}
