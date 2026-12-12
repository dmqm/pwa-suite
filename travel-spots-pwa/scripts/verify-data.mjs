/**
 * 目录数据校验：总条数、逐省条数、ID 唯一性与格式、字段完整性、大区覆盖
 *
 * 用法：node scripts/verify-data.mjs
 * 退出码 0 = 校验通过；1 = 存在问题
 */

import { dataVersion, provinces, regions, source, spots } from '../src/data/spots.js';

/** 5A 评定不覆盖港澳台，这三个省级行政区允许为 0 */
const EXPECTED_EMPTY = new Set(['HK', 'MO', 'TW']);

const problems = [];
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

const lines = [];
lines.push(`数据版本：${dataVersion}`);
lines.push(`来源：${source.publisher}《${source.title}》（抓取于 ${source.retrievedAt}）`);
lines.push(`景点总数：${spots.length}`);
lines.push(`省级行政区：${provinces.length}（有景点的 ${provinces.length - emptyProvinces.length} 个）`);
lines.push(`大区：${regions.length}`);
lines.push('');
lines.push('逐省条数：');
for (const province of provinces) {
  const count = perProvince.get(province.code);
  lines.push(`  ${String(count).padStart(3, ' ')}  ${province.code}  ${province.name}${count === 0 ? '（无 5A 景区）' : ''}`);
}
lines.push('');
lines.push('各大区条数：');
for (const region of regions) {
  const count = region.provinces.reduce((sum, code) => sum + (perProvince.get(code) || 0), 0);
  lines.push(`  ${String(count).padStart(3, ' ')}  ${region.name}`);
}
lines.push('');
lines.push(`港澳台（${[...EXPECTED_EMPTY].join('/')}）为 0 属于预期：5A 评定只覆盖内地 31 个省级行政区`);

if (problems.length) {
  lines.push('');
  lines.push(`发现问题 ${problems.length} 条：`);
  for (const problem of problems) lines.push(`  ✗ ${problem}`);
}

console.log(lines.join('\n'));
process.exit(problems.length ? 1 : 0);
