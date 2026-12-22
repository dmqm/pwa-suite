import React, { useMemo } from 'react';
import { db, type Item, type Category } from '../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ChevronRight,
  HelpCircle,
  Inbox,
  Lightbulb,
  Plus,
  type LucideProps,
} from 'lucide-react';
import { THING_ICON_MAP } from '../icons';

const Icons = { AlertTriangle, ChevronRight, HelpCircle, Inbox, Lightbulb, Plus };

interface DashboardProps {
  onAddItem: () => void;
  onSelectTab: (tab: string) => void;
  onFilterCategory: (catId: string) => void;
}

export const DynamicIcon = ({ name, ...props }: { name: string } & LucideProps) => {
  const IconComponent = THING_ICON_MAP[name] ?? HelpCircle;
  return <IconComponent {...props} />;
};

export const Dashboard: React.FC<DashboardProps> = ({ onAddItem, onSelectTab, onFilterCategory }) => {
  // Live queries from IndexedDB
  const itemsData = useLiveQuery(() => db.items.toArray());
  const categories = (useLiveQuery(() => db.categories.toArray()) || []) as Category[];
  const items = useMemo(() => itemsData ?? [], [itemsData]);

  // 派生「临期 / 过期」清单，避免在 effect 里 setState 造成级联渲染
  const { expiringItems, expiredItems } = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const in30Days = new Date();
    in30Days.setDate(in30Days.getDate() + 30);
    const in30DaysStr = in30Days.toISOString().split('T')[0];

    const expiring: Item[] = [];
    const expired: Item[] = [];

    items.forEach((item: Item) => {
      if (item.expiryDate) {
        if (item.expiryDate < todayStr) {
          expired.push(item);
        } else if (item.expiryDate <= in30DaysStr) {
          expiring.push(item);
        }
      }
    });

    // Sort by expiry date ascending
    expiring.sort((a, b) => (a.expiryDate! > b.expiryDate! ? 1 : -1));
    expired.sort((a, b) => (a.expiryDate! > b.expiryDate! ? 1 : -1));

    return { expiringItems: expiring, expiredItems: expired };
  }, [items]);

  // Statistics
  const totalItemsCount = items.reduce((sum: number, item: Item) => sum + (item.quantity || 1), 0);
  const totalUniqueCount = items.length;
  const totalValue = items.reduce((sum: number, item: Item) => sum + ((item.price || 0) * (item.quantity || 1)), 0);

  // Category statistics
  const categoryStats = categories.map((cat: Category) => {
    const catItems = items.filter((item: Item) => item.categoryId === cat.id);
    const count = catItems.reduce((sum: number, item: Item) => sum + (item.quantity || 1), 0);
    return {
      category: cat,
      count,
    };
  }).filter((stat: { count: number }) => stat.count > 0).sort((a: { count: number }, b: { count: number }) => b.count - a.count);

  const alertCount = expiredItems.length + expiringItems.length;
  const alertTone =
    expiredItems.length > 0
      ? ' things-stat-danger'
      : expiringItems.length > 0
        ? ' things-stat-warn'
        : '';

  return (
    <div>
      {/* Stats Cards */}
      <div className="grid-3 things-stats">
        <div className="card things-stat-card">
          <div className="things-stat-label">物品总数</div>
          <div className="things-stat-value">{totalItemsCount}</div>
          <div className="things-stat-note">{totalUniqueCount} 种款式</div>
        </div>
        <div className="card things-stat-card">
          <div className="things-stat-label">总估值</div>
          <div className="things-stat-value things-stat-ok">¥{totalValue.toFixed(2)}</div>
          <div className="things-stat-note">单价 × 数量</div>
        </div>
        <button
          type="button"
          className="card things-stat-card things-stat-button"
          onClick={() => onSelectTab('items')}
        >
          <div className="things-stat-label">保质警报</div>
          <div className={`things-stat-value${alertTone}`}>{alertCount}</div>
          <div className="things-stat-note">
            {expiredItems.length} 过期 / {expiringItems.length} 临期
          </div>
        </button>
      </div>

      {/* Alerts */}
      {alertCount > 0 && (
        <div className="card things-alert-card">
          <div className="things-alert-title">
            <Icons.AlertTriangle size={18} aria-hidden="true" />
            保质期警报
          </div>
          <div className="things-alert-list">
            {expiredItems.map((item) => (
              <div key={item.id} className="things-alert-row">
                <span className="things-alert-danger">[已过期] {item.name}</span>
                <span className="things-alert-date">过期于: {item.expiryDate}</span>
              </div>
            ))}
            {expiringItems.map((item) => (
              <div key={item.id} className="things-alert-row">
                <span className="things-alert-warn">[临期] {item.name}</span>
                <span className="things-alert-date">到期: {item.expiryDate}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category distribution */}
      <div className="section-title">
        <span>分类占比</span>
        <button type="button" className="things-link-btn" onClick={() => onSelectTab('settings')}>
          管理分类
        </button>
      </div>

      {categoryStats.length === 0 ? (
        <div className="card empty-state things-empty-state">
          <Icons.Inbox className="empty-state-icon" size={40} aria-hidden="true" />
          <p className="things-empty-title">还没有物品记录</p>
          <p className="things-empty-hint">添加第一件物品，开始整理你的分类与收纳空间。</p>
          <button type="button" className="btn btn-primary things-empty-cta" onClick={onAddItem}>
            <Icons.Plus size={16} aria-hidden="true" />
            添加第一件物品
          </button>
        </div>
      ) : (
        <div className="card">
          {categoryStats.map((stat) => {
            const percentage = totalItemsCount > 0 ? (stat.count / totalItemsCount) * 100 : 0;
            return (
              <button
                type="button"
                key={stat.category.id}
                className="things-cat-row"
                onClick={() => {
                  onFilterCategory(stat.category.id);
                  onSelectTab('items');
                }}
              >
                <div className="flex-center" style={{ flex: 1, minWidth: 0 }}>
                  <div
                    className="flex-center"
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: `${stat.category.color}15`,
                      color: stat.category.color,
                      justifyContent: 'center',
                      marginRight: '12px',
                      flexShrink: 0,
                    }}
                  >
                    <DynamicIcon name={stat.category.icon} size={18} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '15px',
                        fontWeight: '500',
                        marginBottom: '4px',
                      }}
                    >
                      <span>{stat.category.name}</span>
                      <span>{stat.count} 件</span>
                    </div>
                    {/* Progress Bar */}
                    <div
                      style={{
                        height: '6px',
                        backgroundColor: 'var(--bg-tertiary)',
                        borderRadius: '3px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          backgroundColor: stat.category.color,
                          width: `${percentage}%`,
                          borderRadius: '3px',
                        }}
                      />
                    </div>
                  </div>
                </div>
                <Icons.ChevronRight
                  size={16}
                  style={{ color: 'var(--text-tertiary)', marginLeft: '12px', flexShrink: 0 }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Quick Tips or Advice */}
      <div className="card things-tip-card">
        <h4 className="things-tip-title">
          <Icons.Lightbulb size={16} aria-hidden="true" />
          小贴士
        </h4>
        <p className="things-tip-text">
          由于数据完全保存在您的本地浏览器中，请定期前往“设置”备份您的物品数据（导出 JSON），避免清除浏览器缓存导致数据丢失。
        </p>
      </div>
    </div>
  );
};
