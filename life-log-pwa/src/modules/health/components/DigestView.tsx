import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { db, saveDigest, getAiSettings } from '../db/db';
import { DEFAULT_AI_SETTINGS, isAiReady, normalizeAiError, requestAiSummary } from '../lib/ai';
import { downloadFile } from '../lib/backup';
import {
  DIGEST_EMPTY_TEXT,
  buildDigest,
  digestHeadline,
  type DigestResult,
} from '../lib/digest';
import {
  addDays,
  formatDateTimeCN,
  rangeFor,
  rangeLength,
  rangeTitle,
  shiftAnchor,
  todayISO,
  type RangeKind,
} from '../lib/date';
import { formatNumber, formatSigned, type SeriesSummary } from '../lib/stats';
import { STATUS_LABELS } from '../lib/tags';
import { SnapshotSheet } from './SnapshotSheet';

const KIND_OPTIONS: Array<{ value: RangeKind; label: string }> = [
  { value: 'day', label: '日' },
  { value: 'week', label: '周' },
  { value: 'month', label: '月' },
  { value: 'custom', label: '自定义' },
];

type Notice = { kind: 'info' | 'error'; text: string } | null;

function SeriesLine({ label, summary }: { label?: string; summary: SeriesSummary }) {
  const change =
    summary.change === null
      ? '上一等长区间无记录'
      : `较上一区间 ${formatSigned(summary.change)}${summary.changePercent !== null ? `（${formatSigned(summary.changePercent)}%）` : ''}`;
  const range = summary.reference ? `超出参考 ${summary.outOfRange} 次` : null;
  return (
    <div className="series-line">
      <p className="series-main">
        {label ? `${label}：` : ''}
        {summary.count} 次 · 均值 {formatNumber(summary.mean)} · 范围 {formatNumber(summary.min)}–
        {formatNumber(summary.max)} · 最新 {formatNumber(summary.latest)}
      </p>
      <p className="series-sub">
        最新记录 {formatDateTimeCN(summary.latestAt)}；{change}
        {range ? `；${range}` : ''}
      </p>
    </div>
  );
}

function MetricBlock({ result }: { result: DigestResult['metrics'][number] }) {
  const labels = result.def.valueLabels;
  return (
    <div className="metric-block">
      <h3 className="sub-title">
        {result.def.name}
        <span className="card-unit">{result.def.unit}</span>
      </h3>
      {result.summary.primary && (
        <SeriesLine label={result.summary.secondary ? labels?.[0] : undefined} summary={result.summary.primary} />
      )}
      {result.summary.secondary && (
        <SeriesLine label={labels?.[1] ?? '第二个数值'} summary={result.summary.secondary} />
      )}
    </div>
  );
}

