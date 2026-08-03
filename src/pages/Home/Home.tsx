/* ===========================
   Laali Home Page
   Main dashboard with cycle ring, day strip, phase badge
   =========================== */

import { motion } from 'framer-motion';
import { CycleRing } from '@/components/CycleRing/CycleRing';
import { DayStrip } from '@/components/DayStrip/DayStrip';
import { PhaseBadge } from '@/components/PhaseBadge/PhaseBadge';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { Card } from '@/components/ui/Card';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import { formatDisplayDate, today } from '@/services/CycleEngine';
import './Home.css';

export function Home() {
  const { logs, phaseInfo, prediction, cycles, settings } = useCycleStore();
  const { setActiveTab, setSelectedDate } = useUIStore();

  const todayStr = today();
  const todayLog = logs[todayStr];
  const greeting = settings.name
    ? `Hey ${settings.name}`
    : 'Hey there';

  const cycleLength = prediction?.predictedCycleLength || settings.cycleLength || 28;
  const periodLength = prediction?.predictedPeriodLength || settings.periodLength || 5;

  const handleLogClick = () => {
    setSelectedDate(todayStr);
    setActiveTab('log');
  };

  const handleDaySelect = (date: string) => {
    setSelectedDate(date);
    setActiveTab('log');
  };

  return (
    <div className="home">
      {/* Header */}
      <motion.div
        className="home__header"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div className="home__user-bar">
          <MascotDisplay state={phaseInfo.mascotState} size="sm" />
          <div className="home__user-info">
            <h2 className="home__greeting">{greeting}</h2>
            <p className="home__date text-muted">{formatDisplayDate(todayStr)}</p>
          </div>
        </div>
      </motion.div>

      {/* Day Strip */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
      >
        <DayStrip
          logs={logs}
          onDaySelect={handleDaySelect}
        />
      </motion.div>

      {/* Phase Badge */}
      <div className="home__phase">
        <PhaseBadge
          phase={phaseInfo.phase}
          phaseName={phaseInfo.phaseName}
          description={phaseInfo.phaseDescription}
          onInfoClick={() => setActiveTab('phase')}
        />
      </div>

      {/* Cycle Ring */}
      <div className="home__ring-section">
        <CycleRing
          dayInCycle={phaseInfo.dayInCycle}
          cycleLength={cycleLength}
          periodLength={periodLength}
          phase={phaseInfo.phase}
          prediction={prediction}
          daysUntilNextPeriod={phaseInfo.daysUntilNextPeriod}
          onLogClick={handleLogClick}
        />
      </div>

      {/* Today's summary */}
      <motion.button
        className="home__today-card"
        onClick={() => setActiveTab('today')}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        whileTap={{ scale: 0.96, y: 2 }}
        transition={{ type: 'spring', stiffness: 280, damping: 18 }}
      >
        <span className="home__today-kicker">Today, for you</span>
        <span className="home__today-copy">
            {phaseInfo.phase === 'menstrual' ? 'A softer pace is still a full day.' :
            phaseInfo.phase === 'luteal' ? 'Make room for one thing that feels easier.' :
            'Your body has its own rhythm. Let it set the tone.'}
        </span>
        <span className="home__today-link">Open today’s ritual</span>
      </motion.button>

      <motion.div
        className="home__summary"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
      >
        {todayLog ? (
          <Card variant="outlined" padding="md">
            <div className="home__summary-header">
              <h3>Today's Log</h3>
              <button
                className="home__summary-edit"
                onClick={handleLogClick}
              >
                Edit
              </button>
            </div>
            <div className="home__summary-tags">
              {todayLog.flow && (
                <span className="home__tag home__tag--flow">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                  </svg>
                  {todayLog.flow}
                </span>
              )}
              {todayLog.symptoms?.map(s => (
                <span key={s} className="home__tag">{s}</span>
              ))}
              {todayLog.moods?.map(m => (
                <span key={m} className="home__tag">{m}</span>
              ))}
            </div>
            {todayLog.notes && (
              <p className="home__summary-notes">{todayLog.notes}</p>
            )}
          </Card>
        ) : (
          <Card variant="outlined" padding="md">
            <div className="home__empty-state">
              <p className="home__empty-text">
                {phaseInfo.phaseDescription}
              </p>
              <button className="home__empty-cta" onClick={handleLogClick}>
                <span>Log how you're feeling</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14" />
                  <path d="M12 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </Card>
        )}
      </motion.div>

      {/* Prediction confidence */}
      {prediction && cycles.length >= 2 && (
        <motion.div
          className="home__confidence"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
        >
          <Card variant="outlined" padding="sm">
            <div className="home__confidence-row">
              <span className="home__confidence-label">Prediction confidence</span>
              <div className="home__confidence-bar">
                <motion.div
                  className="home__confidence-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round(prediction.confidence * 100)}%` }}
                  transition={{ delay: 1.2, duration: 0.8, ease: 'easeOut' }}
                />
              </div>
              <span className="home__confidence-value">
                {Math.round(prediction.confidence * 100)}%
              </span>
            </div>
          </Card>
        </motion.div>
      )}


    </div>
  );
}
