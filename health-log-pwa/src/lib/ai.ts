/**
 * 可选的 OpenAI 兼容 AI 摘要。
 *
 * - 只有用户显式点击才会发起请求，且只发往用户自己配置的 Base URL。
 * - `includeJournalText` 默认 false：默认只发汇总统计，日志原文需用户另行打开。
 * - API Key 只存在本地设置里，不打印、不回显明文、不进备份。
 *
 * 约束：本模块无运行时依赖（便于 Node 直接 import 测试 payload 构建）。
 */
import type { DigestResult } from './digest.ts';
import { formatDateTimeCN } from './date.ts';
import { formatNumber, formatSigned, type MetricSummary } from './stats.ts';
import { STATUS_LABELS } from './tags.ts';
import type { JournalStatus } from '../db/db.ts';

export const AI_TIMEOUT_MS = 30000;

/** settings 表里存 AI 配置的键名（备份导出时要剔除其中的 apiKey）。 */
export const AI_SETTINGS_KEY = 'ai';

export interface AiSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
  apiKey: string;
  /** true = 随请求附上日志原文摘录；默认 false（只发汇总统计） */
  includeJournalText: boolean;
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: false,
  baseUrl: '',
  model: '',
  apiKey: '',
  includeJournalText: false,
};

export interface AiMessage {
  role: 'system' | 'user';
  content: string;
}

export class AiRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiRequestError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 把 IndexedDB 里读出的任意值归一到合法配置，字段缺失走默认值。 */
export function normalizeAiSettings(raw: unknown): AiSettings {
  if (!isRecord(raw)) return { ...DEFAULT_AI_SETTINGS };
  const baseUrl = typeof raw.baseUrl === 'string' ? raw.baseUrl : '';
  const model = typeof raw.model === 'string' ? raw.model : '';
  const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey : '';
  return {
    enabled: raw.enabled === true,
    baseUrl: baseUrl.trim(),
    model: model.trim(),
    apiKey: apiKey.trim(),
    includeJournalText: raw.includeJournalText === true,
  };
}

/** 掩码显示：`sk-****1234`；太短只显示 `****`。 */
export function maskApiKey(apiKey: string): string {
  const key = apiKey.trim();
  if (!key) return '';
  const tail = key.slice(-4);
  const head = key.startsWith('sk-') ? 'sk-' : '';
  return `${head}****${tail}`;
}

/** 三项配置齐备且总开关打开时才算「就绪」，汇总页才出现 AI 入口。 */
export function isAiReady(settings: AiSettings): boolean {
  return (
    settings.enabled &&
    settings.baseUrl.trim().length > 0 &&
    settings.model.trim().length > 0 &&
    settings.apiKey.trim().length > 0
  );
}

function seriesText(metric: MetricSummary, labels?: [string, string]): string {
  const parts: string[] = [];
  const addSeries = (label: string | undefined, series: MetricSummary['primary']) => {
    if (!series) return;
    const head = label ? `${label}：` : '';
    const trend =
      series.previousMean !== null && series.change !== null
        ? `较上一等长区间均值 ${formatNumber(series.previousMean)} 变化 ${formatSigned(series.change)}`
        : '上一等长区间无记录';
    const range = series.reference !== null ? `，超出参考范围 ${series.outOfRange} 次` : '';
    parts.push(
      `${head}记录 ${series.count} 次，均值 ${formatNumber(series.mean)}，最低 ${formatNumber(series.min)}，最高 ${formatNumber(series.max)}，最新 ${formatNumber(series.latest)}（${trend}${range}）`,
    );
  };
  const primaryLabel = metric.secondary ? (labels?.[0] ?? '第一个数值') : undefined;
  addSeries(primaryLabel, metric.primary);
  if (metric.secondary) addSeries(labels?.[1] ?? '第二个数值', metric.secondary);
  return parts.join('；');
}

function statusDistribution(statusCounts: Record<JournalStatus, number>, total: number): string {
  const parts: string[] = [];
  for (const status of ['good', 'ok', 'bad'] as JournalStatus[]) {
    if (statusCounts[status] > 0) parts.push(`${STATUS_LABELS[status]} ${statusCounts[status]}`);
  }
  if (parts.length === 0) return `${total} 条均未标记`;
  return parts.join('、');
}

/**
 * 只发送内容的纯文本版本。`includeJournalText` 为 false 时不包含任何日志正文
 * （包括摘录），只保留条数、状态与标签分布。
 */
