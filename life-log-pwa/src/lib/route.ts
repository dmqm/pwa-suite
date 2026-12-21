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

const DAILY_MODULES: DailyModuleId[] = ['diary', 'health', 'habit'];
const COLLECTION_MODULES: CollectionModuleId[] = ['things', 'video'];

function readHash(hash: string): { segments: string[]; query: URLSearchParams } | null {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  try {
    const segments = pathPart
      .split('/')
      .filter(Boolean)
      .map((segment) => decodeURIComponent(segment));
    return { segments, query: new URLSearchParams(queryPart) };
  } catch {
    return null;
  }
}

/** 严格解析 hash：未知路径、未知模块或多余段一律回退今天页。 */
export function parseHash(hash: string): ShellRoute {
  const parsed = readHash(hash);
  if (!parsed) return { page: 'today' };
  const { segments, query } = parsed;
  const create = query.get('new') === '1';

  if (segments.length === 2 && segments[0] === 'daily') {
    const module = segments[1] as DailyModuleId;
    if (DAILY_MODULES.includes(module)) {
      return { page: 'daily', module, create };
    }
    return { page: 'today' };
  }
  if (segments.length === 2 && segments[0] === 'collection') {
    const module = segments[1] as CollectionModuleId;
    if (COLLECTION_MODULES.includes(module)) {
      return { page: 'collection', module, create };
    }
    return { page: 'today' };
  }
  if (segments.length === 1 && segments[0] === 'me') return { page: 'me' };
  if (segments.length === 1 && segments[0] === 'today') return { page: 'today' };
  return { page: 'today' };
}

/** 把合法路由还原为规范 hash（可选保留新建意图）。 */
export function routeToHash(route: ShellRoute, keepCreate = false): string {
  if (route.page === 'today') return DEFAULT_ROUTES.today;
  if (route.page === 'me') return DEFAULT_ROUTES.me;
  if (route.page === 'daily') {
    return `#/daily/${route.module}${keepCreate && route.create ? '?new=1' : ''}`;
  }
  return `#/collection/${route.module}${keepCreate && route.create ? '?new=1' : ''}`;
}

export function isKnownHash(hash: string): boolean {
  const parsed = readHash(hash);
  if (!parsed) return false;
  const { segments } = parsed;
  if (segments.length === 1 && (segments[0] === 'today' || segments[0] === 'me')) return true;
  if (
    segments.length === 2 &&
    segments[0] === 'daily' &&
    DAILY_MODULES.includes(segments[1] as DailyModuleId)
  ) {
    return true;
  }
  if (
    segments.length === 2 &&
    segments[0] === 'collection' &&
    COLLECTION_MODULES.includes(segments[1] as CollectionModuleId)
  ) {
    return true;
  }
  return false;
}
