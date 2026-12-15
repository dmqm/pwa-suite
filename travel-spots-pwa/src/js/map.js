/**
 * 地图：内联 SVG 省界底图 + 领土开雾 + 景点标记（离线、零依赖、无运行时请求）
 *
 * - 底图与标记共用 geo.js 的同一个 Albers 投影
 * - 每省四层同形状 path：地块底色 / 地形纹理 / 雾层 / 边界，状态由 stats 派生
 * - 三档缩放：全国（省份徽记 + 按省聚合）、区域（省名 + 稀疏景点）、局部（全部景点 + 名称）
 * - 缩放/平移通过修改 viewBox 实现；标记与文字按屏幕像素反向缩放，观感大小稳定
 */

import { fillOnlyCodes, provinceShapes } from '../data/china-provinces.js';
import { createProjection, mainRingCentroid, ringToPath } from './geo.js';
import { provinceTerritory } from './stats.js';

const MAX_ZOOM = 18;
/** 放大倍数低于该值时按省聚合（全国档） */
const AGGREGATE_ZOOM = 2.4;
/** 高于该值时展开景点名（局部档） */
const LOCAL_ZOOM = 6;
const SPOT_PX = 6;
const CLUSTER_PX = 15;
/** 区域档的抽稀网格（屏幕像素） */
const THIN_CELL_PX = 26;

