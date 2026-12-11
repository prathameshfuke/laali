/* ===========================
   Laali Doctor Export Report Modal
   Lightweight clinical consultation view for web companion
   Framer Motion modal overlay & spring transitions
   =========================== */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, calculateInsights, today, SYMPTOM_CATEGORIES } from '@/services/CycleEngine';
import { ExportService } from '@/services/ExportService';
import { Button } from '@/components/ui/Button';
import './DoctorReportModal.css';

interface DoctorReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DoctorReportModal({ isOpen, onClose }: DoctorReportModalProps) {
  const { logs: allLogs, cycles: allCycles, settings } = useCycleStore();
  const [timeframe, setTimeframe] = useState<'3_months' | '6_months' | '1_year' | 'all'>('6_months');

  if (!isOpen) return null;

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  // Everything below covers the chosen timeframe only.
  const days = { '3_months': 91, '6_months': 183, '1_year': 365, all: Infinity }[timeframe];
  const cutoff = days === Infinity ? '' : addDays(today(), -days);
  const logs = Object.fromEntries(Object.entries(allLogs).filter(([date]) => date >= cutoff));
  const cycles = allCycles.filter((c) => c.startDate >= cutoff);
  const insights = calculateInsights(cycles, logs, settings);
  const totalLoggedDays = Object.keys(logs).length;
  const cycleCount = cycles.length;
  const hasCycleLengths = cycles.some((c) => c.cycleLength !== undefined);
  const avgCycleLength = hasCycleLengths ? insights.averageCycleLength : settings.cycleLength;
  const avgPeriodLength = cycleCount ? insights.averagePeriodLength : settings.periodLength;

  const symptomCounts: Record<string, number> = {};
  const moodCounts: Record<string, number> = {};

  Object.values(logs).forEach((log) => {
    // Moods are logged as tags alongside symptoms; split them back out.
    [...(log.symptoms || []), ...(log.moods || [])].forEach((tag) => {
      const counts = (SYMPTOM_CATEGORIES.emotional as readonly string[]).includes(tag) ? moodCounts : symptomCounts;
      counts[tag] = (counts[tag] || 0) + 1;
    });
  });

  const sortedSymptoms = Object.entries(symptomCounts).sort((a, b) => b[1] - a[1]);
  const sortedMoods = Object.entries(moodCounts).sort((a, b) => b[1] - a[1]);

  const handlePrint = () => {
    triggerHaptic();
    window.print();
  };

  const handleExportCSV = () => {
    triggerHaptic();
    ExportService.exportCSV(logs);
  };

  const handleExportJSON = () => {
    triggerHaptic();
    ExportService.exportJSON(logs, cycles);
  };

  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <AnimatePresence>
      <motion.div
        className="doctor-report-overlay"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          className="doctor-report-card"
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        >
          {/* Header */}
          <div className="doctor-report-header">
            <div className="doctor-report-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              <span>Report for your doctor</span>
            </div>
            <motion.button
              className="laali-auth-close no-print"
              onClick={onClose}
              aria-label="Close"
              whileTap={{ scale: 0.88 }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </motion.button>
          </div>

          {/* Body */}
          <div className="doctor-report-body">
            <div className="print-medical-header">
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', margin: 0, fontSize: '1.5rem', color: 'var(--color-ink)' }}>
                  Laali Health Companion Report
                </h2>
                <div style={{ fontSize: '0.85rem', color: 'var(--color-ink-muted)', marginTop: '0.25rem' }}>
                  Generated on: <strong>{todayStr}</strong>
                </div>
              </div>
              <div className="report-doctor-badge">
                Medical Consultation Format
              </div>
            </div>

            {/* Timeframe Selector (No Print) */}
            <div className="no-print" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-ink-muted)' }}>Timeframe:</span>
              <select
                value={timeframe}
                onChange={(e: any) => setTimeframe(e.target.value)}
                style={{
                  padding: '0.375rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.85rem',
                  backgroundColor: 'var(--color-bg-card)',
                }}
              >
                <option value="3_months">Last 3 Months</option>
                <option value="6_months">Last 6 Months</option>
                <option value="1_year">Last 1 Year</option>
                <option value="all">All history</option>
              </select>
            </div>

            {/* Metrics Overview Grid */}
            <div>
              <div className="report-section-title">Cycle summary</div>
              <div className="report-grid">
                <div className="report-metric-box">
                  <div className="metric-label">Average cycle length</div>
                  <div className="metric-value">{avgCycleLength} Days</div>
                  <div className="metric-subtext">{hasCycleLengths ? 'From logged cycles' : 'Your estimate, not yet measured'}</div>
                </div>

                <div className="report-metric-box">
                  <div className="metric-label">Average period length</div>
                  <div className="metric-value">{avgPeriodLength} Days</div>
                  <div className="metric-subtext">{cycleCount ? 'From logged periods' : 'Your estimate, not yet measured'}</div>
                </div>

                <div className="report-metric-box">
                  <div className="metric-label">Recorded cycles</div>
                  <div className="metric-value">{cycleCount}</div>
                  <div className="metric-subtext">{totalLoggedDays} total logged days</div>
                </div>
              </div>
            </div>

            {/* Most Frequent Symptoms */}
            <div>
              <div className="report-section-title">Most logged symptoms</div>
              {sortedSymptoms.length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: 'var(--color-ink-muted)', fontStyle: 'italic' }}>
                  No symptom logs recorded in this timeframe yet.
                </p>
              ) : (
                <div className="symptom-tag-cloud">
                  {sortedSymptoms.map(([sym, count]) => (
                    <span key={sym} className="symptom-pill">
                      <strong>{sym}</strong> ({count}x)
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Mood Variations */}
            <div>
              <div className="report-section-title">Emotional & Mood Indicators</div>
              {sortedMoods.length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: 'var(--color-ink-muted)', fontStyle: 'italic' }}>
                  No mood entries recorded in this timeframe yet.
                </p>
              ) : (
                <div className="symptom-tag-cloud">
                  {sortedMoods.map(([mood, count]) => (
                    <span key={mood} className="symptom-pill" style={{ borderColor: 'var(--color-accent-rose-light)' }}>
                      <strong>{mood}</strong> ({count}x)
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Clinical Notes Summary */}
            <div>
              <div className="report-section-title">Patient Notes & Physician Discussion Points</div>
              <div
                style={{
                  background: 'var(--color-bg)',
                  padding: '1rem',
                  borderRadius: '12px',
                  border: '1px dashed var(--color-border)',
                  minHeight: '80px',
                  fontSize: '0.875rem',
                  color: 'var(--color-ink)',
                }}
              >
                <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                  • Bring this report to your next gynecological consultation.
                  <br />
                  • Mention any recent change in cycle length, flow or symptoms.
                </p>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="doctor-report-footer no-print">
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" onClick={handleExportCSV}>
                Download CSV
              </Button>
              <Button variant="secondary" size="sm" onClick={handleExportJSON}>
                Download JSON
              </Button>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button variant="primary" size="sm" onClick={handlePrint}>
                Print / Save PDF
              </Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
