import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteEntry, type DiaryPhoto } from '../db/db';
import { formatClock, formatDateCN, weekdayCN } from '../lib/date';
import { MOODS, WEATHERS, findMark } from '../lib/marks';
import { PhotoThumb } from './PhotoThumb';

interface EntryDetailProps {
  entryId: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  onDeleted: () => void;
}

export function EntryDetail({ entryId, onClose, onEdit, onDeleted }: EntryDetailProps) {
  const entry = useLiveQuery(() => db.entries.get(entryId), [entryId]);
  const photos = useLiveQuery(
    () => db.photos.where('entryId').equals(entryId).toArray(),
    [entryId],
    [] as DiaryPhoto[],
  );
  const [preview, setPreview] = useState<DiaryPhoto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm('删除这篇日记？日记中的图片会一起删除，且无法恢复。')) return;
    setDeleting(true);
    try {
      await deleteEntry(entryId);
      onDeleted();
    } catch {
      setDeleting(false);
      window.alert('删除失败，请重试');
    }
  };

  const mood = entry ? findMark(MOODS, entry.mood) : undefined;
  const weather = entry ? findMark(WEATHERS, entry.weather) : undefined;

  return (
    <>
      <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="日记详情" onClick={onClose}>
        <article className="sheet detail-sheet" onClick={(event) => event.stopPropagation()}>
          <div className="sheet-handle" />

          {!entry ? (
            <p className="detail-loading">正在加载…</p>
          ) : (
            <>
              <header className="detail-head">
                <div>
                  <h2 className="detail-date">{formatDateCN(entry.date)}</h2>
                  <p className="detail-sub">
                    {weekdayCN(entry.date)} · {formatClock(entry.createdAt)} 记录
                  </p>
                </div>
                <button type="button" className="text-button" onClick={onClose}>
                  关闭
                </button>
              </header>

              {(mood || weather) && (
                <div className="entry-marks">
                  {mood && (
                    <span className="mark">
                      {mood.emoji} {mood.label}
                    </span>
                  )}
                  {weather && (
                    <span className="mark">
                      {weather.emoji} {weather.label}
                    </span>
                  )}
                </div>
              )}

              <p className="detail-content">{entry.content}</p>

              {entry.tags.length > 0 && (
                <div className="entry-tags">
                  {entry.tags.map((tag) => (
                    <span key={tag} className="tag">#{tag}</span>
                  ))}
                </div>
              )}

              {photos.length > 0 && (
                <div className="photo-grid">
                  {photos.map((photo) => (
                    <PhotoThumb key={photo.id} blob={photo.blob} onClick={() => setPreview(photo)} />
                  ))}
                </div>
              )}

              <footer className="detail-actions">
                <button type="button" className="btn btn-secondary" onClick={() => onEdit(entry.id)}>
                  编辑
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? '删除中…' : '删除'}
                </button>
              </footer>
            </>
          )}
        </article>
      </div>

      {preview && (
        <div className="photo-viewer" onClick={() => setPreview(null)}>
          <PhotoThumb
            key={preview.id}
            blob={preview.blob}
            className="photo-viewer-image"
            alt="图片大图"
          />
          <p className="photo-viewer-hint">点击任意处关闭</p>
        </div>
      )}
    </>
  );
}
