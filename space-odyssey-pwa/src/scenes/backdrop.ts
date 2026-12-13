/** 菜单背景：星空 + 地球，零交互，用于关卡选择/简报时不做黑屏 */

import * as THREE from 'three';
import type { SceneBuildOptions } from './types.ts';
import { createEarth, createStarfield, disposeObject3D } from './common.ts';

export interface Backdrop {
  root: THREE.Object3D;
  focus: THREE.Object3D;
  update(dt: number): void;
  dispose(): void;
}

export function createBackdrop(options: SceneBuildOptions): Backdrop {
  const root = new THREE.Group();
  root.name = 'backdrop';

  const stars = createStarfield(options.quality === 'high' ? 2400 : 800, 30000, 5);
  root.add(stars);

  const earth = createEarth(900, new THREE.Vector3(900, -420, -2400));
  root.add(earth);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(120, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 1 })
  );
  moon.position.set(-1600, 380, -2600);
  root.add(moon);

  const focus = new THREE.Object3D();
  focus.position.set(0, 120, 0);
  root.add(focus);

  let time = 0;

  return {
    root,
    focus,
    update(dt: number): void {
      time += dt;
      stars.rotation.y = time * 0.01;
      earth.rotation.y = time * 0.02;
      moon.rotation.y = time * 0.015;
    },
    dispose(): void {
      disposeObject3D(root);
      root.clear();
    }
  };
}
