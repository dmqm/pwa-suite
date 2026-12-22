import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { X } from 'lucide-react';
import {
  advanceEpisode,
  db,
  deleteVideo,
  STATUS_LABELS,
  TYPE_LABELS,
} from '../db/db';
import { formatDateCN } from '../lib/date';
import { genreLabel } from '../lib/genres';
import { seriesTotals, sortSeasons } from '../lib/progress';
import { PosterThumb } from './PosterThumb';
import { useModalBehavior } from '../../../lib/useModalBehavior';

interface VideoDetailProps {
  videoId: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  onDeleted: () => void;
}

export function VideoDetail({ videoId, onClose, onEdit, onDeleted }: VideoDetailProps) {
  const video = useLiveQuery(() => db.videos.get(videoId), [videoId]);
  const poster = useLiveQuery(
    () => db.posters.where('videoId').equals(videoId).first(),
    [videoId],
  );
  const [advancing, setAdvancing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const dialogRef = useModalBehavior<HTMLElement>(onClose);

  const handleNext = async () => {
    setAdvancing(true);
    setMessage('');
    try {
      const result = await advanceEpisode(videoId);
      setMessage(result.message);
    } catch {
      setMessage('操作失败，请重试');
    } finally {
      setAdvancing(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('删除这条记录？它的海报会一起删除，且无法恢复。')) return;
    setDeleting(true);
    try {
      await deleteVideo(videoId);
      onDeleted();
    } catch {
      setDeleting(false);
      window.alert('删除失败，请重试');
    }
  };

  const totals = seriesTotals(video?.seasons);

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <article
        ref={dialogRef}
        className="sheet detail-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={video ? `影视详情：${video.title}` : '影视详情'}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />

        {!video ? (
          <p className="detail-loading">正在加载…</p>
        ) : (
          <>
            <header className="detail-head">
              <div>
                <h2 className="detail-title">{video.title}</h2>
                <p className="detail-sub">
                  {TYPE_LABELS[video.type]}
                  {video.year !== undefined ? ` · ${video.year} 年` : ''}
                  {' · '}
                  {STATUS_LABELS[video.status]}
                </p>
              </div>
              <button type="button" className="ll-icon-btn" aria-label="关闭" onClick={onClose}>
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="detail-hero">
              <PosterThumb blob={poster?.blob} title={video.title} className="detail-poster" />
              <div className="detail-facts">
                <div className="fact">
                  <span className="fact-label">评分</span>
                  <span className={`fact-value ${video.rating === undefined ? 'fact-muted' : 'fact-rating'}`}>
                    {video.rating === undefined ? '未评分' : `${video.rating.toFixed(1)} 分`}
                  </span>
                </div>
                <div className="fact">
                  <span className="fact-label">观看日期</span>
                  <span className={`fact-value ${video.watchedAt ? '' : 'fact-muted'}`}>
                    {video.watchedAt ? formatDateCN(video.watchedAt) : '未填写'}
                  </span>
                </div>
                {video.type === 'series' && (
                  <div className="fact">
                    <span className="fact-label">追剧进度</span>
                    <span className="fact-value">
                      {totals.episodes > 0
                        ? `${totals.watched} / ${totals.episodes} 集 · ${totals.percent}%`
                        : '还没有填写季集数'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {video.type === 'series' && (
              <section className="detail-section">
                <h3 className="detail-section-title">分季进度</h3>
                {video.seasons && video.seasons.length > 0 ? (
                  <ul className="season-list">
                    {sortSeasons(video.seasons).map((season) => {
                      const percent =
                        season.episodes > 0
                          ? Math.round((season.watched / season.episodes) * 100)
                          : 0;
                      return (
                        <li key={season.number} className="season-item">
                          <div className="season-item-head">
                            <span>第 {season.number} 季</span>
                            <span className="season-item-count">
                              {season.watched} / {season.episodes} 集
                            </span>
                          </div>
                          <div className="progress-track" aria-hidden="true">
                            <span className="progress-fill" style={{ width: `${percent}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="detail-empty">没有季集数，点「编辑」补上每一季的集数吧。</p>
                )}

                <button
                  type="button"
                  className="btn btn-primary btn-next"
                  onClick={handleNext}
                  disabled={advancing}
                >
                  {advancing ? '记录中…' : '看下一集'}
                </button>
                {message && <p className="detail-message">{message}</p>}
              </section>
            )}

            {video.review && (
              <section className="detail-section">
                <h3 className="detail-section-title">短评</h3>
                <p className="detail-review">{video.review}</p>
              </section>
            )}

            {video.genres.length > 0 && (
              <div className="tag-row">
                {video.genres.map((key) => (
                  <span key={key} className="genre-tag">
                    {genreLabel(key)}
                  </span>
                ))}
              </div>
            )}

            {video.tags.length > 0 && (
              <div className="entry-tags">
                {video.tags.map((tag) => (
                  <span key={tag} className="tag">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <footer className="detail-actions">
              <button type="button" className="btn btn-secondary" onClick={() => onEdit(video.id)}>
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
  );
}
