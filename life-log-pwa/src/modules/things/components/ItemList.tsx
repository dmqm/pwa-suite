import React, { useState } from 'react';
import { db, type Item, type Category, type StorageLocation } from '../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Edit3, Grid, Inbox, List, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { DynamicIcon } from './Dashboard';
import { useModalBehavior } from '../../../lib/useModalBehavior';

const Icons = { ChevronRight, Edit3, Grid, Inbox, List, Package, Plus, Search, Trash2, X };

interface ItemListProps {
  onEditItem: (id: number) => void;
  onAddItem?: () => void;
  filterCategoryId?: string;
  setFilterCategoryId?: (id: string | undefined) => void;
}

interface ExpiryStatus {
  text: string;
  color: string;
  bg: string;
}

interface ItemDetailSheetProps {
  item: Item;
  categories: Category[];
  locationPath: string;
  expiry: ExpiryStatus;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ItemDetailSheet({
  item,
  categories,
  locationPath,
  expiry,
  onClose,
  onEdit,
  onDelete,
}: ItemDetailSheetProps) {
  const dialogRef = useModalBehavior<HTMLDivElement>(onClose);
  const cat = categories.find((c: Category) => c.id === item.categoryId);

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`物品详情：${item.name}`}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-handle" />
        <div className="modal-header">
          <span className="modal-title">物品详情</span>
          <button type="button" className="ll-icon-btn" aria-label="关闭" onClick={onClose}>
            <Icons.X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Photo */}
          {item.photo ? (
            <div style={{ width: '100%', height: '220px', borderRadius: '16px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
              <img src={item.photo} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          ) : (
            <div
              style={{
                width: '100%',
                height: '120px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-tertiary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-tertiary)',
              }}
            >
              <Icons.Package size={48} aria-hidden="true" />
            </div>
          )}

          {/* Title & Qty */}
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '4px' }}>{item.name}</h2>
            <div className="flex-between">
              <span style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>
                数量: <strong>{item.quantity}</strong>
              </span>
              {item.price !== undefined && (
                <span style={{ fontSize: '16px', fontWeight: '600', color: 'var(--things-ok)' }}>
                  估值: ¥{item.price.toFixed(2)}
                </span>
              )}
            </div>
          </div>

          {/* Detail fields table */}
          <div className="card" style={{ padding: '0 16px', marginBottom: 0 }}>
            {/* Category */}
            <div className="flex-between" style={{ padding: '12px 0', borderBottom: '1px solid var(--border-light)', gap: '12px' }}>
              <span style={{ color: 'var(--text-tertiary)', fontSize: '14px', flexShrink: 0 }}>所属分类</span>
              {cat ? (
                <span
                  style={{
                    color: cat.color,
                    fontWeight: '500',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <DynamicIcon name={cat.icon} size={14} />
                  {cat.name}
                </span>
              ) : (
                <span style={{ fontSize: '14px' }}>未分类</span>
              )}
            </div>

            {/* Location */}
            <div className="flex-between" style={{ padding: '12px 0', borderBottom: '1px solid var(--border-light)', gap: '12px' }}>
              <span style={{ color: 'var(--text-tertiary)', fontSize: '14px', flexShrink: 0 }}>存放位置</span>
              <span style={{ fontWeight: '500', fontSize: '14px', textAlign: 'right' }}>{locationPath}</span>
            </div>

            {/* Expiry */}
            <div
              className="flex-between"
              style={{
                padding: '12px 0',
                borderBottom: item.purchaseDate ? '1px solid var(--border-light)' : 'none',
                gap: '12px',
              }}
            >
              <span style={{ color: 'var(--text-tertiary)', fontSize: '14px', flexShrink: 0 }}>保质状态</span>
              <span
                style={{
                  color: expiry.color,
                  backgroundColor: expiry.bg,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '500',
                }}
              >
                {expiry.text}
              </span>
            </div>

            {/* Purchase Date */}
            {item.purchaseDate && (
              <div className="flex-between" style={{ padding: '12px 0', borderBottom: 'none', gap: '12px' }}>
                <span style={{ color: 'var(--text-tertiary)', fontSize: '14px', flexShrink: 0 }}>购买日期</span>
                <span style={{ fontWeight: '500', fontSize: '14px' }}>{item.purchaseDate}</span>
              </div>
            )}
          </div>

          {/* Tags */}
          {item.tags && item.tags.length > 0 && (
            <div>
              <div style={{ color: 'var(--text-tertiary)', fontSize: '12px', fontWeight: '500', marginBottom: '6px', paddingLeft: '4px' }}>
                标签
              </div>
              <div>
                {item.tags.map((tag: string) => (
                  <span key={tag} className="tag-badge tag-badge-active" style={{ fontSize: '13px', padding: '4px 10px' }}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {item.notes && (
            <div className="card" style={{ padding: '12px 14px', backgroundColor: 'var(--bg-tertiary)', border: 'none', marginBottom: 0 }}>
              <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', fontWeight: '600', marginBottom: '4px', textTransform: 'uppercase' }}>
                备注描述
              </div>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.4', whiteSpace: 'pre-wrap' }}>{item.notes}</p>
            </div>
          )}

          {/* Actions row */}
          <div className="grid-2" style={{ marginTop: '10px' }}>
            <button type="button" className="btn btn-secondary" onClick={onEdit}>
              <Icons.Edit3 size={18} style={{ marginRight: '6px' }} aria-hidden="true" />
              编辑物品
            </button>
            <button type="button" className="btn btn-danger" onClick={onDelete}>
              <Icons.Trash2 size={18} style={{ marginRight: '6px' }} aria-hidden="true" />
              删除物品
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const ItemList: React.FC<ItemListProps> = ({
  onEditItem,
  onAddItem,
  filterCategoryId,
  setFilterCategoryId,
}) => {
  const items = (useLiveQuery(() => db.items.toArray()) || []) as Item[];
  const categories = (useLiveQuery(() => db.categories.toArray()) || []) as Category[];
  const locations = (useLiveQuery(() => db.locations.toArray()) || []) as StorageLocation[];

  // Filter & Sort state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [selectedLocId, setSelectedLocId] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('id-desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Selected item for detail modal
  const [activeItemId, setActiveItemId] = useState<number | null>(null);

  // 分类筛选：Dashboard 下钻时以 filterCategoryId 为准；用户手动切换时清空该 prop
  const effectiveCatId = filterCategoryId ?? selectedCatId;
  const handleCategoryFilterChange = (value: string) => {
    setSelectedCatId(value);
    if (filterCategoryId && setFilterCategoryId) setFilterCategoryId(undefined);
  };

  const activeItem = items.find((i: Item) => i.id === activeItemId) || null;

  // Extract all tags for filter list
  const allTags = Array.from(new Set(items.flatMap((item: Item) => item.tags || []))) as string[];

  // Helper: Get location name path
  const getLocationFullPath = (locId: string): string => {
    const path: string[] = [];
    const traverse = (id: string) => {
      const loc = locations.find((l: StorageLocation) => l.id === id);
      if (loc) {
        path.unshift(loc.name);
        if (loc.parentId) traverse(loc.parentId);
      }
    };
    traverse(locId);
    return path.join(' > ');
  };

  // Helper: check expiry status
  const getExpiryStatus = (expiryDate?: string): ExpiryStatus => {
    if (!expiryDate) return { text: '无保质期', color: 'var(--text-tertiary)', bg: 'var(--bg-tertiary)' };
    const todayStr = new Date().toISOString().split('T')[0];
    const in30Days = new Date();
    in30Days.setDate(in30Days.getDate() + 30);
    const in30DaysStr = in30Days.toISOString().split('T')[0];

    if (expiryDate < todayStr) {
      return { text: `已过期 (${expiryDate})`, color: 'var(--things-danger)', bg: 'var(--things-danger-soft)' };
    } else if (expiryDate <= in30DaysStr) {
      return { text: `即将过期 (${expiryDate})`, color: 'var(--things-warn)', bg: 'var(--things-warn-soft)' };
    } else {
      return { text: `安全 (${expiryDate})`, color: 'var(--things-ok)', bg: 'var(--things-ok-soft)' };
    }
  };

  // Delete handler
  const handleDeleteItem = async (id: number) => {
    if (confirm('确定要删除这个物品吗？此操作无法撤销。')) {
      await db.items.delete(id);
      setActiveItemId(null);
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      effectiveCatId !== 'all' ||
      selectedLocId !== 'all' ||
      selectedTag !== 'all',
  );

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCatId('all');
    setSelectedLocId('all');
    setSelectedTag('all');
    if (setFilterCategoryId) setFilterCategoryId(undefined);
  };

  // Filtered & Sorted Items
  const filteredItems = items
    .filter((item: Item) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        item.name.toLowerCase().includes(query) ||
        item.notes?.toLowerCase().includes(query) ||
        item.tags.some((t: string) => t.toLowerCase().includes(query));

      const matchesCat = effectiveCatId === 'all' || item.categoryId === effectiveCatId;
      const matchesLoc = selectedLocId === 'all' || item.locationId === selectedLocId;
      const matchesTag = selectedTag === 'all' || item.tags.includes(selectedTag);

      return matchesSearch && matchesCat && matchesLoc && matchesTag;
    })
    .sort((a: Item, b: Item) => {
      switch (sortBy) {
        case 'name-asc':
          return a.name.localeCompare(b.name, 'zh-CN');
        case 'qty-desc':
          return b.quantity - a.quantity;
        case 'price-desc':
          return (b.price || 0) - (a.price || 0);
        case 'expiry-asc':
          if (!a.expiryDate) return 1;
          if (!b.expiryDate) return -1;
          return a.expiryDate.localeCompare(b.expiryDate);
        case 'id-desc':
        default:
          return (b.id || 0) - (a.id || 0);
      }
    });

  const isLibraryEmpty = items.length === 0 && !hasActiveFilters;

  return (
    <div>
      <div className="section-title">
        <span>物品清单</span>
        <div className="things-view-toggle">
          <button
            type="button"
            className={`btn-icon${viewMode === 'grid' ? ' is-active' : ''}`}
            onClick={() => setViewMode('grid')}
            title="网格视图"
            aria-label="网格视图"
            aria-pressed={viewMode === 'grid'}
          >
            <Icons.Grid size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`btn-icon${viewMode === 'list' ? ' is-active' : ''}`}
            onClick={() => setViewMode('list')}
            title="列表视图"
            aria-label="列表视图"
            aria-pressed={viewMode === 'list'}
          >
            <Icons.List size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!isLibraryEmpty && (
        <>
          {/* Search Bar */}
          <div className="search-bar">
            <Icons.Search size={18} className="search-bar-icon" aria-hidden="true" />
            <input
              type="search"
              className="search-input"
              aria-label="搜索物品"
              placeholder="搜索物品名称、标签、备注..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                aria-label="清空搜索"
                onClick={() => setSearchQuery('')}
              >
                <Icons.X size={18} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Filter Options Scrollable Row */}
          <div className="things-filter-row">
            {/* Category Filter */}
            <select
              className={`things-filter-select${effectiveCatId === 'all' ? '' : ' is-active'}`}
              aria-label="按分类筛选"
              value={effectiveCatId}
              onChange={(e) => handleCategoryFilterChange(e.target.value)}
            >
              <option value="all">所有分类</option>
              {categories.map((cat: Category) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>

            {/* Location Filter */}
            <select
              className={`things-filter-select${selectedLocId === 'all' ? '' : ' is-active'}`}
              aria-label="按空间筛选"
              value={selectedLocId}
              onChange={(e) => setSelectedLocId(e.target.value)}
            >
              <option value="all">所有空间</option>
              {locations.map((loc: StorageLocation) => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>

            {/* Tag Filter */}
            <select
              className={`things-filter-select${selectedTag === 'all' ? '' : ' is-active'}`}
              aria-label="按标签筛选"
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
            >
              <option value="all">所有标签</option>
              {allTags.map((tag: string) => (
                <option key={tag} value={tag}>{tag}</option>
              ))}
            </select>

            {/* Sort Select */}
            <select
              className="things-filter-select"
              aria-label="排序方式"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="id-desc">最新创建</option>
              <option value="name-asc">名称 A-Z</option>
              <option value="qty-desc">数量多到少</option>
              <option value="price-desc">单价高到低</option>
              <option value="expiry-asc">保质期临近</option>
            </select>
          </div>
        </>
      )}

      {/* Items Display */}
      {isLibraryEmpty ? (
        <div className="card empty-state things-empty-state">
          <Icons.Inbox className="empty-state-icon" size={44} aria-hidden="true" />
          <p className="things-empty-title">还没有物品</p>
          <p className="things-empty-hint">把常用物品记下来，按分类和收纳位置整理，找东西时一目了然。</p>
          {onAddItem && (
            <button type="button" className="btn btn-primary" onClick={onAddItem}>
              <Icons.Plus size={16} aria-hidden="true" />
              添加第一件物品
            </button>
          )}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card empty-state things-empty-state">
          <Icons.Search className="empty-state-icon" size={40} aria-hidden="true" />
          <p className="things-empty-title">没有找到匹配的物品</p>
          <p className="things-empty-hint">换一个关键词，或放宽分类、空间与标签筛选。</p>
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            清除筛选
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid Layout */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
          {filteredItems.map((item: Item) => {
            const cat = categories.find((c: Category) => c.id === item.categoryId);
            return (
              <div
                key={item.id}
                className="card card-interactive"
                style={{
                  margin: 0,
                  padding: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  cursor: 'pointer',
                  position: 'relative',
                }}
                onClick={() => item.id && setActiveItemId(item.id)}
              >
                {/* Photo */}
                <div style={{ height: '120px', width: '100%', backgroundColor: 'var(--bg-tertiary)', position: 'relative' }}>
                  {item.photo ? (
                    <img src={item.photo} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                      <Icons.Package size={36} aria-hidden="true" />
                    </div>
                  )}
                  {/* Category Badge overlay */}
                  {cat && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '8px',
                        left: '8px',
                        fontSize: '10px',
                        fontWeight: '600',
                        color: cat.color,
                        backgroundColor: `${cat.color}18`,
                        border: `1px solid ${cat.color}33`,
                        padding: '2px 6px',
                        borderRadius: '4px',
                        backdropFilter: 'blur(4px)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                      }}
                    >
                      <DynamicIcon name={cat.icon} size={10} />
                      {cat.name}
                    </span>
                  )}
                  {/* Quantity tag */}
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      backgroundColor: 'var(--things-photo-overlay)',
                      color: '#ffffff',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      padding: '2px 8px',
                      borderRadius: '10px',
                    }}
                  >
                    x{item.quantity}
                  </span>
                </div>

                {/* Details */}
                <div style={{ padding: '10px 12px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name}
                  </h4>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {locations.find((l: StorageLocation) => l.id === item.locationId)?.name || '未知位置'}
                    </span>
                    {item.expiryDate && (
                      <span
                        style={{
                          width: '8px',
                          height: '8px',
                          flexShrink: 0,
                          borderRadius: '50%',
                          backgroundColor: getExpiryStatus(item.expiryDate).color,
                        }}
                        title={getExpiryStatus(item.expiryDate).text}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List Layout */
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {filteredItems.map((item: Item, idx: number) => {
            const cat = categories.find((c: Category) => c.id === item.categoryId);
            return (
              <div
                key={item.id}
                className="flex-between card-interactive"
                style={{
                  padding: '12px 16px',
                  borderBottom: idx === filteredItems.length - 1 ? 'none' : '1px solid var(--border-light)',
                  cursor: 'pointer',
                  gap: '10px',
                }}
                onClick={() => item.id && setActiveItemId(item.id)}
              >
                <div className="flex-center" style={{ overflow: 'hidden', flex: 1, minWidth: 0 }}>
                  {item.photo ? (
                    <img
                      src={item.photo}
                      alt={item.name}
                      style={{ width: '44px', height: '44px', borderRadius: '8px', objectFit: 'cover', marginRight: '12px', flexShrink: 0 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--bg-tertiary)',
                        color: 'var(--text-tertiary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: '12px',
                        flexShrink: 0,
                      }}
                    >
                      <Icons.Package size={22} aria-hidden="true" />
                    </div>
                  )}
                  <div style={{ overflow: 'hidden', minWidth: 0 }}>
                    <h4 style={{ fontSize: '15px', fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</h4>
                    <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                      {cat && (
                        <span style={{ color: cat.color, display: 'flex', alignItems: 'center', gap: '2px' }}>
                          <DynamicIcon name={cat.icon} size={11} />
                          {cat.name}
                        </span>
                      )}
                      <span>•</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {locations.find((l: StorageLocation) => l.id === item.locationId)?.name || '未知位置'}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex-center" style={{ flexShrink: 0, gap: '12px' }}>
                  <span style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-secondary)' }}>x{item.quantity}</span>
                  <Icons.ChevronRight size={16} style={{ color: 'var(--text-tertiary)' }} aria-hidden="true" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Item Detail Modal Sheet */}
      {activeItem && (
        <ItemDetailSheet
          item={activeItem}
          categories={categories}
          locationPath={getLocationFullPath(activeItem.locationId)}
          expiry={getExpiryStatus(activeItem.expiryDate)}
          onClose={() => setActiveItemId(null)}
          onEdit={() => {
            if (activeItem.id) {
              onEditItem(activeItem.id);
              setActiveItemId(null);
            }
          }}
          onDelete={() => activeItem.id && handleDeleteItem(activeItem.id)}
        />
      )}
    </div>
  );
};
