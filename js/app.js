import { APPS } from './config.js';

const THEME_KEY = 'pwa_hub_theme';

const catalog = document.getElementById('app-catalog');
const heading = document.getElementById('apps-heading');
const countLabel = document.getElementById('app-count');
const emptyState = document.getElementById('empty-state');
const emptyClear = document.getElementById('empty-clear');
const searchField = document.getElementById('search-field');
const searchInput = document.getElementById('app-search');
const searchClear = document.getElementById('search-clear');
const aboutDialog = document.getElementById('about-dialog');
const aboutButton = document.getElementById('about-button');
const themeButton = document.getElementById('theme-toggle');
const themeColorMeta = document.getElementById('theme-color');

let returnFocus = null;
let dialogDownTarget = null;
let activeQuery = '';

/* ---------- 主题 ---------- */

function storedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function applyTheme(theme, persist) {
  document.documentElement.dataset.theme = theme;

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* 隐私模式下无法持久化，忽略 */
    }
  }

  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', theme === 'dark' ? '#0A0E13' : '#EEF1F6');
  }

  if (themeButton) {
    themeButton.setAttribute('aria-label', `切换到${theme === 'dark' ? '浅色' : '暗色'}主题`);
    themeButton.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
  }
}

function initTheme() {
  // <head> 内联脚本已设好 data-theme，这里只同步按钮状态，不重复决定主题
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', false);

  themeButton?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
  });

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemChange = (event) => {
    if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light', false);
  };
  if (typeof media.addEventListener === 'function') media.addEventListener('change', onSystemChange);
  else if (typeof media.addListener === 'function') media.addListener(onSystemChange);
}

/* ---------- 应用图标 ---------- */

function createIcon(app) {
  const wrap = document.createElement('span');
  wrap.className = 'app-tile-icon';
  wrap.style.setProperty('--app-color', app.color);

  const img = document.createElement('img');
  img.alt = '';
  img.width = 72;
  img.height = 72;
  img.decoding = 'async';
  img.addEventListener('error', () => wrap.classList.add('is-failed'));
  img.src = app.icon;

  const emoji = document.createElement('span');
  emoji.className = 'app-tile-emoji';
  emoji.setAttribute('aria-hidden', 'true');
  emoji.textContent = app.emoji;

  wrap.append(img, emoji);
  return wrap;
}

function createTile(app) {
  const item = document.createElement('li');
  item.className = 'app-tile-item';

  const link = document.createElement('a');
  link.className = 'app-tile';
  link.href = app.url;
  link.dataset.appId = app.id;
  link.style.setProperty('--app-color', app.color);
  link.setAttribute('aria-label', `${app.name}，${app.subtitle}`);
  link.title = `${app.name} · ${app.subtitle}`;

  const name = document.createElement('span');
  name.className = 'app-tile-name';
  name.textContent = app.name;

  link.append(createIcon(app), name);
  item.append(link);
  return item;
}

/* ---------- 搜索与渲染 ---------- */

function searchTerms(query) {
  return query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
}

function matchesApp(app, terms) {
  if (terms.length === 0) return true;

  const haystack = [app.name, app.subtitle, app.description, ...(app.tags || [])]
    .join(' ')
    .toLocaleLowerCase();
  return terms.every((term) => haystack.includes(term));
}

function renderCatalog() {
  if (!catalog) return;

  const terms = searchTerms(activeQuery);
  const searching = terms.length > 0;
  const visible = APPS.filter((app) => matchesApp(app, terms));

  catalog.replaceChildren(...visible.map(createTile));
  catalog.hidden = visible.length === 0;

  if (heading) heading.textContent = searching ? '搜索结果' : '全部应用';
  if (countLabel) {
    countLabel.textContent = searching ? `找到 ${visible.length} 个` : `${APPS.length} 个应用`;
  }
  if (emptyState) emptyState.hidden = !(searching && visible.length === 0);
}

function setQuery(value) {
  activeQuery = value;
  const hasValue = value.trim().length > 0;

  if (searchInput && searchInput.value !== value) searchInput.value = value;
  if (searchClear) searchClear.hidden = !hasValue;
  searchField?.classList.toggle('has-value', hasValue);

  renderCatalog();
}

function clearSearch() {
  if (!searchInput) {
    setQuery('');
    return;
  }
  setQuery('');
  searchInput.focus();
}

function initSearch() {
  if (!searchInput) return;

  searchInput.addEventListener('input', () => setQuery(searchInput.value));

  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && searchInput.value) {
      event.preventDefault();
      setQuery('');
    }
  });

  searchClear?.addEventListener('click', clearSearch);
  emptyClear?.addEventListener('click', clearSearch);

  document.addEventListener('keydown', (event) => {
    if (aboutDialog?.open) return;

    const target = event.target;
    const typing =
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (typing) return;

    const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;
    const commandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (!slash && !commandK) return;

    event.preventDefault();
    searchInput.focus();
    searchInput.select();
  });

  setQuery(searchInput.value);
}

/* ---------- 关于浮层 ---------- */

function syncScrollLock() {
  const anyOpen = Boolean(aboutDialog?.open);
  document.documentElement.classList.toggle('dialog-open', anyOpen);
}

function openSheet(dialog, trigger) {
  if (!dialog) return;
  returnFocus = trigger || document.activeElement;
  dialog.showModal();
  syncScrollLock();
}

function closeSheet(dialog) {
  if (!dialog || !dialog.open) return;
  dialog.close();
  // close() 同步移除 open；不等异步的 close 事件，滚动锁立即解除
  syncScrollLock();
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

// 把 Tab / Shift+Tab 约束在当前打开的浮层内（原生 dialog 会把焦点交给浏览器 UI）
function trapFocus(event) {
  if (event.key !== 'Tab') return;
  const dialog = aboutDialog?.open ? aboutDialog : null;
  if (!dialog) return;

  const items = [...dialog.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
  if (items.length === 0) return;

  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  const inside = dialog.contains(active);

  if (event.shiftKey) {
    if (!inside || active === first) {
      event.preventDefault();
      last.focus();
    }
  } else if (!inside || active === last) {
    event.preventDefault();
    first.focus();
  }
}

function bindDialog(dialog) {
  if (!dialog) return;

  dialog.addEventListener('pointerdown', (event) => {
    dialogDownTarget = event.target;
  });

  // Escape：先同步关闭并解锁滚动，避免依赖异步的 close 事件
  dialog.addEventListener('cancel', () => {
    if (dialog.open) dialog.close();
    syncScrollLock();
  });

  dialog.addEventListener('click', (event) => {
    // 只有“按在面板外、又在面板外松开”才算点击遮罩
    if (event.target !== dialog || dialogDownTarget !== dialog) return;
    closeSheet(dialog);
  });

  dialog.addEventListener('close', () => {
    dialogDownTarget = null;
    syncScrollLock();
    if (returnFocus && document.contains(returnFocus) && typeof returnFocus.focus === 'function') {
      returnFocus.focus({ preventScroll: true });
    }
    returnFocus = null;
  });
}

/* ---------- 启动 ---------- */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

initTheme();
initSearch();
if (!searchInput) renderCatalog();
bindDialog(aboutDialog);
document.addEventListener('keydown', trapFocus);

aboutButton?.addEventListener('click', () => openSheet(aboutDialog, aboutButton));

registerServiceWorker();
