import { useEffect, useRef, useState } from 'react';
import {
  BookOpenText,
  CalendarDays,
  LibraryBig,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { TodayPage } from './components/TodayPage';
import { CollectionPage, DailyPage } from './components/GroupPages';
import { MePage } from './components/MePage';
import { DEFAULT_ROUTES, isKnownHash, parseHash, type ShellRoute } from './lib/route';

interface NavItem {
  id: 'today' | 'daily' | 'collection' | 'me';
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'today', label: '今天', href: DEFAULT_ROUTES.today, icon: CalendarDays },
  { id: 'daily', label: '日常', href: DEFAULT_ROUTES.daily, icon: BookOpenText },
  { id: 'collection', label: '收藏', href: DEFAULT_ROUTES.collection, icon: LibraryBig },
  { id: 'me', label: '我的', href: DEFAULT_ROUTES.me, icon: UserRound },
];

function routeTitle(route: ShellRoute): string {
  if (route.page === 'today') return '今天';
  if (route.page === 'me') return '我的';
  if (route.page === 'daily') {
    return route.module === 'diary' ? '日记' : route.module === 'health' ? '健康' : '打卡';
  }
  return route.module === 'things' ? '物品' : '影音';
}

function NavLinks({ active, tone }: { active: ShellRoute['page']; tone: 'side' | 'bottom' }) {
  return (
    <>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;
        return (
          <a
            key={item.id}
            className={`ll-nav-item ll-nav-item--${tone} ${isActive ? 'is-active' : ''}`}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{item.label}</span>
          </a>
        );
      })}
    </>
  );
}

export default function App() {
  const [route, setRoute] = useState<ShellRoute>(() => parseHash(window.location.hash));
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!window.location.hash || !isKnownHash(window.location.hash)) {
      window.history.replaceState(null, '', DEFAULT_ROUTES.today);
    }
    const handleHashChange = () => {
      if (!isKnownHash(window.location.hash)) {
        window.history.replaceState(null, '', DEFAULT_ROUTES.today);
      }
      setRoute(parseHash(window.location.hash));
      mainRef.current?.scrollTo({ top: 0, left: 0 });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    document.title = `${routeTitle(route)} · 生活簿`;
  }, [route]);

  return (
    <div className="ll-app">
      <aside className="ll-sidebar" aria-label="生活簿主导航">
        <a className="ll-brand" href="#/today" aria-label="生活簿首页">
          <span className="ll-seal" aria-hidden="true">
            生
          </span>
          <span>
            <strong>生活簿</strong>
            <small>本地记录</small>
          </span>
        </a>
        <nav className="ll-side-nav">
          <NavLinks active={route.page} tone="side" />
        </nav>
        <p className="ll-side-note">日记 · 健康 · 打卡<br />物品 · 影音 · 只存本机</p>
      </aside>

      <div className="ll-column">
        <header className="ll-mobile-bar">
          <a className="ll-mobile-brand" href="#/today" aria-label="生活簿首页">
            <span className="ll-seal" aria-hidden="true">
              生
            </span>
            <strong>生活簿</strong>
          </a>
          <span className="ll-mobile-bar-note">本地记录 · 只存本机</span>
        </header>

        <main className="ll-main" ref={mainRef}>
          {route.page === 'today' && <TodayPage />}
          {route.page === 'daily' && (
            <DailyPage module={route.module} initialCreate={route.create && route.module === 'diary'} />
          )}
          {route.page === 'collection' && (
            <CollectionPage module={route.module} initialCreate={route.create} />
          )}
          {route.page === 'me' && <MePage />}
        </main>

        <nav className="ll-bottom-nav" aria-label="生活簿主导航">
          <NavLinks active={route.page} tone="bottom" />
        </nav>
      </div>
    </div>
  );
}
