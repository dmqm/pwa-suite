/** 极简 hash 路由：无依赖，浏览器返回键与刷新都能工作 */

export function parseRoute(hash = globalThis.location ? globalThis.location.hash : '') {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const segments = raw.split('/').filter(Boolean);

  if (segments.length === 0) return { name: 'timeline' };
  if (segments[0] === 'chapter' && segments[1]) return { name: 'chapter', id: segments[1] };
  if (segments[0] === 'scene' && segments[1]) return { name: 'scene', id: segments[1] };
  if (segments[0] === 'codex') return { name: 'codex' };
  if (segments[0] === 'achievements') return { name: 'achievements' };
  if (segments[0] === 'ending') return { name: 'ending' };
  if (segments[0] === 'about') return { name: 'about' };
  return { name: 'timeline' };
}

export function go(path) {
  if (!globalThis.location) return;
  globalThis.location.hash = path;
}
