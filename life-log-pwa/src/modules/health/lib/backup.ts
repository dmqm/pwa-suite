/**
 * JSON 备份：导出结构、校验与事务内恢复。
 *
 * - 导出**剔除 AI API Key**（settings 里 `key === 'ai'` 的 `apiKey` 字段）。
 * - 导入先完整校验顶层与每个数组元素的关键字段，再在单个事务里清空 + 写回；
 *   校验失败直接抛错，现有数据不受影响。
 * - 对 Dexie 只用 `import type`：恢复时把 db 实例当参数传进来，
 *   这样本模块可被 Node 直接 import 做断言。
 */
import type {
  DigestDoc,
  HealthLogDatabase,
  Journal,
  Measurement,
  MetricDef,
  SettingRecord,
} from '../db/db.ts';
import { isValidISODate } from './date.ts';
import { AI_SETTINGS_KEY } from './ai.ts';

export const BACKUP_FORMAT = 'health-log-pwa-backup';
export const BACKUP_VERSION = 1;

export interface BackupSource {
  metricDefs: MetricDef[];
  measurements: Measurement[];
  journals: Journal[];
  digests: DigestDoc[];
  settings: SettingRecord[];
}

export interface BackupFile extends BackupSource {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
}

export type ParsedBackup = BackupSource;

export interface RestoreResult {
  metricDefs: number;
  measurements: number;
  journals: number;
  digests: number;
  settings: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stripApiKey(settings: SettingRecord[]): SettingRecord[] {
  return settings.map((record) => {
    if (record.key !== AI_SETTINGS_KEY || !isRecord(record.value)) return { ...record };
    const value: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(record.value)) {
      if (key !== 'apiKey') value[key] = item;
    }
    return { key: record.key, value };
  });
}

/** 纯函数：把各表数据组装成备份对象（不落盘、不触碰数据库）。 */
export function buildBackupFile(source: BackupSource, exportedAt = new Date().toISOString()): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    metricDefs: source.metricDefs.map((def) => ({ ...def })),
    measurements: source.measurements.map((row) => ({ ...row })),
    journals: source.journals.map((row) => ({ ...row })),
    digests: source.digests.map((row) => ({ ...row })),
    settings: stripApiKey(source.settings),
  };
}

export function backupToJsonText(file: BackupFile): string {
  return JSON.stringify(file, null, 2);
}

export function parseBackupText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON');
  }
}

function readString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`${label}缺失或不是文本`);
  return value;
}

function readTimestamp(value: unknown, label: string): string {
  const text = readString(value, label);
  if (Number.isNaN(new Date(text).getTime())) throw new Error(`${label}不是合法时间`);
  return text;
}

function readTags(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) {
    throw new Error(`${label}的标签格式不正确`);
  }
  return value.map((tag) => String(tag).trim()).filter(Boolean);
}

function readOptionalNumber(value: unknown, label: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${label}不是有效数字`);
  return value;
}

function readNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${label}缺失或不是有效数字`);
  return value;
}

function parseMetricDef(value: unknown, index: number): MetricDef {
  const label = `第 ${index + 1} 个指标`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const id = readString(value.id, `${label}的 id`);
  const name = readString(value.name, `${label}的名称`);
  const unit = typeof value.unit === 'string' ? value.unit : '';
  const type = value.type === 'pair' ? 'pair' : 'single';

  const def: MetricDef = {
    id,
    name,
    unit,
    type,
    builtin: value.builtin === true,
    visible: value.visible !== false,
    order: typeof value.order === 'number' && Number.isFinite(value.order) ? value.order : index * 10,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };

  if (Array.isArray(value.valueLabels) && value.valueLabels.length === 2) {
    const [first, second] = value.valueLabels;
    if (typeof first === 'string' && typeof second === 'string') def.valueLabels = [first, second];
  }
  const normalMin = readOptionalNumber(value.normalMin, `${label}的参考下限`);
  const normalMax = readOptionalNumber(value.normalMax, `${label}的参考上限`);
  const normalMin2 = readOptionalNumber(value.normalMin2, `${label}的第二参考下限`);
  const normalMax2 = readOptionalNumber(value.normalMax2, `${label}的第二参考上限`);
  if (normalMin !== undefined) def.normalMin = normalMin;
  if (normalMax !== undefined) def.normalMax = normalMax;
  if (normalMin2 !== undefined) def.normalMin2 = normalMin2;
  if (normalMax2 !== undefined) def.normalMax2 = normalMax2;
  return def;
}

