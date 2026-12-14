/** 关卡注册表：menus 与宿主按 order 顺序取关 */
import type { Mission, MissionId } from './types.ts';
import { starshipMission } from './starship.ts';
import { apolloMission } from './apollo.ts';
import { buranMission } from './buran.ts';
import { tianwenMission } from './tianwen.ts';
import { shenzhouMission } from './shenzhou.ts';
import { jwstMission } from './jwst.ts';

export const MISSIONS: Mission[] = [
  starshipMission,
  apolloMission,
  buranMission,
  tianwenMission,
  shenzhouMission,
  jwstMission
].sort((a, b) => a.order - b.order);

export function getMission(id: MissionId): Mission {
  const mission = MISSIONS.find((m) => m.id === id);
  if (!mission) throw new Error(`未知关卡：${id}`);
  return mission;
}

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}
