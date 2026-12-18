import { useEffect, useState } from 'react';
import { Folder, LayoutDashboard, Package, Settings as SettingsIcon } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { ItemList } from './components/ItemList';
import { StorageManager } from './components/StorageManager';
import { Settings } from './components/Settings';
import { ItemForm } from './components/ItemForm';
import './index.css';

const Icons = { Folder, LayoutDashboard, Package, Settings: SettingsIcon };

interface ThingsModuleProps {
  initialCreate?: boolean;
}

const TABS = [
  { id: 'dashboard', label: '概览', icon: Icons.LayoutDashboard },
  { id: 'items', label: '清单', icon: Icons.Package },
  { id: 'storage', label: '空间', icon: Icons.Folder },
  { id: 'settings', label: '设置', icon: Icons.Settings },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function ThingsModule({ initialCreate = false }: ThingsModuleProps) {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('my-things-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const [isFormOpen, setIsFormOpen] = useState(initialCreate);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [filterCategoryId, setFilterCategoryId] = useState<string | undefined>(undefined);

  useEffect(() => {
    localStorage.setItem('my-things-theme', theme);
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    if (initialCreate) window.history.replaceState(null, '', '#/collection/things');
  }, [initialCreate]);

  const resolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  const handleOpenAddForm = () => {
    setEditingItemId(null);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (id: number) => {
    setEditingItemId(id);
    setIsFormOpen(true);
  };

  const handleSelectItemFromStorage = (itemId: number) => {
    setActiveTab('items');
    handleOpenEditForm(itemId);
  };

  const handleFilterCategoryFromDashboard = (catId: string) => {
    setFilterCategoryId(catId);
    setActiveTab('items');
  };

  return (
    <div className="ll-module-root module-things" data-theme={resolvedTheme}>
      <nav className="ll-segment" role="tablist" aria-label="收纳视图">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeTab === item.id}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={15} aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="ll-module-body">
        {activeTab === 'items' && (
          <ItemList
            onEditItem={handleOpenEditForm}
            filterCategoryId={filterCategoryId}
            setFilterCategoryId={setFilterCategoryId}
          />
        )}
        {activeTab === 'storage' && <StorageManager onSelectItem={handleSelectItemFromStorage} />}
        {activeTab === 'settings' && <Settings theme={theme} setTheme={setTheme} />}
        {activeTab === 'dashboard' && (
          <Dashboard
            onAddItem={handleOpenAddForm}
            onSelectTab={(tab) => setActiveTab(tab as TabId)}
            onFilterCategory={handleFilterCategoryFromDashboard}
          />
        )}
      </div>

      {isFormOpen && (
        <ItemForm
          itemId={editingItemId}
          onClose={() => setIsFormOpen(false)}
          onSaved={() => {
            setIsFormOpen(false);
            setEditingItemId(null);
          }}
        />
      )}
    </div>
  );
}
