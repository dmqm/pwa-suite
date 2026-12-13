/**
 * 规则驱动的健康小结：输入定义、记录、日志与区间，输出结构化结果与 Markdown。
 *
 * 约束：除 date/stats/tags 这三个同样无运行时依赖的本地模块外，不 import 任何东西；
 * 对 db 只用 `import type`，保持可被 Node 直接动态 import 断言。
 */
import type { Journal, JournalStatus, Measurement, MetricDef } from '../db/db.ts';
import {
  formatDateTimeCN,
  isWithin,
  previousRange,
  rangeLength,
  rangeTitle,
  timestampToISODate,
  type DateRange,
  type RangeKind,
} from './date.ts';
import {
  formatNumber,
  formatSigned,
  summarizeMetric,
  type MetricSummary,
  type SeriesSummary,
} from './stats.ts';
import { STATUS_LABELS } from './tags.ts';

export const DIGEST_EMPTY_TEXT = '该区间暂无记录。';
export const EXCERPT_LIMIT = 5;
export const EXCERPT_LENGTH = 80;

export interface DigestInput {
  defs: MetricDef[];
  measurements: Measurement[];
  journals: Journal[];
  range: DateRange;
  kind?: RangeKind;
  /** 生成时间（ISO），测试时可固定 */
  now?: string;
}

export interface DigestExcerpt {
  at: string;
  text: string;
  tags: string[];
  status?: JournalStatus;
}

export interface DigestJournalResult {
  count: number;
  tagCounts: Array<{ tag: string; count: number }>;
  statusCounts: Record<JournalStatus, number>;
  excerpts: DigestExcerpt[];
}

export interface DigestMetricResult {
  def: MetricDef;
  summary: MetricSummary;
}

export interface DigestResult {
  kind: RangeKind;
  period: DateRange;
  title: string;
  generatedAt: string;
  hasData: boolean;
  metrics: DigestMetricResult[];
  journal: DigestJournalResult;
  markdown: string;
}

/** 折叠所有空白并截断到 limit 字，超长补省略号。 */
export function truncateText(text: string, limit = EXCERPT_LENGTH): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= limit) return flat;
  return `${flat.slice(0, limit)}…`;
}

function describeReference(summary: SeriesSummary): string {
  const reference = summary.reference;
  if (!reference) return '';
  if (reference.min !== undefined && reference.max !== undefined) {
    return `${formatNumber(reference.min)}–${formatNumber(reference.max)}`;
  }
  if (reference.min !== undefined) return `≥ ${formatNumber(reference.min)}`;
  if (reference.max !== undefined) return `≤ ${formatNumber(reference.max)}`;
  return '';
}

function seriesLine(summary: SeriesSummary, label?: string): string {
  const prefix = label ? `${label}：` : '';
  const parts: string[] = [
    `${prefix}记录 ${summary.count} 次，平均 ${formatNumber(summary.mean)}，最低 ${formatNumber(summary.min)}，最高 ${formatNumber(summary.max)}，最新 ${formatNumber(summary.latest)}（${formatDateTimeCN(summary.latestAt)}）`,
  ];
  if (summary.previousMean !== null && summary.change !== null) {
    const percent = summary.changePercent === null ? '' : `（${formatSigned(summary.changePercent)}%）`;
    parts.push(`较上一区间（均值 ${formatNumber(summary.previousMean)}）${formatSigned(summary.change)}${percent}`);
  } else {
    parts.push('上一区间无记录，暂无对比');
  }
  const reference = describeReference(summary);
  if (reference) {
    parts.push(`超出参考范围 ${summary.outOfRange} 次（参考 ${reference}）`);
  }
  return parts.join('；');
}

function metricMarkdownLines(metric: DigestMetricResult): string[] {
  const { def, summary } = metric;
  const lines: string[] = [`### ${def.name}（${def.unit}）`, ''];
  if (summary.primary) {
    lines.push(`- ${seriesLine(summary.primary, summary.secondary ? def.valueLabels?.[0] : undefined)}`);
  }
  if (summary.secondary) {
    lines.push(`- ${seriesLine(summary.secondary, def.valueLabels?.[1])}`);
  }
  lines.push('');
  return lines;
}

function statusDistributionText(statusCounts: Record<JournalStatus, number>, total: number): string {
  const parts: string[] = [];
  let marked = 0;
  for (const status of ['good', 'ok', 'bad'] as JournalStatus[]) {
    const count = statusCounts[status];
    marked += count;
    if (count > 0) parts.push(`${STATUS_LABELS[status]} ${count}`);
  }
  if (parts.length === 0) return `状态分布：${total} 条均未标记`;
  const unmarked = total - marked;
  const tail = unmarked > 0 ? `、未标记 ${unmarked}` : '';
  return `状态分布：${parts.join('、')}${tail}`;
}

