/** 关卡 → 场景模块的懒加载注册表（首屏只加载当前关场景 chunk） */

import type { MissionId } from '../missions/types.ts';
import type { LevelScene, SceneBuildOptions } from './types.ts';

export type SceneFactory = (options: SceneBuildOptions) => LevelScene;

const loaders: Record<MissionId, () => Promise<SceneFactory>> = {
  starship: () => import('./starship.ts').then((m) => m.createStarshipScene),
  apollo: () => import('./apollo.ts').then((m) => m.createApolloScene),
  buran: () => import('./buran.ts').then((m) => m.createBuranScene),
  tianwen: () => import('./tianwen.ts').then((m) => m.createTianwenScene),
  shenzhou: () => import('./shenzhou.ts').then((m) => m.createShenzhouScene),
  jwst: () => import('./jwst.ts').then((m) => m.createJwstScene)
};

export async function loadScene(id: MissionId, options: SceneBuildOptions): Promise<LevelScene> {
  const factory = await loaders[id]();
  return factory(options);
}
