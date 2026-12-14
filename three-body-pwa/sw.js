/* 三体 · 纪元回响 Service Worker
 * - 导航：network-first，3 秒时限覆盖响应体；成功时同时刷新离线壳（`./` 与 `./index.html` 两个键）
 * - 静态资源：cache-first；未命中时回源自愈，避免一次 5xx 之后永久毒化
 * - 预缓存：install / activate / 每次导航都会补抓缺失条目，服务器恢复后能自己补齐
 * - 缓存按版本隔离：activate 只清理本应用的旧版本缓存
 */

importScripts('sw-precache.js');

const CACHE_NAME = 'three-body-cache-v2';
const CACHE_PREFIX = 'three-body-cache-';
const NAVIGATE_TIMEOUT = 3000;
/** 离线壳的别名键：目录 URL 与 index.html 必须指向同一份最新壳 */
const SHELL_ALIASES = ['./', './index.html'];

const DEFAULT_PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './sw.js',
  './sw-precache.js',
  './icon.svg',
  './apple-touch-icon.png',
];

const PRECACHE_URLS = Array.isArray(self.PRECACHE_URLS) && self.PRECACHE_URLS.length > 0
  ? self.PRECACHE_URLS
  : DEFAULT_PRECACHE;

/** 上一轮预缓存失败的条目（用于每次导航时补抓） */
let missingPrecache = [];
let precacheChecked = false;

/** 只有入口文档才算「应用壳」：路径以 / 结尾或以 /index.html 结尾 */
function isShellPath(url) {
  const path = new URL(url).pathname;
  return path.endsWith('/') || path.endsWith('/index.html');
}

function isHtmlResponse(response) {
  if (!response) return false;
  const type = response.headers.get('Content-Type') || '';
  return type.toLowerCase().includes('text/html');
}

/**
 * 一份响应是否是可用的应用壳：必须是 HTML，且内容确实是本应用页面。
 * 任何一份不合格的「壳」（历史污染的 JSON、维护页）都不能拿去顶替离线壳。
 */
async function isUsableShell(response) {
  if (!response || !response.ok) return false;
  if (!isHtmlResponse(response)) return false;
  try {
    const html = await response.clone().text();
    return html.includes('id="app"') && html.includes('纪元回响') && html.length > 4000;
  } catch {
    return false;
  }
}

function resolveUrl(url) {
  return new URL(url, self.registration.scope).href;
}

function pathKeys(url) {
  const u = new URL(url, self.location.origin);
  return [...new Set([u.href, u.pathname])];
}

async function putInCache(cache, request, response) {
  if (!response || !response.ok) return;
  for (const key of pathKeys(request.url || request)) {
    try {
      await cache.put(key, response.clone());
    } catch {
      /* ignore */
    }
  }
}

/** 把最近一次成功的导航响应写成离线壳：目录键与 index.html 键一起更新 */
async function putShellAliases(cache, response) {
  for (const alias of SHELL_ALIASES) {
    try {
      await cache.put(resolveUrl(alias), response.clone());
    } catch {
      /* ignore */
    }
  }
}

async function hasEntry(cache, absoluteUrl) {
  try {
    return Boolean(await cache.match(absoluteUrl));
  } catch {
    return false;
  }
}

/** 抓单个资源进缓存；失败返回 false（不抛错，留给后面的重试） */
async function cacheUrl(cache, url) {
  const absolute = resolveUrl(url);
  try {
    const response = await fetch(absolute, { cache: 'reload' });
    if (!response || !response.ok) throw new Error(`status ${response && response.status}`);
    await putInCache(cache, absolute, response);
    return true;
  } catch (err) {
    console.warn('[Service Worker] 预缓存未成功，稍后重试:', absolute, err && err.message);
    return false;
  }
}

/**
 * 补齐预缓存：只抓缓存里缺失的条目。
 * install 失败、activate、以及每次导航都会调它，所以服务器恢复后能自己补上，不会永久毒化。
 */
async function ensurePrecache(cache) {
  const urls = [...new Set(PRECACHE_URLS.map(resolveUrl))];
  const missing = [];
  for (const url of urls) {
    if (await hasEntry(cache, url)) continue;
    const ok = await cacheUrl(cache, url);
    if (!ok) missing.push(url);
  }
  missingPrecache = missing;
  precacheChecked = true;
  return missing;
}

async function hasCriticalShell(cache) {
  for (const alias of SHELL_ALIASES) {
    const hit = await cache.match(resolveUrl(alias));
    if (await isUsableShell(hit)) return true;
  }
  return false;
}

