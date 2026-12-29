/**
 * 全局光照：太阳方向光 + 环境光 + 半球补光。
 *
 * 灯光由渲染上下文统一持有、跨关卡复用：换关不重复创建阴影贴图，
 * 场景只负责按下自己的尺度重设太阳方向与阴影相机范围。
 */

import * as THREE from 'three';

export interface LightRig {
  sun: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
  hemi: THREE.HemisphereLight;
}

export interface LightOptions {
  shadows: boolean;
  intensity?: number;
  color?: string;
}

export function createLightRig(options: LightOptions): LightRig {
  const sun = new THREE.DirectionalLight(options.color ?? '#fff8ea', options.intensity ?? 2.1);
  sun.position.set(-260, 340, 180);
  if (options.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 2400;
    sun.shadow.camera.left = -260;
    sun.shadow.camera.right = 260;
    sun.shadow.camera.top = 320;
    sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.0004;
  }
  const ambient = new THREE.AmbientLight('#5f7fa8', 0.5);
  const hemi = new THREE.HemisphereLight('#8fc4ff', '#1a2432', 0.55);
  return { sun, ambient, hemi };
}

/** 把光照组挂到场景/根节点上（同一套灯光跨关卡复用） */
export function attachLightRig(parent: THREE.Object3D, rig: LightRig): void {
  parent.add(rig.sun);
  parent.add(rig.sun.target);
  parent.add(rig.ambient);
  parent.add(rig.hemi);
}

/**
 * 恢复与 createLightRig 默认值一致的中性太阳光与阴影范围。
 * 返回菜单时调用，避免菜单背景继承上一关的太阳强度、颜色或阴影尺度。
 */
export function resetSunLight(rig: LightRig): void {
  const sun = rig.sun;
  sun.intensity = 2.1;
  sun.color.set('#fff8ea');
  sun.position.set(-260, 340, 180);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  const camera = sun.shadow.camera;
  camera.left = -260;
  camera.right = 260;
  camera.top = 320;
  camera.bottom = -60;
  camera.near = 0.5;
  camera.far = 2400;
  camera.updateProjectionMatrix();
  sun.shadow.needsUpdate = true;
}

/**
 * 按关卡尺度重设阴影正交相机范围（世界单位）。
 * 星舰 / 暴风雪 1 单位 = 10 m，阿波罗 1 单位 = 5 m，共用一盏太阳光时
 * 必须按当前关卡的尺度重设视锥，否则阴影会糊成一片或落到画面外。
 */
export function setSunShadowBounds(
  rig: LightRig,
  halfWidth: number,
  top: number,
  bottom: number
): void {
  const camera = rig.sun.shadow.camera;
  camera.left = -halfWidth;
  camera.right = halfWidth;
  camera.top = top;
  camera.bottom = bottom;
  camera.near = 0.5;
  camera.far = Math.max(600, halfWidth * 10);
  camera.updateProjectionMatrix();
  rig.sun.shadow.needsUpdate = true;
}