const STATUS_COLOR = { todo: '#7d8f86', want: '#e6a83c', visited: '#6ec49a' };
const STATUS_LABEL = { todo: '未去', want: '想去', visited: '去过' };
const FILL_ONLY = new Set(fillOnlyCodes);
const SHORT_NAME = /(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/;

/** 面积很小的省级行政区，全国档把徽记向外挪，避免互相压字（屏幕像素偏移） */
const LABEL_OFFSET = {
  BJ: { x: 6, y: -30 },
  TJ: { x: 52, y: 6 },
  HE: { x: -20, y: 20 },
  SH: { x: 36, y: -10 },
  HK: { x: 20, y: 18 },
  MO: { x: 36, y: 30 },
};

/** 数据文件用 [lng, lat] 点对书写，投影工具用扁平数组，这里统一转换一次 */
const shapes = Object.fromEntries(
  Object.entries(provinceShapes).map(([code, rings]) => [code, rings.map((ring) => ring.flat())])
);

function escapeXml(value) {
  return String(value).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
}

/** 用同一套 Albers 投影生成经纬网：经线每 10°、纬线每 10°，细折线，屏幕固定 1px 粗细 */
function graticuleMarkup(project) {
  const paths = [];
  for (let lng = 70; lng <= 140; lng += 10) {
    let d = '';
    for (let lat = 5; lat <= 58; lat += 1.5) {
      const p = project(lat, lng);
      d += `${d ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }
    paths.push(`<path d="${d}"></path>`);
  }
  for (let lat = 10; lat <= 60; lat += 10) {
    let d = '';
    for (let lng = 62; lng <= 150; lng += 1.5) {
      const p = project(lat, lng);
      d += `${d ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }
    paths.push(`<path d="${d}"></path>`);
  }
  return `<g class="map-graticule" aria-hidden="true">${paths.join('')}</g>`;
}

export function createMap({ spots, provinces, statusOf, onSelect, onProvince }) {
  const provinceByCode = new Map(provinces.map((province) => [province.code, province]));
  const provinceName = (code) => provinceByCode.get(code)?.name || code;
  const provinceShort = (code) => provinceName(code).replace(SHORT_NAME, '');

  const allRings = Object.values(shapes).flat();
  const { project, viewBox } = createProjection(allRings);
  const home = { x: viewBox.x, y: viewBox.y, w: viewBox.width, h: viewBox.height };
  let view = { ...home };

  /** 预计算省界 path 与质心 */
  const provinceGeo = new Map();
  for (const [code, rings] of Object.entries(shapes)) {
    const d = rings.map((ring) => ringToPath(ring, project)).join(' ');
    const centroid = mainRingCentroid(rings);
    const center = centroid ? project(centroid.lat, centroid.lng) : { x: home.w / 2, y: home.h / 2 };
    // 面积用于聚合标记的绘制顺序：小省后画，避免被相邻大省的标记盖住（如北京/天津被河北挡住）
    let area = 0;
    for (const ring of rings) {
      let sum = 0;
      for (let i = 0; i < ring.length; i += 2) {
        const p = project(ring[i + 1], ring[i]);
        const q = project(ring[(i + 3) % ring.length], ring[(i + 2) % ring.length]);
        sum += p.x * q.y - q.x * p.y;
      }
      area += Math.abs(sum / 2);
    }
    provinceGeo.set(code, { d, center, area });
  }

  /** 有效坐标景点 → 投影坐标 */
  const spotPoint = new Map();
  let withCoord = 0;
  for (const spot of spots) {
    if (Number.isFinite(spot.lat) && Number.isFinite(spot.lng)) {
      spotPoint.set(spot.id, project(spot.lat, spot.lng));
      withCoord += 1;
    }
  }
  /** 至少有一个可打点坐标的省份：只有它们才有聚合标记与偏移徽记 */
  const provinceWithSpots = new Set(
    spots.filter((spot) => spotPoint.has(spot.id)).map((spot) => spot.province)
  );

  let svg = null;
  let markerLayer = null;
  let terrainPattern = null;
  let fogPattern = null;
  let current = [];
  let currentState = null;
  let selectedCode = null;
  let frame = 0;
  let suppressClick = false;

  /** code → 各类节点 */
  const provinceNodes = new Map();

  const pointers = new Map();
  let pinchStart = null;
  let dragStart = null;

  const zoomFactor = () => home.w / view.w;

  /** viewBox 单位 / 屏幕像素；用于让标记和文字在屏幕上保持固定大小 */
  function screenScale() {
    if (!svg) return 1;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return 1;
    return Math.min(rect.width / view.w, rect.height / view.h) || 1;
  }

  function band() {
    const zoom = zoomFactor();
    if (zoom < AGGREGATE_ZOOM) return 'nation';
    if (zoom < LOCAL_ZOOM) return 'region';
    return 'local';
  }

  function clampView(next) {
    const minW = home.w / MAX_ZOOM;
    const w = Math.min(home.w, Math.max(minW, next.w));
    const ratio = w / next.w;
    const h = next.h * ratio;
    const cx = next.x + next.w / 2;
    const cy = next.y + next.h / 2;
    // 允许留出 15% 边缘余量，避免拖出空白
    const limitX = home.w * 0.15;
    const limitY = home.h * 0.15;
    const x = Math.min(home.x + home.w - w + limitX, Math.max(home.x - limitX, cx - w / 2));
    const y = Math.min(home.y + home.h - h + limitY, Math.max(home.y - limitY, cy - h / 2));
    return { x, y, w, h };
  }

  function clientToSvg(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const vbRatio = view.w / view.h;
    const boxRatio = rect.width / rect.height || vbRatio;
    let scale;
    let offsetX = 0;
    let offsetY = 0;
    if (boxRatio > vbRatio) {
      scale = rect.height / view.h;
      offsetX = (rect.width - view.w * scale) / 2;
    } else {
      scale = rect.width / view.w;
      offsetY = (rect.height - view.h * scale) / 2;
    }
    return {
      x: view.x + (clientX - rect.left - offsetX) / scale,
      y: view.y + (clientY - rect.top - offsetY) / scale,
    };
  }

  function zoomAt(factor, anchor) {
    const nextW = view.w / factor;
    const ratio = nextW / view.w;
    const next = {
      w: nextW,
      h: view.h * ratio,
      x: anchor.x - (anchor.x - view.x) * ratio,
      y: anchor.y - (anchor.y - view.y) * ratio,
    };
    setView(next);
  }

  function setView(next) {
    view = clampView(next);
    applyView();
  }

  function applyView() {
    if (!svg) return;
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    scheduleRender();
  }

  function scheduleRender() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      paint();
    });
  }

  /* ---------- 绘制 ---------- */

  function isAggregated() {
    return band() === 'nation';
  }

  /** 区域档抽稀：优先保留去过/想去，其余按屏幕网格去重 */
  function thinSpots(list) {
    const scale = screenScale();
    const cell = THIN_CELL_PX / scale;
    const priority = { visited: 0, want: 1, todo: 2 };
    const ordered = [...list].sort((a, b) => {
      const pa = priority[currentState ? statusOf(currentState, a.id) : 'todo'];
      const pb = priority[currentState ? statusOf(currentState, b.id) : 'todo'];
      if (pa !== pb) return pa - pb;
      return a.id.localeCompare(b.id);
    });
    const seen = new Set();
    const kept = [];
    for (const spot of ordered) {
      const point = spotPoint.get(spot.id);
      if (!point) continue;
      const key = `${Math.floor(point.x / cell)}:${Math.floor(point.y / cell)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      kept.push(spot);
    }
    return kept;
  }

  function spotMarkup(spot, scale, withLabel) {
    const point = spotPoint.get(spot.id);
    if (!point) return '';
    const status = currentState ? statusOf(currentState, spot.id) : 'todo';
    const radius = SPOT_PX / scale;
    const label = withLabel
      ? `<text class="spot-label" x="${(point.x + 9 / scale).toFixed(1)}" y="${(point.y + 3 / scale).toFixed(1)}" font-size="${(10 / scale).toFixed(2)}">${escapeXml(spot.name)}</text>`
      : '';
    const halo = status === 'visited'
      ? `<circle class="spot-halo" r="${(radius * 2.15).toFixed(2)}"></circle>`
      : '';
    return `<g class="map-spot map-spot-${status}" data-spot="${spot.id}" aria-label="${escapeXml(spot.name)}（${STATUS_LABEL[status]}）">
      <circle class="spot-hit" r="${(radius + 7 / scale).toFixed(2)}"></circle>
      ${halo}
      <circle class="spot-dot" r="${radius.toFixed(2)}" stroke-width="${(1.15 / scale).toFixed(2)}"></circle>
      ${label}
    </g>`;
  }

  function paint() {
    if (!svg) return;
    const scale = screenScale();
    const unitsPerPx = 1 / scale;
    const currentBand = band();
    const compact = svg.getBoundingClientRect().width < 560;
    svg.dataset.band = currentBand;
    svg.dataset.compact = String(compact);

    // 纹理按屏幕像素铺，缩放时观感密度不变
    const patternTransform = `scale(${unitsPerPx.toFixed(4)})`;
    terrainPattern?.setAttribute('patternTransform', patternTransform);
    fogPattern?.setAttribute('patternTransform', patternTransform);

    // 省界、省名与徽记随缩放保持屏幕大小
    const borderWidth = (currentBand === 'nation' ? 1.1 : 0.9) * unitsPerPx;
    for (const path of svg.querySelectorAll('.province-border')) {
      const done = path.dataset.state === 'done';
      path.setAttribute('stroke-width', (done ? borderWidth * 1.9 : borderWidth).toFixed(2));
    }
    // 外发光层用宽描边模拟柔光，不额外加高斯模糊
    for (const path of svg.querySelectorAll('.province-glow')) {
      path.setAttribute('stroke-width', (borderWidth * 4.2).toFixed(2));
    }

    const nameSize = (currentBand === 'nation' ? 9 : 10) * unitsPerPx;
    const countSize = 7.5 * unitsPerPx;
    for (const [code, nodes] of provinceNodes) {
      const center = provinceGeo.get(code)?.center;
      if (!center) continue;
      const canOffset = currentBand === 'nation' && provinceWithSpots.has(code);
      const offset = canOffset ? LABEL_OFFSET[code] || { x: 0, y: 0 } : { x: 0, y: 0 };
      const dx = offset.x * unitsPerPx;
      const dy = offset.y * unitsPerPx;
      const x = center.x + dx;
      const y = center.y + dy;
      nodes.name.setAttribute('font-size', nameSize.toFixed(2));
      nodes.name.setAttribute('x', x.toFixed(1));
      nodes.count.setAttribute('font-size', countSize.toFixed(2));
      nodes.count.setAttribute('x', x.toFixed(1));
      if (currentBand === 'nation') {
        if (compact) {
          nodes.name.setAttribute('y', (y - 4 * unitsPerPx).toFixed(1));
          nodes.count.setAttribute('y', (y + 8 * unitsPerPx).toFixed(1));
        } else {
          nodes.name.setAttribute('y', (y - (CLUSTER_PX + 9) * unitsPerPx).toFixed(1));
        }
      } else {
        nodes.name.setAttribute('y', y.toFixed(1));
      }
      if (nodes.leader) {
        const shown = canOffset && (dx !== 0 || dy !== 0);
        nodes.leader.classList.toggle('is-shown', shown);
        nodes.leader.setAttribute('x1', center.x.toFixed(1));
        nodes.leader.setAttribute('y1', center.y.toFixed(1));
        nodes.leader.setAttribute('x2', x.toFixed(1));
        nodes.leader.setAttribute('y2', y.toFixed(1));
      }
    }

    if (!markerLayer) return;
    if (!current.length) {
      markerLayer.innerHTML = '';
      return;
    }

    if (currentBand === 'nation') {
      if (compact) markerLayer.innerHTML = '';
      else paintClusters(unitsPerPx);
      return;
    }

    const visible = currentBand === 'region' ? thinSpots(current) : current;
    markerLayer.innerHTML = visible
      .map((spot) => spotMarkup(spot, scale, currentBand === 'local'))
      .join('');
  }

  function paintClusters(unitsPerPx) {
    // 按省聚合（只统计有坐标的景点，数量与地图打点数一致）
    const groups = new Map();
    const pendingByProvince = new Map();
    for (const spot of current) {
      if (!spotPoint.has(spot.id)) {
        pendingByProvince.set(spot.province, (pendingByProvince.get(spot.province) || 0) + 1);
        continue;
      }
      if (!groups.has(spot.province)) groups.set(spot.province, []);
      groups.get(spot.province).push(spot);
    }

    const radius = CLUSTER_PX * unitsPerPx;
    const circumference = 2 * Math.PI * radius;
    const ringWidth = Math.max(2.6 * unitsPerPx, 1.2);
    const innerRadius = radius * 0.82;
    const shineRadius = radius * 0.8;

    markerLayer.innerHTML = [...groups.entries()]
      .sort((a, b) => (provinceGeo.get(b[0])?.area || 0) - (provinceGeo.get(a[0])?.area || 0))
      .map(([code, list]) => {
        const geo = provinceGeo.get(code);
        if (!geo) return '';
        const counts = { todo: 0, want: 0, visited: 0 };
        for (const spot of list) {
          const status = currentState ? statusOf(currentState, spot.id) : 'todo';
          counts[status] = (counts[status] || 0) + 1;
        }
        let offset = 0;
        const segments = ['visited', 'want', 'todo']
          .filter((status) => counts[status] > 0)
          .map((status) => {
            const length = (circumference * counts[status]) / list.length;
            const arc = `<circle class="cluster-arc" r="${radius.toFixed(2)}" fill="none" stroke="${STATUS_COLOR[status]}"
              stroke-width="${ringWidth.toFixed(2)}" stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}"
              stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90)"></circle>`;
            offset += length;
            return arc;
          })
          .join('');
        const name = provinceName(code);
        const pending = pendingByProvince.get(code) || 0;
        const pendingNote = pending ? `，另有 ${pending} 个位置待补` : '';
        const shift = LABEL_OFFSET[code] || { x: 0, y: 0 };
        const clusterX = geo.center.x + shift.x * unitsPerPx;
        const clusterY = geo.center.y + shift.y * unitsPerPx;
        const visitedLength = (circumference * counts.visited) / list.length;
        const visitedGlow = counts.visited > 0
          ? `<circle class="cluster-glow" r="${radius.toFixed(2)}" fill="none" stroke="${STATUS_COLOR.visited}"
              stroke-width="${(ringWidth * 2.3).toFixed(2)}" stroke-dasharray="${visitedLength.toFixed(2)} ${(circumference - visitedLength).toFixed(2)}"
              stroke-linecap="round" transform="rotate(-90)"></circle>`
          : '';
        return `<g class="map-cluster" data-province="${code}" transform="translate(${clusterX.toFixed(1)},${clusterY.toFixed(1)})" aria-label="${escapeXml(name)}，去过 ${counts.visited} / 共 ${list.length}">
          <title>${escapeXml(name)}：${list.length} 个景点（去过 ${counts.visited} / 想去 ${counts.want} / 未去 ${counts.todo}）${pendingNote}</title>
          <circle class="cluster-hit" r="${(radius + 7 * unitsPerPx).toFixed(2)}"></circle>
          <circle class="cluster-shadow" cy="${(radius * 0.16).toFixed(2)}" r="${radius.toFixed(2)}"></circle>
          <circle class="cluster-base" r="${radius.toFixed(2)}" stroke-width="${(1.1 * unitsPerPx).toFixed(2)}"></circle>
          <circle class="cluster-ring" r="${innerRadius.toFixed(2)}" stroke-width="${(0.7 * unitsPerPx).toFixed(2)}"></circle>
          <path class="cluster-shine" d="M ${(-shineRadius * 0.966).toFixed(2)} ${(-shineRadius * 0.259).toFixed(2)} A ${shineRadius.toFixed(2)} ${shineRadius.toFixed(2)} 0 0 1 ${(-shineRadius * 0.259).toFixed(2)} ${(-shineRadius * 0.966).toFixed(2)}"
            fill="none" stroke-width="${(1.2 * unitsPerPx).toFixed(2)}" stroke-linecap="round"></path>
          ${visitedGlow}
          ${segments}
          <text class="cluster-count" dominant-baseline="central" text-anchor="middle" font-size="${(8.4 * unitsPerPx).toFixed(2)}">${counts.visited}/${list.length}</text>
        </g>`;
      })
      .join('');
  }

  /* ---------- 领地状态 ---------- */

  function updateTerritory(stats) {
    if (!stats) return;
    const byCode = new Map(stats.provinces.map((item) => [item.code, item]));
    for (const [code, nodes] of provinceNodes) {
      const bucket = byCode.get(code);
      const territory = provinceTerritory(bucket);
      nodes.base.dataset.state = territory.state;
      nodes.base.dataset.want = String(territory.state === 'fog' && territory.want > 0);
      nodes.border.dataset.state = territory.state;
      nodes.glow.dataset.state = territory.state;
      nodes.fog.dataset.state = territory.state;
      nodes.group.dataset.state = territory.state;
      const fog = territory.state === 'done'
        ? 0
        : territory.state === 'lit'
          ? Math.max(0.2, 1 - territory.rate)
          : 1;
      nodes.fog.style.setProperty('--fog', fog.toFixed(3));
      nodes.count.textContent = bucket && bucket.total ? `${bucket.visited}/${bucket.total}` : '';
      nodes.base.setAttribute(
        'aria-label',
        bucket && bucket.total
          ? `${provinceName(code)}：去过 ${bucket.visited} / 共 ${bucket.total}`
          : `${provinceName(code)}：暂无 5A 景点`
      );
      nodes.title.textContent = bucket && bucket.total
        ? `${provinceName(code)}：去过 ${bucket.visited} / 共 ${bucket.total}`
        : provinceName(code);
    }
  }

  /** 筛选时把没有匹配景点的省份压暗，让筛选在地图上可见 */
  function applyFilterState(matched) {
    const filtering = matched.length < spots.length;
    const matchedProvinces = new Set(matched.map((spot) => spot.province));
    for (const [code, nodes] of provinceNodes) {
      const dim = filtering && !matchedProvinces.has(code);
      nodes.base.dataset.dim = String(dim);
      nodes.border.dataset.dim = String(dim);
      nodes.glow.dataset.dim = String(dim);
      nodes.fog.dataset.dim = String(dim);
      nodes.group.dataset.dim = String(dim);
      nodes.fog.style.setProperty('--dim', dim ? '0.3' : '1');
    }
  }

  function selectProvince(code) {
    if (selectedCode === code) return;
    if (selectedCode) {
      const prev = provinceNodes.get(selectedCode);
      if (prev) {
        prev.base.classList.remove('is-selected');
        prev.border.classList.remove('is-selected');
        prev.glow.classList.remove('is-selected');
      }
    }
    selectedCode = code || null;
    if (selectedCode) {
      const next = provinceNodes.get(selectedCode);
      if (next) {
        next.base.classList.add('is-selected');
        next.border.classList.add('is-selected');
        next.glow.classList.add('is-selected');
      }
    }
  }

  /* ---------- 交互 ---------- */

  function onWheel(event) {
    event.preventDefault();
    const anchor = clientToSvg(event.clientX, event.clientY);
    zoomAt(event.deltaY < 0 ? 1.18 : 1 / 1.18, anchor);
  }

  function onPointerDown(event) {
    if (event.button != null && event.button > 0) return;
    // 不调用 setPointerCapture：捕获会把后续 click 的 target 改成 svg 本身，
    // 导致标记/省份的点击无法命中（触摸事件本身有隐式捕获，拖动不受影响）
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      dragStart = { x: event.clientX, y: event.clientY, view: { ...view } };
      suppressClick = false;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        view: { ...view },
        anchor: clientToSvg((a.x + b.x) / 2, (a.y + b.y) / 2),
      };
      dragStart = null;
    }
  }

  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1 && dragStart) {
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) suppressClick = true;
      const rect = svg.getBoundingClientRect();
      const scale = Math.max(rect.width / dragStart.view.w, rect.height / dragStart.view.h) || 1;
      view = clampView({
        ...dragStart.view,
        x: dragStart.view.x - dx / scale,
        y: dragStart.view.y - dy / scale,
      });
      applyView();
    } else if (pointers.size === 2 && pinchStart) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance > 10 && pinchStart.distance > 10) {
        const factor = distance / pinchStart.distance;
        const start = pinchStart;
        const nextW = start.view.w / factor;
        const ratio = nextW / start.view.w;
        suppressClick = true;
        view = clampView({
          w: nextW,
          h: start.view.h * ratio,
          x: start.anchor.x - (start.anchor.x - start.view.x) * ratio,
          y: start.anchor.y - (start.anchor.y - start.view.y) * ratio,
        });
        applyView();
      }
    }
    if (previous) event.preventDefault?.();
  }

  function onPointerUp(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) dragStart = null;
  }

  function onClick(event) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    let target = event.target;
    // 少数浏览器会把 click 的 target 落到 svg 本身，用坐标再命中一次
    if (!(target instanceof Element) || target === svg) {
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      if (hit) target = hit;
    }
    if (!(target instanceof Element)) return;
    const spotNode = target.closest('[data-spot]');
    if (spotNode) {
      onSelect(spotNode.dataset.spot, spotNode);
      return;
    }
    const provinceNode = target.closest('[data-province-code], [data-province]');
    if (provinceNode) {
      onProvince(provinceNode.dataset.provinceCode || provinceNode.dataset.province, provinceNode);
    }
  }

  function onKeyDown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const node = event.target.closest?.('[data-province-code]');
    if (!node) return;
    event.preventDefault();
    onProvince(node.dataset.provinceCode, node);
  }

  function zoomToProvince(code) {
    const rings = shapes[code];
    if (!rings) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const p = project(ring[i + 1], ring[i]);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
    const padX = (maxX - minX) * 0.08 + 6;
    const padY = (maxY - minY) * 0.08 + 6;
    setView({ x: minX - padX, y: minY - padY, w: maxX - minX + padX * 2, h: maxY - minY + padY * 2 });
  }

  /* ---------- 对外接口 ---------- */

  function mount() {
    svg = document.getElementById('map-svg');
    if (!svg) return;

    const base = [];
    const texture = [];
    const fog = [];
    const glow = [];
    const border = [];
    const labels = [];

    for (const [code, geo] of provinceGeo.entries()) {
      const name = provinceName(code);
      const plain = FILL_ONLY.has(code);
      base.push(
        `<path class="province-base${plain ? ' is-plain' : ''}" data-province-code="${code}" data-state="fog" tabindex="0" role="button" aria-label="${escapeXml(name)}" d="${geo.d}"></path>`
      );
      texture.push(`<path class="province-texture${plain ? ' is-plain' : ''}" d="${geo.d}"></path>`);
      fog.push(`<path class="province-fog${plain ? ' is-plain' : ''}" data-province-code="${code}" data-state="fog" d="${geo.d}"></path>`);
      glow.push(`<path class="province-glow${plain ? ' is-plain' : ''}" data-province-code="${code}" data-state="fog" d="${geo.d}"></path>`);
      border.push(`<path class="province-border${plain ? ' is-plain' : ''}" data-province-code="${code}" data-state="fog" d="${geo.d}"></path>`);
      labels.push(
        `<g class="province-label" data-province="${code}" data-province-code="${code}">
          <title>${escapeXml(name)}</title>
          <line class="province-leader" data-province-code="${code}" x1="0" y1="0" x2="0" y2="0"></line>
          <text class="province-label-name" text-anchor="middle" dominant-baseline="central">${escapeXml(provinceShort(code))}</text>
          <text class="province-label-count" text-anchor="middle" dominant-baseline="central"></text>
        </g>`
      );
    }

    // 统一光照方向：底色渐变用整张地图的 userSpaceOnUse 坐标，左上亮、右下暗
    const gx1 = home.x;
    const gy1 = home.y;
    const gx2 = home.x + home.w;
    const gy2 = home.y + home.h;
    const landGradient = (id, from, mid, to) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${gx1}" y1="${gy1}" x2="${gx2}" y2="${gy2}">
      <stop offset="0" stop-color="${from}"></stop>
      <stop offset="0.55" stop-color="${mid}"></stop>
      <stop offset="1" stop-color="${to}"></stop>
    </linearGradient>`;

    svg.innerHTML = `<defs>
      ${landGradient('land-fog', '#17352a', '#112a20', '#0c1f18')}
      ${landGradient('land-lit', '#2a6347', '#1f4d37', '#163a2b')}
      ${landGradient('land-done', '#3d835c', '#2c6447', '#204b36')}
      ${landGradient('land-want', '#33402a', '#283523', '#1f2b1d')}
      ${landGradient('land-plain', '#13261d', '#0e1d16', '#0a1611')}
      ${landGradient('land-selected', '#3a7a56', '#2b6145', '#1f4936')}
      <radialGradient id="cluster-medallion" cx="35%" cy="28%" r="80%">
        <stop offset="0" stop-color="#2f5e49"></stop>
        <stop offset="0.55" stop-color="#153527"></stop>
        <stop offset="1" stop-color="#0a1a13"></stop>
      </radialGradient>
      <filter id="relief-filter" x="0" y="0" width="280" height="280" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.016 0.024" numOctaves="4" seed="11" stitchTiles="stitch" result="noise"></feTurbulence>
        <feDiffuseLighting in="noise" surfaceScale="2.4" diffuseConstant="1.15" lighting-color="#dff2e6" result="relief">
          <feDistantLight azimuth="315" elevation="58"></feDistantLight>
        </feDiffuseLighting>
      </filter>
      <pattern id="terrain-texture" width="280" height="280" patternUnits="userSpaceOnUse">
        <rect width="280" height="280" filter="url(#relief-filter)"></rect>
      </pattern>
      <filter id="fog-filter" x="0" y="0" width="320" height="320" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.011 0.016" numOctaves="4" seed="5" stitchTiles="stitch" result="noise"></feTurbulence>
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.62  0 0 0 0 0.72  0 0 0 0 0.67  1.3 0 0 0 -0.42" result="mist"></feColorMatrix>
      </filter>
      <pattern id="fog-texture" width="320" height="320" patternUnits="userSpaceOnUse">
        <rect width="320" height="320" fill="#07140e" fill-opacity="0.86"></rect>
        <rect width="320" height="320" filter="url(#fog-filter)" opacity="0.5"></rect>
      </pattern>
    </defs>
    ${graticuleMarkup(project)}
    <g class="map-land">
      <g class="map-base-layer">${base.join('')}</g>
      <g class="map-texture-layer">${texture.join('')}</g>
      <g class="map-fog-layer">${fog.join('')}</g>
      <g class="map-glow-layer">${glow.join('')}</g>
      <g class="map-border-layer">${border.join('')}</g>
    </g>
    <g class="map-labels">${labels.join('')}</g>
    <g class="map-markers"></g>`;

    markerLayer = svg.querySelector('.map-markers');
    terrainPattern = svg.querySelector('#terrain-texture');
    fogPattern = svg.querySelector('#fog-texture');

    for (const code of provinceGeo.keys()) {
      provinceNodes.set(code, {
        base: svg.querySelector(`.province-base[data-province-code="${code}"]`),
        border: svg.querySelector(`.province-border[data-province-code="${code}"]`),
        glow: svg.querySelector(`.province-glow[data-province-code="${code}"]`),
        fog: svg.querySelector(`.province-fog[data-province-code="${code}"]`),
        group: svg.querySelector(`.province-label[data-province-code="${code}"]`),
        name: svg.querySelector(`.province-label[data-province-code="${code}"] .province-label-name`),
        count: svg.querySelector(`.province-label[data-province-code="${code}"] .province-label-count`),
        leader: svg.querySelector(`.province-label[data-province-code="${code}"] .province-leader`),
        title: svg.querySelector(`.province-label[data-province-code="${code}"] title`),
      });
    }

    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('pointerdown', onPointerDown);
    svg.addEventListener('pointermove', onPointerMove);
    svg.addEventListener('pointerup', onPointerUp);
    svg.addEventListener('pointercancel', onPointerUp);
    svg.addEventListener('click', onClick);
    svg.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', scheduleRender);
    window.addEventListener('orientationchange', scheduleRender);
    applyView();
  }

  function render(state, matched, stats) {
    currentState = state;
    current = matched;
    if (stats) updateTerritory(stats);
    applyFilterState(matched);
    paint();
  }

  function reset() {
    view = { ...home };
    selectProvince(null);
    applyView();
  }

  function zoom(factor) {
    zoomAt(factor, { x: view.x + view.w / 2, y: view.y + view.h / 2 });
  }

  return {
    mount,
    render,
    reset,
    zoom,
    isAggregated,
    selectProvince,
    zoomToProvince,
    withCoord,
    total: spots.length,
  };
}
