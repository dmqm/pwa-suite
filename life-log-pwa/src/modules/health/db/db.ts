import Dexie, { type Table } from 'dexie';
import { AI_SETTINGS_KEY, DEFAULT_AI_SETTINGS, normalizeAiSettings, type AiSettings } from '../lib/ai';

/** 指标取值形态：单值，或血压这种一条记录两个值。 */
export type MetricType = 'single' | 'pair';
/** 日志主观状态。 */
export type JournalStatus = 'good' | 'ok' | 'bad';
/** 汇总文档的周期类型。 */
export type DigestKind = 'day' | 'week' | 'month' | 'custom';

/** 指标定义。内置指标用稳定 id，删不掉，只能隐藏。 */
export interface MetricDef {
  id: string;
  /** 稳定 id：只有自定义指标用随机 id，内置指标是 weight / blood-pressure 这类常量 */
  name: string;
  unit: string;
  type: MetricType;
  /** 双值指标的两个数值标签，如 ['收缩压', '舒张压'] */
  valueLabels?: [string, string];
  /** 第一路数值的参考下限 */
  normalMin?: number;
  /** 第一路数值的参考上限 */
  normalMax?: number;
  /** 第二路数值（舒张压）的参考下限 */
  normalMin2?: number;
  /** 第二路数值（舒张压）的参考上限 */
  normalMax2?: number;
  builtin: boolean;
  visible: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** 一条测量记录。血压的 value=收缩压、value2=舒张压。 */
export interface Measurement {
  id: string;
  metricId: string;
  value: number;
  value2?: number;
  /** ISO 时间戳 */
  measuredAt: string;
  note?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

/** 一条健康日志。 */
export interface Journal {
  id: string;
  content: string;
  status?: JournalStatus;
  tags: string[];
  /** ISO 时间戳 */
  createdAt: string;
  updatedAt: string;
}

/** 一份保存下来的健康小结快照。 */
export interface DigestDoc {
  id: string;
  kind: DigestKind;
  /** YYYY-MM-DD */
  periodStart: string;
  /** YYYY-MM-DD */
  periodEnd: string;
  title: string;
  /** Markdown 正文，允许用户补充 */
  content: string;
  aiSummary?: string;
  aiModel?: string;
  createdAt: string;
  updatedAt: string;
}

/** 本机轻量设置项。 */
export interface SettingRecord {
  key: string;
  value: unknown;
}

export const LAST_METRIC_KEY = 'lastMetric';

export class HealthLogDatabase extends Dexie {
  metricDefs!: Table<MetricDef, string>;
  measurements!: Table<Measurement, string>;
  journals!: Table<Journal, string>;
  digests!: Table<DigestDoc, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super('HealthLogDatabase');
    // 说明：design 里写的 `builtin` 索引在 IndexedDB 里不可用（布尔不是合法键），
    // 因此指标表实际索引只有 id 与 order，按 builtin 过滤一律在内存里做。
    this.version(1).stores({
      metricDefs: 'id, order',
      measurements: 'id, metricId, measuredAt, *tags',
      journals: 'id, createdAt, *tags, status',
      digests: 'id, createdAt, periodStart',
      settings: 'key',
    });
  }
}

export const db = new HealthLogDatabase();

/** 生成主键；非安全上下文下 crypto.randomUUID 不存在，做一次兜底。 */
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface BuiltinMetricSeed {
  id: string;
  name: string;
  unit: string;
  type: MetricType;
  valueLabels?: [string, string];
  normalMin?: number;
  normalMax?: number;
  normalMin2?: number;
  normalMax2?: number;
}

/** 8 个内置指标。参考范围只是常见参考值，用户可在指标管理里改。 */
export const BUILTIN_METRICS: readonly BuiltinMetricSeed[] = [
  { id: 'weight', name: '体重', unit: 'kg', type: 'single' },
  { id: 'blood-pressure', name: '血压', unit: 'mmHg', type: 'pair', valueLabels: ['收缩压', '舒张压'], normalMin: 90, normalMax: 139, normalMin2: 60, normalMax2: 89 },
  { id: 'heart-rate', name: '心率', unit: '次/分', type: 'single', normalMin: 60, normalMax: 100 },
  { id: 'blood-glucose', name: '血糖', unit: 'mmol/L', type: 'single', normalMin: 3.9, normalMax: 6.1 },
  { id: 'temperature', name: '体温', unit: '°C', type: 'single', normalMin: 36, normalMax: 37.3 },
  { id: 'sleep', name: '睡眠时长', unit: '小时', type: 'single', normalMin: 7, normalMax: 9 },
  { id: 'exercise', name: '运动时长', unit: '分钟', type: 'single' },
  { id: 'water', name: '饮水量', unit: '毫升', type: 'single', normalMin: 1500, normalMax: 3000 },
];

/** 按 id 幂等补种内置指标：已存在就跳过，绝不覆盖用户改过的参考范围或隐藏状态。 */
export async function ensureBuiltinMetrics(): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', db.metricDefs, async () => {
    for (let index = 0; index < BUILTIN_METRICS.length; index += 1) {
      const seed = BUILTIN_METRICS[index];
      const existing = await db.metricDefs.get(seed.id);
      if (existing) continue;
      const def: MetricDef = {
        ...seed,
        builtin: true,
        visible: true,
        order: (index + 1) * 10,
        createdAt: now,
        updatedAt: now,
      };
      await db.metricDefs.add(def);
    }
  });
}

