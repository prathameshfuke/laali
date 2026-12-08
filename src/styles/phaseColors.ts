import type { CyclePhase } from '@/services/CycleEngine';

/** Shared phase palette for charts, ring markers, and phase-aware surfaces. */
export const phaseColors: Record<CyclePhase, string> = {
  menstrual: '#C42E55',
  follicular: '#2F8A7E',
  ovulation: '#C27A0E',
  luteal: '#7454A3',
};

export const phaseColor = (phase: CyclePhase) => phaseColors[phase];
