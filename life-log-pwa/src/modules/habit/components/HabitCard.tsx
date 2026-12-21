import { useEffect, useRef } from 'react';
import type { Habit } from '../types';
import { HabitIcon } from './icons';

interface HabitCardProps {
  habit: Habit;
  checked: boolean;
  streakDays: number;
  onToggle: () => void;
  onEdit: () => void;
}

/** 习惯打卡卡片：左侧打卡圈、图标、名称与寄语、当前连续天数与编辑入口。 */
export function HabitCard({ habit, checked, streakDays, onToggle, onEdit }: HabitCardProps) {
  const pressTimer = useRef<number | null>(null);

  const clearPress = () => {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (pressTimer.current !== null) {
        window.clearTimeout(pressTimer.current);
        pressTimer.current = null;
      }
    };
  }, []);

  const handleTouchStart = (target: EventTarget | null) => {
    // 打卡圈、编辑按钮等自身可交互区域不触发长按编辑，避免按住打卡圈松手时同时打卡。
    if (target instanceof Element && target.closest('button')) return;
    clearPress();
    pressTimer.current = window.setTimeout(() => {
      pressTimer.current = null;
      if (typeof navigator.vibrate === 'function') navigator.vibrate(30);
      onEdit();
    }, 600);
  };

  const handleToggle = () => {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(15);
    onToggle();
  };

  return (
    <div
      className={`glass-card habit-card ${checked ? 'checked' : ''}`}
      data-theme-color={habit.color}
      onTouchStart={(event) => handleTouchStart(event.target)}
      onTouchEnd={clearPress}
      onTouchCancel={clearPress}
      onTouchMove={clearPress}
    >
      <div className="habit-card-left">
        <button
          type="button"
          className="check-button-wrapper"
          aria-label={checked ? `取消${habit.name}的打卡` : `完成${habit.name}打卡`}
          aria-pressed={checked}
          onClick={(event) => {
            event.stopPropagation();
            clearPress();
            handleToggle();
          }}
        >
          <svg className="check-svg" viewBox="0 0 40 40" aria-hidden="true">
            <circle className="check-circle-bg" cx="20" cy="20" r="17" />
            <circle className="check-circle-fill" cx="20" cy="20" r="17" />
          </svg>
          <div className="habit-icon-container" aria-hidden="true">
            <HabitIcon name={habit.icon} />
          </div>
          <svg className="checkmark-icon" viewBox="0 0 24 24" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </button>
        <div className="habit-details">
          <span className="habit-title">{habit.name}</span>
          {habit.quote ? <span className="habit-quote">{habit.quote}</span> : null}
        </div>
      </div>
      <div className="habit-card-right">
        <div className="habit-streak">
          <HabitIcon name="flame" />
          <span>{streakDays} 天</span>
        </div>
        <button
          type="button"
          className="habit-info-btn"
          aria-label={`编辑习惯：${habit.name}`}
          onClick={(event) => {
            event.stopPropagation();
            clearPress();
            onEdit();
          }}
        >
          <HabitIcon name="edit" />
        </button>
      </div>
    </div>
  );
}
