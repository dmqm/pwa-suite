import { useState } from 'react';
import { deleteDigest, updateDigest, type DigestDoc } from '../db/db';
import { downloadFile } from '../lib/backup';
import { formatDateTimeCN } from '../lib/date';
import { Sheet } from './Sheet';

interface SnapshotSheetProps {
  doc: DigestDoc;
  onClose: () => void;
}

/** 已保存小结的查看 / 补充 / 导出 / 删除。正文按纯文本编辑与展示。 */
export function SnapshotSheet({ doc, onClose }: SnapshotSheetProps) {
  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.content);
  const [aiSummary, setAiSummary] = useState(doc.aiSummary ?? '');
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await updateDigest(doc.id, {
        title,
        content,
        aiSummary: aiSummary.trim() ? aiSummary : null,
      });
      setNotice({ kind: 'info', text: '已保存修改' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? `保存失败：${error.message}` : '保存失败' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`删除文档「${doc.title}」？其他健康数据不受影响。`)) return;
    await deleteDigest(doc.id);
    onClose();
  };

  const handleExport = () => {
    const aiSection = aiSummary.trim() ? `\n\n## AI 摘要\n\n${aiSummary.trim()}\n` : '\n';
    downloadFile(`${title.trim() || doc.title}.md`, 'text/markdown', `${content}${aiSection}`);
  };

  return (
    <Sheet title="文档快照" onClose={onClose}>
      <p className="card-hint">
        {doc.periodStart} 至 {doc.periodEnd} · 保存于 {formatDateTimeCN(doc.createdAt)}
        {doc.aiModel ? ` · AI 模型 ${doc.aiModel}` : ''}
      </p>

      <label className="form-group">
        <span className="form-label">标题</span>
        <input className="form-control" value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>

      <label className="form-group">
        <span className="form-label">正文（Markdown 纯文本，可补充观察）</span>
        <textarea
          className="form-control digest-body-input"
          rows={14}
          value={content}
          onChange={(event) => setContent(event.target.value)}
        />
      </label>

      <label className="form-group">
        <span className="form-label">AI 摘要（可选）</span>
        <textarea
          className="form-control digest-ai"
          rows={5}
          value={aiSummary}
          placeholder="为空表示这份文档没有 AI 摘要"
          onChange={(event) => setAiSummary(event.target.value)}
        />
      </label>

      {notice && <p className={`notice notice-${notice.kind}`}>{notice.text}</p>}

      <div className="card-actions">
        <button type="button" className="btn btn-primary" onClick={() => void handleSave()} disabled={busy}>
          {busy ? '保存中…' : '保存修改'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleExport}>
          导出 Markdown
        </button>
      </div>
      <div className="card-actions">
        <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleDelete()}>
          删除这份文档
        </button>
      </div>
    </Sheet>
  );
}
