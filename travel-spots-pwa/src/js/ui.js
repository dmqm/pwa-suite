/** 界面：地图主体外壳、省份卷轴、景点详情、清单 / 图鉴 / 设置浮层 */

import { NOTE_LIMIT, statusOf, todayString, validateVisit } from './store.js';
import { percent, provinceTerritory } from './stats.js';
import { ACHIEVEMENTS } from './achievements.js';
import { backupFileName, buildBackup, parseBackup } from './backup.js';
import { createMap } from './map.js';
import { extrasVersion } from '../data/spot-extras.js';

const STATUS_LABEL = { todo: '未去', want: '想去', visited: '去过' };
const STATUS_ORDER = { visited: 0, want: 1, todo: 2 };
const TERRITORY_LABEL = { fog: '未涉足', lit: '已涉足', done: '走遍', plain: '暂无 5A' };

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
  let detailRating = null;
  let lastStats = null;
  let toastTimer = null;
  const toastQueue = [];
  /** 浮层栈：{ kind, code, layer, trigger, refresh, onClose, dismissible } */
  const sheets = [];

  const hasCoord = (spot) => Number.isFinite(spot.lat) && Number.isFinite(spot.lng);
  const coordSpots = spots.filter(hasCoord).length;
  const introSpots = spots.filter((spot) => spot.intro).length;

  const map = createMap({
    spots,
    provinces,
    statusOf,
    onSelect: (id, node) => openDetail(id, node),
    onProvince: (code, node) => openProvinceSheet(code, node),
  });

  /* ---------- 通用 ---------- */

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
      toastTimer = setTimeout(showNext, 2400);
    };
    showNext();
  }

  function provinceName(code) {
    return provinceByCode.get(code)?.name || code;
  }

  function shortName(name) {
    return name.replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, '');
  }

  function statusCounts(state, list) {
    const counts = { todo: 0, want: 0, visited: 0 };
    for (const spot of list) counts[statusOf(state, spot.id)] += 1;
    return counts;
  }

  function matchesProvinceKeyword(spot) {
    if (filters.province !== 'all' && spot.province !== filters.province) return false;
    if (filters.keyword) {
      const keyword = filters.keyword.toLowerCase();
      if (!`${spot.name} ${spot.city}`.toLowerCase().includes(keyword)) return false;
    }
    return true;
  }

  function matchesFilters(spot, state) {
    if (!matchesProvinceKeyword(spot)) return false;
    if (filters.status !== 'all' && statusOf(state, spot.id) !== filters.status) return false;
    return true;
  }

  function spotRowHtml(spot, state, compact) {
    const status = statusOf(state, spot.id);
    const flag = hasCoord(spot) ? '' : '<span class="spot-flag">位置待补</span>';
    return `<button type="button" class="spot-row${compact ? ' is-compact' : ''}" data-spot="${spot.id}">
      <span class="status-dot status-${status}" aria-hidden="true"></span>
      <span class="spot-info">
        <span class="spot-name">${escapeHtml(spot.name)}</span>
        <span class="spot-meta">${escapeHtml(spot.city)} · ${spot.year} 年${flag}</span>
      </span>
      <span class="badge badge-${status}">${STATUS_LABEL[status]}</span>
    </button>`;
  }

  /* ---------- 浮层栈 ---------- */

  function focusables(layer) {
    return [...layer.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled && el.offsetParent !== null);
  }

  function openLayer({ kind, code, ariaLabel, body, dismissible = true, trigger, onMount }) {
    const root = $('sheet-root');
    const layer = document.createElement('div');
    layer.className = 'sheet-layer';
    layer.dataset.kind = kind;
    if (code) layer.dataset.code = code;
    layer.innerHTML = `
      <div class="sheet-backdrop"${dismissible ? ' data-sheet-close' : ''}></div>
      <section class="sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(ariaLabel)}" tabindex="-1">
        <button type="button" class="sheet-handle" data-action="expand-sheet" aria-label="展开或收起浮层"></button>
        <button type="button" class="sheet-close" data-sheet-close aria-label="关闭">×</button>
        <div class="sheet-body" data-sheet-body>${body}</div>
      </section>`;
    root.hidden = false;
    root.appendChild(layer);

    const entry = {
      kind,
      code,
      layer,
      dismissible,
      trigger: trigger instanceof Element ? trigger : document.activeElement instanceof Element ? document.activeElement : null,
      refresh: null,
      onClose: null,
      onChoice: null,
    };
    sheets.push(entry);
    document.body.classList.add('is-locked');
    const section = layer.querySelector('.sheet');
    requestAnimationFrame(() => {
      layer.classList.add('is-open');
      section.focus({ preventScroll: true });
    });
    onMount?.(entry);
    return entry;
  }

  function removeEntry(entry) {
    const index = sheets.indexOf(entry);
    if (index < 0) return;
    sheets.splice(index, 1);
    entry.layer.classList.remove('is-open');
    setTimeout(() => entry.layer.remove(), 240);
    entry.onClose?.(entry);
    if (!sheets.length) {
      const root = $('sheet-root');
      setTimeout(() => {
        if (!sheets.length) root.hidden = true;
      }, 240);
      document.body.classList.remove('is-locked');
    }
    entry.trigger?.focus?.({ preventScroll: true });
  }

  function closeLayer(layer) {
    const index = sheets.findIndex((entry) => entry.layer === layer);
    if (index < 0) return;
    for (let i = sheets.length - 1; i >= index; i -= 1) removeEntry(sheets[i]);
  }

  function closeTopSheet() {
    const top = sheets[sheets.length - 1];
    if (!top) return;
    if (!top.dismissible) return;
    closeLayer(top.layer);
  }

  function entryOf(layer) {
    return sheets.find((entry) => entry.layer === layer) || null;
  }

  /* ---------- 详情 ---------- */

  function detailBodyHtml() {
    return `
      <p class="eyebrow" data-detail-meta></p>
      <h2 class="sheet-title" data-detail-name></h2>
      <p class="detail-intro" data-detail-intro></p>
      <p class="hint detail-location" data-detail-location></p>
      <div class="segmented" data-detail-status role="group" aria-label="景点状态">
        <button type="button" data-status="todo">未去</button>
        <button type="button" data-status="want">想去</button>
        <button type="button" data-status="visited">去过</button>
      </div>
      <div class="visit-form" data-detail-visit hidden>
        <label class="field">
          <span>到访日期</span>
          <input type="date" data-detail-date>
        </label>
        <div class="field">
          <span>评分（1–5 星，可留空）</span>
          <div class="stars" data-detail-stars role="radiogroup" aria-label="评分"></div>
        </div>
        <label class="field">
          <span>笔记（不超过 200 字）</span>
          <textarea rows="3" data-detail-note placeholder="记一句当时的心情或提醒"></textarea>
        </label>
        <p class="hint" data-note-counter>0 / 200</p>
        <p class="error" data-detail-error hidden></p>
        <button type="button" class="btn btn-primary" data-action="save-visit">保存到访记录</button>
      </div>
      <p class="hint" data-detail-tip></p>`;
  }

  function openDetail(spotId, trigger) {
    const top = sheets[sheets.length - 1];
    if (top && top.kind === 'detail') {
      top.code = spotId;
      top.layer.dataset.code = spotId;
      detailRating = store.getState().records[spotId]?.rating || null;
      renderDetail(top);
      return;
    }
    const spot = spotById.get(spotId);
    if (!spot) return;
    detailRating = store.getState().records[spotId]?.rating || null;
    const entry = openLayer({
      kind: 'detail',
      code: spotId,
      ariaLabel: `${spot.name} 详情`,
      body: detailBodyHtml(),
      trigger,
    });
    entry.refresh = () => renderDetail(entry);
    renderDetail(entry);
  }

  function renderDetail(entry) {
    const spot = spotById.get(entry.code);
    if (!spot) return;
    const layer = entry.layer;
    const state = store.getState();
    const province = provinceByCode.get(spot.province);
    const record = state.records[entry.code] || null;
    const status = statusOf(state, entry.code);

    layer.querySelector('[data-detail-meta]').textContent =
      `${province ? province.name : ''} · ${spot.city} · ${spot.year} 年评定`;
    layer.querySelector('[data-detail-name]').textContent = spot.name;
    layer.querySelector('[data-detail-intro]').textContent = spot.intro || '暂无简介';
    layer.querySelector('[data-detail-location]').textContent = hasCoord(spot)
      ? `位置：北纬 ${spot.lat.toFixed(4)}°，东经 ${spot.lng.toFixed(4)}°`
      : '位置待补：暂无可靠坐标，地图上不显示该景点';

    for (const button of layer.querySelectorAll('[data-detail-status] button')) {
      button.classList.toggle('is-active', button.dataset.status === status);
    }

    const showVisit = status === 'visited';
    const visitForm = layer.querySelector('[data-detail-visit]');
    visitForm.hidden = !showVisit;
    layer.querySelector('[data-detail-date]').value = record?.visitDate || todayString();
    detailRating = record?.rating || null;
    renderStars(entry);
    layer.querySelector('[data-detail-note]').value = record?.note || '';
    updateNoteCounter(layer);
    const error = layer.querySelector('[data-detail-error]');
    error.hidden = true;
    error.textContent = '';

    layer.querySelector('[data-detail-tip]').textContent =
      status === 'visited'
        ? '「去过」记录会保存日期、评分与笔记，随时可以回来修改。'
        : status === 'want'
          ? '已加入想去清单，出发后再标记「去过」。'
          : '还没去过。标记「想去」可以先收进清单。';
  }

  function renderStars(entry) {
    const container = entry.layer.querySelector('[data-detail-stars]');
    if (!container) return;
    container.innerHTML = [1, 2, 3, 4, 5]
      .map(
        (value) =>
          `<button type="button" class="star ${detailRating && value <= detailRating ? 'is-on' : ''}" data-star="${value}" role="radio" aria-checked="${detailRating === value}" aria-label="${value} 星">★</button>`
      )
      .join('');
  }

  function updateNoteCounter(layer) {
    const note = layer.querySelector('[data-detail-note]');
    const counter = layer.querySelector('[data-note-counter]');
    if (!note || !counter) return;
    const length = [...note.value].length;
    counter.textContent = `${length} / ${NOTE_LIMIT}`;
    counter.classList.toggle('is-over', length > NOTE_LIMIT);
  }

  function saveDetail() {
    const entry = [...sheets].reverse().find((item) => item.kind === 'detail');
    if (!entry) return;
    const layer = entry.layer;
    const visitDate = layer.querySelector('[data-detail-date]').value;
    const note = layer.querySelector('[data-detail-note]').value;
    const errors = validateVisit({ visitDate, rating: detailRating ?? '', note });
    const error = layer.querySelector('[data-detail-error]');
    if (errors.length) {
      error.textContent = errors.join('；');
      error.hidden = false;
      return;
    }
    store.saveVisit(entry.code, { visitDate, rating: detailRating, note });
    toast('已保存到访记录');
  }

  /* ---------- 省份卷轴 ---------- */

  function provinceBodyHtml() {
    return '<div data-province-content></div>';
  }

  function provinceContent(code, state, stats) {
    const bucket = stats.provinces.find((item) => item.code === code);
    const name = provinceName(code);
    const territory = provinceTerritory(bucket);
    const list = spots
      .filter((spot) => spot.province === code)
      .sort((a, b) => {
        const sa = STATUS_ORDER[statusOf(state, a.id)];
        const sb = STATUS_ORDER[statusOf(state, b.id)];
        if (sa !== sb) return sa - sb;
        return a.name.localeCompare(b.name, 'zh-Hans-CN');
      });
    const total = bucket?.total || 0;
    const visited = bucket?.visited || 0;
    const want = bucket?.want || 0;
    const seal = territory.state === 'done' ? '<span class="seal">走遍</span>' : '';

    const rows = list.length
      ? list.map((spot) => spotRowHtml(spot, state, true)).join('')
      : '<p class="hint">该省暂无 5A 景点。</p>';

    return `
      <p class="eyebrow">省级行政区 · ${escapeHtml(TERRITORY_LABEL[territory.state])}</p>
      <h2 class="sheet-title">${escapeHtml(name)}${seal}</h2>
      <div class="province-progress">
        <div class="progress-ring" style="--rate:${territory.rate.toFixed(4)}" aria-hidden="true">
          <span>${visited}/${total || '—'}</span>
        </div>
        <dl class="province-figures">
          <div><dt>已去过</dt><dd>${visited} / ${total}</dd></div>
          <div><dt>完成率</dt><dd>${percent(territory.rate)}</dd></div>
          <div><dt>想去</dt><dd>${want}</dd></div>
          <div><dt>状态</dt><dd>${escapeHtml(TERRITORY_LABEL[territory.state])}</dd></div>
        </dl>
      </div>
      <div class="row-actions">
        <button type="button" class="btn btn-primary" data-action="focus-province" data-code="${code}">聚焦此省</button>
        <button type="button" class="btn" data-action="catalog-province" data-code="${code}">在清单中查看</button>
      </div>
      <h3 class="section-title">景点 <span class="muted">共 ${total} 个</span></h3>
      <div class="spot-list is-compact">${rows}</div>`;
  }

  function refreshProvince(entry) {
    if (!lastStats) return;
    const content = entry.layer.querySelector('[data-province-content]');
    if (!content) return;
    const body = entry.layer.querySelector('[data-sheet-body]');
    const scrollTop = body?.scrollTop || 0;
    content.innerHTML = provinceContent(entry.code, store.getState(), lastStats);
    if (body) body.scrollTop = scrollTop;
  }

  function openProvinceSheet(code, trigger) {
    if (!provinceByCode.has(code)) return;
    const top = sheets[sheets.length - 1];
    if (top && top.kind === 'province' && top.code === code) return;
    map.selectProvince(code);
    const entry = openLayer({
      kind: 'province',
      code,
      ariaLabel: `${provinceName(code)} 省份卷轴`,
      body: provinceBodyHtml(),
      trigger,
      onMount: (item) => {
        item.refresh = () => refreshProvince(item);
      },
    });
    entry.onClose = () => {
      if (!sheets.some((item) => item.kind === 'province')) map.selectProvince(null);
    };
    refreshProvince(entry);
  }

  /* ---------- 清单 ---------- */

  function catalogBodyHtml() {
    const options = provinces
      .map((province) => `<option value="${province.code}">${escapeHtml(province.name)}</option>`)
      .join('');
    return `
      <h2 class="sheet-title">清单</h2>
      <div class="sheet-filters">
        <label class="field">
          <span>省份</span>
          <select data-catalog-province>
            <option value="all">全部省份</option>
            ${options}
          </select>
        </label>
        <label class="field">
          <span>状态</span>
          <select data-catalog-status>
            <option value="all">全部状态</option>
            <option value="todo">未去</option>
            <option value="want">想去</option>
            <option value="visited">去过</option>
          </select>
        </label>
        <label class="field field-grow">
          <span>搜索</span>
          <input data-catalog-keyword type="search" placeholder="景点名或城市" autocomplete="off">
        </label>
      </div>
      <p class="summary" data-catalog-summary></p>
      <div data-catalog-list></div>
      <div class="empty" data-catalog-empty hidden>
        <strong>没有符合条件的景点</strong>
        <span>换个省份、状态或关键词再试试。</span>
      </div>`;
  }

  function catalogListHtml(state, stats) {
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
        const bucket = stats.provinces.find((item) => item.code === code);
        const rows = groups.get(code).map((spot) => spotRowHtml(spot, state, false)).join('');
        return `<section class="spot-group">
          <h3 class="group-title">${escapeHtml(province.name)}
            <span class="muted">${bucket ? `${bucket.visited}/${bucket.total}` : ''}</span>
          </h3>
          ${rows}
        </section>`;
      })
      .join('');
    return { html, count: matched.length };
  }

  function refreshCatalog(entry) {
    if (!lastStats) return;
    const layer = entry.layer;
    const state = store.getState();
    const { html, count } = catalogListHtml(state, lastStats);
    layer.querySelector('[data-catalog-list]').innerHTML = html;
    layer.querySelector('[data-catalog-empty]').hidden = count > 0;
    layer.querySelector('[data-catalog-summary]').textContent =
      count > 0 ? `匹配 ${count} 个景点 · 已去过 ${lastStats.visited} / ${lastStats.total}` : '暂无匹配结果';
    syncFilterControls();
  }

  function openCatalog(provinceCode) {
    if (provinceCode) filters.province = provinceCode;
    const top = sheets[sheets.length - 1];
    if (top && top.kind === 'catalog') {
      refreshCatalog(top);
      applyFilters();
      return;
    }
    const entry = openLayer({
      kind: 'catalog',
      ariaLabel: '景点清单',
      body: catalogBodyHtml(),
    });
    entry.refresh = () => refreshCatalog(entry);
    refreshCatalog(entry);
    applyFilters();
  }

  /* ---------- 图鉴 ---------- */

  function codexBodyHtml() {
    return `
      <h2 class="sheet-title">图鉴</h2>
      <div class="stat-cards">
        <div class="stat-card"><b data-codex-visited>0</b><small>已去过</small></div>
        <div class="stat-card"><b data-codex-total>0</b><small>目录总数</small></div>
        <div class="stat-card"><b data-codex-rate>0%</b><small>全国完成率</small></div>
        <div class="stat-card"><b data-codex-provinces>0</b><small>已走遍省份</small></div>
      </div>
      <h3 class="section-title">省份进度 <span class="muted" data-codex-province-hint></span></h3>
      <div class="province-grid" data-codex-grid></div>
      <h3 class="section-title">成就墙 <span class="muted" data-codex-achievement-hint></span></h3>
      <div class="achievement-wall" data-codex-achievements></div>`;
  }

  function refreshCodex(entry) {
    if (!lastStats) return;
    const layer = entry.layer;
    const state = store.getState();
    const stats = lastStats;
    layer.querySelector('[data-codex-visited]').textContent = String(stats.visited);
    layer.querySelector('[data-codex-total]').textContent = String(stats.total);
    layer.querySelector('[data-codex-rate]').textContent = percent(stats.rate);
    layer.querySelector('[data-codex-provinces]').textContent = String(stats.doneProvinces);
    layer.querySelector('[data-codex-province-hint]').textContent =
      `· 共 ${stats.coveredProvinces} 个省级行政区有 5A 景区`;

    layer.querySelector('[data-codex-grid]').innerHTML = stats.provinces
      .map((item) => {
        const rate = item.total ? item.visited / item.total : 0;
        const stateClass = item.total === 0 ? 'is-empty' : item.done ? 'is-done' : item.visited ? 'is-partial' : '';
        return `<div class="province-tile ${stateClass}" title="${escapeHtml(item.name)}：${item.visited}/${item.total}">
          <span class="tile-name">${escapeHtml(shortName(item.name))}</span>
          <span class="tile-count">${item.total ? `${item.visited}/${item.total}` : '暂无'}</span>
          <span class="tile-bar"><i style="width:${Math.round(rate * 100)}%"></i></span>
        </div>`;
      })
      .join('');

    const unlocked = Object.keys(state.achievements).length;
    layer.querySelector('[data-codex-achievement-hint]').textContent =
      `· 已解锁 ${unlocked} / ${ACHIEVEMENTS.length}`;
    layer.querySelector('[data-codex-achievements]').innerHTML = ACHIEVEMENTS.map((item) => {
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

  function openCodex() {
    const top = sheets[sheets.length - 1];
    if (top && top.kind === 'codex') return;
    const entry = openLayer({ kind: 'codex', ariaLabel: '图鉴与成就', body: codexBodyHtml() });
    entry.refresh = () => refreshCodex(entry);
    refreshCodex(entry);
  }

  /* ---------- 设置 ---------- */

  function settingsBodyHtml() {
    return `
      <h2 class="sheet-title">设置</h2>
      <div class="card">
        <h3>目录数据</h3>
        <dl class="meta">
          <dt>数据版本</dt><dd data-settings-version>—</dd>
          <dt>收录景点</dt><dd data-settings-count>—</dd>
          <dt>覆盖省份</dt><dd data-settings-provinces>—</dd>
          <dt>数据来源</dt><dd data-settings-source>—</dd>
          <dt>抓取日期</dt><dd data-settings-retrieved>—</dd>
        </dl>
        <p class="hint" data-settings-note></p>
      </div>
      <div class="card">
        <h3>本地存档与备份</h3>
        <p class="hint">打卡记录、成就与数据版本保存在本机 localStorage。清缓存或换设备前请先导出备份。</p>
        <div class="row-actions">
          <button type="button" class="btn btn-primary" data-action="export-backup">导出备份 JSON</button>
          <button type="button" class="btn" data-action="import-backup">导入备份 JSON</button>
          <input type="file" data-import-file accept="application/json,.json" hidden>
        </div>
        <p class="hint" data-import-hint></p>
      </div>
      <div class="card">
        <h3>地图与数据来源</h3>
        <dl class="meta">
          <dt>底图</dt><dd>Natural Earth 1:10m Admin-1（公有领域），按 Albers 等积投影简化后随应用打包</dd>
          <dt>坐标</dt><dd>OpenStreetMap（Overpass 检索，ODbL）、GeoNames 中国地名数据（CC BY 4.0），以及第三方 5A 总览页的坐标锚点（仅取坐标，仅供参考）</dd>
          <dt>简介</dt><dd>据公开事实概括，不复制百科或官网原文；缺失时显示「暂无简介」</dd>
          <dt>覆盖率</dt><dd data-settings-coverage>—</dd>
        </dl>
        <p class="hint">底图为简化示意，不作为标准地图、边界认定或领土主张依据。公开部署如需合规地图，请改用带审图号的标准地图服务。</p>
      </div>
      <div class="card">
        <h3>关于</h3>
        <p class="hint">
          一个把旅行足迹当作收集来玩的小工具：内置全国国家5A级旅游景区目录，在地图上点亮去过的省份，
          去过还能写日期、星级与短笔记。进度按省份与全国统计，收集到一定数量会解锁徽章。
        </p>
        <p class="hint">无账号、无网络请求、数据只在你自己的浏览器里。若发现名单有出入，请以文化和旅游部公告为准。</p>
      </div>`;
  }

  function refreshSettings(entry) {
    if (!lastStats) return;
    const layer = entry.layer;
    const stats = lastStats;
    layer.querySelector('[data-settings-version]').textContent = dataVersion;
    layer.querySelector('[data-settings-count]').textContent = `${spots.length} 个景点`;
    layer.querySelector('[data-settings-provinces]').textContent = `${stats.coveredProvinces} / ${provinces.length} 个省级行政区`;
    layer.querySelector('[data-settings-source]').innerHTML = `${escapeHtml(source.publisher)}《${escapeHtml(source.title)}》<br>${source.urls
      .map((url) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`)
      .join('<br>')}`;
    layer.querySelector('[data-settings-retrieved]').textContent = source.retrievedAt;
    layer.querySelector('[data-settings-note]').textContent = source.note;
    layer.querySelector('[data-settings-coverage]').textContent =
      `坐标 ${coordSpots} / ${spots.length} · 简介 ${introSpots} / ${spots.length}（extras ${extrasVersion}）`;
  }

  function openSettings() {
    const top = sheets[sheets.length - 1];
    if (top && top.kind === 'settings') return;
    const entry = openLayer({ kind: 'settings', ariaLabel: '设置与关于', body: settingsBodyHtml() });
    entry.refresh = () => refreshSettings(entry);
    refreshSettings(entry);
  }

  /* ---------- 确认 ---------- */

  function confirmDialog({ title, text, okText = '确定' }) {
    return new Promise((resolve) => {
      const entry = openLayer({
        kind: 'confirm',
        dismissible: false,
        ariaLabel: title,
        body: `<h2 class="sheet-title">${escapeHtml(title)}</h2>
          <p class="hint">${escapeHtml(text)}</p>
          <div class="row-actions">
            <button type="button" class="btn" data-confirm="no">取消</button>
            <button type="button" class="btn btn-primary" data-confirm="yes">${escapeHtml(okText)}</button>
          </div>`,
      });
      entry.onChoice = (value) => {
        closeLayer(entry.layer);
        resolve(value);
      };
    });
  }

  /* ---------- 导入导出 ---------- */

  function exportBackup() {
    const backup = buildBackup(store.getState());
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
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

  async function importBackup(file, hint) {
    let text;
    try {
      text = await file.text();
    } catch {
      if (hint) hint.textContent = '导入失败：无法读取文件';
      return;
    }
    const result = parseBackup(text);
    if (!result.ok) {
      if (hint) hint.textContent = `导入失败：${result.error}（现有记录未改动）`;
      return;
    }
    const confirmed = await confirmDialog({
      title: '覆盖当前存档？',
      text: `备份包含 ${result.counts.records} 条景点记录、${result.counts.achievements} 个已解锁成就。导入后会整体覆盖当前记录与成就，无法撤销。`,
      okText: '覆盖导入',
    });
    if (!confirmed) return;
    store.replace({ records: result.records, achievements: result.achievements });
    if (hint) {
      hint.textContent = `已导入 ${result.counts.records} 条记录、${result.counts.achievements} 个成就（备份数据版本 ${result.dataVersion || '未知'}）。`;
    }
    toast('备份已导入');
  }

  /* ---------- 渲染 ---------- */

  function renderHud(state, stats) {
    $('hud-visited').textContent = String(stats.visited);
    $('hud-total').textContent = String(stats.total);
    $('hud-provinces').textContent = String(stats.doneProvinces);
    $('hud-covered').textContent = String(stats.coveredProvinces);
    $('hud-badges').textContent = String(Object.keys(state.achievements).length);
    $('hud-badge-total').textContent = String(ACHIEVEMENTS.length);
    $('atlas-progress-bar').style.width = `${Math.min(100, stats.rate * 100)}%`;
  }

  function renderLegend(state) {
    const base = spots.filter((spot) => matchesProvinceKeyword(spot));
    const counts = statusCounts(state, base);
    $('legend-all').textContent = String(base.length);
    $('legend-todo').textContent = String(counts.todo);
    $('legend-want').textContent = String(counts.want);
    $('legend-visited').textContent = String(counts.visited);
    for (const chip of document.querySelectorAll('[data-status-filter]')) {
      const active = chip.dataset.statusFilter === filters.status;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    }
  }

  function renderMap(state) {
    const matched = spots.filter((spot) => matchesFilters(spot, state));
    map.render(state, matched, lastStats);
    $('map-empty').hidden = matched.length > 0;
  }

  function syncFilterControls() {
    const panel = $('atlas-search');
    const provinceSelect = $('filter-province');
    const keywordInput = $('filter-keyword');
    if (provinceSelect) provinceSelect.value = filters.province;
    if (keywordInput && keywordInput.value !== filters.keyword) keywordInput.value = filters.keyword;

    const activeCount = (filters.province !== 'all' ? 1 : 0) + (filters.keyword ? 1 : 0);
    const dot = $('search-dot');
    dot.hidden = activeCount === 0;
    dot.textContent = String(activeCount);
    const toggle = document.querySelector('[data-action="toggle-search"]');
    toggle?.setAttribute('aria-expanded', String(!panel.hidden));

    const catalogProvince = document.querySelector('[data-catalog-province]');
    const catalogStatus = document.querySelector('[data-catalog-status]');
    const catalogKeyword = document.querySelector('[data-catalog-keyword]');
    if (catalogProvince) catalogProvince.value = filters.province;
    if (catalogStatus) catalogStatus.value = filters.status;
    if (catalogKeyword && catalogKeyword.value !== filters.keyword) catalogKeyword.value = filters.keyword;
  }

  function refreshSheets() {
    for (const entry of sheets) {
      if (entry.kind === 'detail') renderDetail(entry);
      else if (entry.kind === 'province') refreshProvince(entry);
      else if (entry.kind === 'catalog') refreshCatalog(entry);
      else if (entry.kind === 'codex') refreshCodex(entry);
      else if (entry.kind === 'settings') refreshSettings(entry);
    }
  }

  function applyFilters() {
    const state = store.getState();
    renderLegend(state);
    renderMap(state);
    syncFilterControls();
    for (const entry of sheets) {
      if (entry.kind === 'catalog') refreshCatalog(entry);
    }
  }

  function render(state, stats) {
    lastStats = stats;
    renderHud(state, stats);
    renderLegend(state);
    renderMap(state);
    syncFilterControls();
    refreshSheets();
  }

  /* ---------- 事件 ---------- */

  function bind() {
    map.mount();

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const closeTrigger = target.closest('[data-sheet-close]');
      if (closeTrigger) {
        const layer = closeTrigger.closest('.sheet-layer');
        if (layer) closeLayer(layer);
        return;
      }

      const confirmButton = target.closest('[data-confirm]');
      if (confirmButton) {
        const layer = confirmButton.closest('.sheet-layer');
        const entry = layer ? entryOf(layer) : null;
        if (entry?.kind === 'confirm') entry.onChoice?.(confirmButton.dataset.confirm === 'yes');
        return;
      }

      const sheetButton = target.closest('[data-sheet]');
      if (sheetButton) {
        if (sheetButton.dataset.sheet === 'codex') openCodex();
        else if (sheetButton.dataset.sheet === 'catalog') openCatalog();
        else if (sheetButton.dataset.sheet === 'settings') openSettings();
        return;
      }

      const statusChip = target.closest('[data-status-filter]');
      if (statusChip) {
        const value = statusChip.dataset.statusFilter;
        filters.status = filters.status === value || value === 'all' ? 'all' : value;
        applyFilters();
        return;
      }

      const action = target.closest('[data-action]');
      if (action) {
        const name = action.dataset.action;
        if (name === 'toggle-search') {
          const panel = $('atlas-search');
          panel.hidden = !panel.hidden;
          syncFilterControls();
          if (!panel.hidden) $('filter-province').focus({ preventScroll: true });
          return;
        }
        if (name === 'clear-filters') {
          filters.province = 'all';
          filters.status = 'all';
          filters.keyword = '';
          applyFilters();
          return;
        }
        if (name === 'zoom-in') {
          map.zoom(1.6);
          return;
        }
        if (name === 'zoom-out') {
          map.zoom(1 / 1.6);
          return;
        }
        if (name === 'zoom-home') {
          map.reset();
          return;
        }
        if (name === 'expand-sheet') {
          action.closest('.sheet')?.classList.toggle('is-expanded');
          return;
        }
        if (name === 'focus-province') {
          const code = action.dataset.code;
          const entry = entryOf(action.closest('.sheet-layer'));
          if (entry?.kind === 'province') closeLayer(entry.layer);
          map.zoomToProvince(code);
          return;
        }
        if (name === 'catalog-province') {
          const code = action.dataset.code;
          openCatalog(code);
          return;
        }
        if (name === 'save-visit') {
          saveDetail();
          return;
        }
        if (name === 'export-backup') {
          exportBackup();
          return;
        }
        if (name === 'import-backup') {
          action.closest('.sheet-layer')?.querySelector('[data-import-file]')?.click();
          return;
        }
      }

      const spotRow = target.closest('.sheet-layer [data-spot]');
      if (spotRow) {
        openDetail(spotRow.dataset.spot, spotRow);
        return;
      }

      const statusButton = target.closest('[data-detail-status] [data-status]');
      if (statusButton) {
        const entry = entryOf(statusButton.closest('.sheet-layer'));
        if (entry?.kind === 'detail') store.setStatus(entry.code, statusButton.dataset.status);
        return;
      }

      const starButton = target.closest('[data-star]');
      if (starButton) {
        const entry = entryOf(starButton.closest('.sheet-layer'));
        if (entry?.kind !== 'detail') return;
        const value = Number(starButton.dataset.star);
        detailRating = detailRating === value ? null : value;
        renderStars(entry);
      }
    });

    document.addEventListener('change', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.id === 'filter-province') {
        filters.province = target.value;
        applyFilters();
        return;
      }
      if (target.matches('[data-catalog-province]')) {
        filters.province = target.value;
        applyFilters();
        return;
      }
      if (target.matches('[data-catalog-status]')) {
        filters.status = target.value;
        applyFilters();
        return;
      }
      if (target.matches('[data-import-file]')) {
        const file = target.files?.[0];
        target.value = '';
        const hint = target.closest('.sheet-layer')?.querySelector('[data-import-hint]') || null;
        if (file) importBackup(file, hint);
      }
    });

    document.addEventListener('input', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.id === 'filter-keyword') {
        filters.keyword = target.value.trim();
        applyFilters();
        return;
      }
      if (target.matches('[data-catalog-keyword]')) {
        filters.keyword = target.value.trim();
        applyFilters();
        return;
      }
      if (target.matches('[data-detail-note]')) {
        const layer = target.closest('.sheet-layer');
        if (layer) updateNoteCounter(layer);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeTopSheet();
        return;
      }
      if (event.key !== 'Tab' || !sheets.length) return;
      const top = sheets[sheets.length - 1];
      const items = focusables(top.layer);
      if (!items.length) return;
      if (!top.layer.contains(document.activeElement)) {
        event.preventDefault();
        items[0].focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  /* ---------- 对外接口 ---------- */

  function renderProvinceFilter() {
    const select = $('filter-province');
    if (!select) return;
    select.innerHTML =
      '<option value="all">全部省份</option>' +
      provinces.map((province) => `<option value="${province.code}">${escapeHtml(province.name)}</option>`).join('');
  }

  function announceAchievements(ids) {
    for (const id of ids) {
      const item = ACHIEVEMENTS.find((entry) => entry.id === id);
      if (item) toast(`${item.icon} 成就解锁：${item.name}`);
    }
  }

  return { bind, render, renderProvinceFilter, announceAchievements, toast };
}
