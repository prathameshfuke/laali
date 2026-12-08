/* ===========================
   Laali Onboarding Flow
   Role-aware: Step 0 picks Primary vs Partner,
   then branches into the correct setup path.
   =========================== */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@clerk/react';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { SupabaseSyncService } from '@/services/SupabaseSyncService';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { Button } from '@/components/ui/Button';
import { useCycleStore } from '@/stores/cycleStore';
import type { UserRole, UserSettings } from '@/stores/cycleStore';
import { addDays, formatDate, today } from '@/services/CycleEngine';
import type { CyclePeriod } from '@/services/CycleEngine';
import type { SupabaseClient } from '@supabase/supabase-js';
import './Onboarding.css';

// The onboarding write is the one that decides whether the person tracking
// their cycle ever sees a pairing code — silently swallowing a failure here
// (as SupabaseSyncService.syncUserProfile does, by design, for background
// syncs) leaves role/pairing_code permanently blank server-side. Retry once
// before giving up so a transient failure (e.g. the Clerk→Supabase token
// not being ready yet immediately after sign-up) doesn't strand the account.
async function syncProfileWithRetry(
  supabase: SupabaseClient,
  userId: string,
  settings: UserSettings,
  attempt = 0
): Promise<void> {
  const ok = await SupabaseSyncService.syncUserProfile(supabase, userId, settings);
  if (!ok && attempt < 1) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return syncProfileWithRetry(supabase, userId, settings, attempt + 1);
  }
  if (!ok) {
    console.error('Onboarding profile sync failed after retry — role/pairing_code may be missing server-side for user', userId);
  }
}

const pageVariants = {
  enter: { opacity: 0, x: 60 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -60 },
};

// ── SVG Icons ──────────────────────────────────────────────────────────────

function PrimaryIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

function PartnerIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

// ── Component ──────────────────────────────────────────────────────────────