async function precacheAll() {
  const cache = await caches.open(CACHE_NAME);
  await ensurePrecache(cache);
  return hasCriticalShell(cache);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheAll().then((ok) => {
      if (ok) {
        if (missingPrecache.length > 0) {
          console.warn('[Service Worker] 部分静态资源未预缓存，将在激活/下次导航时重试:', missingPrecache);
        }
        return self.skipWaiting();
      }
      console.error('[Service Worker] 壳未就绪，保留旧版本');
      throw new Error('precache incomplete');
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // 上次安装时漏掉的资源在这里补一次（服务器恢复后即可自愈）
      await ensurePrecache(cache);
      const ok = await hasCriticalShell(cache);

      if (ok) {
        // 只删本应用的旧版本缓存，别动门户或其它子应用的缓存
        const names = await caches.keys();
        await Promise.all(
          names
            .filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME)
            .map((n) => caches.delete(n))
        );
      }

      await self.clients.claim();
    })()
  );
});

function offlineResponse() {
  return new Response(
    '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>三体 · 纪元回响</title></head><body style="font-family:-apple-system,sans-serif;background:#05070d;color:#e8eef9;padding:24px;text-align:center"><p>本地缓存未就绪</p><p style="color:#97a9c2;font-size:14px">请联网打开一次，等时间线出现后再断网。</p><button onclick="location.reload()" style="margin-top:16px;padding:10px 20px;border-radius:999px;border:1px solid #5fd4ff;background:transparent;color:#5fd4ff">重试</button></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

/**
 * 取「可用的应用壳」：先按请求自身的键找，再退回两个别名键。
 * 命中但不是 HTML 应用页（历史污染的 JSON、维护页等）就地删除并继续找，
 * 保证坏壳不会一直被返回；全都没有时返回 null，由调用方回退网络或最小壳。
 */
async function matchUsableShell(cache, request) {
  const direct = await cache.match(request);
  if (direct) {
    if (await isUsableShell(direct)) return direct;
    console.warn('[Service Worker] 丢弃非 HTML 的壳缓存:', request.url);
    await cache.delete(request);
  }
  for (const alias of SHELL_ALIASES) {
    const key = resolveUrl(alias);
    const hit = await cache.match(key);
    if (!hit) continue;
    if (await isUsableShell(hit)) return hit;
    console.warn('[Service Worker] 丢弃被污染的壳别名:', key);
    await cache.delete(key);
  }
  return null;
}

/** 导航时顺手补一次缺失的预缓存（正常情况下每项都已存在，只有几次 cache.match） */
async function retryMissingPrecache() {
  if (precacheChecked && missingPrecache.length === 0) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await ensurePrecache(cache);
  } catch (err) {
    console.warn('[Service Worker] 补缓存失败:', err && err.message);
  }
}

/**
 * 网络优先（只用于应用壳导航）：3 秒时限覆盖「响应体」，而不只是响应头。
 * 做法是给 fetch 挂 AbortController，并在时限内把响应体读完再重建 Response；
 * 慢网络里「头先到、体很慢」的情况会在时限到达时被 abort，直接回退缓存。
 * 只有内容确实是应用壳 HTML 时，才写缓存与两个壳别名 —— 任意成功导航（如访问 manifest.json）
 * 都不许顶替离线壳。
 */
async function networkFirst(cache, request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), NAVIGATE_TIMEOUT);

  try {
    const response = await fetch(request, { signal: controller.signal });
    if (!response || !response.ok) {
      clearTimeout(timer);
      console.warn('[Service Worker] 网络响应异常，回退缓存:', request.url, response && response.status);
    } else {
      const body = await response.arrayBuffer(); // 受同一个 signal 控制：体慢也会被中断
      clearTimeout(timer);
      const fresh = new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
      if (await isUsableShell(fresh.clone())) {
        await putInCache(cache, request, fresh.clone());
        await putShellAliases(cache, fresh.clone());
      } else {
        // 维护页之类：照常给用户看，但不碰离线壳
        console.warn('[Service Worker] 导航响应不是应用壳，不写入壳缓存:', request.url, fresh.headers.get('Content-Type'));
      }
      return fresh;
    }
  } catch (err) {
    clearTimeout(timer);
    console.warn('[Service Worker] 网络请求失败或超时，回退缓存:', request.url, err && err.name);
  }

  const cached = await matchUsableShell(cache, request);
  if (cached) return cached;
  return offlineResponse();
}

/** 普通请求：cache-first，未命中回源自愈并写回 */
async function cacheFirst(cache, request) {
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    await putInCache(cache, request, response);
    return response;
  } catch (err) {
    console.warn('[Service Worker] 资源未命中且回源失败:', request.url, err && err.name);
  }
  return offlineResponse();
}

async function respond(request) {
  const cache = await caches.open(CACHE_NAME);
  const isNavigate = request.mode === 'navigate' || request.destination === 'document';

  // 只有「入口文档」导航才走 network-first 并更新离线壳；
  // manifest.json 或任意资源路径的导航按普通请求处理（命不中壳别名，也不会写壳）。
  if (isNavigate && isShellPath(request.url)) return networkFirst(cache, request);

  return cacheFirst(cache, request);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') event.waitUntil(retryMissingPrecache());
  event.respondWith(respond(event.request));
});