function parseMeasurement(value: unknown, index: number): Measurement {
  const label = `第 ${index + 1} 条测量记录`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const row: Measurement = {
    id: readString(value.id, `${label}的 id`),
    metricId: readString(value.metricId, `${label}的 metricId`),
    value: readNumber(value.value, `${label}的数值`),
    measuredAt: readTimestamp(value.measuredAt, `${label}的测量时间`),
    tags: readTags(value.tags ?? [], label),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
  const value2 = readOptionalNumber(value.value2, `${label}的第二个数值`);
  if (value2 !== undefined) row.value2 = value2;
  if (typeof value.note === 'string' && value.note.trim()) row.note = value.note;
  return row;
}

function parseJournal(value: unknown, index: number): Journal {
  const label = `第 ${index + 1} 条日志`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const row: Journal = {
    id: readString(value.id, `${label}的 id`),
    content: readString(value.content, `${label}的正文`),
    tags: readTags(value.tags ?? [], label),
    createdAt: readTimestamp(value.createdAt, `${label}的创建时间`),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
  if (value.status === 'good' || value.status === 'ok' || value.status === 'bad') row.status = value.status;
  return row;
}

function parseDigest(value: unknown, index: number): DigestDoc {
  const label = `第 ${index + 1} 篇汇总文档`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const kind =
    value.kind === 'day' || value.kind === 'week' || value.kind === 'month' ? value.kind : 'custom';
  const periodStart = readString(value.periodStart, `${label}的区间开始`);
  const periodEnd = readString(value.periodEnd, `${label}的区间结束`);
  if (!isValidISODate(periodStart) || !isValidISODate(periodEnd)) {
    throw new Error(`${label}的区间日期格式不正确`);
  }
  const doc: DigestDoc = {
    id: readString(value.id, `${label}的 id`),
    kind,
    periodStart,
    periodEnd,
    title: readString(value.title, `${label}的标题`),
    content: typeof value.content === 'string' ? value.content : '',
    createdAt: readTimestamp(value.createdAt, `${label}的创建时间`),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
  if (typeof value.aiSummary === 'string' && value.aiSummary.trim()) doc.aiSummary = value.aiSummary;
  if (typeof value.aiModel === 'string' && value.aiModel.trim()) doc.aiModel = value.aiModel;
  return doc;
}

function parseSetting(value: unknown, index: number): SettingRecord {
  const label = `第 ${index + 1} 项设置`;
  if (!isRecord(value)) throw new Error(`${label}不是有效对象`);
  const key = readString(value.key, `${label}的键名`);
  return { key, value: value.value };
}

/** 完整校验；任何一项不合格都在写入前抛错。 */
export function validateBackup(input: unknown): ParsedBackup {
  if (!isRecord(input)) throw new Error('备份内容不是 JSON 对象');
  if (input.format !== BACKUP_FORMAT) throw new Error('这不是「健康簿」的备份文件（format 不匹配）');
  if (input.version !== BACKUP_VERSION) throw new Error(`不支持的备份版本：${String(input.version)}`);

  const arrays: Array<[keyof BackupSource, string]> = [
    ['metricDefs', '指标定义'],
    ['measurements', '测量记录'],
    ['journals', '健康日志'],
    ['digests', '汇总文档'],
    ['settings', '设置项'],
  ];
  for (const [field, name] of arrays) {
    if (!Array.isArray(input[field])) throw new Error(`备份缺少${name}列表（${field}）`);
  }

  const metricDefs = (input.metricDefs as unknown[]).map((item, index) => parseMetricDef(item, index));
  const measurements = (input.measurements as unknown[]).map((item, index) => parseMeasurement(item, index));
  const journals = (input.journals as unknown[]).map((item, index) => parseJournal(item, index));
  const digests = (input.digests as unknown[]).map((item, index) => parseDigest(item, index));
  const settings = (input.settings as unknown[])
    .map((item, index) => parseSetting(item, index))
    .filter((record) => record.key.length > 0);

  const metricIds = new Set(metricDefs.map((def) => def.id));
  for (const row of measurements) {
    if (!metricIds.has(row.metricId)) {
      throw new Error('备份中存在找不到对应指标的测量记录，已取消导入');
    }
  }

  return {
    metricDefs,
    measurements,
    journals,
    digests,
    settings: stripApiKey(settings),
  };
}

/** 单个事务内清空并写回；任一步失败整体回滚，旧数据保留。 */
export async function restoreBackup(db: HealthLogDatabase, parsed: ParsedBackup): Promise<RestoreResult> {
  return db.transaction(
    'rw',
    [db.metricDefs, db.measurements, db.journals, db.digests, db.settings],
    async () => {
      await db.metricDefs.clear();
      await db.measurements.clear();
      await db.journals.clear();
      await db.digests.clear();
      await db.settings.clear();
      await db.metricDefs.bulkPut(parsed.metricDefs);
      await db.measurements.bulkPut(parsed.measurements);
      await db.journals.bulkPut(parsed.journals);
      await db.digests.bulkPut(parsed.digests);
      await db.settings.bulkPut(parsed.settings);
      return {
        metricDefs: parsed.metricDefs.length,
        measurements: parsed.measurements.length,
        journals: parsed.journals.length,
        digests: parsed.digests.length,
        settings: parsed.settings.length,
      };
    },
  );
}

/** 浏览器下载一个文本文件（纯本地 Blob，不经过网络）。 */
export function downloadFile(filename: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
