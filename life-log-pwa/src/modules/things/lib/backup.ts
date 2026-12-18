import { db, type Category, type Item, type StorageLocation } from '../db/db';

export interface ThingsBackup {
  version: number;
  timestamp: string;
  items: Item[];
  categories: Category[];
  locations: StorageLocation[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`${label}缺失或为空`);
  return value;
}

function normalizeItem(value: unknown, index: number): Item {
  const label = `第 ${index + 1} 件物品`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const item: Item = {
    name: readString(value.name, `${label}的名称`),
    categoryId: readString(value.categoryId, `${label}的分类`),
    locationId: readString(value.locationId, `${label}的空间`),
    quantity:
      typeof value.quantity === 'number' && Number.isFinite(value.quantity)
        ? Math.max(1, Math.trunc(value.quantity))
        : 1,
    tags: Array.isArray(value.tags) ? value.tags.filter((tag): tag is string => typeof tag === 'string') : [],
  };
  if (typeof value.id === 'number' && Number.isFinite(value.id)) item.id = value.id;
  if (typeof value.price === 'number' && Number.isFinite(value.price)) item.price = value.price;
  if (typeof value.purchaseDate === 'string' && value.purchaseDate) item.purchaseDate = value.purchaseDate;
  if (typeof value.expiryDate === 'string' && value.expiryDate) item.expiryDate = value.expiryDate;
  if (typeof value.notes === 'string' && value.notes) item.notes = value.notes;
  if (typeof value.photo === 'string' && value.photo) item.photo = value.photo;
  return item;
}

function normalizeCategory(value: unknown, index: number): Category {
  const label = `第 ${index + 1} 个分类`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  return {
    id: readString(value.id, `${label}的 id`),
    name: readString(value.name, `${label}的名称`),
    color: typeof value.color === 'string' && value.color ? value.color : '#8E8E93',
    icon: typeof value.icon === 'string' && value.icon ? value.icon : 'Package',
  };
}

function normalizeLocation(value: unknown, index: number): StorageLocation {
  const label = `第 ${index + 1} 个空间`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const location: StorageLocation = {
    id: readString(value.id, `${label}的 id`),
    name: readString(value.name, `${label}的名称`),
  };
  if (typeof value.parentId === 'string' && value.parentId) location.parentId = value.parentId;
  if (typeof value.description === 'string' && value.description) location.description = value.description;
  return location;
}

export async function buildThingsBackup(): Promise<ThingsBackup> {
  const [items, categories, locations] = await Promise.all([
    db.items.toArray(),
    db.categories.toArray(),
    db.locations.toArray(),
  ]);
  return {
    version: 1,
    timestamp: new Date().toISOString(),
    items,
    categories,
    locations,
  };
}

export function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON');
  }
}

export function validateThingsBackup(input: unknown): ThingsBackup {
  if (!isRecord(input)) throw new Error('备份内容不是 JSON 对象');
  if (!Array.isArray(input.items) || !Array.isArray(input.categories) || !Array.isArray(input.locations)) {
    throw new Error('这不是收纳簿备份：缺少 items / categories / locations 列表');
  }
  return {
    version: typeof input.version === 'number' ? input.version : 1,
    timestamp: typeof input.timestamp === 'string' ? input.timestamp : new Date().toISOString(),
    items: input.items.map((value, index) => normalizeItem(value, index)),
    categories: input.categories.map((value, index) => normalizeCategory(value, index)),
    locations: input.locations.map((value, index) => normalizeLocation(value, index)),
  };
}

export async function restoreThingsBackup(backup: ThingsBackup): Promise<void> {
  await db.transaction('rw', db.items, db.categories, db.locations, async () => {
    await db.items.clear();
    await db.categories.clear();
    await db.locations.clear();
    await db.categories.bulkAdd(backup.categories);
    await db.locations.bulkAdd(backup.locations);
    await db.items.bulkAdd(backup.items);
  });
}
