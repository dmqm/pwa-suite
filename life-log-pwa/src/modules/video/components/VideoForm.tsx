import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';
import {
  createVideo,
  db,
  newId,
  STATUS_LABELS,
  STATUS_ORDER,
  TYPE_LABELS,
  updateVideo,
  type PosterChange,
  type SeasonProgress,
  type VideoInput,
  type VideoStatus,
  type VideoType,
} from '../db/db';
import { isValidISODate, todayISO } from '../lib/date';
import { GENRES } from '../lib/genres';
import { seriesTotals, normalizeSeasons } from '../lib/progress';
import { compressImage } from '../lib/compressImage';
import { PosterThumb } from './PosterThumb';
import { useModalBehavior } from '../../../lib/useModalBehavior';

interface VideoFormProps {
  videoId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

/** 表单里的季：集数用字符串保存，避免输入过程中被强行改数。 */
interface SeasonDraft {
  key: string;
  episodes: string;
  watched: string;
}

const CLAMP_NOTICE = '已看集数超出范围，已自动调整到 0–总集数之间';

function toSeasons(drafts: SeasonDraft[]): SeasonProgress[] {
  return drafts.map((draft, index) => {
    const episodes = Math.max(0, Math.trunc(Number(draft.episodes) || 0));
    const watched = Math.min(episodes, Math.max(0, Math.trunc(Number(draft.watched) || 0)));
    return { number: index + 1, episodes, watched };
  });
}

function toDrafts(seasons: SeasonProgress[]): SeasonDraft[] {
  return seasons.map((season) => ({
    key: newId(),
    episodes: String(season.episodes),
    watched: String(season.watched),
  }));
}

export function VideoForm({ videoId, onClose, onSaved }: VideoFormProps) {
  const [type, setType] = useState<VideoType>('movie');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState<VideoStatus>('want');
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [genres, setGenres] = useState<string[]>([]);
  const [watchedAt, setWatchedAt] = useState('');
  const [seasons, setSeasons] = useState<SeasonDraft[]>([]);
  const [posterBlob, setPosterBlob] = useState<Blob | null>(null);
  const [posterChanged, setPosterChanged] = useState(false);
  const [loading, setLoading] = useState(Boolean(videoId));
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useModalBehavior<HTMLDivElement>(onClose);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    (async () => {
      const [video, poster] = await Promise.all([
        db.videos.get(videoId),
        db.posters.where('videoId').equals(videoId).first(),
      ]);
      if (cancelled) return;
      if (video) {
        setType(video.type);
        setTitle(video.title);
        setYear(video.year === undefined ? '' : String(video.year));
        setStatus(video.status);
        setRating(video.rating ?? null);
        setReview(video.review ?? '');
        setTags(video.tags);
        setGenres(video.genres);
        setWatchedAt(video.watchedAt ?? '');
        setSeasons(toDrafts(video.seasons ?? []));
        setPosterBlob(poster?.blob ?? null);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  const addTags = (rawValues: string[]) => {
    const cleaned = rawValues
      .map((value) => value.trim().replace(/^#/, ''))
      .filter((value) => value.length > 0);
    if (cleaned.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...cleaned])));
  };

  const handleTagTyping = (value: string) => {
    if (/[,，]/.test(value)) {
      const parts = value.split(/[,，]/);
      const nextDraft = parts.pop() ?? '';
      addTags(parts);
      setTagDraft(nextDraft);
      return;
    }
    setTagDraft(value);
  };

  const handleTagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addTags([tagDraft]);
      setTagDraft('');
    }
  };

  const addSeason = () => {
    setSeasons((prev) => [...prev, { key: newId(), episodes: '', watched: '0' }]);
  };

  const removeSeason = (key: string) => {
    setSeasons((prev) => prev.filter((season) => season.key !== key));
  };

  const updateSeason = (key: string, patch: Partial<SeasonDraft>) => {
    setSeasons((prev) =>
      prev.map((season) => (season.key === key ? { ...season, ...patch } : season)),
    );
  };

  /** 失焦时把季的集数收敛到合法范围，并提示用户被改动了。 */
  const clampSeason = (key: string) => {
    const target = seasons.find((season) => season.key === key);
    if (!target) return;
    const episodes = Math.max(0, Math.trunc(Number(target.episodes) || 0));
    const watched = Math.min(episodes, Math.max(0, Math.trunc(Number(target.watched) || 0)));
    const nextEpisodes = Number(target.episodes) === episodes ? target.episodes : String(episodes);
    const nextWatched = Number(target.watched) === watched ? target.watched : String(watched);
    if (nextEpisodes !== target.episodes || nextWatched !== target.watched) {
      setSeasons((prev) =>
        prev.map((season) =>
          season.key === key ? { ...season, episodes: nextEpisodes, watched: nextWatched } : season,
        ),
      );
      setNotice(CLAMP_NOTICE);
    }
  };

  const handlePosterChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setCompressing(true);
    setError('');
    try {
      const blob = await compressImage(file);
      setPosterBlob(blob);
      setPosterChanged(true);
    } catch {
      setError('这张图片处理失败，换一张试试');
    } finally {
      setCompressing(false);
    }
  };

