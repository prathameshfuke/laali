/* ===========================
   Laali Calendar Page
   Monthly view, history cards, and cycle story
   Staggered entrance animations & tactile press feedback
   =========================== */

import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { useState } from 'react';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { Card } from '@/components/ui/Card';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import {
  getCalendarGrid,
  formatMonthYear,
  formatDate,
  today as getToday,
} from '@/services/CycleEngine';
import './Calendar.css';

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const FLOW_COLORS: Record<string, string> = {
  spotting: '#F5CFD8',
  light: '#E07A94',
  medium: '#C42E55',
  heavy: '#9C1D40',
};

const listContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

const cardItemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 300, damping: 24 },
  },
};

export function Calendar() {
  const { logs, prediction, cycles, insights } = useCycleStore();
  const [view, setView] = useState<'calendar' | 'history' | 'story'>('calendar');
  const {
    calendarMonth,
    calendarYear,
    setCalendarMonth,
    setSelectedDate,
    setActiveTab,
  } = useUIStore();

  const todayStr = getToday();
  const grid = getCalendarGrid(calendarYear, calendarMonth);
  const monthLabel = formatMonthYear(
    formatDate(new Date(calendarYear, calendarMonth, 1))
  );

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  const goToPrevMonth = () => {
    triggerHaptic();
    if (calendarMonth === 0) {
      setCalendarMonth(11, calendarYear - 1);
    } else {
      setCalendarMonth(calendarMonth - 1, calendarYear);
    }
  };

  const goToNextMonth = () => {
    triggerHaptic();
    if (calendarMonth === 11) {
      setCalendarMonth(0, calendarYear + 1);
    } else {
      setCalendarMonth(calendarMonth + 1, calendarYear);
    }
  };

  const handleDayClick = (dateStr: string) => {
    triggerHaptic();
    setSelectedDate(dateStr);
    setActiveTab('log');
  };

  // Check if a date falls in the predicted period or fertile window
  const getPredictionStyle = (dateStr: string) => {
    if (!prediction) return null;
    if (dateStr >= prediction.nextPeriodStart && dateStr <= prediction.nextPeriodEnd) {
      return 'predicted-period';
    }
    if (dateStr >= prediction.fertileWindowStart && dateStr <= prediction.fertileWindowEnd) {
      return 'predicted-fertile';
    }
    if (dateStr === prediction.ovulationDate) {
      return 'predicted-ovulation';
    }
    return null;
  };

  return (
    <div className="calendar-page">
      <div className="calendar-page__switcher" role="tablist" aria-label="Cycle history views">
        {(['calendar', 'history', 'story'] as const).map(item => (
          <motion.button
            key={item}
            role="tab"
            aria-selected={view === item}
            onClick={() => { triggerHaptic(); setView(item); }}
            whileTap={{ scale: 0.95 }}
            className={view === item ? 'calendar-page__switcher-btn calendar-page__switcher-btn--active' : 'calendar-page__switcher-btn'}
          >
            {item === 'calendar' ? 'Calendar' : item === 'history' ? 'Cycle history' : 'Cycle story'}
          </motion.button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {view === 'calendar' ? (
          <motion.div
            key="calendar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="calendar-page__view"
          >
            {/* Month navigation */}
            <div className="calendar-page__nav">
              <motion.button
                className="calendar-page__nav-btn"
                onClick={goToPrevMonth}
                whileTap={{ scale: 0.9 }}
                aria-label="Previous month"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </motion.button>

              <motion.h1
                className="calendar-page__month"
                key={monthLabel}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring' }}
              >
                {monthLabel}
              </motion.h1>

              <motion.button
                className="calendar-page__nav-btn"
                onClick={goToNextMonth}
                whileTap={{ scale: 0.9 }}
                aria-label="Next month"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </motion.button>
            </div>

            {/* Legend */}
            <div className="calendar-page__legend">
              <span className="calendar-page__legend-item">
                <span className="calendar-page__legend-dot" style={{ background: '#C42E55' }} />
                Period
              </span>
              <span className="calendar-page__legend-item">
                <span className="calendar-page__legend-dot" style={{ background: 'var(--color-phase-ovulation)' }} />
                Fertile
              </span>
              <span className="calendar-page__legend-item">
                <span className="calendar-page__legend-dot calendar-page__legend-dot--ring" style={{ borderColor: '#C42E55' }} />
                Predicted
              </span>
            </div>

            {/* Calendar grid */}
            <Card variant="elevated" padding="md">
              <div className="calendar-page__grid">
                {DAY_HEADERS.map(day => (
                  <span key={day} className="calendar-page__day-header">{day}</span>
                ))}

                {grid.map((dateStr, i) => {
                  if (!dateStr) {
                    return <span key={`empty-${i}`} className="calendar-page__cell--empty" />;
                  }

                  const day = new Date(dateStr + 'T00:00:00').getDate();
                  const log = logs[dateStr];
                  const isToday = dateStr === todayStr;
                  const flowColor = log?.flow ? FLOW_COLORS[log.flow] : null;
                  const predStyle = getPredictionStyle(dateStr);
                  const hasLog = !!log;

                  return (
                    <motion.button
                      key={dateStr}
                      className={`calendar-page__cell ${isToday ? 'calendar-page__cell--today' : ''} ${predStyle ? `calendar-page__cell--${predStyle}` : ''}`}
                      onClick={() => handleDayClick(dateStr)}
                      whileTap={{ scale: 0.85 }}
                      style={flowColor ? { background: flowColor, color: 'white' } : undefined}
                    >
                      <span className="calendar-page__cell-num">{day}</span>
                      {hasLog && !log.flow && (
                        <span className="calendar-page__cell-dot" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </Card>
          </motion.div>
        ) : view === 'history' ? (
          <motion.section
            key="history"
            className="calendar-page__history"
            initial="hidden"
            animate="show"
            exit={{ opacity: 0 }}
            variants={listContainerVariants}
          >
            <motion.div className="calendar-page__history-intro" variants={cardItemVariants}>
              <span>YOUR RHYTHM</span>
              <h1>Cycles, side by side.</h1>
              <p>Swipe through the chapters you have tracked. Each one tells a little more of the story.</p>
            </motion.div>

            {cycles.length ? (
              <div className="calendar-page__timeline">
                {cycles.slice().reverse().map((cycle, index) => (
                  <motion.article
                    className="calendar-page__cycle-card"
                    key={`${cycle.startDate}-${index}`}
                    variants={cardItemVariants}
                    whileTap={{ scale: 0.97 }}
                  >
                    <span className="calendar-page__cycle-index">Cycle {cycles.length - index}</span>
                    <h2>{new Date(cycle.startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</h2>
                    <div className="calendar-page__cycle-orbit">
                      <strong>{cycle.cycleLength || settingsCycleLength(cycle, 28)}</strong>
                      <span>days</span>
                    </div>
                    <p>{cycle.periodLength} days of flow · {index === 0 ? 'your latest chapter' : 'a recorded rhythm'}</p>
                  </motion.article>
                ))}
              </div>
            ) : (
              <EmptyHistory />
            )}
          </motion.section>
        ) : (
          <motion.section
            key="story"
            className="calendar-page__story"
            initial="hidden"
            animate="show"
            exit={{ opacity: 0 }}
            variants={listContainerVariants}
          >
            {cycles.length ? (
              <>
                <motion.div className="calendar-page__story-card calendar-page__story-card--rose" variants={cardItemVariants}>
                  <span>YOUR CYCLE STORY</span>
                  <h1>{cycles.length} chapters,<br />all yours.</h1>
                  <MascotDisplay state="celebratory" size="md" />
                </motion.div>

                <motion.div className="calendar-page__story-card calendar-page__story-card--cream" variants={cardItemVariants}>
                  <span>THE STEADY PART</span>
                  <strong>{insights.averageCycleLength}</strong>
                  <p>days is your average cycle length. Your body is not a clock, but it has a rhythm.</p>
                </motion.div>

                <motion.div className="calendar-page__story-card calendar-page__story-card--sage" variants={cardItemVariants}>
                  <span>A QUIET WIN</span>
                  <h2>{insights.streakDays ? `${insights.streakDays} days of showing up` : 'Your first chapter starts when you are ready.'}</h2>
                  <p>{insights.streakDays ? 'Every little note makes the next prediction more yours.' : 'Log a few days and Laali will start making this story feel like home.'}</p>
                </motion.div>
              </>
            ) : (
              <EmptyStory />
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function settingsCycleLength(cycle: { cycleLength?: number }, fallback: number) {
  return cycle.cycleLength || fallback;
}

function EmptyHistory() {
  return (
    <motion.div className="calendar-page__empty" variants={cardItemVariants}>
      <MascotDisplay state="neutral" size="lg" showLabel={false} />
      <h2>Your timeline is waiting.</h2>
      <p>Each period you log becomes a card in the rhythm you are getting to know.</p>
    </motion.div>
  );
}

function EmptyStory() {
  return (
    <motion.div className="calendar-page__empty" variants={cardItemVariants}>
      <MascotDisplay state="neutral" size="lg" showLabel={false} />
      <h2>A story needs a few pages.</h2>
      <p>When you have a little history, Laali will turn it into a gentle recap worth keeping.</p>
    </motion.div>
  );
}
