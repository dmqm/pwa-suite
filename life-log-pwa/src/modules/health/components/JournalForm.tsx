import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { createJournal, db, updateJournal, type Journal, type JournalStatus } from '../db/db';
import { JOURNAL_STATUS_OPTIONS, PRESET_JOURNAL_TAGS } from '../lib/tags';
import { Sheet } from './Sheet';
import { TagPicker } from './TagPicker';

interface JournalFormProps {
  journal: Journal | null;
  onClose: () => void;
}

/** 新建 / 编辑健康日志。文本框就是普通多行输入，语音交给手机输入法。 */
export function JournalForm({ journal, onClose }: JournalFormProps) {
  const [content, setContent] = useState(journal?.content ?? '');
  const [status, setStatus] = useState<JournalStatus | ''>(journal?.status ?? '');
  const [tags, setTags] = useState<string[]>(journal?.tags ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tagOptions = useLiveQuery(
    async () => {
      const rows = await db.journals.toArray();
      const set = new Set<string>(PRESET_JOURNAL_TAGS);
      for (const row of rows) for (const tag of row.tags) set.add(tag);
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
    },
    [],
    PRESET_JOURNAL_TAGS,
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!content.trim()) {
      setError('请先写点内容');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const input = { content, tags, status: status || undefined };
      if (journal) await updateJournal(journal.id, input);
      else await createJournal(input);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={journal ? '编辑日志' : '新建日志'} onClose={onClose}>
      <form className="stack" onSubmit={handleSubmit}>
        <label className="form-group">
          <span className="form-label">内容</span>
          <textarea
            className="form-control content-input"
            rows={6}
            value={content}
            placeholder="症状、用药、饮食、睡眠都可以记。手机输入法切到语音即可口述。"
            onChange={(event) => setContent(event.target.value)}
            autoFocus
          />
        </label>

        <label className="form-group">
          <span className="form-label">状态</span>
          <select
            className="form-control"
            value={status}
            onChange={(event) => setStatus(event.target.value as JournalStatus | '')}
          >
            <option value="">未标记</option>
            {JOURNAL_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <div className="form-group">
          <span className="form-label">标签</span>
          <TagPicker available={tagOptions} selected={tags} onChange={setTags} />
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {journal ? '保存修改' : '保存日志'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            取消
          </button>
        </div>
      </form>
    </Sheet>
  );
}