  const removePoster = () => {
    setPosterBlob(null);
    setPosterChanged(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('请填写标题');
      return;
    }

    let yearValue: number | undefined;
    if (year.trim()) {
      const parsed = Number(year.trim());
      if (!Number.isInteger(parsed) || parsed < 1900 || parsed > 2100) {
        setError('年份请填 1900–2100 之间的整数');
        return;
      }
      yearValue = parsed;
    }

    if (watchedAt && !isValidISODate(watchedAt)) {
      setError('观看日期格式不对');
      return;
    }

    let seasonInput: SeasonProgress[] | undefined;
    if (type === 'series') {
      // 用未收敛的原始数字交给 normalizeSeasons，这样「保存时纠正」的判定才真实生效
      const raw: SeasonProgress[] = seasons.map((draft, index) => ({
        number: index + 1,
        episodes: Number(draft.episodes) || 0,
        watched: Number(draft.watched) || 0,
      }));
      const { seasons: normalized, adjusted } = normalizeSeasons(raw);
      if (adjusted) {
        // 保存前先把纠正后的数字写回表单，让用户看清改成了多少，再次保存才入库
        setSeasons(toDrafts(normalized));
        setNotice(`${CLAMP_NOTICE}，请确认后再保存`);
        return;
      }
      seasonInput = normalized.length > 0 ? normalized : undefined;
    }

    const input: VideoInput = {
      type,
      title: trimmedTitle,
      year: yearValue,
      status,
      rating: rating ?? undefined,
      review: review.trim() || undefined,
      tags,
      genres,
      watchedAt: watchedAt || undefined,
      seasons: seasonInput,
    };

    const poster: PosterChange = posterChanged
      ? posterBlob
        ? { kind: 'replace', blob: posterBlob }
        : { kind: 'remove' }
      : { kind: 'keep' };

    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (videoId) {
        await updateVideo(videoId, input, poster);
      } else {
        await createVideo(input, poster);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试');
      setSaving(false);
    }
  };