export interface MeasurementInput {
  metricId: string;
  value: number;
  value2?: number;
  measuredAt: string;
  note?: string;
  tags: string[];
}

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new Error(`${label}不是有效数字`);
}

export async function createMeasurement(input: MeasurementInput): Promise<string> {
  assertFinite(input.value, '数值');
  if (input.value2 !== undefined) assertFinite(input.value2, '第二个数值');
  const id = newId();
  const now = new Date().toISOString();
  const row: Measurement = {
    id,
    metricId: input.metricId,
    value: input.value,
    measuredAt: input.measuredAt || now,
    tags: input.tags,
    createdAt: now,
    updatedAt: now,
  };
  if (input.value2 !== undefined) row.value2 = input.value2;
  if (input.note && input.note.trim()) row.note = input.note.trim();
  await db.measurements.add(row);
  return id;
}

/** 整条覆盖写入，这样清空备注/第二路数值时字段会被真正删掉。 */
export async function updateMeasurement(id: string, input: MeasurementInput): Promise<void> {
  assertFinite(input.value, '数值');
  if (input.value2 !== undefined) assertFinite(input.value2, '第二个数值');
  const existing = await db.measurements.get(id);
  if (!existing) throw new Error('这条记录已不存在，可能已被删除');
  const next: Measurement = {
    ...existing,
    metricId: input.metricId,
    value: input.value,
    measuredAt: input.measuredAt || existing.measuredAt,
    tags: input.tags,
    updatedAt: new Date().toISOString(),
  };
  if (input.value2 !== undefined) next.value2 = input.value2;
  else delete next.value2;
  if (input.note && input.note.trim()) next.note = input.note.trim();
  else delete next.note;
  await db.measurements.put(next);
}

export async function deleteMeasurement(id: string): Promise<void> {
  await db.measurements.delete(id);
}

export interface JournalInput {
  content: string;
  status?: JournalStatus;
  tags: string[];
}

export async function createJournal(input: JournalInput, createdAt?: string): Promise<string> {
  const content = input.content.trim();
  if (!content) throw new Error('日志内容不能为空');
  const id = newId();
  const now = createdAt ?? new Date().toISOString();
  const row: Journal = {
    id,
    content,
    tags: input.tags,
    createdAt: now,
    updatedAt: new Date().toISOString(),
  };
  if (input.status) row.status = input.status;
  await db.journals.add(row);
  return id;
}

/** 快速记录：一次写入多条，每条单独成行、各自带时间戳（毫秒递增保持顺序）。 */
export async function createJournals(inputs: JournalInput[], createdAt?: string): Promise<number> {
  const valid = inputs.filter((input) => input.content.trim().length > 0);
  if (valid.length === 0) return 0;
  const base = createdAt ? new Date(createdAt).getTime() : Date.now();
  const now = new Date().toISOString();
  const rows: Journal[] = valid.map((input, index) => {
    const row: Journal = {
      id: newId(),
      content: input.content.trim(),
      tags: input.tags,
      createdAt: new Date(base + index).toISOString(),
      updatedAt: now,
    };
    if (input.status) row.status = input.status;
    return row;
  });
  await db.journals.bulkAdd(rows);
  return rows.length;
}

export async function updateJournal(id: string, input: JournalInput): Promise<void> {
  const content = input.content.trim();
  if (!content) throw new Error('日志内容不能为空');
  const existing = await db.journals.get(id);
  if (!existing) throw new Error('这条日志已不存在，可能已被删除');
  const next: Journal = {
    ...existing,
    content,
    tags: input.tags,
    updatedAt: new Date().toISOString(),
  };
  if (input.status) next.status = input.status;
  else delete next.status;
  await db.journals.put(next);
}

export async function deleteJournal(id: string): Promise<void> {
  await db.journals.delete(id);
}

export interface MetricInput {
  name: string;
  unit: string;
  normalMin?: number;
  normalMax?: number;
}

