/**
 * WebGL 渲染上下文：渲染器、场景、相机、DPR 与尺寸处理、上下文丢失监听。
 * 创建失败时返回 null，由宿主切换到「无 WebGL」兜底界面。
 */

import * as THREE from 'three';
import type { QualityLevel } from './quality.ts';
import { attachLightRig, createLightRig } from './lights.ts';
import type { LightRig } from './lights.ts';

export interface RendererBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  lights: LightRig;
  setQuality(level: QualityLevel): void;
  resize(): void;
  render(): void;
  onContextLost(cb: () => void): void;
  onContextRestored(cb: () => void): void;
  dispose(): void;
}

function maxPixelRatio(level: QualityLevel): number {
  const device = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return level === 'low' ? Math.min(1, device) : Math.min(2, device);
}

/**
 * 程序化环境贴图（等距圆柱投影渐变 + 太阳光斑）：
 * 金属材质没有环境反射会发黑，这里用 Canvas 生成一张 512×256 的环境图，
 * 再交给 PMREMGenerator 预滤波，零外部资源。
 */
function createEnvironmentTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#050b16');
  gradient.addColorStop(0.44, '#0e1c2c');
  gradient.addColorStop(0.52, '#22405c');
  gradient.addColorStop(0.62, '#101c2a');
  gradient.addColorStop(1, '#04070d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 256);

  const sun = ctx.createRadialGradient(120, 104, 3, 120, 104, 86);
  sun.addColorStop(0, 'rgba(255,248,226,0.98)');
  sun.addColorStop(0.35, 'rgba(255,240,205,0.35)');
  sun.addColorStop(1, 'rgba(255,240,205,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createRendererBundle(host: HTMLElement): RendererBundle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      // 场景尺度跨越 4 个数量级（地面 1 单位 ↔ 轨道 10^5 单位），对数深度缓冲避免 z-fighting
      logarithmicDepthBuffer: true
    });
    if (!renderer.getContext()) return null;
  } catch {
    return null;
  }

  renderer.setPixelRatio(maxPixelRatio('high'));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020617');

  // 环境反射：让不锈钢/金属材质有可反射的环境，否则金属在纯点光下发黑
  const envSource = createEnvironmentTexture();
  if (envSource) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment = pmrem.fromEquirectangular(envSource).texture;
    scene.environmentIntensity = 0.95;
    envSource.dispose();
    pmrem.dispose();
  }

  // 灯光由渲染上下文持有，跨关卡复用（避免换关重复创建阴影贴图）
  const lights = createLightRig({ shadows: true });
  attachLightRig(scene, lights);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.4, 800000);
  camera.position.set(0, 60, 160);
  camera.lookAt(0, 20, 0);

  const lostHandlers: Array<() => void> = [];
  const restoredHandlers: Array<() => void> = [];

  const onLost = (event: Event): void => {
    event.preventDefault();
    for (const handler of lostHandlers) handler();
  };
  const onRestored = (): void => {
    for (const handler of restoredHandlers) handler();
  };
  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onRestored, false);

  const resize = (): void => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();

  const observer =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  observer?.observe(host);
  window.addEventListener('resize', resize);

  return {
    renderer,
    scene,
    camera,
    canvas,
    lights,
    setQuality(level: QualityLevel): void {
      renderer.setPixelRatio(maxPixelRatio(level));
      // 高画质开阴影（1024 图集），低画质关闭；切换后需要让材质重编译一遍
      const shadows = level === 'high';
      if (renderer.shadowMap.enabled !== shadows) {
        renderer.shadowMap.enabled = shadows;
        renderer.shadowMap.needsUpdate = true;
        lights.sun.shadow.needsUpdate = true;
        scene.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.material) return;
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of materials) material.needsUpdate = true;
        });
      }
      resize();
    },
    resize,
    render(): void {
      renderer.render(scene, camera);
    },
    onContextLost(cb: () => void): void {
      lostHandlers.push(cb);
    },
    onContextRestored(cb: () => void): void {
      restoredHandlers.push(cb);
    },
    dispose(): void {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      renderer.dispose();
      canvas.remove();
    }
  };
}
