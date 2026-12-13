/** 界面渲染与交互（目录 / 进度 / 设置 / 详情 / 导入导出） */

import { NOTE_LIMIT, statusOf, todayString, validateVisit } from './store.js';
import { percent } from './stats.js';
import { ACHIEVEMENTS } from './achievements.js';
import { backupFileName, buildBackup, parseBackup } from './backup.js';
import { createMap } from './map.js';
import { extrasVersion } from '../data/spot-extras.js';

const STATUS_LABEL = { todo: '未去', want: '想去', visited: '去过' };

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createUI({ store, data }) {
  const { spots, provinces, dataVersion, source } = data;
  const spotById = new Map(spots.map((spot) => [spot.id, spot]));
  const provinceByCode = new Map(provinces.map((province) => [province.code, province]));
  const provinceOrder = new Map(provinces.map((province, index) => [province.code, index]));

  const $ = (id) => document.getElementById(id);

  const filters = { province: 'all', status: 'all', keyword: '' };
  let currentSpotId = null;
  let detailRating = null;
  let lastStats = null;
  let toastTimer = null;
  const toastQueue = [];

  const hasCoord = (spot) => Number.isFinite(spot.lat) && Number.isFinite(spot.lng);
  const coordSpots = spots.filter(hasCoord).length;
  const introSpots = spots.filter((spot) => spot.intro).length;

  const map = createMap({ spots, provinces, statusOf, onSelect: (id) => openDetail(id) });

  /* ---------- 通用小部件 ---------- */

  function toast(message) {
    toastQueue.push(message);
    if (toastTimer) return;
    const node = $('toast');
    const showNext = () => {
      const text = toastQueue.shift();
      if (!text) {
        node.hidden = true;
        toastTimer = null;
        return;
      }
      node.textContent = text;
      node.hidden = false;
      toastTimer = setTimeout(showNext, 2200);
    };
    showNext();
  }

  function confirmDialog({ title, text, okText = '确定' }) {
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = text;
    $('confirm-ok').textContent = okText;
    const sheet = $('confirm-sheet');
    sheet.hidden = false;

    return new Promise((resolve) => {
      const finish = (value) => {
        sheet.hidden = true;
        $('confirm-ok').removeEventListener('click', onOk);
        $('confirm-cancel').removeEventListener('click', onCancel);
        resolve(value);
      };
      const onOk = () => finish(true);
      const onCancel = () => finish(false);
      $('confirm-ok').addEventListener('click', onOk);
      $('confirm-cancel').addEventListener('click', onCancel);
    });
  }

  /* ---------- 视图切换 ---------- */

  function switchView(name) {
    for (const tab of document.querySelectorAll('.tab')) {
      const active = tab.dataset.view === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    }
    for (const view of document.querySelectorAll('.view')) {
      const active = view.id === `view-${name}`;
      view.classList.toggle('is-active', active);
      view.hidden = !active;
    }
    // 筛选栏只服务目录与地图
    $('filters').hidden = name !== 'catalog' && name !== 'map';
    if (name === 'map') renderMap(store.getState());
  }

  /* ---------- 目录 ---------- */

  function renderProvinceFilter() {
    const select = $('filter-province');
    select.innerHTML =
      '<option value="all">全部省份</option>' +
      provinces
        .map((province) => `<option value="${province.code}">${escapeHtml(province.name)}</option>`)
        .join('');
  }

  function matchesFilters(spot, state) {
    if (filters.province !== 'all' && spot.province !== filters.province) return false;
    if (filters.status !== 'all' && statusOf(state, spot.id) !== filters.status) return false;
    if (filters.keyword) {
      const keyword = filters.keyword.toLowerCase();
      const haystack = `${spot.name} ${spot.city}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  }

  function renderCatalog(state, stats) {
    const matched = spots.filter((spot) => matchesFilters(spot, state));
    const groups = new Map();
    for (const spot of matched) {
      if (!groups.has(spot.province)) groups.set(spot.province, []);
      groups.get(spot.province).push(spot);
    }

    const codes = [...groups.keys()].sort((a, b) => provinceOrder.get(a) - provinceOrder.get(b));
    const html = codes
      .map((code) => {
        const province = provinceByCode.get(code);
        const list = groups.get(code);
        const bucket = stats.provinces.find((item) => item.code === code);
        const rows = list
          .map((spot) => {
            const status = statusOf(state, spot.id);
            const flag = hasCoord(spot) ? '' : '<span class="spot-flag">位置待补</span>';
            return `<button type="button" class="spot-row" data-spot="${spot.id}">
              <span class="spot-info">
                <span class="spot-name">${escapeHtml(spot.name)}</span>
                <span class="spot-meta">${escapeHtml(spot.city)} · ${spot.year} 年${flag}</span>
              </span>
              <span class="badge badge-${status}">${STATUS_LABEL[status]}</span>
            </button>`;
          })
          .join('');
        return `<section class="spot-group">
          <h3 class="group-title">${escapeHtml(province.name)}
            <span class="muted">${bucket ? `${bucket.visited}/${bucket.total}` : ''}</span>
          </h3>
          ${rows}
        </section>`;
      })
      .join('');

    $('spot-list').innerHTML = html;
    $('catalog-empty').hidden = matched.length > 0;
    $('catalog-summary').textContent = matched.length
      ? `匹配 ${matched.length} 个景点 · 已去过 ${stats.visited} / ${stats.total}`
      : '暂无匹配结果';
  }

  /* ---------- 地图 ---------- */

  function renderMap(state) {
    const matched = spots.filter((spot) => matchesFilters(spot, state));
    map.render(state, matched);

    const counts = { todo: 0, want: 0, visited: 0 };
    let plotted = 0;
    for (const spot of matched) {
      counts[statusOf(state, spot.id)] += 1;
      if (hasCoord(spot)) plotted += 1;
    }
    for (const status of ['todo', 'want', 'visited']) {
      $(`legend-${status}`).textContent = String(counts[status]);
    }

    const mode = map.isAggregated() ? '按省聚合，放大地图查看单点' : '已展开单点标记';
    $('map-summary').textContent = matched.length
      ? `筛选结果 ${matched.length} 个 · 地图打点 ${plotted} 个（${mode}）`
      : '筛选结果为空';
    $('map-empty').hidden = matched.length > 0;
    $('legend-note').textContent = `有效坐标 ${coordSpots} / ${spots.length} · 简介 ${introSpots} / ${spots.length}`;
  }

  /* ---------- 进度 ---------- */

  function renderProgress(stats, state) {
    $('stat-visited').textContent = String(stats.visited);
    $('stat-total').textContent = String(stats.total);
    $('stat-rate').textContent = percent(stats.rate);
    $('stat-provinces').textContent = String(stats.doneProvinces);
    $('province-hint').textContent = `· 共 ${stats.coveredProvinces} 个省级行政区有 5A 景区`;

    $('province-grid').innerHTML = stats.provinces
      .map((item) => {
        const rate = item.total ? item.visited / item.total : 0;
        const stateClass = item.total === 0 ? 'is-empty' : item.done ? 'is-done' : item.visited ? 'is-partial' : '';
        return `<div class="province-tile ${stateClass}" title="${escapeHtml(item.name)}：${item.visited}/${item.total}">
          <span class="tile-name">${escapeHtml(item.name.replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, ''))}</span>
          <span class="tile-count">${item.total ? `${item.visited}/${item.total}` : '暂无'}</span>
          <span class="tile-bar"><i style="width:${Math.round(rate * 100)}%"></i></span>
        </div>`;
      })
      .join('');

    const unlocked = Object.keys(state.achievements).length;
    $('achievement-hint').textContent = `· 已解锁 ${unlocked} / ${ACHIEVEMENTS.length}`;
    $('achievement-wall').innerHTML = ACHIEVEMENTS.map((item) => {
      const at = state.achievements[item.id];
      const date = at ? new Date(at) : null;
      const when = date && !Number.isNaN(date.getTime())
        ? `${date.getMonth() + 1} 月 ${date.getDate()} 日解锁`
        : '尚未解锁';
      return `<div class="achievement ${at ? 'is-unlocked' : ''}" title="${escapeHtml(item.desc)}">
        <span class="achievement-icon">${at ? item.icon : '🔒'}</span>
        <span class="achievement-name">${escapeHtml(item.name)}</span>
        <span class="achievement-desc">${at ? when : escapeHtml(item.desc)}</span>
      </div>`;
    }).join('');
  }

  /* ---------- 设置 ---------- */

  function renderSettings(stats) {
    $('data-version').textContent = dataVersion;
    $('data-count').textContent = `${spots.length} 个景点`;
    $('data-provinces').textContent = `${stats.coveredProvinces} / ${provinces.length} 个省级行政区`;
    $('data-source').innerHTML = `${escapeHtml(source.publisher)}《${escapeHtml(source.title)}》<br>${source.urls
      .map((url) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`)
      .join('<br>')}`;
    $('data-retrieved').textContent = source.retrievedAt;
    $('data-note').textContent = source.note;
    $('extras-coverage').textContent = `坐标 ${coordSpots} / ${spots.length} · 简介 ${introSpots} / ${spots.length}（extras ${extrasVersion}）`;
  }

  /* ---------- 详情 ---------- */

  function renderStars() {
    const container = $('detail-stars');
    container.innerHTML = [1, 2, 3, 4, 5]
      .map(
        (value) =>
          `<button type="button" class="star ${detailRating && value <= detailRating ? 'is-on' : ''}" data-star="${value}" role="radio" aria-checked="${detailRating === value}" aria-label="${value} 星">★</button>`
      )
      .join('');
  }

  function renderDetail(state) {
    if (!currentSpotId) return;
    const spot = spotById.get(currentSpotId);
    if (!spot) return;
    const province = provinceByCode.get(spot.province);
    const record = state.records[currentSpotId] || null;
    const status = statusOf(state, currentSpotId);

    $('detail-meta').textContent = `${province ? province.name : ''} · ${spot.city} · ${spot.year} 年评定`;
    $('detail-name').textContent = spot.name;
    $('detail-intro').textContent = spot.intro || '暂无简介';
    $('detail-location').textContent = hasCoord(spot)
      ? `位置：北纬 ${spot.lat.toFixed(4)}°，东经 ${spot.lng.toFixed(4)}°`
      : '位置待补：暂无可靠坐标，地图上不显示该景点';

    for (const button of document.querySelectorAll('#detail-status button')) {
      button.classList.toggle('is-active', button.dataset.status === status);
    }

    const showVisit = status === 'visited';
    $('detail-visit').hidden = !showVisit;
    $('detail-date').value = record?.visitDate || todayString();
    detailRating = record?.rating || null;
    renderStars();
    $('detail-note').value = record?.note || '';
    updateNoteCounter();
    $('detail-error').hidden = true;

    $('detail-tip').textContent =
      status === 'visited'
        ? '「去过」记录会保存日期、评分与笔记，随时可以回来修改。'
        : status === 'want'
          ? '已加入想去清单，出发后再标记「去过」。'
          : '还没去过。标记「想去」可以先收进清单。';
  }

  function updateNoteCounter() {
    const length = [...$('detail-note').value].length;
    const counter = $('note-counter');
    counter.textContent = `${length} / ${NOTE_LIMIT}`;
    counter.classList.toggle('is-over', length > NOTE_LIMIT);
  }

  function openDetail(spotId) {
    currentSpotId = spotId;
    renderDetail(store.getState());
    $('detail-sheet').hidden = false;
  }

  function closeDetail() {
    currentSpotId = null;
    $('detail-sheet').hidden = true;
  }

  function saveDetail() {
    const spotId = currentSpotId;
    if (!spotId) return;
    const visitDate = $('detail-date').value;
    const note = $('detail-note').value;
    const errors = validateVisit({ visitDate, rating: detailRating ?? '', note });
    if (errors.length) {
      $('detail-error').textContent = errors.join('；');
      $('detail-error').hidden = false;
      return;
    }
    store.saveVisit(spotId, { visitDate, rating: detailRating, note });
    toast('已保存到访记录');
  }

  /* ---------- 导入导出 ---------- */

  function exportBackup() {
    const data = buildBackup(store.getState());
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = backupFileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('备份已导出');
  }

  async function importBackup(file) {
    const hint = $('import-hint');
    let text;
    try {
      text = await file.text();
    } catch {
      hint.textContent = '导入失败：无法读取文件';
      return;
    }
    const result = parseBackup(text);
    if (!result.ok) {
      hint.textContent = `导入失败：${result.error}（现有记录未改动）`;
      return;
    }
    const confirmed = await confirmDialog({
      title: '覆盖当前存档？',
      text: `备份包含 ${result.counts.records} 条景点记录、${result.counts.achievements} 个已解锁成就。导入后会整体覆盖当前记录与成就，无法撤销。`,
      okText: '覆盖导入',
    });
    if (!confirmed) return;
    store.replace({ records: result.records, achievements: result.achievements });
    hint.textContent = `已导入 ${result.counts.records} 条记录、${result.counts.achievements} 个成就（备份数据版本 ${result.dataVersion || '未知'}）。`;
    toast('备份已导入');
  }

  /* ---------- 事件绑定 ---------- */

  function bind() {
    map.mount();

    for (const tab of document.querySelectorAll('.tab')) {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    }

    const onFiltersChanged = () => {
      renderCatalog(store.getState(), lastStats);
      renderMap(store.getState());
    };

    $('filter-province').addEventListener('change', (event) => {
      filters.province = event.target.value;
      onFiltersChanged();
    });
    $('filter-status').addEventListener('change', (event) => {
      filters.status = event.target.value;
      onFiltersChanged();
    });
    $('filter-keyword').addEventListener('input', (event) => {
      filters.keyword = event.target.value.trim();
      onFiltersChanged();
    });

    $('map-zoom-in').addEventListener('click', () => {
      map.zoom(1.6);
      renderMap(store.getState());
    });
    $('map-zoom-out').addEventListener('click', () => {
      map.zoom(1 / 1.6);
      renderMap(store.getState());
    });
    $('map-reset').addEventListener('click', () => {
      map.reset();
      renderMap(store.getState());
    });

    $('spot-list').addEventListener('click', (event) => {
      const row = event.target.closest('[data-spot]');
      if (row) openDetail(row.dataset.spot);
    });

    $('detail-close').addEventListener('click', closeDetail);
    $('detail-sheet').addEventListener('click', (event) => {
      if (event.target === $('detail-sheet')) closeDetail();
    });

    $('detail-status').addEventListener('click', (event) => {
      const button = event.target.closest('[data-status]');
      if (!button || !currentSpotId) return;
      store.setStatus(currentSpotId, button.dataset.status);
    });

    $('detail-stars').addEventListener('click', (event) => {
      const button = event.target.closest('[data-star]');
      if (!button) return;
      const value = Number(button.dataset.star);
      detailRating = detailRating === value ? null : value;
      renderStars();
    });

    $('detail-note').addEventListener('input', updateNoteCounter);
    $('detail-save').addEventListener('click', saveDetail);

    $('btn-export').addEventListener('click', exportBackup);
    $('btn-import').addEventListener('click', () => $('import-file').click());
    $('import-file').addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) importBackup(file);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && currentSpotId) closeDetail();
    });
  }

  /* ---------- 对外接口 ---------- */

  function render(state, stats) {
    lastStats = stats;
    const head = `去过 ${stats.visited} / ${stats.total} · 走遍 ${stats.doneProvinces} / ${stats.coveredProvinces} 省`;
    $('top-progress').textContent = head;
    renderCatalog(state, stats);
    renderMap(state);
    renderProgress(stats, state);
    renderSettings(stats);
    if (currentSpotId) renderDetail(state);
  }

  function announceAchievements(ids) {
    for (const id of ids) {
      const item = ACHIEVEMENTS.find((entry) => entry.id === id);
      if (item) toast(`${item.icon} 成就解锁：${item.name}`);
    }
  }

  return { bind, render, renderProvinceFilter, announceAchievements, toast, switchView };
}