export function buildAiPayload(result: DigestResult, includeJournalText: boolean): string {
  const lines: string[] = [];
  lines.push(`周期：${result.period.start} 至 ${result.period.end}`);
  lines.push('');

  if (result.metrics.length === 0) {
    lines.push('指标统计：该区间没有指标记录');
  } else {
    lines.push('指标统计：');
    for (const metric of result.metrics) {
      lines.push(
        `- ${metric.def.name}（${metric.def.unit}）：${seriesText(metric.summary, metric.def.valueLabels)}`,
      );
    }
  }
  lines.push('');

  if (result.journal.count === 0) {
    lines.push('健康日志：该区间没有日志');
  } else {
    lines.push(
      `健康日志：共 ${result.journal.count} 条，状态分布 ${statusDistribution(result.journal.statusCounts, result.journal.count)}`,
    );
    if (result.journal.tagCounts.length > 0) {
      lines.push(`标签分布：${result.journal.tagCounts.map((item) => `${item.tag} ${item.count}`).join('、')}`);
    }
    if (includeJournalText) {
      lines.push('日志摘录：');
      for (const excerpt of result.journal.excerpts) {
        const meta = excerpt.tags.length > 0 ? `（${excerpt.tags.join('、')}）` : '';
        lines.push(`- ${formatDateTimeCN(excerpt.at)}：${excerpt.text}${meta}`);
      }
    }
  }

  return lines.join('\n');
}

/** 组装 OpenAI 兼容接口的 messages。 */
export function buildAiMessages(result: DigestResult, includeJournalText: boolean): AiMessage[] {
  return [
    {
      role: 'system',
      content:
        '你是一名健康记录整理助手。请仅根据用户提供的健康记录汇总，用简体中文写一段 150 字以内的阶段性小结，概括指标趋势与值得注意的记录。不要做医疗诊断、不要给出用药建议、不要编造数据中不存在的数值。',
    },
    {
      role: 'user',
      content: buildAiPayload(result, includeJournalText),
    },
  ];
}

function describeHttpError(status: number): string {
  if (status === 401 || status === 403) return `接口返回 ${status}：API Key 无效或没有访问权限`;
  if (status === 404) return '接口返回 404：Base URL 可能不正确（应填到 /v1 这类兼容前缀）';
  if (status === 429) return '接口返回 429：请求过于频繁或额度已用尽';
  if (status >= 500) return `接口返回 ${status}：服务端错误，请稍后再试`;
  return `接口返回 ${status}：请求未被接受`;
}

/** 统一把异常转成一句可读中文原因；绝不拼接 Key。 */
export function normalizeAiError(error: unknown): string {
  if (error instanceof AiRequestError) return error.message;
  if (error instanceof DOMException && error.name === 'AbortError') {
    return `请求超时（${AI_TIMEOUT_MS / 1000} 秒），规则汇总不受影响`;
  }
  if (error instanceof Error) {
    if (error.name === 'AbortError') return `请求超时（${AI_TIMEOUT_MS / 1000} 秒），规则汇总不受影响`;
    if (error instanceof TypeError) return '无法连接到接口地址，请检查网络与 Base URL';
    if (error.message.trim()) return error.message;
  }
  return 'AI 请求失败，请检查网络与接口配置';
}

function endpointOf(baseUrl: string): string {
  return `${baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
}

/**
 * 发起一次 AI 摘要请求。只有调用方显式触发时才会执行；失败时抛错，
 * 由调用方展示原因，不触碰任何已保存数据。
 */
export async function requestAiSummary(
  settings: AiSettings,
  result: DigestResult,
  options?: { includeJournalText?: boolean; timeoutMs?: number },
): Promise<string> {
  if (!settings.baseUrl.trim() || !settings.model.trim() || !settings.apiKey.trim()) {
    throw new AiRequestError('AI 配置不完整：需要 Base URL、模型与 API Key');
  }
  const includeJournalText = options?.includeJournalText ?? settings.includeJournalText;
  const timeoutMs = options?.timeoutMs ?? AI_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(endpointOf(settings.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages: buildAiMessages(result, includeJournalText),
        temperature: 0.3,
      }),
      signal: controller.signal,
    });

    if (!response.ok) throw new AiRequestError(describeHttpError(response.status));

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new AiRequestError('接口返回的不是合法 JSON');
    }

    const content = isRecord(data)
      ? (data as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content
      : undefined;
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new AiRequestError('接口返回内容为空或格式不正确');
    }
    return content.trim();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AiRequestError(`请求超时（${timeoutMs / 1000} 秒），规则汇总不受影响`);
    }
    throw new AiRequestError(normalizeAiError(error));
  } finally {
    clearTimeout(timer);
  }
}
