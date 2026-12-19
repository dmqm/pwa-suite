export type DailyModuleId = 'diary' | 'health' | 'habit';
export type CollectionModuleId = 'things' | 'video';

export type ShellRoute =
  | { page: 'today' }
  | { page: 'daily'; module: DailyModuleId; create: boolean }
  | { page: 'collection'; module: CollectionModuleId; create: boolean }
  | { page: 'me' };

export const DEFAULT_ROUTES = {
  daily: '#/daily/diary',
  collection: '#/collection/things',
  me: '#/me',
  today: '#/today',
} as const;

export function parseHash(hash: string): ShellRoute {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const segments = pathPart
    .split('/')
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  const query = new URLSearchParams(queryPart);
  const create = query.get('new') === '1';

  if (segments[0] === 'daily') {
    const module: DailyModuleId =
      segments[1] === 'health' ? 'health' : segments[1] === 'habit' ? 'habit' : 'diary';
    return {
      page: 'daily',
      module,
      create,
    };
  }
  if (segments[0] === 'collection') {
    return {
      page: 'collection',
      module: segments[1] === 'video' ? 'video' : 'things',
      create,
    };
  }
  if (segments[0] === 'me') return { page: 'me' };
  return { page: 'today' };
}

export function isKnownHash(hash: string): boolean {
  const raw = hash.replace(/^#\/?/, '').split('?')[0];
  const first = raw.split('/').filter(Boolean)[0];
  return first === 'today' || first === 'daily' || first === 'collection' || first === 'me';
}
