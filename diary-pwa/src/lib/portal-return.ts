/**
 * 返回应用中心运行时
 *
 * 由各子应用入口第一行导入，负责：
 * 1. 在门户子目录部署时压入同 URL 历史哨兵，系统返回/浏览器后退一次回门户；
 * 2. 在视口顶部挂载小程序式胶囊栏（Shadow DOM 隔离），右侧提供微信小程序风格的「返回应用中心」胶囊，
 *    并通过 `pwa-portal-parent` 与 `--pwa-portal-bar-height` 让应用内容整体位于胶囊栏下方；
 * 3. 优先用 Navigation API 跳回历史栈中已有的门户记录，否则 location.replace 到 ../。
 *
 * 本文件在 6 个 TypeScript 子应用中保持一致；JavaScript 子应用有逻辑相同的副本。
 */

const GUARD_KEY = '__pwaPortalGuard';
const ENTRY_KEY = '__pwaPortalSeq';
let exiting = false;
let currentSeq = 0;

interface NavigationEntryLike {
  key: string;
  index: number;
  url: string | null;
}

interface NavigationLike {
  currentEntry: NavigationEntryLike | null;
  entries(): NavigationEntryLike[];
  traverseTo(key: string): Promise<unknown>;
}

function normalizePath(pathname: string): string {
  const withoutIndex = pathname.replace(/\/index\.html?$/i, '/');
  return withoutIndex.endsWith('/') ? withoutIndex : `${withoutIndex}/`;
}

function getPortalUrl(): URL | null {
  try {
    const portal = new URL('../', document.baseURI);
    const app = new URL('./', document.baseURI);
    if (portal.origin !== window.location.origin) return null;
    if (normalizePath(portal.pathname) === normalizePath(app.pathname)) return null;
    return portal;
  } catch {
    return null;
  }
}

function isPortalUrl(url: string | null, portal: URL): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.href);
    return (
      parsed.origin === portal.origin &&
      normalizePath(parsed.pathname) === normalizePath(portal.pathname)
    );
  } catch {
    return false;
  }
}

function getNavigation(): NavigationLike | null {
  const candidate = (window as unknown as { navigation?: NavigationLike }).navigation;
  if (
    !candidate ||
    !candidate.currentEntry ||
    typeof candidate.entries !== 'function' ||
    typeof candidate.traverseTo !== 'function'
  ) {
    return null;
  }
  return candidate;
}

function findPortalEntry(nav: NavigationLike, portal: URL): NavigationEntryLike | null {
  try {
    const currentIndex = nav.currentEntry?.index ?? 0;
    const entries = nav.entries();
    let best: NavigationEntryLike | null = null;
    for (const entry of entries) {
      if (typeof entry.index !== 'number' || entry.index >= currentIndex) continue;
      if (!isPortalUrl(entry.url, portal)) continue;
      if (!best || entry.index > best.index) best = entry;
    }
    return best;
  } catch {
    return null;
  }
}

export function hasPortalParent(): boolean {
  return getPortalUrl() !== null;
}

export function returnToPortal(): void {
  if (exiting) return;
  const portal = getPortalUrl();
  if (!portal) {
    window.location.href = '../';
    return;
  }
  exiting = true;

  const nav = getNavigation();
  const entry = nav ? findPortalEntry(nav, portal) : null;
  if (nav && entry) {
    try {
      const result = nav.traverseTo(entry.key);
      if (result && typeof result.catch === 'function') {
        result.catch(() => window.location.replace(portal.href));
      }
      return;
    } catch {
      /* 落到 location.replace 兜底 */
    }
  }
  window.location.replace(portal.href);
}

function readSeq(state: unknown): number | null {
  if (!state || typeof state !== 'object') return null;
  const value = (state as Record<string, unknown>)[ENTRY_KEY];
  return typeof value === 'number' ? value : null;
}

function stampState(state: unknown, seq: number): Record<string, unknown> {
  if (state && typeof state === 'object' && !Array.isArray(state)) {
    return { ...(state as Record<string, unknown>), [ENTRY_KEY]: seq };
  }
  return { [ENTRY_KEY]: seq };
}

