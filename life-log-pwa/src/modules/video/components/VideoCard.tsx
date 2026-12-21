import { Star } from 'lucide-react';
import { STATUS_LABELS, TYPE_LABELS, type VideoItem } from '../db/db';
import { formatDateDot } from '../lib/date';
import { genreLabel } from '../lib/genres';
import { seriesTotals } from '../lib/progress';
import { PosterThumb } from './PosterThumb';

interface VideoCardProps {
  video: VideoItem;
  poster?: Blob;
  onOpen: () => void;
}

export function VideoCard({ video, poster, onOpen }: VideoCardProps) {
  const totals = seriesTotals(video.seasons);
  const isSeries = video.type === 'series';

  return (
    <button type="button" className="video-card" onClick={onOpen}>
      <PosterThumb blob={poster} title={video.title} className="video-card-poster" />

      <div className="video-card-body">
        <div className="video-card-head">
          <h3 className="video-card-title">{video.title}</h3>
          {video.rating !== undefined ? (
            <span className="rating-chip">
              <Star size={12} aria-hidden="true" />
              {video.rating.toFixed(1)}
            </span>
          ) : (
            <span className="rating-chip rating-empty">未评分</span>
          )}
        </div>

        <div className="badge-row">
          <span className={`badge badge-type badge-${video.type}`}>{TYPE_LABELS[video.type]}</span>
          <span className={`badge badge-status badge-${video.status}`}>
            {STATUS_LABELS[video.status]}
          </span>
          {video.year !== undefined && <span className="badge badge-soft">{video.year}</span>}
          {video.watchedAt && (
            <span className="card-watched">{formatDateDot(video.watchedAt)}</span>
          )}
        </div>

        {isSeries && (
          <div className="progress-block">
            <div className="progress-meta">
              <span>
                {totals.episodes > 0
                  ? `已看 ${totals.watched} / ${totals.episodes} 集`
                  : '还没有填写季集数'}
              </span>
              {totals.episodes > 0 && <span>{totals.percent}%</span>}
            </div>
            {totals.episodes > 0 && (
              <div className="progress-track" aria-hidden="true">
                <span className="progress-fill" style={{ width: `${totals.percent}%` }} />
              </div>
            )}
          </div>
        )}

        {video.review && <p className="video-card-review">{video.review}</p>}

        {(video.genres.length > 0 || video.tags.length > 0) && (
          <div className="tag-row">
            {video.genres.map((key) => (
              <span key={key} className="genre-tag">
                {genreLabel(key)}
              </span>
            ))}
            {video.tags.map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </button>
  );
}
