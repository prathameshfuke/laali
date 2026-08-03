import type { CyclePhase } from '@/services/CycleEngine';

/** Shared phase palette for charts, ring markers, and phase-aware surfaces. */
export const phaseColors: Record<CyclePhase, string> = {
  menstrual: '#E8879E',
  follicular: '#F3C89A',
  ovulation: '#E8A33D',
  luteal: '#B99BC4',
};

export const phaseColor = (phase: CyclePhase) => phaseColors[phase];
