/**
 * 过场动画目录：场景 id → 标题、简介与场景工厂。
 * 章节数据里的 `cutscene` 字段就是这里的 key。
 */

import { playCutscene } from './player.js';
import { createDoomsdayScene } from './doomsday.js';
import { createRedCoastScene } from './red-coast.js';
import { createGuzhengScene } from './guzheng.js';
import { createFlatteningScene } from './flattening.js';
import { createThreeSunsScene } from './three-suns.js';
import { createSpellScene } from './spell.js';
import { createDarkBattleScene } from './dark-battle.js';
import { createGravityBroadcastScene } from './gravity-broadcast.js';

const CUTSCENES = {
  doomsday: {
    title: '末日之战',
    blurb: '两千艘战舰的阵列、一滴水银般的探测器，以及它穿过之后熄灭的几分钟。',
    create: createDoomsdayScene,
  },
  'red-coast': {
    title: '红岸信号',
    blurb: '雷达峰上的深夜、一段来自 4.22 光年外的脉冲，以及按下发射键的那一刻。',
    create: createRedCoastScene,
  },
  guzheng: {
    title: '古筝行动',
    blurb: '运河上的巨轮、一排看不见的琴弦，和一场没有声音的切割。',
    create: createGuzhengScene,
  },
  flattening: {
    title: '太阳系二维化',
    blurb: '一张小纸片飘进太阳系，空间向它跌落，最后一切都压进同一幅画。',
    create: createFlatteningScene,
  },
  'three-suns': {
    title: '三日凌空',
    blurb: '乱纪元的天空挂起三颗太阳，大地被烤裂，文明在酷热与寒夜之间反复重启。',
    create: createThreeSunsScene,
  },
  spell: {
    title: '咒语 · 恒星毁灭',
    blurb: '一颗被说出坐标的恒星，在几十年后等来一束几乎看不见的光。',
    create: createSpellScene,
  },
  'dark-battle': {
    title: '黑暗战役',
    blurb: '深空里的五艘星舰，燃料与燃料之间，猜疑链比距离更近。',
    create: createDarkBattleScene,
  },
  'gravity-broadcast': {
    title: '引力波广播',
    blurb: '太阳系边缘的引力波天线亮起，一句坐标被送进宇宙，也送走了两个文明的安稳。',
    create: createGravityBroadcastScene,
  },
};

export const CUTSCENE_IDS = Object.keys(CUTSCENES);

export function getCutsceneInfo(id) {
  return CUTSCENES[id] || null;
}

export function openCutscene(id, options = {}) {
  const entry = CUTSCENES[id];
  if (!entry) return null;
  return playCutscene(entry.create, { label: entry.title, ...options });
}
