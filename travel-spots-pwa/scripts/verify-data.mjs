/**
 * 目录数据校验：总条数、逐省条数、ID 唯一性与格式、字段完整性、大区覆盖，
 * 以及本次地图扩展的坐标 / 简介质量检查（范围、重复、省份归属、长度、覆盖率）。
 *
 * 用法：node scripts/verify-data.mjs
 * 退出码 0 = 校验通过；1 = 存在问题
 */

import { dataVersion, provinces, regions, source, spots } from '../src/data/spots.js';
import { extrasVersion, spotExtras } from '../src/data/spot-extras.js';
import { provinceShapes } from '../src/data/china-provinces.js';
import { pointInRings } from '../src/js/geo.js';

/** 5A 评定不覆盖港澳台，这三个省级行政区允许为 0 */
const EXPECTED_EMPTY = new Set(['HK', 'MO', 'TW']);

/** 中国经纬度大致范围（坐标粗筛） */
const LAT_RANGE = [18, 54];
const LNG_RANGE = [73, 135];
/** 省界为简化数据，离边界这一距离内不判「省份不符」 */
const BORDER_TOLERANCE_KM = 40;

const problems = [];
const warnings = [];
const perProvince = new Map(provinces.map((province) => [province.code, 0]));
const ids = new Set();
const nameByProvince = new Map();

for (const spot of spots) {
  if (!perProvince.has(spot.province)) problems.push(`景点 ${spot.id} 的省份 ${spot.province} 不在省份表中`);
  else perProvince.set(spot.province, perProvince.get(spot.province) + 1);

  if (ids.has(spot.id)) problems.push(`ID 重复：${spot.id}`);
  ids.add(spot.id);
  if (!/^[A-Z]{2}-\d{3}$/.test(spot.id)) problems.push(`ID 格式非法：${spot.id}`);
  if (!spot.name || !spot.city || !spot.year) problems.push(`字段缺失：${spot.id}`);

  const key = `${spot.province}:${spot.name}`;
  if (nameByProvince.has(key)) problems.push(`同省重名：${key}（${nameByProvince.get(key)} 与 ${spot.id}）`);
  nameByProvince.set(key, spot.id);
}

const years = spots.map((spot) => spot.year);
if (years.some((year) => !Number.isInteger(year) || year < 2007 || year > 2026)) {
  problems.push('存在不合理评定年份（应在 2007–2026 之间）');
}

if (spots.length <= 300) problems.push(`景点总数 ${spots.length} 应大于 300`);
if (provinces.length !== 34) problems.push(`省份表长度 ${provinces.length} 应为 34`);
if (regions.length !== 7) problems.push(`大区数量 ${regions.length} 应为 7`);

const regionCodes = new Set(regions.flatMap((region) => region.provinces));
for (const province of provinces) {
  if (!regionCodes.has(province.code)) problems.push(`省份 ${province.code} 未归入任何大区`);
}
for (const code of regionCodes) {
  if (!perProvince.has(code)) problems.push(`大区映射里的 ${code} 不在省份表中`);
}

const emptyProvinces = provinces.filter((province) => perProvince.get(province.code) === 0);
for (const province of emptyProvinces) {
  if (!EXPECTED_EMPTY.has(province.code)) problems.push(`省份 ${province.name} 没有景点`);
}

/* ---------- 坐标与简介（spot-extras） ---------- */

const shapes = Object.fromEntries(
  Object.entries(provinceShapes).map(([code, rings]) => [code, rings.map((ring) => ring.flat())])
);

const has = (value) => Number.isFinite(value);
const coordCount = new Map();
const usedCoords = new Map();
const missingCoord = [];
const missingIntro = [];
const insideProvince = new Set();
const distToRingKm = (lng, lat, ring) => {
  let min = Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i];
    const y = ring[i + 1];
    const dx = (x - lng) * 111 * Math.cos((lat * Math.PI) / 180);
    const dy = (y - lat) * 111;
    const d = Math.hypot(dx, dy);
    if (d < min) min = d;
  }
  return min;
};

