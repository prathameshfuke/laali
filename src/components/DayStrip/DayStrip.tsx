/* ===========================
   Laali Day Strip
   Horizontal scrolling day-of-week strip with dot indicators
   =========================== */

import { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { addDays, today as getToday, type DayLog } from '@/services/CycleEngine';
import './DayStrip.css';

interface DayStripProps {
  logs: Record<string, DayLog>;
  selectedDate?: string | null;
  onDaySelect: (date: string) => void;
}

const DAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function DayStrip({ logs, selectedDate, onDaySelect }: DayStripProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const todayStr = getToday();

  // Generate 7 days centered on today (-3 to +3)
  const days: string[] = [];
  for (let i = -3; i <= 3; i++) {
    days.push(addDays(todayStr, i));
  }

  // Scroll to center (today) on mount
  useEffect(() => {
    if (scrollRef.current) {
      const container = scrollRef.current;
      const todayEl = container.querySelector('[data-today="true"]') as HTMLElement;
      if (todayEl) {
        const scrollLeft = todayEl.offsetLeft - container.clientWidth / 2 + todayEl.clientWidth / 2;
        container.scrollTo({ left: scrollLeft, behavior: 'auto' });
      }
    }
  }, []);

  return (
    <div className="day-strip" ref={scrollRef}>
      <div className="day-strip__track">
        {days.map((dateStr) => {
          const date = new Date(dateStr + 'T00:00:00');
          const dayName = DAY_NAMES[date.getDay()];
          const dayNum = date.getDate();
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedDate;
          const hasLog = !!logs[dateStr];
          const hasFlow = !!logs[dateStr]?.flow;

          return (
            <motion.button
              key={dateStr}
              className={`day-strip__day ${isToday ? 'day-strip__day--today' : ''} ${isSelected ? 'day-strip__day--selected' : ''}`}
              data-today={isToday}
              onClick={() => onDaySelect(dateStr)}
              whileTap={{ scale: 0.9 }}
            >
              <span className="day-strip__day-name">{dayName}</span>
              <span className={`day-strip__day-num ${isToday ? 'day-strip__day-num--today' : ''}`}>
                {dayNum}
              </span>
              {hasLog && (
                <span className={`day-strip__dot ${hasFlow ? 'day-strip__dot--flow' : ''}`} />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
