import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Habit, HabitColor, HabitDraft, HabitTimeOfDay } from '../types';
import { habitStore } from '../lib/store';
import {
  DEFAULT_COLOR,
  DEFAULT_FREQUENCY,
  DEFAULT_ICON,
  DEFAULT_TIME_OF_DAY,
  HABIT_COLORS,
  HABIT_ICON_OPTIONS,
  TIME_OF_DAY_OPTIONS,
  WEEKDAY_OPTIONS,
} from './constants';
import { HabitIcon } from './icons';

interface HabitModalProps {
  habit: Habit | null;
  onClose: () => void;
}

/** 新建 / 编辑习惯底部弹层（替代旧应用 modal-overlay）。 */
export function HabitModal({ habit, onClose }: HabitModalProps) {
  const isEditing = habit !== null;
  const [name, setName] = useState(habit?.name ?? '');
  const [quote, setQuote] = useState(habit?.quote ?? '');
  const [color, setColor] = useState<HabitColor>(habit?.color ?? DEFAULT_COLOR);
  const [icon, setIcon] = useState(habit?.icon ?? DEFAULT_ICON);
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>(
    habit?.timeOfDay ?? DEFAULT_TIME_OF_DAY,
  );
  const [frequency, setFrequency] = useState<number[]>(() =>
    habit ? [...habit.frequency] : [...DEFAULT_FREQUENCY],
  );
  const [error, setError] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const toggleWeekday = (day: number) => {
    setFrequency((prev) => {
      if (prev.includes(day)) return prev.filter((item) => item !== day);
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('请输入习惯名称！');
      nameInputRef.current?.focus();
      return;
    }
    if (frequency.length === 0) {
      setError('请至少选择一天的打卡周期！');
      return;
    }
    const trimmedQuote = quote.trim();
    const draft: HabitDraft = {
      name: trimmedName,
      quote: trimmedQuote,
      timeOfDay,
      color,
      icon,
      frequency: [...frequency].sort((a, b) => a - b),
    };
    if (habit) habitStore.updateHabit(habit.id, draft);
    else habitStore.addHabit(draft);
    onClose();
  };

  const handleDelete = () => {
    if (!habit) return;
    if (window.confirm('确定要删除这个习惯吗？该习惯的打卡历史也将被清空。')) {
      habitStore.deleteHabit(habit.id);
      onClose();
    }
  };

  return (
    <div
      className="modal-overlay active"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby="habit-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="habit-modal-title">{isEditing ? '编辑习惯' : '新建习惯'}</h2>
          <button type="button" className="modal-close-btn" aria-label="关闭" onClick={onClose}>
            <HabitIcon name="x" />
          </button>
        </div>

        <form id="habit-form" noValidate onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="habit-name">
              名称
            </label>
            <input
              ref={nameInputRef}
              type="text"
              id="habit-name"
              className="glass-input"
              placeholder="输入习惯，例如：坚持跑步 3 公里"
              maxLength={20}
              autoComplete="off"
              aria-required="true"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="habit-quote">
              励志寄语 (选填)
            </label>
            <input
              type="text"
              id="habit-quote"
              className="glass-input"
              placeholder="例如：自律即自由"
              maxLength={30}
              autoComplete="off"
              value={quote}
              onChange={(event) => setQuote(event.target.value)}
            />
          </div>

          <div className="form-group">
            <span className="form-label">主题色彩</span>
            <div className="color-grid" role="group" aria-label="主题色彩">
              {HABIT_COLORS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`color-option ${color === option.id ? 'selected' : ''}`}
                  data-color={option.id}
                  aria-label={option.label}
                  aria-pressed={color === option.id}
                  onClick={() => setColor(option.id)}
                >
                  <HabitIcon name="check" strokeWidth={3} />
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">习惯图标</span>
            <div className="icon-grid" role="group" aria-label="习惯图标">
              {HABIT_ICON_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`icon-option ${icon === option.id ? 'selected' : ''}`}
                  data-icon={option.id}
                  title={option.label}
                  aria-label={option.label}
                  aria-pressed={icon === option.id}
                  onClick={() => setIcon(option.id)}
                >
                  <HabitIcon name={option.id} />
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">打卡时段</span>
            <div className="segment-control" role="group" aria-label="打卡时段">
              {TIME_OF_DAY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`segment-item ${timeOfDay === option.id ? 'active' : ''}`}
                  data-segment={option.id}
                  aria-pressed={timeOfDay === option.id}
                  onClick={() => setTimeOfDay(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">频率设定</span>
            <div className="day-selector" role="group" aria-label="频率设定">
              {WEEKDAY_OPTIONS.map((option) => {
                const active = frequency.includes(option.day);
                return (
                  <button
                    key={option.day}
                    type="button"
                    className={`day-select-btn ${active ? 'active' : ''}`}
                    data-day={option.day}
                    aria-label={`周${option.label}`}
                    aria-pressed={active}
                    onClick={() => toggleWeekday(option.day)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error ? (
            <p className="habit-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="form-group habit-form-actions">
            <button type="submit" className="btn-primary">
              保存习惯
            </button>
            {isEditing ? (
              <button type="button" id="btn-delete-habit" className="btn-danger-outline" onClick={handleDelete}>
                删除习惯
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
