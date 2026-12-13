import { APPS } from './config.js';

const THEME_KEY = 'pwa_hub_theme';
const PAGE_SIZE = 8;
const LONG_PRESS_MS = 500;

const INFO_ICON = `
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4"
       stroke-linecap="round" aria-hidden="true">
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 7.3v3.5" />
    <circle cx="8" cy="4.9" r="0.75" fill="currentColor" stroke="none" />
  </svg>`;

const grid = document.getElementById('app-grid');
const dots = document.getElementById('page-dots');
const dock = document.getElementById('app-dock');
const appDialog = document.getElementById('app-dialog');
const aboutDialog = document.getElementById('about-dialog');
const aboutButton = document.getElementById('about-button');
const themeButton = document.getElementById('theme-toggle');
const themeColorMeta = document.getElementById('theme-color');

let currentPage = 0;
let returnFocus = null;
let dialogDownTarget = null;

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
    themeColorMeta.setAttribute('content', theme === 'dark' ? '#0D1116' : '#EDF0F3');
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

/* ---------- 图标 ---------- */

function createIcon(app, { wrapClass, emojiClass, loading }) {
  const wrap = document.createElement('span');
  wrap.className = wrapClass;
  wrap.style.setProperty('--app-color', app.color);

  const img = document.createElement('img');
  img.alt = '';
  img.width = 96;
  img.height = 96;
  img.decoding = 'async';
  if (loading) img.loading = loading;
  img.addEventListener('error', () => wrap.classList.add('is-failed'));
  img.src = app.icon;

  const emoji = document.createElement('span');
  emoji.className = emojiClass;
  emoji.setAttribute('aria-hidden', 'true');
  emoji.textContent = app.emoji;

  wrap.append(img, emoji);
  return wrap;
}

/* ---------- 网格与分页 ---------- */

function createAppTile(app) {
  const tile = document.createElement('div');
  tile.className = 'app-tile';
  tile.setAttribute('role', 'listitem');

  const link = document.createElement('a');
  link.className = 'app-link';
  link.href = app.url;
  link.dataset.appId = app.id;

  const name = document.createElement('span');
  name.className = 'app-name';
  name.textContent = app.name;
  name.title = app.name;

  link.append(createIcon(app, { wrapClass: 'app-icon', emojiClass: 'app-emoji', loading: 'eager' }), name);

  const info = document.createElement('button');
  info.type = 'button';
  info.className = 'app-info';
  info.setAttribute('aria-label', `查看${app.name}的详情`);
  info.setAttribute('aria-haspopup', 'dialog');
  info.innerHTML = INFO_ICON;
  info.addEventListener('click', () => openAppDialog(app, info));

  attachLongPress(link, app);

  tile.append(link, info);
  return tile;
}

function attachLongPress(link, app) {
  let timer = null;
  let suppressClickUntil = 0;
  let startX = 0;
  let startY = 0;

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  link.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    startX = event.clientX;
    startY = event.clientY;
    cancel();
    timer = setTimeout(() => {
      timer = null;
      // 长按手势自身的 click 可能落在浮层打开之后，用时间窗抑制紧随其后的导航
      suppressClickUntil = performance.now() + 900;
      openAppDialog(app, link);
    }, LONG_PRESS_MS);
  });

  link.addEventListener('pointermove', (event) => {
    if (timer === null) return;
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > 10) cancel();
  });

  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    link.addEventListener(type, cancel);
  }

  link.addEventListener('click', (event) => {
    if (performance.now() >= suppressClickUntil) return;
    event.preventDefault();
    suppressClickUntil = 0;
  });
}

function pageCount() {
  return Math.max(1, Math.ceil(APPS.length / PAGE_SIZE));
}

