/**
 * 地图视图：内联 SVG 省界底图 + 景点标记（离线、零依赖、无运行时请求）
 *
 * - 底图与标记共用 geo.js 的同一个 Albers 投影
 * - 缩放/平移通过修改 viewBox 实现；标记半径按缩放反向缩放，屏幕上大小保持稳定
 * - 缩放低于阈值时按省份聚合（带数量与状态分布），高于阈值展开为单点
 */

import { fillOnlyCodes, provinceShapes } from '../data/china-provinces.js';
import { createProjection, mainRingCentroid, ringToPath } from './geo.js';

const MAX_ZOOM = 18;
/** 放大倍数低于该值时按省聚合 */
const AGGREGATE_ZOOM = 2.4;
const SPOT_RADIUS = 6.2;
const CLUSTER_RADIUS = 15;

const STATUS_COLOR = { todo: '#7d8f86', want: '#e6a83c', visited: '#6ec49a' };
const FILL_ONLY = new Set(fillOnlyCodes);

/** 数据文件用 [lng, lat] 点对书写，投影工具用扁平数组，这里统一转换一次 */
const shapes = Object.fromEntries(
  Object.entries(provinceShapes).map(([code, rings]) => [code, rings.map((ring) => ring.flat())])
);

export function createMap({ spots, provinces, statusOf, onSelect }) {
  const provinceByCode = new Map(provinces.map((province) => [province.code, province]));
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

  let svg = null;
  let markerLayer = null;
  let labelLayer = null;
  let current = [];
  let currentState = null;
  let frame = 0;
  let suppressClick = false;

  const pointers = new Map();
  let pinchStart = null;
  let dragStart = null;

  const zoomFactor = () => home.w / view.w;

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
    return zoomFactor() < AGGREGATE_ZOOM;
  }

  function paint() {
    if (!svg) return;
    const k = view.w / home.w;
    const aggregated = isAggregated();

    // 省界线宽、省名随缩放保持屏幕观感稳定
    svg.style.setProperty('--map-k', String(k));
    for (const path of svg.querySelectorAll('.map-province')) {
      path.setAttribute('stroke-width', (0.7 * k).toFixed(2));
    }
    if (labelLayer) labelLayer.style.display = aggregated ? '' : 'none';
    for (const text of svg.querySelectorAll('.map-province-label')) {
      text.setAttribute('font-size', (8.5 * k).toFixed(2));
    }

    if (!markerLayer) return;
    if (!current.length) {
      markerLayer.innerHTML = '';
      return;
    }

    if (!aggregated) {
      markerLayer.innerHTML = current
        .map((spot) => {
          const point = spotPoint.get(spot.id);
          if (!point) return '';
          const status = currentState ? statusOf(currentState, spot.id) : 'todo';
          const radius = (SPOT_RADIUS * k).toFixed(2);
          return `<g class="map-spot map-spot-${status}" data-spot="${spot.id}" tabindex="-1" transform="translate(${point.x.toFixed(1)},${point.y.toFixed(1)})">
            <circle class="spot-hit" r="${(SPOT_RADIUS * k + 4 * k).toFixed(2)}"></circle>
            <circle class="spot-dot" r="${radius}"></circle>
          </g>`;
        })
        .join('');
      return;
    }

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

    const radius = CLUSTER_RADIUS * k;
    const circumference = 2 * Math.PI * radius;
    const ringWidth = Math.max(2.2 * k, 1.4);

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
        const name = provinceByCode.get(code)?.name || code;
        const pending = pendingByProvince.get(code) || 0;
        const pendingNote = pending ? `，另有 ${pending} 个位置待补` : '';
        return `<g class="map-cluster" data-province="${code}" transform="translate(${geo.center.x.toFixed(1)},${geo.center.y.toFixed(1)})" aria-label="${name} ${list.length} 个景点">
          <title>${name}：${list.length} 个景点（去过 ${counts.visited} / 想去 ${counts.want} / 未去 ${counts.todo}）${pendingNote}</title>
          <circle class="cluster-base" r="${radius.toFixed(2)}"></circle>
          ${segments}
          <text class="cluster-count" dominant-baseline="central" text-anchor="middle" font-size="${(13 * k).toFixed(2)}">${list.length}</text>
        </g>`;
      })
      .join('');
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
    // 导致标记/聚合的点击无法命中（触摸事件本身有隐式捕获，拖动不受影响）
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
      onSelect(spotNode.dataset.spot);
      return;
    }
    const clusterNode = target.closest('[data-province]');
    if (clusterNode) zoomToProvince(clusterNode.dataset.province);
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
    const padX = (maxX - minX) * 0.06 + 4;
    const padY = (maxY - minY) * 0.06 + 4;
    setView({ x: minX - padX, y: minY - padY, w: maxX - minX + padX * 2, h: maxY - minY + padY * 2 });
  }

  /* ---------- 对外接口 ---------- */

  function mount() {
    svg = document.getElementById('map-svg');
    if (!svg) return;
    const paths = [...provinceGeo.entries()]
      .map(
        ([code, geo]) =>
          `<path class="map-province${FILL_ONLY.has(code) ? ' is-plain' : ''}" data-province-code="${code}" d="${geo.d}"></path>`
      )
      .join('');
    const labels = [...provinceGeo.entries()]
      .map(([code, geo]) => {
        const name = (provinceByCode.get(code)?.name || code).replace(
          /(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/,
          ''
        );
        return `<text class="map-province-label" x="${geo.center.x.toFixed(1)}" y="${geo.center.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${name}</text>`;
      })
      .join('');
    svg.innerHTML = `<g class="map-land">${paths}</g><g class="map-labels">${labels}</g><g class="map-markers"></g>`;
    markerLayer = svg.querySelector('.map-markers');
    labelLayer = svg.querySelector('.map-labels');
    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('pointerdown', onPointerDown);
    svg.addEventListener('pointermove', onPointerMove);
    svg.addEventListener('pointerup', onPointerUp);
    svg.addEventListener('pointercancel', onPointerUp);
    svg.addEventListener('click', onClick);
    applyView();
  }

  function render(state, matched) {
    currentState = state;
    current = matched;
    paint();
  }

  function reset() {
    view = { ...home };
    applyView();
  }

  function zoom(factor) {
    zoomAt(factor, { x: view.x + view.w / 2, y: view.y + view.h / 2 });
  }

  return { mount, render, reset, zoom, isAggregated, withCoord, total: spots.length };
}
