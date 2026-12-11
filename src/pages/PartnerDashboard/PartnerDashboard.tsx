/* ===========================
   Laali Partner Dashboard
   Simplified home for Partner-role users:
   shows connected partner's cycle phase and mood
   Staggered entrance animations & tactile press feedback
   =========================== */

import { useEffect, useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { useUser } from '@clerk/react';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { Card } from '@/components/ui/Card';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import { addDays, daysBetween, phaseOnDay, today as todayIso } from '@/services/CycleEngine';

interface SharedSnapshot {
  need?: { text: string; date: string } | null;
  phase: string;
  dayInCycle: number;
  daysUntilNextPeriod: number;
  nextPeriodStart: string | null;
  cycleLength?: number | null;
  periodEndDay?: number | null;
  ovulationDay?: number | null;
  feeling?: string[] | null;
  rangeDays?: number | null;
  history?: number[];
  regularity?: 'steady' | 'varies' | 'irregular' | null;
  updatedAt: string;
}
import './PartnerDashboard.css';

// ── Phase pill helpers ─────────────────────────────────────────────────────

const PHASE_LABELS: Record<string, string> = {
  menstrual:   'Menstrual',
  follicular:  'Follicular',
  ovulation:   'Ovulation',
  luteal:      'Luteal',
};

const PHASE_COLORS: Record<string, string> = {
  menstrual:  'var(--color-phase-menstrual)',
  follicular: 'var(--color-phase-follicular)',
  ovulation:  'var(--color-phase-ovulation)',
  luteal:     'var(--color-phase-luteal)',
};

const PHASE_BG: Record<string, string> = {
  menstrual:  'var(--color-phase-menstrual-bg)',
  follicular: 'var(--color-phase-follicular-bg)',
  ovulation:  'var(--color-phase-ovulation-bg, #FCF0DC)',
  luteal:     'var(--color-phase-luteal-bg)',
};

const CARE_TIPS: Record<string, string[]> = {
  menstrual: [
    'Warmth and rest are most comforting right now.',
    'Gentle check-ins matter more than solutions.',
    'A heating pad or warm drink can go a long way.',
  ],
  follicular: [
    'Energy is rising, a great time for plans together.',
    'They may feel more social and adventurous.',
    'Support creative or new activities today.',
  ],
  ovulation: [
    'Peak energy and confidence phase.',
    'Communication feels easier right now.',
    'Great time for meaningful conversations.',
  ],
  luteal: [
    'Mood may shift, so patience and presence help.',
    'Avoid unnecessary conflict or pressure.',
    'Small gestures of care mean a lot.',
  ],
};

const PHASE_FEELS: Record<string, string> = {
  menstrual:  'Cramps, tiredness or a headache are common, and energy often runs low.',
  follicular: 'Energy and mood often lift as the period ends.',
  ovulation:  'Often the most energetic and sociable stretch. Pregnancy is most likely around now.',
  luteal:     'Bloating, cravings, tender breasts or a shorter fuse can show up, especially in the last few days.',
};

const PHASE_IDEAS: Record<string, { say: string; skip: string; treat: string; plan: string }> = {
  menstrual: {
    say: 'Do you want company or some quiet?',
    skip: 'Is it really that bad?',
    treat: 'Something warm: soup, tea or dark chocolate.',
    plan: 'A film at home and an early night.',
  },
  follicular: {
    say: 'What do you feel like doing this week?',
    skip: 'Planning everything without asking.',
    treat: 'A fresh breakfast or a favourite new place.',
    plan: 'A walk, a class or a day trip.',
  },
  ovulation: {
    say: 'I love spending time with you.',
    skip: 'Brushing off what they want to talk about.',
    treat: 'Dinner out.',
    plan: 'A date night or time with friends.',
  },
  luteal: {
    say: 'I can take that off your plate.',
    skip: 'Are you PMSing?',
    treat: 'Their comfort snack, no questions asked.',
    plan: 'Something low-key, easy to cancel.',
  },
};

const PHASE_GUIDE: { id: string; name: string; length: string; body: string; feel: string; help: string }[] = [
  { id: 'menstrual', name: 'Period (menstrual)', length: 'Usually 3 to 7 days',
    body: 'The womb lining sheds. Hormones (estrogen and progesterone) are at their lowest.',
    feel: 'Cramps, back ache, tiredness, headaches and lower mood are common. Some people feel relief and lighter once it starts.',
    help: 'Offer warmth, food and rest. Take chores off their plate. Ask what they need instead of guessing.' },
  { id: 'follicular', name: 'Follicular', length: 'From the end of the period until ovulation, often about a week',
    body: 'Estrogen climbs as an egg matures. The womb lining starts rebuilding.',
    feel: 'Energy, mood and focus often lift. Many feel more social, creative and ready to try new things.',
    help: 'A good time for plans, trips and big conversations. Match their energy without over-planning for them.' },
  { id: 'ovulation', name: 'Ovulation', length: 'The egg is released over 1 to 2 days; the fertile window is about 6 days',
    body: 'A surge of LH releases the egg. Estrogen peaks. Pregnancy is most likely in this window.',
    feel: 'Often peak confidence, energy and interest in closeness. Some feel a one-sided twinge, or more discharge.',
    help: 'Great for dates and time together. If you are avoiding or planning pregnancy, talk about it openly now.' },
  { id: 'luteal', name: 'Luteal (pre-period)', length: 'Roughly 12 to 16 days, ending when the period starts',
    body: 'Progesterone rises, then both hormones fall sharply in the last days if there is no pregnancy.',
    feel: 'Bloating, cravings, tender breasts, poor sleep and a shorter fuse (PMS) can build, mostly in the last 3 to 5 days.',
    help: 'Be patient and low-key. Do not say "are you PMSing?". Keep comfort food and pads or heat packs handy.' },
];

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

export function PartnerDashboard() {
  const { user } = useUser();
  const { supabase } = useSupabaseClient();
  const { settings } = useCycleStore();
  const setActiveTab = useUIStore((s) => s.setActiveTab);

  const [partnerName, setPartnerName] = useState('');
  const [isPaired, setIsPaired] = useState(false);

  // Refetch when the app comes back to the foreground.
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && setRefresh((n) => n + 1);
    document.addEventListener('visibilitychange', onVisible);
    // Also check every 20 s while open, so a new request shows up without reopening.
    const poll = setInterval(() => document.visibilityState === 'visible' && setRefresh((n) => n + 1), 20000);
    return () => { document.removeEventListener('visibilitychange', onVisible); clearInterval(poll); };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from('couple_pairings')
      .select('pair_code, status, user_id, partner_id')
      .or(`partner_id.eq.${user.id},user_id.eq.${user.id}`)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (error) return; // keep what's on screen rather than claim "not paired"
        if (data && data.status === 'paired') {
          const primaryUserId = data.user_id;
          // select('*') so this still works before the shared_snapshot column exists.
          const { data: prof } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('user_id', primaryUserId)
            .maybeSingle();

          setPartnerName(prof?.name || 'Your partner');
          setSnapshot((prof?.shared_snapshot as SharedSnapshot | null) ?? null);
          setIsPaired(true);
        } else {
          setIsPaired(false);
        }
      });
  }, [user?.id, supabase, refresh]);

  const [snapshot, setSnapshot] = useState<SharedSnapshot | null>(null);
  // The snapshot is as of the day the tracker last opened the app; roll the
  // day counters forward to today.
  const daysSince = snapshot?.updatedAt ? Math.max(0, daysBetween(snapshot.updatedAt, todayIso())) : 0;
  const dayInCycle = snapshot ? snapshot.dayInCycle + daysSince : null;
  // The saved phase is from the day it was shared: move it on with the day count.
  const sharedPhase = snapshot && dayInCycle !== null && snapshot.periodEndDay && snapshot.ovulationDay
    ? phaseOnDay(dayInCycle, snapshot.periodEndDay, snapshot.ovulationDay)
    : snapshot?.phase ?? null;
  const daysUntilPeriod = snapshot ? Math.max(0, snapshot.daysUntilNextPeriod - daysSince) : null;
  const nextDate = snapshot?.nextPeriodStart
    ? new Date(`${snapshot.nextPeriodStart}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null;
  // Fresh ideas each day from /api/ideas; the built-in ones cover offline or errors.
  const [fresh, setFresh] = useState<{ phase: string; say: string; skip: string; treat: string; plan: string; note: string } | null>(null);
  useEffect(() => {
    if (!sharedPhase || daysUntilPeriod === null) return;
    const stop = new AbortController();
    fetch(`/api/ideas?phase=${sharedPhase}&until=${Math.min(60, daysUntilPeriod)}&d=${todayIso()}`, { signal: stop.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => typeof data.say === 'string' && setFresh({ ...data, phase: sharedPhase }))
      .catch(() => {});
    return () => stop.abort();
  }, [sharedPhase, daysUntilPeriod]);
  const ai = fresh?.phase === sharedPhase ? fresh : null;
  const ideas = ai ?? PHASE_IDEAS[sharedPhase ?? ''];
  // Dates worth knowing, worked out from the one shared date. Past ones are dropped.
  const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const next = snapshot?.nextPeriodStart;
  const ahead = next ? ([
    ['Pre-period days start', addDays(next, -5)],
    ['Period expected', next],
    ['Energy usually returns', addDays(next, 5)],
  ] as const).filter(([, d]) => d >= todayIso()) : [];

  const greeting = settings.name
    ? `Hi, ${settings.name}`
    : user?.firstName
      ? `Hi, ${user.firstName}`
      : 'Hello';

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
  });

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  return (
    <motion.div
      className="partner-dashboard"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Header greeting */}
      <motion.div className="partner-dashboard__header" variants={itemVariants}>
        <div className="partner-dashboard__greeting">{greeting}</div>
        <div className="partner-dashboard__date">{today}</div>
      </motion.div>

      {isPaired ? (
        <>
          {/* Partner phase card */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" padding="md">
              <div className="partner-dashboard__phase-header">
                <div className="partner-dashboard__partner-badge">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                  {partnerName}
                </div>
              </div>

              {sharedPhase ? (
                <div className="partner-dashboard__phase-content">
                  <div
                    className="partner-dashboard__phase-pill"
                    style={{
                      background: PHASE_BG[sharedPhase],
                      color: PHASE_COLORS[sharedPhase],
                    }}
                  >
                    {PHASE_LABELS[sharedPhase] || sharedPhase} phase
                  </div>
                  <MascotDisplay state="neutral" size="sm" />
                  <p className="partner-dashboard__phase-desc">
                    {partnerName} is in the <strong>{PHASE_LABELS[sharedPhase] || sharedPhase}</strong> phase
                    {dayInCycle ? <> (day {dayInCycle})</> : null}.
                    {daysUntilPeriod !== null && daysUntilPeriod > 0 && (
                      <> Next period in about {daysUntilPeriod} day{daysUntilPeriod === 1 ? '' : 's'}.</>
                    )}
                  </p>
                </div>
              ) : (
                <div className="partner-dashboard__phase-pending">
                  <MascotDisplay state="neutral" size="sm" />
                  <p className="partner-dashboard__pending-text">
                    Nothing shared yet. {partnerName}'s phase shows up here once
                    they log a period and have sharing turned on.
                  </p>
                </div>
              )}
            </Card>
          </motion.div>

          {snapshot?.need?.date === todayIso() && (
            <motion.div variants={itemVariants}>
              <Card variant="elevated" padding="md">
                <div className="partner-dashboard__tip-header">{partnerName} would love, today</div>
                <p className="partner-dashboard__need">{snapshot.need.text}</p>
              </Card>
            </motion.div>
          )}

          {sharedPhase && (
            <>
              <motion.div className="partner-dashboard__tiles" variants={itemVariants}>
                <Card variant="outlined" padding="md">
                  <span className="partner-dashboard__tile-label">Cycle day</span>
                  <strong className="partner-dashboard__tile-value">{dayInCycle}</strong>
                </Card>
                <Card variant="outlined" padding="md">
                  <span className="partner-dashboard__tile-label">Next period</span>
                  <strong className="partner-dashboard__tile-value">
                    {daysUntilPeriod === 0 ? 'Due now' : nextDate ? `${nextDate}${snapshot?.rangeDays ? ` ±${snapshot.rangeDays}d` : ''}` : '-'}
                  </strong>
                </Card>
              </motion.div>

              {dayInCycle !== null && snapshot?.cycleLength ? (
                <motion.div variants={itemVariants}>
                  <Card variant="outlined" padding="md">
                    <div className="partner-dashboard__tip-header">Where they are in the cycle</div>
                    <div className="partner-dashboard__bar" role="img" aria-label={`Day ${dayInCycle} of about ${snapshot.cycleLength}`}>
                      <span style={{ width: `${Math.min(100, (dayInCycle / snapshot.cycleLength) * 100)}%`, background: PHASE_COLORS[sharedPhase] }} />
                    </div>
                    <p className="partner-dashboard__tip-text">Day {dayInCycle} of about {snapshot.cycleLength}.</p>
                  </Card>
                </motion.div>
              ) : null}

              {snapshot?.history && snapshot.history.length >= 2 && (
                <motion.div variants={itemVariants}>
                  <Card variant="outlined" padding="md">
                    <div className="partner-dashboard__tip-header">Recent cycle lengths</div>
                    <div className="partner-dashboard__bars" role="img" aria-label={`Last cycles in days: ${snapshot.history.join(', ')}`}>
                      {snapshot.history.map((n, i) => (
                        <div key={i}><b>{n}</b><span style={{ height: `${Math.max(12, (n / Math.max(...snapshot.history!)) * 80)}px` }} /></div>
                      ))}
                    </div>
                    <p className="partner-dashboard__tip-text">
                      {snapshot.regularity === 'steady' && 'Very regular, so timing is easy to predict.'}
                      {snapshot.regularity === 'varies' && 'Varies a few days from cycle to cycle, which is normal. Dates are a guide.'}
                      {snapshot.regularity === 'irregular' && 'Cycle length swings quite a bit, so treat dates as rough and ask how they feel.'}
                    </p>
                  </Card>
                </motion.div>
              )}

              {snapshot?.feeling && snapshot.feeling.length > 0 && snapshot.updatedAt === todayIso() && (
                <motion.div variants={itemVariants}>
                  <Card variant="outlined" padding="md">
                    <div className="partner-dashboard__tip-header">How {partnerName} says they feel today</div>
                    <div className="partner-dashboard__chips">
                      {snapshot.feeling.map((f) => <span key={f}>{f}</span>)}
                    </div>
                  </Card>
                </motion.div>
              )}

              <motion.div variants={itemVariants}>
                <Card variant="outlined" padding="md">
                  <div className="partner-dashboard__tip-header">What they may be feeling</div>
                  <p className="partner-dashboard__tip-text">{ai?.note ?? PHASE_FEELS[sharedPhase]}</p>
                  {sharedPhase !== 'menstrual' && daysUntilPeriod !== null && daysUntilPeriod <= 3 && (
                    <p className="partner-dashboard__tip-text">Period is close: stock up on pads, snacks or whatever they like.</p>
                  )}
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card variant="outlined" padding="md">
                  <div className="partner-dashboard__tip-header">How you can help</div>
                  <ul className="partner-dashboard__tips">
                    {CARE_TIPS[sharedPhase]?.map((tip) => <li key={tip}>{tip}</li>)}
                  </ul>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card variant="outlined" padding="md">
                  <div className="partner-dashboard__tip-header">Today's ideas</div>
                  <dl className="partner-dashboard__rows">
                    <div><dt>Try saying</dt><dd>“{ideas?.say}”</dd></div>
                    <div><dt>Avoid</dt><dd>{ideas?.skip}</dd></div>
                    <div><dt>A small treat</dt><dd>{ideas?.treat}</dd></div>
                    <div><dt>Time together</dt><dd>{ideas?.plan}</dd></div>
                  </dl>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card variant="outlined" padding="md">
                  <div className="partner-dashboard__tip-header">Understand each phase</div>
                  <div className="partner-dashboard__guide">
                    {PHASE_GUIDE.map((g) => (
                      <details key={g.id} open={g.id === sharedPhase}>
                        <summary>
                          <span className="partner-dashboard__dot" style={{ background: PHASE_COLORS[g.id] }} />
                          {g.name}{g.id === sharedPhase && <em> · now</em>}
                        </summary>
                        <dl className="partner-dashboard__rows">
                          <div><dt>How long</dt><dd>{g.length}</dd></div>
                          <div><dt>In the body</dt><dd>{g.body}</dd></div>
                          <div><dt>How it can feel</dt><dd>{g.feel}</dd></div>
                          <div><dt>How you can help</dt><dd>{g.help}</dd></div>
                        </dl>
                      </details>
                    ))}
                  </div>
                  <p className="partner-dashboard__tip-text">General guide. Everyone's cycle is different, so ask them.</p>
                </Card>
              </motion.div>

              {ahead.length > 0 && (
                <motion.div variants={itemVariants}>
                  <Card variant="outlined" padding="md">
                    <div className="partner-dashboard__tip-header">Coming up</div>
                    <dl className="partner-dashboard__rows">
                      {ahead.map(([label, d]) => <div key={label}><dt>{label}</dt><dd>{shortDate(d)}</dd></div>)}
                    </dl>
                  </Card>
                </motion.div>
              )}

              <p className="partner-dashboard__note">
                Estimates, and everyone is different. Ask how they feel.{ai && ' Ideas written by AI.'}
                {daysSince > 2 && ` Last updated ${daysSince} days ago.`}
              </p>
            </>
          )}
        </>
      ) : (
        /* Not paired yet */
        <motion.div variants={itemVariants}>
          <Card variant="elevated" padding="md">
            <div className="partner-dashboard__unpaired">
              <MascotDisplay state="neutral" size="md" />
              <h2 className="partner-dashboard__unpaired-title">Connect with your partner</h2>
              <p className="partner-dashboard__unpaired-desc">
                You have not paired with anyone yet. Go to Settings and use the Couples section to connect.
              </p>
              <motion.button
                className="partner-dashboard__settings-link"
                onClick={() => { triggerHaptic(); setActiveTab('settings'); }}
                whileTap={{ scale: 0.95 }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                Open settings
              </motion.button>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Partner info */}
      <motion.div className="partner-dashboard__footer" variants={itemVariants}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        Only data your partner chooses to share is visible here.
      </motion.div>
    </motion.div>
  );
}