/** 新增自定义单值指标。 */
export async function createMetric(input: MetricInput): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('指标名称不能为空');
  const now = new Date().toISOString();
  const orders = await db.metricDefs.orderBy('order').keys();
  const maxOrder = orders.length > 0 ? Number(orders[orders.length - 1]) : 0;
  const def: MetricDef = {
    id: `custom-${newId()}`,
    name,
    unit: input.unit.trim(),
    type: 'single',
    builtin: false,
    visible: true,
    order: maxOrder + 10,
    createdAt: now,
    updatedAt: now,
  };
  if (input.normalMin !== undefined) def.normalMin = input.normalMin;
  if (input.normalMax !== undefined) def.normalMax = input.normalMax;
  await db.metricDefs.add(def);
  return def.id;
}

export interface MetricPatch {
  name?: string;
  unit?: string;
  visible?: boolean;
  /** null 表示清空该参考范围 */
  normalMin?: number | null;
  normalMax?: number | null;
  normalMin2?: number | null;
  normalMax2?: number | null;
}

export async function updateMetric(id: string, patch: MetricPatch): Promise<void> {
  const existing = await db.metricDefs.get(id);
  if (!existing) throw new Error('该指标已不存在');
  const next: MetricDef = { ...existing, updatedAt: new Date().toISOString() };
  if (patch.name !== undefined && patch.name.trim()) next.name = patch.name.trim();
  if (patch.unit !== undefined) next.unit = patch.unit.trim();
  if (patch.visible !== undefined) next.visible = patch.visible;
  if (patch.normalMin !== undefined) {
    if (patch.normalMin === null) delete next.normalMin;
    else next.normalMin = patch.normalMin;
  }
  if (patch.normalMax !== undefined) {
    if (patch.normalMax === null) delete next.normalMax;
    else next.normalMax = patch.normalMax;
  }
  if (patch.normalMin2 !== undefined) {
    if (patch.normalMin2 === null) delete next.normalMin2;
    else next.normalMin2 = patch.normalMin2;
  }
  if (patch.normalMax2 !== undefined) {
    if (patch.normalMax2 === null) delete next.normalMax2;
    else next.normalMax2 = patch.normalMax2;
  }
  await db.metricDefs.put(next);
}

export async function setMetricVisible(id: string, visible: boolean): Promise<void> {
  await updateMetric(id, { visible });
}

/**
 * 删除自定义指标：同一事务内先删该指标的测量记录，再删定义。
 * 内置指标不允许删除（只能隐藏），避免误删多年数据后无法恢复种子。
 */
export async function deleteMetric(id: string): Promise<void> {
  await db.transaction('rw', db.metricDefs, db.measurements, async () => {
    const def = await db.metricDefs.get(id);
    if (!def) throw new Error('该指标已不存在');
    if (def.builtin) throw new Error('内置指标不能删除，只能隐藏');
    await db.measurements.where('metricId').equals(id).delete();
    await db.metricDefs.delete(id);
  });
}

export interface DigestInput {
  kind: DigestKind;
  periodStart: string;
  periodEnd: string;
  title: string;
  content: string;
  aiSummary?: string;
  aiModel?: string;
}

export async function saveDigest(input: DigestInput): Promise<string> {
  const now = new Date().toISOString();
  const doc: DigestDoc = {
    id: newId(),
    kind: input.kind,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    title: input.title.trim() || `${input.periodStart} 至 ${input.periodEnd} 健康小结`,
    content: input.content,
    createdAt: now,
    updatedAt: now,
  };
  if (input.aiSummary && input.aiSummary.trim()) doc.aiSummary = input.aiSummary;
  if (input.aiModel) doc.aiModel = input.aiModel;
  await db.digests.add(doc);
  return doc.id;
}

export interface DigestPatch {
  title?: string;
  content?: string;
  /** null 表示清空 AI 摘要 */
  aiSummary?: string | null;
}

export async function updateDigest(id: string, patch: DigestPatch): Promise<void> {
  const existing = await db.digests.get(id);
  if (!existing) throw new Error('这篇文档已不存在');
  const next: DigestDoc = { ...existing, updatedAt: new Date().toISOString() };
  if (patch.title !== undefined && patch.title.trim()) next.title = patch.title.trim();
  if (patch.content !== undefined) next.content = patch.content;
  if (patch.aiSummary !== undefined) {
    if (patch.aiSummary === null || !patch.aiSummary.trim()) delete next.aiSummary;
    else next.aiSummary = patch.aiSummary;
  }
  await db.digests.put(next);
}

export async function deleteDigest(id: string): Promise<void> {
  await db.digests.delete(id);
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const record = await db.settings.get(key);
  return record === undefined ? fallback : (record.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

export async function getAiSettings(): Promise<AiSettings> {
  const raw = await getSetting<unknown>(AI_SETTINGS_KEY, DEFAULT_AI_SETTINGS);
  return normalizeAiSettings(raw);
}

export async function saveAiSettings(value: AiSettings): Promise<void> {
  await setSetting(AI_SETTINGS_KEY, value);
}
