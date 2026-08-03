/* ===========================
   Laali Onboarding Flow
   3-step: Welcome → Basic Info → History Import
   =========================== */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { Button } from '@/components/ui/Button';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, formatDate, today } from '@/services/CycleEngine';
import type { CyclePeriod } from '@/services/CycleEngine';
import './Onboarding.css';

const pageVariants = {
  enter: { opacity: 0, x: 60 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -60 },
};

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [mascotName, setMascotName] = useState('Laali');
  const [lastPeriodDate, setLastPeriodDate] = useState('');
  const [periodLength, setPeriodLength] = useState(5);
  const [cycleLength, setCycleLength] = useState(28);
  const [importDates, setImportDates] = useState<string[]>([]);
  const { updateSettings, importHistory, logDay, recalculate } = useCycleStore();

  const handleComplete = useCallback(() => {
    // Save settings
    updateSettings({
      name,
      mascotName: mascotName.trim() || 'Laali',
      periodLength,
      cycleLength,
      onboardingComplete: true,
    });

    // If last period date was entered, create log entries
    if (lastPeriodDate) {
      for (let i = 0; i < periodLength; i++) {
        const date = addDays(lastPeriodDate, i);
        logDay(date, {
          date,
          flow: i === 0 || i === periodLength - 1 ? 'light' : 'medium',
        });
      }
    }

    // Import past periods if any
    if (importDates.length > 0) {
      const cycles: CyclePeriod[] = importDates.map(startDate => ({
        startDate,
        endDate: addDays(startDate, periodLength - 1),
        periodLength,
      }));
      importHistory(cycles);
    }

    recalculate();
  }, [name, lastPeriodDate, periodLength, cycleLength, importDates, updateSettings, importHistory, logDay, recalculate]);

  const toggleImportDate = (date: string) => {
    setImportDates(prev =>
      prev.includes(date)
        ? prev.filter(d => d !== date)
        : [...prev, date].sort()
    );
  };

  // Generate past months for import calendar
  const getPastMonthDates = () => {
    const months: { label: string; dates: string[] }[] = [];
    const todayDate = new Date();

    for (let m = 1; m <= 6; m++) {
      const monthDate = new Date(todayDate.getFullYear(), todayDate.getMonth() - m, 1);
      const label = monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
      const dates: string[] = [];

      for (let d = 1; d <= daysInMonth; d++) {
        dates.push(formatDate(new Date(monthDate.getFullYear(), monthDate.getMonth(), d)));
      }
      months.push({ label, dates });
    }
    return months;
  };

  return (
    <div className="onboarding">
      {/* Progress dots */}
      <div className="onboarding__progress">
        {[0, 1, 2].map(i => (
          <motion.div
            key={i}
            className={`onboarding__dot ${i === step ? 'onboarding__dot--active' : ''} ${i < step ? 'onboarding__dot--done' : ''}`}
            animate={{ scale: i === step ? 1.3 : 1 }}
            transition={{ type: 'spring' }}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ── Step 0: Welcome ── */}
        {step === 0 && (
          <motion.div
            key="welcome"
            className="onboarding__step"
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          >
            <div className="onboarding__hero">
              <MascotDisplay state="neutral" size="lg" />
              <motion.img
                src="/logo.png"
                alt="Laali"
                className="onboarding__logo-wordmark"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              />
              <motion.h1
                className="onboarding__title"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                Track your cycle,<br />beautifully
              </motion.h1>
              <motion.p
                className="onboarding__subtitle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
              >
                Private, smart, and designed with care.
                <br />Your data stays yours, always.
              </motion.p>
            </div>

            <motion.div
              className="onboarding__actions"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
            >
              <Button variant="primary" size="lg" fullWidth onClick={() => setStep(1)}>
                Get Started
              </Button>
            </motion.div>
          </motion.div>
        )}

        {/* ── Step 1: Basic Info ── */}
        {step === 1 && (
          <motion.div
            key="info"
            className="onboarding__step"
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          >
            <div className="onboarding__content">
              <MascotDisplay state="energetic" size="sm" />
              <h1 className="onboarding__title">Tell us a little</h1>
              <p className="onboarding__subtitle text-muted">
                This helps us make accurate predictions from day one.
              </p>

              <div className="onboarding__form">
                <div className="onboarding__field">
                  <label className="onboarding__label" htmlFor="onb-name">Your name (optional)</label>
                  <input
                    id="onb-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="How should we greet you?"
                    className="onboarding__input"
                  />
                </div>

                <div className="onboarding__field">
                  <label className="onboarding__label" htmlFor="onb-mascot">What should we call your little companion? (optional)</label>
                  <input
                    id="onb-mascot"
                    type="text"
                    value={mascotName}
                    onChange={(e) => setMascotName(e.target.value)}
                    placeholder="Laali"
                    className="onboarding__input"
                  />
                </div>

                <div className="onboarding__field">
                  <label className="onboarding__label" htmlFor="onb-last-period">When did your last period start?</label>
                  <input
                    id="onb-last-period"
                    type="date"
                    value={lastPeriodDate}
                    onChange={(e) => setLastPeriodDate(e.target.value)}
                    max={today()}
                    className="onboarding__input"
                  />
                </div>

                <div className="onboarding__row">
                  <div className="onboarding__field onboarding__field--half">
                    <label className="onboarding__label">Period length</label>
                    <div className="onboarding__stepper">
                      <button className="onboarding__stepper-btn" onClick={() => setPeriodLength(Math.max(1, periodLength - 1))}>−</button>
                      <span className="onboarding__stepper-value">{periodLength} days</span>
                      <button className="onboarding__stepper-btn" onClick={() => setPeriodLength(Math.min(14, periodLength + 1))}>+</button>
                    </div>
                  </div>

                  <div className="onboarding__field onboarding__field--half">
                    <label className="onboarding__label">Cycle length</label>
                    <div className="onboarding__stepper">
                      <button className="onboarding__stepper-btn" onClick={() => setCycleLength(Math.max(18, cycleLength - 1))}>−</button>
                      <span className="onboarding__stepper-value">{cycleLength} days</span>
                      <button className="onboarding__stepper-btn" onClick={() => setCycleLength(Math.min(45, cycleLength + 1))}>+</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="onboarding__actions">
              <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
              <Button variant="primary" onClick={() => setStep(2)}>Continue</Button>
            </div>
          </motion.div>
        )}

        {/* ── Step 2: Import History ── */}
        {step === 2 && (
          <motion.div
            key="import"
            className="onboarding__step"
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          >
            <div className="onboarding__content">
              <MascotDisplay state={importDates.length > 0 ? 'celebratory' : 'neutral'} size="sm" />
              <h1 className="onboarding__title">Bring your history</h1>
              <p className="onboarding__subtitle text-muted">
                Tap the <strong>start date</strong> of each past period you remember.
                This helps predictions be accurate from day one.
              </p>

              <div className="onboarding__import-calendar">
                {getPastMonthDates().map(({ label, dates }) => (
                  <div key={label} className="onboarding__month">
                    <h3 className="onboarding__month-label">{label}</h3>
                    <div className="onboarding__month-grid">
                      {/* Day name headers */}
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                        <span key={i} className="onboarding__day-header">{d}</span>
                      ))}
                      {/* Empty slots for offset */}
                      {dates.length > 0 && Array.from({ length: new Date(dates[0] + 'T00:00:00').getDay() }).map((_, i) => (
                        <span key={`empty-${i}`} className="onboarding__day-empty" />
                      ))}
                      {/* Date cells */}
                      {dates.map(dateStr => {
                        const d = new Date(dateStr + 'T00:00:00').getDate();
                        const isSelected = importDates.includes(dateStr);
                        return (
                          <motion.button
                            key={dateStr}
                            className={`onboarding__day-btn ${isSelected ? 'onboarding__day-btn--selected' : ''}`}
                            onClick={() => toggleImportDate(dateStr)}
                            whileTap={{ scale: 0.85 }}
                          >
                            {d}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {importDates.length > 0 && (
                <motion.div
                  className="onboarding__import-count"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {importDates.length} period{importDates.length > 1 ? 's' : ''} marked
                </motion.div>
              )}
            </div>

            <div className="onboarding__actions">
              <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
              <Button variant="ghost" onClick={handleComplete}>Skip</Button>
              <Button variant="primary" onClick={handleComplete}>
                {importDates.length > 0 ? 'Import & Start' : "Start Fresh"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
