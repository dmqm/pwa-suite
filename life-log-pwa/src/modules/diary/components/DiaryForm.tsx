import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import {
  addPhotos,
  createEntry,
  db,
  newId,
  removePhoto,
  updateEntry,
  type DiaryPhoto,
  type EntryInput,
} from '../db/db';
import { isValidISODate, todayISO } from '../lib/date';
import { MOODS, WEATHERS } from '../lib/marks';
import { compressImage } from '../lib/compressImage';
import { useModalBehavior } from '../../../lib/useModalBehavior';
import { PhotoThumb } from './PhotoThumb';

interface DiaryFormProps {
  entryId: string | null;
  defaultDate?: string;
  onClose: () => void;
  onSaved: (id: string) => void;
}

interface DraftPhoto {
  key: string;
  blob: Blob;
}

export function DiaryForm({ entryId, defaultDate, onClose, onSaved }: DiaryFormProps) {
  const [date, setDate] = useState(defaultDate ?? todayISO());
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [weather, setWeather] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [existingPhotos, setExistingPhotos] = useState<DiaryPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<DraftPhoto[]>([]);
  const [loading, setLoading] = useState(Boolean(entryId));
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useModalBehavior<HTMLDivElement>(onClose);

  useEffect(() => {
    if (!entryId) return;
    let cancelled = false;
    (async () => {
      const [entry, photos] = await Promise.all([
        db.entries.get(entryId),
        db.photos.where('entryId').equals(entryId).toArray(),
      ]);
      if (cancelled) return;
      if (entry) {
        setDate(entry.date);
        setContent(entry.content);
        setMood(entry.mood ?? '');
        setWeather(entry.weather ?? '');
        setTags(entry.tags);
        setExistingPhotos(photos);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [entryId]);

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

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCompressing(true);
    setPhotoNotice('');
    const added: DraftPhoto[] = [];
    const failed: string[] = [];
    for (const file of Array.from(files)) {
      try {
        added.push({ key: newId(), blob: await compressImage(file) });
      } catch {
        failed.push(file.name || '未命名图片');
      }
    }
    setNewPhotos((prev) => [...prev, ...added]);
    setCompressing(false);
    if (failed.length > 0) {
      setPhotoNotice(`这些图片处理失败，已跳过：${failed.join('、')}`);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmed = content.trim();
    if (!isValidISODate(date)) {
      setError('请选择一个有效日期');
      return;
    }
    if (!trimmed) {
      setError('先写点内容再保存吧');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const input: EntryInput = {
        date,
        content: trimmed,
        tags,
        mood: mood || undefined,
        weather: weather || undefined,
      };
      let id = entryId;
      if (id) {
        await updateEntry(id, input);
      } else {
        id = await createEntry(input);
      }
      for (const photoId of removedPhotoIds) {
        await removePhoto(photoId);
      }
      await addPhotos(id, newPhotos.map((photo) => photo.blob));
      onSaved(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试');
      setSaving(false);
    }
  };

  const visibleExistingPhotos = existingPhotos.filter(
    (photo) => !removedPhotoIds.includes(photo.id),
  );

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="sheet-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={entryId ? '编辑日记' : '写日记'}
      onClick={onClose}
    >
      <div className="sheet form-sheet" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-handle" />
        <header className="form-head">
          <h2 className="form-title">{entryId ? '编辑日记' : '写日记'}</h2>
          <button type="button" className="sheet-close" aria-label="关闭" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {loading ? (
          <p className="detail-loading">正在加载…</p>
        ) : (
          <div className="form-body">
            <label className="form-group">
              <span className="form-label">日期</span>
              <input
                className="form-control"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>

            <div className="form-group">
              <span className="form-label">心情</span>
              <div className="chip-row">
                {MOODS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`chip ${mood === option.value ? 'chip-active' : ''}`}
                    onClick={() => setMood(mood === option.value ? '' : option.value)}
                  >
                    <option.icon size={14} aria-hidden="true" />
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">天气</span>
              <div className="chip-row">
                {WEATHERS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`chip ${weather === option.value ? 'chip-active' : ''}`}
                    onClick={() => setWeather(weather === option.value ? '' : option.value)}
                  >
                    <option.icon size={14} aria-hidden="true" />
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="form-group">
              <span className="form-label">正文</span>
              <textarea
                className="form-control content-input"
                rows={8}
                placeholder="今天发生了什么？"
                value={content}
                onChange={(event) => setContent(event.target.value)}
              />
            </label>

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

            <div className="form-group">
              <span className="form-label">图片</span>
              {(visibleExistingPhotos.length > 0 || newPhotos.length > 0) && (
                <div className="photo-grid">
                  {visibleExistingPhotos.map((photo) => (
                    <div key={photo.id} className="photo-item">
                      <PhotoThumb blob={photo.blob} />
                      <button
                        type="button"
                        className="photo-remove"
                        aria-label="移除图片"
                        onClick={() =>
                          setRemovedPhotoIds((prev) =>
                            prev.includes(photo.id) ? prev : [...prev, photo.id],
                          )
                        }
                      >
                        <span className="photo-remove-inner" aria-hidden="true">
                          <X size={14} />
                        </span>
                      </button>
                    </div>
                  ))}
                  {newPhotos.map((photo) => (
                    <div key={photo.key} className="photo-item">
                      <PhotoThumb blob={photo.blob} />
                      <button
                        type="button"
                        className="photo-remove"
                        aria-label="移除图片"
                        onClick={() =>
                          setNewPhotos((prev) => prev.filter((item) => item.key !== photo.key))
                        }
                      >
                        <span className="photo-remove-inner" aria-hidden="true">
                          <X size={14} />
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {removedPhotoIds.length > 0 && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setRemovedPhotoIds([])}
                >
                  已标记移除 {removedPhotoIds.length} 张，撤销
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary photo-add"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing}
              >
                <ImagePlus size={16} aria-hidden="true" />
                {compressing ? '正在压缩…' : '添加图片'}
              </button>
              <input
                ref={fileInputRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                multiple
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  void handleFiles(event.target.files);
                  event.target.value = '';
                }}
              />
              <p className="form-hint">图片会先在本机压缩到最长边 1600px，不会上传到任何服务器。</p>
              {photoNotice && (
                <p className="form-notice" role="status">{photoNotice}</p>
              )}
            </div>

            {error && (
              <p className="form-error" role="alert">{error}</p>
            )}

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
