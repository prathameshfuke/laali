/* ===========================
   Laali Phase Badge
   Pill-shaped phase indicator with SVG icons
   =========================== */

import { motion } from 'framer-motion';
import type { CyclePhase } from '@/services/CycleEngine';
import './PhaseBadge.css';

interface PhaseBadgeProps {
  phase: CyclePhase;
  phaseName: string;
  description?: string;
  onInfoClick?: () => void;
}

const PhaseIcon = ({ phase }: { phase: CyclePhase }) => {
  switch (phase) {
    case 'menstrual':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
        </svg>
      );
    case 'follicular':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 20A9 9 0 0 0 20 11V3h-8a9 9 0 0 0-9 9c0 4.97 4.03 9 9 9z" />
          <path d="M11 20v-9" />
        </svg>
      );
    case 'ovulation':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      );
    case 'luteal':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      );
  }
};

export function PhaseBadge({ phase, phaseName, onInfoClick }: PhaseBadgeProps) {
  return (
    <motion.button
      className={`phase-badge phase-badge--${phase}`}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300 }}
      layout
      onClick={onInfoClick}
      aria-label={onInfoClick ? `Open ${phaseName} phase guide` : undefined}
      whileTap={onInfoClick ? { scale: 0.95, y: 1 } : undefined}
    >
      <span className="phase-badge__icon">
        <PhaseIcon phase={phase} />
      </span>
      <span className="phase-badge__name">{phaseName}</span>
      {onInfoClick && (
        <span className="phase-badge__info" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
        </span>
      )}
    </motion.button>
  );
}
