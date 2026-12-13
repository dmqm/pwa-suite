/**
 * 地图几何工具：Albers 等积圆锥投影、边界多边形判定、环质心
 *
 * 底图省界与景点标记共用同一投影：`createProjection()` 一次性把省界投影到
 * SVG 视口坐标（宽 1000 单位），景点用返回的 `project()` 得到同一坐标系下的点，
 * 因此只要省界数据正确，标记就会落在对应省份内。
 *
 * 无第三方依赖，纯函数，可在 Node（校验脚本）与浏览器中复用。
 */

/** Albers 等积圆锥投影参数：标准纬线 25°N / 47°N，中央经线 105°E，原点纬度 35°N */
export const ALBERS = Object.freeze({
  standardParallels: [25, 47],
  centralMeridian: 105,
  latitudeOfOrigin: 35,
});

const RAD = Math.PI / 180;

const n = (Math.sin(ALBERS.standardParallels[0] * RAD) + Math.sin(ALBERS.standardParallels[1] * RAD)) / 2;
const C = Math.cos(ALBERS.standardParallels[0] * RAD) ** 2 + 2 * n * Math.sin(ALBERS.standardParallels[0] * RAD);
const rho0 = Math.sqrt(C - 2 * n * Math.sin(ALBERS.latitudeOfOrigin * RAD)) / n;

/**
 * 经纬度 → 投影平面坐标（y 轴向上，单位约等于地球半径比例）。
 * @param {number} lat 纬度
 * @param {number} lng 经度
 * @returns {{ x: number, y: number }}
 */
export function albers(lat, lng) {
  const rho = Math.sqrt(C - 2 * n * Math.sin(lat * RAD)) / n;
  const theta = n * (lng - ALBERS.centralMeridian) * RAD;
  return { x: rho * Math.sin(theta), y: rho0 - rho * Math.cos(theta) };
}

/**
 * 用省界环建立「经纬度 → SVG 坐标」投影。
 * @param {number[][]} rings 每个环是扁平的 [lng, lat, lng, lat, ...] 数组
 * @param {{ width?: number, padding?: number }} [options]
 * @returns {{
 *   project: (lat: number, lng: number) => { x: number, y: number },
 *   viewBox: { x: number, y: number, width: number, height: number },
 *   scale: number,
 * }}
 */
export function createProjection(rings, options = {}) {
  const width = options.width || 1000;
  const padding = options.padding ?? 0.02;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const p = albers(ring[i + 1], ring[i]);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const scale = width / spanX;
  const pad = width * padding;
  const height = spanY * scale;

  const project = (lat, lng) => {
    const p = albers(lat, lng);
    return {
      x: (p.x - minX) * scale + pad,
      y: (maxY - p.y) * scale + pad,
    };
  };

  return {
    project,
    scale,
    viewBox: { x: 0, y: 0, width: width + pad * 2, height: height + pad * 2 },
  };
}

/**
 * 射线法判断点是否在环内（经纬度平面）。
 * @param {number} lng
 * @param {number} lat
 * @param {number[]} ring 扁平 [lng, lat, ...]
 */
export function pointInRing(lng, lat, ring) {
  let inside = false;
  const len = ring.length;
  for (let i = 0, j = len - 2; i < len; j = i, i += 2) {
    const xi = ring[i];
    const yi = ring[i + 1];
    const xj = ring[j];
    const yj = ring[j + 1];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 点是否落在任一环内 */
export function pointInRings(lng, lat, rings) {
  return rings.some((ring) => pointInRing(lng, lat, ring));
}

/** 环的面积（投影平面上的绝对值，排序/取最大环用） */
function ringArea(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    sum += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  }
  return Math.abs(sum / 2);
}

/**
 * 环的面积质心（经纬度）；退化时退回顶点均值。
 * @param {number[]} ring 扁平 [lng, lat, ...]
 */
export function ringCentroid(ring) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const cross = ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    area += cross;
    cx += (ring[j] + ring[i]) * cross;
    cy += (ring[j + 1] + ring[i + 1]) * cross;
  }
  area /= 2;
  if (!area) {
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < ring.length; i += 2) {
      sx += ring[i];
      sy += ring[i + 1];
    }
    const count = ring.length / 2;
    return { lng: sx / count, lat: sy / count };
  }
  return { lng: cx / (6 * area), lat: cy / (6 * area) };
}

/**
 * 多个环中最大环的质心（省界可能带岛屿，主环才有代表性）。
 * @param {number[][]} rings
 */
export function mainRingCentroid(rings) {
  let best = null;
  let bestArea = -1;
  for (const ring of rings) {
    const area = ringArea(ring);
    if (area > bestArea) {
      bestArea = area;
      best = ring;
    }
  }
  return best ? ringCentroid(best) : null;
}

/** 扁平环 → SVG path 的 d 属性 */
export function ringToPath(ring, project) {
  let d = '';
  for (let i = 0; i < ring.length; i += 2) {
    const p = project(ring[i + 1], ring[i]);
    d += `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }
  return `${d}Z`;
}