for (const spot of spots) {
  if (!spotExtras[spot.id]) {
    problems.push(`extras 缺少条目：${spot.id}（${spot.name}），缺条目应显式写 null 以便审计`);
    continue;
  }
  const extra = spotExtras[spot.id];
  const hasLat = has(extra.lat);
  const hasLng = has(extra.lng);

  if (hasLat !== hasLng) problems.push(`坐标只有一半：${spot.id}`);
  if (!hasLat) {
    missingCoord.push(spot);
  } else {
    coordCount.set(spot.province, (coordCount.get(spot.province) || 0) + 1);
    if (extra.lat < LAT_RANGE[0] || extra.lat > LAT_RANGE[1] || extra.lng < LNG_RANGE[0] || extra.lng > LNG_RANGE[1]) {
      problems.push(`坐标超出中国范围：${spot.id} (${extra.lat}, ${extra.lng})`);
    }
    const key = `${extra.lat.toFixed(3)},${extra.lng.toFixed(3)}`;
    if (usedCoords.has(key)) problems.push(`坐标重复：${spot.id} 与 ${usedCoords.get(key)} 同为 ${key}`);
    else usedCoords.set(key, spot.id);

    const rings = shapes[spot.province];
    if (rings) {
      const nearest = Math.min(...rings.map((ring) => distToRingKm(extra.lng, extra.lat, ring)));
      if (pointInRings(extra.lng, extra.lat, rings)) {
        insideProvince.add(spot.id);
      } else if (nearest <= BORDER_TOLERANCE_KM) {
        // 简化省界的边界误差：邻省边界附近 40 km 内只提示，不判错
        const other = Object.entries(shapes).find(
          ([code, other]) => code !== spot.province && pointInRings(extra.lng, extra.lat, other)
        );
        warnings.push(
          `${spot.id} 坐标在 ${spot.province} 省界外 ${nearest.toFixed(0)} km${other ? `（简化边界内属 ${other[0]}）` : ''}，按简化边界容差处理`
        );
      } else {
        const wrongProvince = Object.entries(shapes).find(
          ([code, other]) => code !== spot.province && pointInRings(extra.lng, extra.lat, other)
        );
        if (wrongProvince) problems.push(`坐标落在 ${wrongProvince[0]} 而景点属于 ${spot.province}：${spot.id}`);
        else problems.push(`坐标距 ${spot.province} 省界 ${nearest.toFixed(0)} km：${spot.id}`);
      }
    }
  }

  if (typeof extra.intro !== 'string') {
    problems.push(`简介不是字符串：${spot.id}`);
  } else if (extra.intro.trim() === '') {
    missingIntro.push(spot);
  } else {
    const length = [...extra.intro].length;
    if (length < 30 || length > 60) problems.push(`简介长度 ${length} 字（应为 30–60）：${spot.id}`);
  }
}

for (const key of Object.keys(spotExtras)) {
  if (!ids.has(key)) problems.push(`extras 含未知景点 id：${key}`);
}
if (!/^\d{4}-\d{2}$/.test(extrasVersion)) problems.push(`extrasVersion 格式应为 YYYY-MM：${extrasVersion}`);

/* ---------- 汇总输出 ---------- */

const lines = [];
lines.push(`数据版本：${dataVersion}　坐标/简介版本：${extrasVersion}`);
lines.push(`来源：${source.publisher}《${source.title}》（抓取于 ${source.retrievedAt}）`);
lines.push(`景点总数：${spots.length}`);
lines.push(`省级行政区：${provinces.length}（有景点的 ${provinces.length - emptyProvinces.length} 个）`);
lines.push(`大区：${regions.length}`);
lines.push('');
lines.push('坐标与简介：');
lines.push(`  有效坐标 ${spots.length - missingCoord.length} / ${spots.length}`);
lines.push(`  一句话简介 ${spots.length - missingIntro.length} / ${spots.length}`);
lines.push(`  坐标落在所属省界内 ${insideProvince.size} 个（其余为边界容差或缺失）`);
lines.push('');
lines.push('逐省条数（景点 / 有效坐标）：');
for (const province of provinces) {
  const count = perProvince.get(province.code);
  const coords = coordCount.get(province.code) || 0;
  lines.push(
    `  ${String(count).padStart(3, ' ')} / ${String(coords).padStart(3, ' ')}  ${province.code}  ${province.name}${count === 0 ? '（无 5A 景区）' : ''}`
  );
}
lines.push('');
lines.push('各大区条数：');
for (const region of regions) {
  const count = region.provinces.reduce((sum, code) => sum + (perProvince.get(code) || 0), 0);
  lines.push(`  ${String(count).padStart(3, ' ')}  ${region.name}`);
}
lines.push('');
lines.push(`港澳台（${[...EXPECTED_EMPTY].join('/')}）为 0 属于预期：5A 评定只覆盖内地 31 个省级行政区`);

if (missingCoord.length) {
  lines.push('');
  lines.push(`无有效坐标 ${missingCoord.length} 条（地图不打点，目录标「位置待补」）：`);
  const shown = missingCoord.slice(0, 60);
  lines.push(`  ${shown.map((spot) => `${spot.id} ${spot.name}`).join('；')}${missingCoord.length > shown.length ? `；… 另 ${missingCoord.length - shown.length} 条` : ''}`);
}
if (missingIntro.length) {
  lines.push('');
  lines.push(`无简介 ${missingIntro.length} 条（详情显示「暂无简介」）：`);
  const shown = missingIntro.slice(0, 60);
  lines.push(`  ${shown.map((spot) => `${spot.id} ${spot.name}`).join('；')}${missingIntro.length > shown.length ? `；… 另 ${missingIntro.length - shown.length} 条` : ''}`);
}
if (warnings.length) {
  lines.push('');
  lines.push(`提示 ${warnings.length} 条：`);
  for (const warning of warnings) lines.push(`  ! ${warning}`);
}

if (problems.length) {
  lines.push('');
  lines.push(`发现问题 ${problems.length} 条：`);
  for (const problem of problems) lines.push(`  ✗ ${problem}`);
}

console.log(lines.join('\n'));
process.exit(problems.length ? 1 : 0);