/** 汇总页：周期选择 → 自动预览 → 保存快照 / 导出 / 可选 AI 摘要。 */
export function DigestView() {
  const defs = useLiveQuery(() => db.metricDefs.orderBy('order').toArray(), [], []);
  const measurements = useLiveQuery(() => db.measurements.toArray(), [], []);
  const journals = useLiveQuery(() => db.journals.orderBy('createdAt').reverse().toArray(), [], []);
  const snapshots = useLiveQuery(() => db.digests.orderBy('createdAt').reverse().toArray(), [], []);
  const aiSettings = useLiveQuery(() => getAiSettings(), [], DEFAULT_AI_SETTINGS);

  const [kind, setKind] = useState<RangeKind>('week');
  const [anchor, setAnchor] = useState(todayISO());
  const [customStart, setCustomStart] = useState(addDays(todayISO(), -6));
  const [customEnd, setCustomEnd] = useState(todayISO());
  const [title, setTitle] = useState('');
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const [aiState, setAiState] = useState<{ key: string; text: string }>({ key: '', text: '' });
  const [aiBusy, setAiBusy] = useState(false);
  const [showMarkdown, setShowMarkdown] = useState(false);
  const [openDocId, setOpenDocId] = useState<string | null>(null);

  const range = useMemo(
    () => rangeFor(kind, anchor, { start: customStart, end: customEnd }),
    [kind, anchor, customStart, customEnd],
  );

  const digest = useMemo(
    () => buildDigest({ defs, measurements, journals, range, kind }),
    [defs, measurements, journals, range, kind],
  );

  const rangeKey = `${kind}:${range.start}:${range.end}`;
  const aiText = aiState.key === rangeKey ? aiState.text : '';
  const setAiText = (text: string) => setAiState({ key: rangeKey, text });

  const openDoc = snapshots.find((doc) => doc.id === openDocId) ?? null;
  const aiReady = isAiReady(aiSettings);

  const handleSave = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await saveDigest({
        kind,
        periodStart: digest.period.start,
        periodEnd: digest.period.end,
        title: title.trim() || digest.title,
        content: digest.markdown,
        aiSummary: aiText.trim() || undefined,
        aiModel: aiText.trim() ? aiSettings.model : undefined,
      });
      setTitle('');
      setNotice({ kind: 'info', text: '已保存为文档快照，可在下方「已保存的文档」查看或补充。' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? `保存失败：${error.message}` : '保存失败' });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    const aiSection = aiText.trim() ? `\n\n## AI 摘要\n\n${aiText.trim()}\n` : '\n';
    downloadFile(`${digest.title}.md`, 'text/markdown', `${digest.markdown}${aiSection}`);
  };

  const handleAi = async () => {
    setAiBusy(true);
    setNotice(null);
    try {
      const text = await requestAiSummary(aiSettings, digest);
      setAiText(text);
      setNotice({ kind: 'info', text: `AI 摘要已生成（${aiSettings.model}），可编辑后再保存快照。` });
    } catch (error) {
      setNotice({ kind: 'error', text: `AI 摘要失败：${normalizeAiError(error)}` });
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="stack">
      <section className="section-card">
        <h2 className="card-title">汇总周期</h2>
        <div className="segmented" role="group" aria-label="汇总周期">
          {KIND_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`segment ${option.value === kind ? 'segment-active' : ''}`}
              onClick={() => setKind(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {kind === 'custom' ? (
          <div className="filter-row">
            <label className="date-field">
              从
              <input
                type="date"
                value={customStart}
                onChange={(event) => setCustomStart(event.target.value)}
              />
            </label>
            <label className="date-field">
              到
              <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
            </label>
          </div>
        ) : (
          <div className="period-nav">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAnchor(shiftAnchor(kind, anchor, -1))}
            >
              <ChevronLeft size={15} aria-hidden="true" />
              上一{kind === 'day' ? '天' : kind === 'week' ? '周' : '月'}
            </button>
            <span className="period-label">{rangeTitle(range, kind)}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAnchor(shiftAnchor(kind, anchor, 1))}
            >
              下一{kind === 'day' ? '天' : kind === 'week' ? '周' : '月'}
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        <p className="card-hint">
          区间 {range.start} 至 {range.end}（{rangeLength(range)} 天）· 打开本页即按此区间自动汇总，不落库。
        </p>
      </section>

      <section className="section-card">
        <div className="card-head">
          <h2 className="card-title">汇总预览</h2>
          <span className="card-hint">{digestHeadline(digest)}</span>
        </div>

        {!digest.hasData ? (
          <div className="empty-state empty-state--compact">
            <div className="empty-icon" aria-hidden="true">
              <FileText size={22} />
            </div>
            <p className="empty-title">该区间还没有可汇总的记录</p>
            <p className="empty-hint">{DIGEST_EMPTY_TEXT}</p>
          </div>
        ) : (
          <>
            {digest.metrics.length === 0 ? (
              <p className="empty-inline">该区间没有指标记录。</p>
            ) : (
              digest.metrics.map((metric) => <MetricBlock key={metric.def.id} result={metric} />)
            )}

            <div className="metric-block">
              <h3 className="sub-title">健康日志</h3>
              {digest.journal.count === 0 ? (
                <p className="empty-inline">该区间没有健康日志。</p>
              ) : (
                <>
                  <p className="series-main">共 {digest.journal.count} 条日志</p>
                  <div className="chip-row chip-row-tight">
                    {(['good', 'ok', 'bad'] as const).map((status) =>
                      digest.journal.statusCounts[status] > 0 ? (
                        <span key={status} className={`status-pill status-${status}`}>
                          {STATUS_LABELS[status]} {digest.journal.statusCounts[status]}
                        </span>
                      ) : null,
                    )}
                    {digest.journal.tagCounts.map((item) => (
                      <span key={item.tag} className="tag">
                        #{item.tag} {item.count}
                      </span>
                    ))}
                  </div>
                  {digest.journal.excerpts.length > 0 && (
                    <ul className="excerpt-list">
                      {digest.journal.excerpts.map((excerpt, index) => (
                        <li key={`${excerpt.at}-${index}`}>
                          <span className="excerpt-time">{formatDateTimeCN(excerpt.at)}</span>
                          <span className="excerpt-text">{excerpt.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </>
        )}

        {showMarkdown && <pre className="digest-body">{digest.markdown}</pre>}
        <div className="card-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowMarkdown(!showMarkdown)}>
            {showMarkdown ? '收起 Markdown 原文' : '查看 Markdown 原文'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExport}>
            导出 Markdown
          </button>
        </div>
      </section>

      <section className="section-card">
        <h2 className="card-title">保存为文档</h2>
        <label className="form-group">
          <span className="form-label">标题（留空用默认）</span>
          <input
            className="form-control"
            value={title}
            placeholder={digest.title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <button type="button" className="btn btn-primary" onClick={() => void handleSave()} disabled={busy}>
          {busy ? '保存中…' : '保存为文档快照'}
        </button>
        <p className="card-hint">同一区间可以保存多份快照，已有文档不会被覆盖。</p>
      </section>

      {aiReady && (
        <section className="section-card">
          <h2 className="card-title">AI 摘要（可选）</h2>
          <p className="card-hint">
            模型 {aiSettings.model} ·{' '}
            {aiSettings.includeJournalText ? '会附带日志原文摘录' : '只发送汇总统计，不含日志原文'} ·
            点击按钮才会发起请求
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleAi()}
            disabled={aiBusy || !digest.hasData}
          >
            {aiBusy ? '生成中…' : '生成 AI 摘要'}
          </button>
          {!digest.hasData && <p className="card-hint">该区间没有数据，先记录再生成摘要。</p>}
          {aiText && (
            <>
              <label className="form-group">
                <span className="form-label">AI 摘要（可编辑）</span>
                <textarea
                  className="form-control digest-ai"
                  rows={6}
                  value={aiText}
                  onChange={(event) => setAiText(event.target.value)}
                />
              </label>
              <button type="button" className="text-button" onClick={() => setAiText('')}>
                清空 AI 摘要
              </button>
            </>
          )}
        </section>
      )}

      <section className="section-card">
        <h2 className="card-title">已保存的文档</h2>
        {snapshots.length === 0 ? (
          <p className="empty-inline">还没有保存过快照。</p>
        ) : (
          <ul className="snapshot-list">
            {snapshots.map((doc) => (
              <li key={doc.id} className="snapshot-item">
                <div>
                  <p className="snapshot-title">{doc.title}</p>
                  <p className="snapshot-meta">
                    {doc.periodStart} 至 {doc.periodEnd} · 保存于 {formatDateTimeCN(doc.createdAt)}
                    {doc.aiSummary ? ' · 含 AI 摘要' : ''}
                  </p>
                </div>
                <button type="button" className="text-button" onClick={() => setOpenDocId(doc.id)}>
                  打开
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {notice && (
        <p
          className={`notice notice-${notice.kind}`}
          role={notice.kind === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      )}

      {openDoc && <SnapshotSheet doc={openDoc} onClose={() => setOpenDocId(null)} />}
    </div>
  );
}
