/* ===========================
   Laali Insights Page
   Cycle trends, stats, and symptom patterns
   Staggered entrance animations & tactile press feedback
   =========================== */

import { useRef, useEffect, useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, comingUp, symptomTiming, today } from '@/services/CycleEngine';
import { downloadReminders } from '@/services/ExportService';
import { InsightCharts } from './InsightCharts';
import './Insights.css';

const statsContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
};

const statItemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 300, damping: 24 },
  },
};

export function Insights() {
  const { cycles, insights, prediction, phaseInfo, logs, settings, updateSettings } = useCycleStore();
  const skipped = settings.skippedCycles ?? [];
  const toggleSkip = (start: string) => updateSettings({ skippedCycles: skipped.includes(start) ? skipped.filter((s) => s !== start) : [...skipped, start] });
  const timing = symptomTiming(logs, cycles);
  const expect = comingUp(timing, phaseInfo.dayInCycle, 10);
  const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const upcoming: [string, string][] = prediction ? ([
    ['Fertile window', prediction.fertileWindowStart, prediction.fertileWindowEnd],
    ['Ovulation', prediction.ovulationDate],
    ['Next period', addDays(prediction.nextPeriodStart, -prediction.rangeDays), addDays(prediction.nextPeriodStart, prediction.rangeDays)],
    ['Period after', addDays(prediction.nextPeriodStart, prediction.predictedCycleLength)],
    ['And after that', addDays(prediction.nextPeriodStart, prediction.predictedCycleLength * 2)],
  ] as [string, string, string?][])
    .filter(([, start, end]) => (end ?? start) >= today())
    .map(([label, start, end]) => [label, end ? `${shortDate(start)} to ${shortDate(end)}` : shortDate(start)]) : [];
  // Past its window, the date rows above vanish; say so instead of showing nothing.
  if (phaseInfo.daysLate > 0) upcoming.unshift(['Period', `${phaseInfo.daysLate} day${phaseInfo.daysLate === 1 ? '' : 's'} later than expected`]);
  const [view, setView] = useState<'insights' | 'learn'>('insights');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const completedCycles = cycles.filter(c => c.cycleLength !== undefined);
  const hasEnoughData = completedCycles.length >= 2;

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  // Draw cycle length trend chart
  useEffect(() => {
    if (!hasEnoughData || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const padding = { top: 20, right: 20, bottom: 30, left: 40 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;

    const lengths = completedCycles.map(c => c.cycleLength!);
    const minLen = Math.min(...lengths) - 2;
    const maxLen = Math.max(...lengths) + 2;
    const range = maxLen - minLen || 1;

    // Y-axis labels
    ctx.font = `${11}px "Figtree", sans-serif`;
    ctx.fillStyle = '#977F89';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const val = Math.round(minLen + (range * i) / 4);
      const y = padding.top + chartH - (chartH * i) / 4;
      ctx.fillText(val.toString(), padding.left - 8, y + 4);

      // Grid line
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.strokeStyle = '#EEDDE010';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // X-axis labels
    ctx.textAlign = 'center';
    ctx.fillStyle = '#977F89';

    // Draw organic line
    const points: { x: number; y: number }[] = lengths.map((len, i) => ({
      x: padding.left + (chartW * i) / (lengths.length - 1 || 1),
      y: padding.top + chartH - (chartH * (len - minLen)) / range,
    }));

    if (points.length > 1) {
      // Fill area under curve
      ctx.beginPath();
      ctx.moveTo(points[0].x, h - padding.bottom);
      points.forEach((p, i) => {
        if (i === 0) {
          ctx.lineTo(p.x, p.y);
        } else {
          const prev = points[i - 1];
          const cpx = (prev.x + p.x) / 2;
          ctx.quadraticCurveTo(prev.x + (cpx - prev.x) * 0.8, prev.y, cpx, (prev.y + p.y) / 2);
          ctx.quadraticCurveTo(p.x - (p.x - cpx) * 0.8, p.y, p.x, p.y);
        }
      });
      ctx.lineTo(points[points.length - 1].x, h - padding.bottom);
      ctx.closePath();
      const gradient = ctx.createLinearGradient(0, padding.top, 0, h - padding.bottom);
      gradient.addColorStop(0, 'rgba(196, 46, 85, 0.15)');
      gradient.addColorStop(1, 'rgba(196, 46, 85, 0)');
      ctx.fillStyle = gradient;
      ctx.fill();

      // Draw line
      ctx.beginPath();
      points.forEach((p, i) => {
        if (i === 0) {
          ctx.moveTo(p.x, p.y);
        } else {
          const prev = points[i - 1];
          const cpx = (prev.x + p.x) / 2;
          ctx.quadraticCurveTo(prev.x + (cpx - prev.x) * 0.8, prev.y, cpx, (prev.y + p.y) / 2);
          ctx.quadraticCurveTo(p.x - (p.x - cpx) * 0.8, p.y, p.x, p.y);
        }
      });
      ctx.strokeStyle = '#C42E55';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Draw dots
      points.forEach((p, i) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#C42E55';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        ctx.fillStyle = '#977F89';
        ctx.font = `${10}px "Figtree", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`#${i + 1}`, p.x, h - padding.bottom + 16);
      });
    }
  }, [hasEnoughData, completedCycles]);

  const topSymptoms = Object.entries(insights.symptomFrequency)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8);

  return (
    <div className="insights-page">
      <div className="insights-page__heading">
        <div>
          <span>Your rhythm</span>
          <h1 className="insights-page__title">{view === 'learn' ? 'Learn with Laali' : 'Insights'}</h1>
        </div>
        <div className="insights-page__tabs">
          <motion.button
            className={view === 'insights' ? 'is-active' : ''}
            onClick={() => { triggerHaptic(); setView('insights'); }}
            whileTap={{ scale: 0.94 }}
          >
            Know
          </motion.button>
          <motion.button
            className={view === 'learn' ? 'is-active' : ''}
            onClick={() => { triggerHaptic(); setView('learn'); }}
            whileTap={{ scale: 0.94 }}
          >
            Care
          </motion.button>
        </div>
      </div>

      {view === 'learn' ? (
        <LearnHub />
      ) : (
        <>
          <motion.div className="insights-page__content"
            variants={statsContainerVariants}
            initial="hidden"
            animate="show"
          >
              <motion.div variants={statItemVariants}>
                <Card variant="outlined" padding="md">
                  <div className="insights-page__digest"><div><span className="insights-page__eyebrow">This week</span><h2>{insights.weeklyDaysLogged} of 7 days logged</h2><p>{insights.weeklyDaysLogged >= 5 ? 'A strong record for spotting what is normal for you.' : 'A few small check-ins can make your next insight clearer.'}</p></div><MascotDisplay state={insights.weeklyDaysLogged >= 5 ? 'celebratory' : 'neutral'} size="sm" /></div>
                </Card>
              </motion.div>
              <motion.div variants={statItemVariants}>
                <Card variant="outlined" padding="md">
                  <div className="insights-page__regularity"><div><span className="insights-page__eyebrow">Cycle regularity</span><h2>{insights.regularityLabel}</h2><p>{insights.regularityLabel === 'Building history' ? 'Six completed cycles give this score its clearest picture.' : 'Based on the variation in your latest six cycles.'}</p></div>{insights.regularityScore && insights.regularityLabel !== 'Building history' ? <strong>{insights.regularityScore}<small>/100</small></strong> : null}</div>
                </Card>
              </motion.div>
              <div className="insights-page__stats insights-page__stats--insight-cards">
                <motion.div variants={statItemVariants}><Card variant="outlined" padding="md"><span className="insights-page__eyebrow">This cycle</span><strong className="insights-page__insight-value">{insights.currentCycleDeviation === null ? '-' : insights.currentCycleDeviation > 0 ? `${insights.currentCycleDeviation} day${insights.currentCycleDeviation === 1 ? '' : 's'} over` : `Day ${phaseInfo.dayInCycle}`}</strong><p className="text-muted">{(insights.currentCycleDeviation ?? 0) > 0 ? 'past your usual cycle length' : `of about ${insights.averageCycleLength}`}</p></Card></motion.div>
                <motion.div variants={statItemVariants}><Card variant="outlined" padding="md"><span className="insights-page__eyebrow">Prediction confidence</span><strong className="insights-page__insight-value">{prediction ? `${Math.round(prediction.confidence * 100)}%` : '-'}</strong><p className="text-muted">{insights.ovulationConfidenceReason}</p></Card></motion.div>
              </div>
              <InsightCharts />
              {upcoming.length > 0 && (
                <motion.div variants={statItemVariants}>
                  <Card variant="outlined" padding="md">
                    <h2 className="insights-page__chart-title">Coming up</h2>
                    <dl className="insights-page__rows">
                      {upcoming.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                    </dl>
                    <p className="insights-page__fine">Estimates only. Do not rely on them for contraception.</p>
                    {prediction && (
                      <button type="button" className="insights-page__action" onClick={() => downloadReminders([0, 1, 2].map((i) => addDays(prediction.nextPeriodStart, i * prediction.predictedCycleLength)).filter((d) => d >= today()))}>
                        Add reminders to calendar
                      </button>
                    )}
                  </Card>
                </motion.div>
              )}
              {cycles.length > 0 && (
                <motion.div variants={statItemVariants}>
                  <Card variant="outlined" padding="md">
                    <h2 className="insights-page__chart-title">Cycle history</h2>
                    <p className="insights-page__fine">An unusual cycle, like one after illness or travel? Skip it so it doesn't skew your averages or predictions.</p>
                    <dl className="insights-page__rows">
                      {cycles.slice(-6).reverse().map((c) => (
                        <div key={c.startDate}>
                          <dt>{shortDate(c.startDate)}</dt>
                          <dd>
                            {c.periodLength}-day period · {c.cycleLength ? `${c.cycleLength}-day cycle` : 'current'}
                            {c.cycleLength !== undefined && (
                              <button type="button" className="insights-page__skip" aria-pressed={skipped.includes(c.startDate)} onClick={() => toggleSkip(c.startDate)}>
                                {skipped.includes(c.startDate) ? 'Skipped' : 'Skip'}
                              </button>
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </Card>
                </motion.div>
              )}
              {expect.length > 0 && (
                <motion.div variants={statItemVariants}>
                  <Card variant="outlined" padding="md">
                    <h2 className="insights-page__chart-title">What to expect soon</h2>
                    <dl className="insights-page__rows">
                      {expect.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.inDays === 0 ? 'usually today' : `usually in ${t.inDays} day${t.inDays === 1 ? '' : 's'}`}</dd></div>)}
                    </dl>
                    <p className="insights-page__fine">From what you logged in past cycles. A guide, not a promise.</p>
                  </Card>
                </motion.div>
              )}
              {timing.length > 0 && (
                <motion.div variants={statItemVariants}>
                  <Card variant="outlined" padding="md">
                    <h2 className="insights-page__chart-title">When things usually show up</h2>
                    <dl className="insights-page__rows">
                      {timing.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>around day {t.day} · {t.count} times</dd></div>)}
                    </dl>
                  </Card>
                </motion.div>
              )}
              {!hasEnoughData ? (
                <motion.p className="insights-page__note text-muted" variants={statItemVariants}>
                  Trends and charts appear after 2 complete cycles.
                </motion.p>
              ) : (<>
              {/* Stats grid */}
              <div className="insights-page__stats">
                <motion.div variants={statItemVariants}>
                  <Card variant="elevated" padding="md">
                    <div className="insights-page__stat">
                      <span className="insights-page__stat-value text-display">
                        {insights.averageCycleLength}
                      </span>
                      <span className="insights-page__stat-label">Avg cycle</span>
                      <span className="insights-page__stat-unit">days</span>
                    </div>
                  </Card>
                </motion.div>

                <motion.div variants={statItemVariants}>
                  <Card variant="elevated" padding="md">
                    <div className="insights-page__stat">
                      <span className="insights-page__stat-value text-display">
                        {insights.averagePeriodLength}
                      </span>
                      <span className="insights-page__stat-label">Avg period</span>
                      <span className="insights-page__stat-unit">days</span>
                    </div>
                  </Card>
                </motion.div>

                <motion.div variants={statItemVariants}>
                  <Card variant="elevated" padding="md">
                    <div className="insights-page__stat">
                      <span className="insights-page__stat-value text-display">
                        {insights.shortestCycle} to {insights.longestCycle}
                      </span>
                      <span className="insights-page__stat-label">Range</span>
                      <span className="insights-page__stat-unit">days</span>
                    </div>
                  </Card>
                </motion.div>

                <motion.div variants={statItemVariants}>
                  <Card variant="elevated" padding="md">
                    <div className="insights-page__stat">
                      <span className="insights-page__stat-value text-display">
                        {insights.totalCycles}
                      </span>
                      <span className="insights-page__stat-label">Cycles</span>
                      <span className="insights-page__stat-unit">tracked</span>
                    </div>
                  </Card>
                </motion.div>
              </div>

              {/* Cycle length trend chart */}
              <motion.div variants={statItemVariants}>
                <Card variant="elevated" padding="md">
                  <h2 className="insights-page__chart-title">Cycle length over time</h2>
                  <canvas
                    ref={canvasRef}
                    className="insights-page__chart"
                    aria-label="Cycle length trend chart"
                  />
                </Card>
              </motion.div>

              {/* Streak */}
              {insights.streakDays > 0 && (
                <motion.div variants={statItemVariants}>
                  <Card variant="outlined" padding="md">
                    <div className="insights-page__streak">
                      <span className="insights-page__streak-icon">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent-rose)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                        </svg>
                      </span>
                      <div>
                        <strong>{insights.streakDays} day streak!</strong>
                        <p className="text-muted" style={{ fontSize: 'var(--font-size-small)' }}>
                          You have logged every day.
                        </p>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              )}

              {/* Top symptoms */}
              {topSymptoms.length > 0 && (
                <motion.div variants={statItemVariants}>
                  <Card variant="elevated" padding="md">
                    <h2 className="insights-page__chart-title">Most logged</h2>
                    <div className="insights-page__symptoms">
                      {topSymptoms.map(([symptom, count], i) => {
                        const maxCount = topSymptoms[0][1] as number;
                        return (
                          <div key={symptom} className="insights-page__symptom-row">
                            <span className="insights-page__symptom-name">{symptom}</span>
                            <div className="insights-page__symptom-bar-bg">
                              <motion.div
                                className="insights-page__symptom-bar"
                                initial={{ width: 0 }}
                                animate={{ width: `${(count / maxCount) * 100}%` }}
                                transition={{ delay: 0.4 + i * 0.05, duration: 0.5 }}
                              />
                            </div>
                            <span className="insights-page__symptom-count">{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </motion.div>
              )}

              {/* Variability note */}
              {insights.variability > 0 && (
                <motion.div className="insights-page__note" variants={statItemVariants}>
                  <p className="text-subtle">
                    Your cycle length varies by ±{insights.variability} days on average.
                    {insights.variability <= 2 && ' That is very regular.'}
                    {insights.variability > 2 && insights.variability <= 5 && ' Some natural variation is normal.'}
                    {insights.variability > 5 && ' Consider chatting with your doctor about cycle irregularity.'}
                  </p>
                </motion.div>
              )}
              </>)}
          </motion.div>
        </>
      )}
    </div>
  );
}

function LearnHub() {
  const [phase, setPhase] = useState(0);
  const guides = [
    { phase: 'Menstrual', title: 'Make space, not excuses.', copy: 'Energy can pull inward during your period. Warmth, rest, and a less packed calendar can be practical care, not a reward.', tone: 'rose' },
    { phase: 'Follicular', title: 'A little lift can feel lovely.', copy: 'Hormones often rise here. If you feel like making plans or trying a new movement, this may be a naturally easier window.', tone: 'apricot' },
    { phase: 'Luteal', title: 'Lower the volume.', copy: 'The days before a period can come with a shorter fuse or quieter energy. A gentler plan is still a plan.', tone: 'sage' },
  ];
  const guide = guides[phase];

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  return (
    <motion.section
      className="learn-hub"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <p className="learn-hub__intro">Small, sensible notes about your cycle. Keep what helps. Leave the rest.</p>
      <div className="learn-hub__cards">
        {guides.map((item, i) => (
          <motion.button
            key={item.phase}
            onClick={() => { triggerHaptic(); setPhase(i); }}
            whileTap={{ scale: 0.95 }}
            className={`learn-hub__card learn-hub__card--${item.tone} ${phase === i ? 'learn-hub__card--active' : ''}`}
          >
            <span>{item.phase} phase</span>
            <strong>{item.title}</strong>
          </motion.button>
        ))}
      </div>
      <article className={`learn-hub__guide learn-hub__guide--${guide.tone}`}>
        <span>PHASE GUIDE · {guide.phase.toUpperCase()}</span>
        <h2>{guide.title}</h2>
        <p>{guide.copy}</p>
        <div className="learn-hub__ritual">
          <strong>Try this today</strong>
          <p>{phase === 0 ? 'Put one comforting thing within easy reach.' : phase === 1 ? 'Take a ten-minute walk somewhere with daylight.' : 'Trade one must-do for a good-enough version.'}</p>
        </div>
      </article>
      <div className="learn-hub__disclaimer">Education, not diagnosis. Your experience is allowed to be different.</div>
    </motion.section>
  );
}
