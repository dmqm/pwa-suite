import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { listEntryDates } from '../db/db';
import {
  MONTH_LABELS,
  WEEKDAY_LABELS,
  buildMonthGrid,
  formatDateCN,
  shiftMonth,
  todayISO,
} from '../lib/date';

interface CalendarViewProps {
  onSelectDate: (date: string) => void;
}

export function CalendarView({ onSelectDate }: CalendarViewProps) {
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  });

  const markedDates = useLiveQuery(listEntryDates, [], []);
  const marked = new Set(markedDates);
  const cells = buildMonthGrid(cursor.year, cursor.monthIndex);

  const goToToday = () => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), monthIndex: now.getMonth() });
  };

  return (
    <section className="calendar-view">
      <div className="calendar-head">
        <button
          type="button"
          className="btn-icon"
          aria-label="上个月"
          onClick={() => setCursor((prev) => shiftMonth(prev.year, prev.monthIndex, -1))}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <div className="calendar-title">
          {cursor.year} 年 {MONTH_LABELS[cursor.monthIndex]}
        </div>
        <button
          type="button"
          className="btn-icon"
          aria-label="下个月"
          onClick={() => setCursor((prev) => shiftMonth(prev.year, prev.monthIndex, 1))}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <button type="button" className="text-button calendar-today" onClick={goToToday}>
        回到今天
      </button>

      <div className="calendar-grid">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="calendar-weekday">
            {label}
          </span>
        ))}
        {cells.map((cell) => {
          const classes = [
            'calendar-cell',
            cell.inMonth ? '' : 'calendar-cell-outside',
            cell.date === today ? 'calendar-cell-today' : '',
            marked.has(cell.date) ? 'calendar-cell-marked' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={cell.date}
              type="button"
              className={classes}
              aria-label={`${formatDateCN(cell.date)}${marked.has(cell.date) ? '，有日记' : ''}`}
              onClick={() => {
                if (!cell.inMonth) {
                  setCursor({
                    year: Number(cell.date.slice(0, 4)),
                    monthIndex: Number(cell.date.slice(5, 7)) - 1,
                  });
                }
                onSelectDate(cell.date);
              }}
            >
              <span className="calendar-day">{cell.day}</span>
              {marked.has(cell.date) && <span className="calendar-dot" />}
            </button>
          );
        })}
      </div>

      <p className="calendar-legend">
        <span className="calendar-dot" /> 有日记的日期，点击查看当天的全部日记
      </p>
    </section>
  );
}