  const totals = seriesTotals(toSeasons(seasons));

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="sheet form-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={videoId ? '编辑影视记录' : '新增影视记录'}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <header className="form-head">
          <h2 className="form-title">{videoId ? '编辑记录' : '新记录'}</h2>
          <button type="button" className="ll-icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {loading ? (
          <p className="detail-loading">正在加载…</p>
        ) : (
          <div className="form-body">
            <div className="form-group">
              <span className="form-label">类型</span>
              <div className="segmented segmented-sm" role="group" aria-label="内容类型">
                {(['movie', 'series'] as VideoType[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`segmented-item ${type === value ? 'active' : ''}`}
                    aria-pressed={type === value}
                    onClick={() => setType(value)}
                  >
                    {TYPE_LABELS[value]}
                  </button>
                ))}
              </div>
            </div>

            <label className="form-group">
              <span className="form-label">标题</span>
              <input
                className="form-control"
                type="text"
                placeholder="电影或剧集的名字"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>

            <div className="form-grid">
              <label className="form-group">
                <span className="form-label">年份</span>
                <input
                  className="form-control"
                  type="number"
                  inputMode="numeric"
                  min={1900}
                  max={2100}
                  placeholder="可选"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                />
              </label>

              <label className="form-group">
                <span className="form-label">观看日期</span>
                <input
                  className="form-control"
                  type="date"
                  value={watchedAt}
                  onChange={(event) => setWatchedAt(event.target.value)}
                />
              </label>
            </div>

            <div className="form-group">
              <span className="form-label">状态</span>
              <div className="chip-row">
                {STATUS_ORDER.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`chip ${status === value ? 'chip-active' : ''}`}
                    onClick={() => setStatus(value)}
                  >
                    {STATUS_LABELS[value]}
                  </button>
                ))}
              </div>
              <p className="form-hint">
                状态选「已看」且没填观看日期时，保存后会自动填成今天（{todayISO()}）。
              </p>
            </div>

            <div className="form-group">
              <span className="form-label">
                评分 <em className="form-label-note">{rating === null ? '未评分' : `${rating.toFixed(1)} 分`}</em>
              </span>
              <div className="rating-control">
                <input
                  className="rating-range"
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={rating ?? 0}
                  aria-label="评分"
                  onChange={(event) => setRating(Number(event.target.value))}
                />
                {rating !== null && (
                  <button type="button" className="text-button" onClick={() => setRating(null)}>
                    清除评分
                  </button>
                )}
              </div>
              <p className="form-hint">0–10 分，0.5 分一档；不评分就留空，不会显示成 0 分。</p>
            </div>

            {type === 'series' && (
              <div className="form-group">
                <span className="form-label">
                  季与集
                  <em className="form-label-note">
                    {totals.episodes > 0
                      ? `已看 ${totals.watched} / ${totals.episodes} 集（${totals.percent}%）`
                      : '还没填集数'}
                  </em>
                </span>
                {seasons.length > 0 && (
                  <div className="season-editor">
                    <div className="season-row season-row-head" aria-hidden="true">
                      <span>季</span>
                      <span>总集数</span>
                      <span>已看</span>
                      <span />
                    </div>
                    {seasons.map((season, index) => (
                      <div key={season.key} className="season-row">
                        <span className="season-name">第 {index + 1} 季</span>
                        <input
                          className="form-control form-control-sm"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          placeholder="总集数"
                          aria-label={`第 ${index + 1} 季总集数`}
                          value={season.episodes}
                          onChange={(event) =>
                            updateSeason(season.key, { episodes: event.target.value })
                          }
                          onBlur={() => clampSeason(season.key)}
                        />
                        <input
                          className="form-control form-control-sm"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          placeholder="已看"
                          aria-label={`第 ${index + 1} 季已看集数`}
                          value={season.watched}
                          onChange={(event) =>
                            updateSeason(season.key, { watched: event.target.value })
                          }
                          onBlur={() => clampSeason(season.key)}
                        />
                        <button
                          type="button"
                          className="text-button season-remove"
                          aria-label={`删除第 ${index + 1} 季`}
                          onClick={() => removeSeason(season.key)}
                        >
                          删除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <button type="button" className="btn btn-secondary" onClick={addSeason}>
                  <Plus size={16} aria-hidden="true" />
                  添加一季
                </button>
                <p className="form-hint">只按季记录集数；已看集数超过总集数时会自动纠正。</p>
              </div>
            )}

            <div className="form-group">
              <span className="form-label">题材</span>
              <div className="chip-row">
                {GENRES.map((genre) => (
                  <button
                    key={genre.key}
                    type="button"
                    className={`chip ${genres.includes(genre.key) ? 'chip-active' : ''}`}
                    onClick={() =>
                      setGenres((prev) =>
                        prev.includes(genre.key)
                          ? prev.filter((key) => key !== genre.key)
                          : [...prev, genre.key],
                      )
                    }
                  >
                    {genre.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">标签</span>
              {tags.length > 0 && (
                <div className="chip-row">
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="chip chip-active"
                      aria-label={`移除标签 ${tag}`}
                      onClick={() => setTags((prev) => prev.filter((item) => item !== tag))}
                    >
                      #{tag}
                      <X size={13} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
              <input
                className="form-control"
                type="text"
                placeholder="输入标签后按回车，可用逗号分隔多个"
                value={tagDraft}
                onChange={(event) => handleTagTyping(event.target.value)}
                onKeyDown={handleTagKeyDown}
                onBlur={() => {
                  addTags([tagDraft]);
                  setTagDraft('');
                }}
              />
            </div>

            <label className="form-group">
              <span className="form-label">短评</span>
              <textarea
                className="form-control content-input"
                rows={4}
                placeholder="看完想说点什么？"
                value={review}
                onChange={(event) => setReview(event.target.value)}
              />
            </label>

            <div className="form-group">
              <span className="form-label">海报</span>
              {posterBlob && (
                <div className="poster-preview">
                  <PosterThumb blob={posterBlob} title={title || '海报'} className="poster-preview-image" />
                  <button type="button" className="text-button" onClick={removePoster}>
                    移除海报
                  </button>
                </div>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing}
              >
                {compressing ? '正在压缩…' : posterBlob ? '换一张海报' : '选择海报图片'}
              </button>
              <input
                ref={fileInputRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  void handlePosterChange(event.target.files);
                  event.target.value = '';
                }}
              />
              <p className="form-hint">海报会在本机压缩到最长边 600px 后存进浏览器，不会上传。</p>
            </div>

            {notice && <p className="form-notice">{notice}</p>}
            {error && <p className="form-error">{error}</p>}

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