export function Onboarding() {
  const { user } = useUser();
  const { supabase } = useSupabaseClient();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<UserRole>(null);

  // Primary-path state
  const [name, setName] = useState('');
  const [mascotName, setMascotName] = useState('Laali');
  const [lastPeriodDate, setLastPeriodDate] = useState('');
  const [periodLength, setPeriodLength] = useState(5);
  const [cycleLength, setCycleLength] = useState(28);
  const [importDates, setImportDates] = useState<string[]>([]);

  // Partner-path state
  const [partnerName, setPartnerName] = useState('');

  const { updateSettings, importHistory, logDay, recalculate } = useCycleStore();

  // ── Helpers ──

  const toggleImportDate = (date: string) => {
    setImportDates(prev =>
      prev.includes(date)
        ? prev.filter(d => d !== date)
        : [...prev, date].sort()
    );
  };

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

  // ── Completion handlers ──

  const handleCompletePrimary = useCallback(() => {
    const newSettings = {
      name,
      mascotName: mascotName.trim() || 'Laali',
      role: 'primary' as const,
      periodLength,
      cycleLength,
      onboardingComplete: true,
    };

    updateSettings(newSettings);

    if (user?.id) {
      syncProfileWithRetry(supabase, user.id, {
        ...useCycleStore.getState().settings,
        ...newSettings,
      });
    }

    if (lastPeriodDate) {
      for (let i = 0; i < periodLength; i++) {
        const date = addDays(lastPeriodDate, i);
        logDay(date, {
          date,
          flow: i === 0 || i === periodLength - 1 ? 'light' : 'medium',
        });
      }
    }

    if (importDates.length > 0) {
      const cycles: CyclePeriod[] = importDates.map(startDate => ({
        startDate,
        endDate: addDays(startDate, periodLength - 1),
        periodLength,
      }));
      importHistory(cycles);
      if (user?.id) {
        SupabaseSyncService.syncImportedCycles(supabase, user.id, cycles);
      }
    }

    recalculate();
  }, [name, mascotName, lastPeriodDate, periodLength, cycleLength, importDates, updateSettings, importHistory, logDay, recalculate, user?.id, supabase]);

  const handleCompletePartner = useCallback(() => {
    const newSettings = {
      name: partnerName.trim() || 'Partner',
      mascotName: 'Laali',
      role: 'partner' as const,
      onboardingComplete: true,
    };

    updateSettings(newSettings);

    if (user?.id) {
      syncProfileWithRetry(supabase, user.id, {
        ...useCycleStore.getState().settings,
        ...newSettings,
      });
    }
  }, [partnerName, updateSettings, user?.id, supabase]);

  // ── Progress dots ──
  // Primary: steps 0, 1, 2, 3 (role, info, history)
  // Partner: steps 0, 1 (role, connect)
  const primaryTotalSteps = 3;
  const partnerTotalSteps = 2;

  const totalSteps = role === 'partner' ? partnerTotalSteps : primaryTotalSteps;
  const progressDots = Array.from({ length: totalSteps });

  // Map displayed step index to dot index
  const dotIndex = step === 0 ? 0 : step - 1;

  // ── Render ──

  return (
    <div className="onboarding">
      {/* Progress dots */}
      {step > 0 && (
        <div className="onboarding__progress">
          {progressDots.map((_, i) => (
            <motion.div
              key={i}
              className={`onboarding__dot ${i === dotIndex ? 'onboarding__dot--active' : ''} ${i < dotIndex ? 'onboarding__dot--done' : ''}`}
              animate={{ scale: i === dotIndex ? 1.3 : 1 }}
              transition={{ type: 'spring' }}
            />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">

        {/* ── Step 0: Welcome + Role Picker ── */}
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
                Welcome to Laali
              </motion.h1>
              <motion.p
                className="onboarding__subtitle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55 }}
              >
                How will you be using the app?
              </motion.p>
            </div>

            <motion.div
              className="onboarding__role-picker"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
            >
              <button
                className={`onboarding__role-card ${role === 'primary' ? 'onboarding__role-card--active' : ''}`}
                onClick={() => setRole('primary')}
                aria-pressed={role === 'primary'}
              >
                <div className="onboarding__role-icon onboarding__role-icon--primary">
                  <PrimaryIcon />
                </div>
                <div className="onboarding__role-text">
                  <strong>Track my cycle</strong>
                  <span>Log periods, symptoms, and mood. Get smart predictions.</span>
                </div>
                {role === 'primary' && (
                  <span className="onboarding__role-check">
                    <CheckCircleIcon />
                  </span>
                )}
              </button>

              <button
                className={`onboarding__role-card ${role === 'partner' ? 'onboarding__role-card--active' : ''}`}
                onClick={() => setRole('partner')}
                aria-pressed={role === 'partner'}
              >
                <div className="onboarding__role-icon onboarding__role-icon--partner">
                  <PartnerIcon />
                </div>
                <div className="onboarding__role-text">
                  <strong>I am a partner</strong>
                  <span>Connect with someone who tracks and see their shared updates.</span>
                </div>
                {role === 'partner' && (
                  <span className="onboarding__role-check">
                    <CheckCircleIcon />
                  </span>
                )}
              </button>
            </motion.div>

            <motion.div
              className="onboarding__actions"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.85 }}
            >
              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={role === null}
                onClick={() => setStep(1)}
              >
                Continue
              </Button>
            </motion.div>
          </motion.div>
        )}

        {/* ═══════════════════════════════════════════
            PRIMARY PATH
        ═══════════════════════════════════════════ */}

        {/* ── Primary Step 1: Basic Info ── */}
        {step === 1 && role === 'primary' && (
          <motion.div
            key="primary-info"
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
                  <label className="onboarding__label" htmlFor="onb-mascot">Companion name (optional)</label>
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

        {/* ── Primary Step 2: Import History ── */}
        {step === 2 && role === 'primary' && (
          <motion.div
            key="primary-import"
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
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                        <span key={i} className="onboarding__day-header">{d}</span>
                      ))}
                      {dates.length > 0 && Array.from({ length: new Date(dates[0] + 'T00:00:00').getDay() }).map((_, i) => (
                        <span key={`empty-${i}`} className="onboarding__day-empty" />
                      ))}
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
              <Button variant="ghost" onClick={handleCompletePrimary}>Skip</Button>
              <Button variant="primary" onClick={handleCompletePrimary}>
                {importDates.length > 0 ? 'Import & Start' : 'Start fresh'}
              </Button>
            </div>
          </motion.div>
        )}

        {/* ═══════════════════════════════════════════
            PARTNER PATH
        ═══════════════════════════════════════════ */}

        {/* ── Partner Step 1: Name + Connect ── */}
        {step === 1 && role === 'partner' && (
          <motion.div
            key="partner-connect"
            className="onboarding__step"
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          >
            <div className="onboarding__content">
              <MascotDisplay state="comforted" size="sm" />
              <h1 className="onboarding__title">Set up your partner view</h1>
              <p className="onboarding__subtitle text-muted">
                Enter your name. You can connect with your partner's code from Settings after setup.
              </p>

              <div className="onboarding__form">
                <div className="onboarding__field">
                  <label className="onboarding__label" htmlFor="partner-name">Your name (optional)</label>
                  <input
                    id="partner-name"
                    type="text"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder="So your partner knows it is you"
                    className="onboarding__input"
                  />
                </div>


                {/* Own code display for partner to share back */}
                <div className="onboarding__partner-own-code" aria-hidden="true" style={{ display: 'none' }}>
                  <div className="onboarding__partner-own-code-label">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    Your code (share this with your partner too)
                  </div>
                  <div className="onboarding__partner-own-code-value">
                    {/* Placeholder — real code generated from Clerk user.id in settings */}
                    <span className="onboarding__code-placeholder">Available after sign-in</span>
                    <button
                      className="onboarding__copy-btn"
                      onClick={() => {
                        navigator.clipboard.writeText('See Settings → Couples');
                      }}
                      type="button"
                    >
                      <CopyIcon />
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="onboarding__actions">
              <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
              <Button variant="ghost" onClick={handleCompletePartner}>Skip for now</Button>
              <Button variant="primary" onClick={handleCompletePartner}>
                Connect & Start
              </Button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
