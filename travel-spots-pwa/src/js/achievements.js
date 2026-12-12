/**
 * 成就：静态定义表 + 纯函数判定
 *
 * 判定只依赖「当前统计」，解锁结果由 store 做并集持久化 —— 因此取消打卡不会回收已解锁成就。
 */

import { provinces, regions, spots } from '../data/spots.js';

const countByProvince = new Map();
for (const spot of spots) {
  countByProvince.set(spot.province, (countByProvince.get(spot.province) || 0) + 1);
}
const countByRegion = new Map();
for (const region of regions) {
  const codes = new Set(region.provinces.filter((code) => countByProvince.get(code)));
  const total = [...codes].reduce((sum, code) => sum + countByProvince.get(code), 0);
  countByRegion.set(region.id, { codes: [...codes], total });
}

const STATIONS = [
  { id: 'first', name: '首站打卡', desc: '第一次把景点标记为「去过」', threshold: 1, icon: '🚩' },
  { id: 'ten', name: '十站达成', desc: '累计去过 10 个 5A 景区', threshold: 10, icon: '🏕️' },
  { id: 'fifty', name: '五十站', desc: '累计去过 50 个 5A 景区', threshold: 50, icon: '🎒' },
  { id: 'hundred', name: '百里挑一', desc: '累计去过 100 个 5A 景区', threshold: 100, icon: '🏆' },
];

const provinceAchievements = provinces
  .filter((province) => countByProvince.get(province.code))
  .map((province) => ({
    id: `prov-${province.code}`,
    name: `走遍${province.name}`,
    desc: `把${province.name}的 ${countByProvince.get(province.code)} 家 5A 景区全部走遍`,
    icon: '📍',
  }));

const regionAchievements = regions
  .filter((region) => countByRegion.get(region.id)?.total)
  .map((region) => ({
    id: `region-${region.id}`,
    name: `集齐${region.name}`,
    desc: `${region.name} ${countByRegion.get(region.id).total} 家 5A 景区全部走遍`,
    icon: '🧭',
  }));

const national = [
  {
    id: 'all-provinces',
    name: '走遍全国',
    desc: '把全部 31 个有 5A 景区的省级行政区都走遍',
    icon: '🗺️',
  },
];

export const ACHIEVEMENTS = [...STATIONS, ...national, ...regionAchievements, ...provinceAchievements];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));

/** 依据统计结果推导本轮满足的成就 ID 集合 */
export function evaluateAchievements(stats) {
  const earned = new Set();

  for (const item of STATIONS) {
    if (stats.visited >= item.threshold) earned.add(item.id);
  }

  if (stats.coveredProvinces > 0 && stats.doneProvinces >= stats.coveredProvinces) {
    earned.add('all-provinces');
  }

  const doneCodes = new Set(stats.provinces.filter((item) => item.done).map((item) => item.code));
  for (const province of provinces) {
    if (countByProvince.get(province.code) && doneCodes.has(province.code)) {
      earned.add(`prov-${province.code}`);
    }
  }

  for (const [regionId, info] of countByRegion) {
    if (info.total > 0 && info.codes.every((code) => doneCodes.has(code))) {
      earned.add(`region-${regionId}`);
    }
  }

  return earned;
}