function renderDots(pages) {
  if (!dots) return;

  if (pages <= 1) {
    dots.hidden = true;
    dots.replaceChildren();
    return;
  }

  dots.hidden = false;
  dots.replaceChildren(
    ...Array.from({ length: pages }, (_, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'page-dot';
      dot.setAttribute('aria-label', `第 ${index + 1} 页`);
      if (index === currentPage) dot.setAttribute('aria-current', 'page');
      dot.addEventListener('click', () => {
        currentPage = index;
        renderGrid();
      });
      return dot;
    })
  );
}

function renderGrid() {
  if (!grid) return;

  const pages = pageCount();
  if (currentPage > pages - 1) currentPage = pages - 1;

  const start = currentPage * PAGE_SIZE;
  grid.replaceChildren(...APPS.slice(start, start + PAGE_SIZE).map(createAppTile));
  renderDots(pages);
}

/* ---------- Dock ---------- */

function renderDock() {
  if (!dock) return;

  const pinned = APPS.filter((app) => app.dock === true);
  if (pinned.length === 0) {
    dock.hidden = true;
    dock.replaceChildren();
    return;
  }

  const list = document.createElement('ul');
  list.className = 'dock-list';
  list.style.setProperty('--dock-count', String(pinned.length));

  for (const app of pinned) {
    const item = document.createElement('li');

    const link = document.createElement('a');
    link.className = 'dock-item';
    link.href = app.url;
    link.dataset.appId = app.id;

    const name = document.createElement('span');
    name.className = 'dock-name';
    name.textContent = app.name;

    link.append(createIcon(app, { wrapClass: 'dock-icon', emojiClass: 'dock-emoji', loading: 'lazy' }), name);
    item.append(link);
    list.append(item);
  }

  dock.replaceChildren(list);
  dock.hidden = false;
}

/* ---------- 浮层 ---------- */

function syncScrollLock() {
  const anyOpen = Boolean(appDialog?.open || aboutDialog?.open);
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

function fillAppDialog(app) {
  const panel = appDialog.querySelector('.sheet-panel');
  panel?.style.setProperty('--app-color', app.color);

  const title = document.getElementById('app-dialog-title');
  const subtitle = document.getElementById('app-dialog-subtitle');
  const description = document.getElementById('app-dialog-desc');
  const tags = document.getElementById('app-dialog-tags');
  const openLink = document.getElementById('app-dialog-open');

  if (title) title.textContent = app.name;
  if (subtitle) subtitle.textContent = app.subtitle;
  if (description) description.textContent = app.description;
  if (tags) {
    tags.replaceChildren(
      ...app.tags.map((tag) => {
        const item = document.createElement('li');
        item.className = 'sheet-tag';
        item.textContent = tag;
        return item;
      })
    );
  }
  if (openLink) {
    openLink.href = app.url;
    openLink.setAttribute('aria-label', `打开${app.name}`);
  }

  const wrap = document.getElementById('app-dialog-icon-wrap');
  const img = document.getElementById('app-dialog-icon');
  const emoji = document.getElementById('app-dialog-emoji');
  if (wrap && img && emoji) {
    wrap.classList.remove('is-failed');
    wrap.style.setProperty('--app-color', app.color);
    emoji.textContent = app.emoji;
    img.onerror = () => wrap.classList.add('is-failed');
    img.src = app.icon;
  }
}

function openAppDialog(app, trigger) {
  fillAppDialog(app);
  openSheet(appDialog, trigger);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function activeSheet() {
  if (appDialog?.open) return appDialog;
  if (aboutDialog?.open) return aboutDialog;
  return null;
}

// 把 Tab / Shift+Tab 约束在当前打开的浮层内（原生 dialog 会把焦点交给浏览器 UI）
function trapFocus(event) {
  if (event.key !== 'Tab') return;
  const dialog = activeSheet();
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
renderGrid();
renderDock();
bindDialog(appDialog);
document.addEventListener('keydown', trapFocus);
bindDialog(aboutDialog);

aboutButton?.addEventListener('click', () => openSheet(aboutDialog, aboutButton));

registerServiceWorker();