function installGuard(): void {
  const rawPush = history.pushState.bind(history);
  const rawReplace = history.replaceState.bind(history);

  // 初始条目也打上标记（序号 0），防止后退到它时被误判为新建 fragment 条目
  try {
    rawReplace(stampState(history.state, 0), '', window.location.href);
  } catch {
    /* 忽略：部分环境限制 replaceState */
  }

  try {
    currentSeq = 1;
    rawPush(stampState({ [GUARD_KEY]: true }, currentSeq), '', window.location.href);
  } catch {
    currentSeq = 0;
    /* 某些环境禁止 pushState 时仍保留返回监听 */
  }

  history.pushState = function (
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ): void {
    const next = currentSeq + 1;
    rawPush(stampState(data, next), unused, url);
    currentSeq = next;
  };

  history.replaceState = function (
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ): void {
    rawReplace(stampState(data, currentSeq), unused, url);
  };

  // Chromium 在 location.hash / 锚点新增条目时也会触发 popstate；
  // 只有落到旧序号条目才是真正的后退，新 fragment 条目交给 hashchange 打标。
  window.addEventListener('popstate', (event) => {
    if (exiting) return;
    const mark = readSeq(event.state);
    if (mark === null) return;
    if (mark >= currentSeq) {
      currentSeq = mark;
      return;
    }
    currentSeq = mark;
    returnToPortal();
  });

  window.addEventListener(
    'hashchange',
    (event) => {
      if (exiting) {
        event.stopImmediatePropagation();
        return;
      }
      if (readSeq(history.state) === currentSeq) return;
      currentSeq += 1;
      try {
        rawReplace(stampState(history.state, currentSeq), '', window.location.href);
      } catch {
        /* 忽略：标记失败不影响当前路由 */
      }
    },
    true,
  );

  // 浏览器前进可让本页从 bfcache 恢复，需要重置离页标记
  window.addEventListener('pageshow', () => {
    exiting = false;
  });
}

function installControl(): void {
  if (document.getElementById('pwa-portal-home')) return;
  const root = document.documentElement;
  root.classList.add('pwa-portal-parent');
  root.style.setProperty('--pwa-portal-bar-height', 'calc(env(safe-area-inset-top, 0px) + 44px)');
  if (!document.body) {
    document.addEventListener('DOMContentLoaded', installControl, { once: true });
    return;
  }
  const host = document.createElement('div');
  host.id = 'pwa-portal-home';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host {
        all: initial;
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: calc(env(safe-area-inset-top, 0px) + 44px);
        z-index: 30;
        display: block;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
          "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      }
      .bar {
        position: absolute;
        inset: 0;
        background: rgba(128, 128, 128, 0.06);
        -webkit-backdrop-filter: blur(18px) saturate(1.3);
        backdrop-filter: blur(18px) saturate(1.3);
      }
      button {
        position: absolute;
        top: env(safe-area-inset-top, 0px);
        right: calc(env(safe-area-inset-right, 0px) + 4px);
        box-sizing: border-box;
        appearance: none;
        -webkit-appearance: none;
        margin: 0;
        padding: 6px 4px;
        min-width: 44px;
        height: 44px;
        border: 0;
        background: transparent;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        pointer-events: auto;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        font: inherit;
        color: #111827;
      }
      .pill {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        height: 32px;
        padding: 0 12px;
        border-radius: 999px;
        color: inherit;
        background: rgba(255, 255, 255, 0.82);
        border: 1px solid rgba(0, 0, 0, 0.12);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        font-size: 13px;
        font-weight: 600;
        line-height: 1;
        letter-spacing: 0.01em;
        white-space: nowrap;
        transition: transform 0.16s ease, background-color 0.16s ease;
      }
      button:hover .pill {
        background: rgba(255, 255, 255, 0.94);
      }
      button:active .pill {
        transform: scale(0.96);
      }
      button:focus-visible {
        outline: none;
      }
      button:focus-visible .pill {
        outline: 2px solid #3e63f2;
        outline-offset: 2px;
      }
      svg {
        width: 16px;
        height: 16px;
        display: block;
        flex: 0 0 auto;
      }
      @media (prefers-color-scheme: dark) {
        button {
          color: #f8fafc;
        }
        .pill {
          background: rgba(24, 24, 28, 0.72);
          border-color: rgba(255, 255, 255, 0.2);
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
        }
        button:hover .pill {
          background: rgba(24, 24, 28, 0.86);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .pill {
          transition: none;
        }
        button:active .pill {
          transform: none;
        }
      }
    </style>
    <div class="bar" aria-hidden="true"></div>
    <button type="button" aria-label="返回应用中心" title="返回应用中心">
      <span class="pill">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3.5 10.8 12 3.8l8.5 7" />
          <path d="M5.8 9.4V20h4.4v-5.5h3.6V20h4.4V9.4" />
        </svg>
        <span>应用中心</span>
      </span>
    </button>
  `;
  const button = shadow.querySelector('button');
  button?.addEventListener('click', (event) => {
    event.preventDefault();
    returnToPortal();
  });
  document.body.appendChild(host);
}

const portal = getPortalUrl();
if (portal && window.top === window.self) {
  installGuard();
  installControl();
}