function journalMarkdownLines(journal: DigestJournalResult): string[] {
  const lines: string[] = ['## 健康日志', ''];
  if (journal.count === 0) {
    lines.push('- 该区间没有健康日志', '');
    return lines;
  }
  lines.push(`- 共 ${journal.count} 条日志`);
  lines.push(`- ${statusDistributionText(journal.statusCounts, journal.count)}`);
  if (journal.tagCounts.length > 0) {
    const tagText = journal.tagCounts.map((item) => `${item.tag} ${item.count}`).join('、');
    lines.push(`- 标签分布：${tagText}`);
  }
  if (journal.excerpts.length > 0) {
    lines.push(`- 最近 ${journal.excerpts.length} 条摘录：`);
    for (const excerpt of journal.excerpts) {
      const meta: string[] = [];
      if (excerpt.tags.length > 0) meta.push(`#${excerpt.tags.join(' #')}`);
      if (excerpt.status) meta.push(STATUS_LABELS[excerpt.status]);
      const suffix = meta.length > 0 ? `（${meta.join(' · ')}）` : '';
      lines.push(`  - ${formatDateTimeCN(excerpt.at)}：${excerpt.text}${suffix}`);
    }
  }
  lines.push('');
  return lines;
}

/** 生成一次健康小结（不落库）。 */
export function buildDigest(input: DigestInput): DigestResult {
  const { defs, measurements, journals, range } = input;
  const kind: RangeKind = input.kind ?? 'custom';
  const generatedAt = input.now ?? new Date().toISOString();
  const title = `${rangeTitle(range, kind)}健康小结`;

  const previous = previousRange(range);
  const currentMeasurements = measurements.filter((row) => isWithin(timestampToISODate(row.measuredAt), range));
  const previousMeasurements = measurements.filter((row) =>
    isWithin(timestampToISODate(row.measuredAt), previous),
  );
  const currentJournals = journals.filter((row) => isWithin(timestampToISODate(row.createdAt), range));

  const metrics: DigestMetricResult[] = [];
  for (const def of defs) {
    const summary = summarizeMetric(def, currentMeasurements, previousMeasurements);
    if (summary.recordCount > 0) metrics.push({ def, summary });
  }
  metrics.sort((a, b) => a.def.order - b.def.order || a.def.name.localeCompare(b.def.name, 'zh-Hans-CN'));

  const tagCounts = new Map<string, number>();
  const statusCounts: Record<JournalStatus, number> = { good: 0, ok: 0, bad: 0 };
  for (const journal of currentJournals) {
    for (const tag of journal.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    if (journal.status) statusCounts[journal.status] += 1;
  }

  const excerpts: DigestExcerpt[] = [...currentJournals]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, EXCERPT_LIMIT)
    .map((journal) => {
      const excerpt: DigestExcerpt = {
        at: journal.createdAt,
        text: truncateText(journal.content),
        tags: journal.tags,
      };
      if (journal.status) excerpt.status = journal.status;
      return excerpt;
    });

  const journal: DigestJournalResult = {
    count: currentJournals.length,
    tagCounts: Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-Hans-CN')),
    statusCounts,
    excerpts,
  };

  const hasData = metrics.length > 0 || journal.count > 0;

  const lines: string[] = [`# ${title}`, ''];
  lines.push(`> 区间：${range.start} 至 ${range.end}（${rangeLength(range)} 天）`);
  lines.push(`> 生成时间：${formatDateTimeCN(generatedAt)}`);
  lines.push('> 本小结由本地规则自动汇总，不构成医疗建议。');
  lines.push('');

  if (!hasData) {
    lines.push('## 概览', '', DIGEST_EMPTY_TEXT, '');
  } else {
    lines.push('## 指标统计', '');
    if (metrics.length === 0) {
      lines.push('- 该区间没有指标记录', '');
    } else {
      for (const metric of metrics) lines.push(...metricMarkdownLines(metric));
    }
    lines.push(...journalMarkdownLines(journal));
  }

  return {
    kind,
    period: range,
    title,
    generatedAt,
    hasData,
    metrics,
    journal,
    markdown: lines.join('\n'),
  };
}

/** 供界面显示的一句概览。 */
export function digestHeadline(result: DigestResult): string {
  if (!result.hasData) return DIGEST_EMPTY_TEXT;
  const parts: string[] = [];
  if (result.metrics.length > 0) parts.push(`${result.metrics.length} 个指标`);
  parts.push(`${result.journal.count} 条日志`);
  return `共 ${parts.join('、')}`;
}
