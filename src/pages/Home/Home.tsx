/* ===========================
   Laali Home Page
   Main dashboard with cycle ring, day strip, phase badge
   Staggered entrance animations & tactical button feedback
   =========================== */

import { motion, type Variants } from 'framer-motion';
import { CycleRing } from '@/components/CycleRing/CycleRing';
import { DayStrip } from '@/components/DayStrip/DayStrip';
import { PhaseBadge } from '@/components/PhaseBadge/PhaseBadge';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { Card } from '@/components/ui/Card';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import { formatDisplayDate, today } from '@/services/CycleEngine';
import { ForYou } from '@/components/ForYou/ForYou';
import './Home.css';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 300, damping: 24 },
  },
};

export function Home() {
  const { logs, phaseInfo, prediction, cycles, settings } = useCycleStore();
  const { setActiveTab, setSelectedDate, setAskOpen } = useUIStore();

  const todayStr = today();
  const todayLog = logs[todayStr];
  const greeting = settings.name
    ? `Hey ${settings.name}`
    : 'Hey there';

  const cycleLength = prediction?.predictedCycleLength || settings.cycleLength || 28;
  const periodLength = prediction?.predictedPeriodLength || settings.periodLength || 5;

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  const handleLogClick = () => {
    triggerHaptic();
    setSelectedDate(todayStr);
    setActiveTab('log');
  };

  const handleDaySelect = (date: string) => {
    triggerHaptic();
    setSelectedDate(date);
    setActiveTab('log');
  };

  return (
    <motion.div
      className="home"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div className="home__header" variants={itemVariants}>
        <div className="home__user-bar">
          <MascotDisplay state={phaseInfo.mascotState} size="sm" />
          <div className="home__user-info">
            <h2 className="home__greeting">{greeting}</h2>
            <p className="home__date text-muted">{formatDisplayDate(todayStr)}</p>
          </div>
        </div>
      </motion.div>

      {/* Day Strip */}
      <motion.div variants={itemVariants}>
        <DayStrip
          logs={logs}
          onDaySelect={handleDaySelect}
        />
      </motion.div>

      {/* Phase Badge */}
      <motion.div className="home__phase" variants={itemVariants}>
        <PhaseBadge
          phase={phaseInfo.phase}
          phaseName={phaseInfo.phaseName}
          description={phaseInfo.phaseDescription}
          onInfoClick={() => { triggerHaptic(); setActiveTab('phase'); }}
        />
      </motion.div>

      {/* Cycle Ring */}
      <motion.div className="home__ring-section" variants={itemVariants}>
        <CycleRing
          dayInCycle={phaseInfo.dayInCycle}
          cycleLength={cycleLength}
          periodLength={periodLength}
          phase={phaseInfo.phase}
          prediction={prediction}
          daysUntilNextPeriod={phaseInfo.daysUntilNextPeriod}
          daysLate={phaseInfo.daysLate}
          onLogClick={handleLogClick}
        />
      </motion.div>

      {/* Today's log card */}
      <motion.div className="home__summary" variants={itemVariants}>
        {todayLog ? (
          <Card variant="outlined" padding="md">
            <div className="home__summary-header">
              <h3>Today's Log</h3>
              <motion.button
                className="home__summary-edit"
                onClick={handleLogClick}
                whileTap={{ scale: 0.92 }}
              >
                Edit
              </motion.button>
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
              <motion.button
                className="home__empty-cta"
                onClick={handleLogClick}
                whileTap={{ scale: 0.95 }}
              >
                <span>Log how you're feeling</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14" />
                  <path d="M12 5l7 7-7 7" />
                </svg>
              </motion.button>
            </div>
          </Card>
        )}
      </motion.div>

      {/* Today's summary ritual card */}
      <motion.button
        className="home__today-card"
        onClick={() => { triggerHaptic(); setActiveTab('today'); }}
        variants={itemVariants}
        whileTap={{ scale: 0.96, y: 2 }}
      >
        <span className="home__today-kicker">Today, for you</span>
        <span className="home__today-copy">
          {phaseInfo.phase === 'menstrual' ? 'A softer pace is still a full day.' :
          phaseInfo.phase === 'luteal' ? 'Make room for one thing that feels easier.' :
          'Your body has its own rhythm. Let it set the tone.'}
        </span>
        <span className="home__today-link">Open today’s ritual</span>
      </motion.button>

      <motion.div className="home__for-you" variants={itemVariants}>
        <ForYou />
      </motion.div>

      <motion.button className="home__ask" onClick={() => { triggerHaptic(); setAskOpen(true); }} variants={itemVariants} whileTap={{ scale: 0.97 }}>
        <span><strong>Ask Laali</strong><small>Quick answers about your cycle</small></span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
      </motion.button>

      {/* Prediction confidence */}
      {prediction && cycles.length >= 2 && (
        <motion.div className="home__confidence" variants={itemVariants}>
          <Card variant="outlined" padding="sm">
            <div className="home__confidence-row">
              <span className="home__confidence-label">Prediction confidence</span>
              <div className="home__confidence-bar">
                <motion.div
                  className="home__confidence-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round(prediction.confidence * 100)}%` }}
                  transition={{ delay: 0.5, duration: 0.8, ease: 'easeOut' }}
                />
              </div>
              <span className="home__confidence-value">
                {Math.round(prediction.confidence * 100)}%
              </span>
            </div>
          </Card>
        </motion.div>
      )}
    </motion.div>
  );
}
