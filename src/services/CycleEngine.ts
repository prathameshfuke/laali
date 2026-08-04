/* ===========================
   Laali Cycle Engine
   Pure functions: no UI dependency, fully testable
   =========================== */

// ── Types ──

export type FlowIntensity = 'spotting' | 'light' | 'medium' | 'heavy';
export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';
export type MascotState = 'neutral' | 'energetic' | 'tired' | 'comforted' | 'celebratory' | 'sleepy' | 'distracted';

export interface DayLog {
  date: string;            // ISO date string YYYY-MM-DD
  flow?: FlowIntensity;
  symptoms?: string[];
  moods?: string[];
  notes?: string;
  bbt?: number;            // Basal body temperature
  cervicalMucus?: string;
}

export interface CyclePeriod {
  startDate: string;       // First day of period
  endDate: string;         // Last day of period
  periodLength: number;    // Duration of bleeding in days
  cycleLength?: number;    // Days from this start to next start (undefined for latest cycle)
}

export interface Prediction {
  nextPeriodStart: string;
  nextPeriodEnd: string;
  fertileWindowStart: string;
  fertileWindowEnd: string;
  ovulationDate: string;
  confidence: number;      // 0–1
  predictedCycleLength: number;
  predictedPeriodLength: number;
}

export interface PhaseInfo {
  phase: CyclePhase;
  dayInCycle: number;
  dayInPhase: number;
  phaseName: string;
  phaseDescription: string;
  daysUntilNextPeriod: number;
  mascotState: MascotState;
}

// ── Symptom & Mood Presets ──

export const SYMPTOM_CATEGORIES = {
  physical: [
    'Cramps', 'Headache', 'Bloating', 'Fatigue', 'Backache',
    'Tender breasts', 'Acne', 'Nausea', 'Insomnia', 'Hot flashes'
  ],
  emotional: [
    'Happy', 'Energetic', 'Calm', 'Irritable', 'Anxious',
    'Sad', 'Sensitive', 'Mood swings', 'Confident', 'Unfocused'
  ],
  other: [
    'Cravings', 'Light exercise', 'Heavy exercise', 'High libido',
    'Low libido', 'Spotting', 'Discharge'
  ]
} as const;

export const ALL_SYMPTOMS = [
  ...SYMPTOM_CATEGORIES.physical,
  ...SYMPTOM_CATEGORIES.emotional,
  ...SYMPTOM_CATEGORIES.other,
];

// ── Utility Functions ──

/** Parse ISO date string to Date object (local timezone) */
export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Format Date to ISO string YYYY-MM-DD */
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Get today's date as ISO string */
export function today(): string {
  return formatDate(new Date());
}

/** Days between two ISO date strings */
export function daysBetween(a: string, b: string): number {
  const dateA = parseDate(a);
  const dateB = parseDate(b);
  const ms = dateB.getTime() - dateA.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** Add days to an ISO date string */
export function addDays(dateStr: string, days: number): string {
  const date = parseDate(dateStr);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

/** Get day of week (0=Sun, 6=Sat) */
export function getDayOfWeek(dateStr: string): number {
  return parseDate(dateStr).getDay();
}

/** Get short day name */
export function getShortDayName(dateStr: string): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[getDayOfWeek(dateStr)];
}

/** Format date for display */
export function formatDisplayDate(dateStr: string): string {
  const date = parseDate(dateStr);
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  };
  return date.toLocaleDateString('en-US', options);
}

/** Format month + year */
export function formatMonthYear(dateStr: string): string {
  const date = parseDate(dateStr);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// ── Cycle Detection ──

/**
 * Detect cycle periods from daily logs.
 * Groups consecutive flow days into periods, then calculates cycle lengths.
 */
export function detectCycles(logs: Record<string, DayLog>): CyclePeriod[] {
  // Get all dates with flow, sorted chronologically
  const flowDates = Object.entries(logs)
    .filter(([, log]) => log.flow)
    .map(([date]) => date)
    .sort();

  if (flowDates.length === 0) return [];

  // Group consecutive flow days into periods
  const periods: { start: string; end: string }[] = [];
  let currentStart = flowDates[0];
  let currentEnd = flowDates[0];

  for (let i = 1; i < flowDates.length; i++) {
    const gap = daysBetween(currentEnd, flowDates[i]);
    if (gap <= 2) {
      // Allow 1-day gap (sometimes people skip logging a day)
      currentEnd = flowDates[i];
    } else {
      periods.push({ start: currentStart, end: currentEnd });
      currentStart = flowDates[i];
      currentEnd = flowDates[i];
    }
  }
  periods.push({ start: currentStart, end: currentEnd });

  // Convert to CyclePeriod with cycle lengths
  const cycles: CyclePeriod[] = periods.map((period, i) => {
    const periodLength = daysBetween(period.start, period.end) + 1;
    const cycleLength = i < periods.length - 1
      ? daysBetween(period.start, periods[i + 1].start)
      : undefined;

    return {
      startDate: period.start,
      endDate: period.end,
      periodLength,
      cycleLength,
    };
  });

  return cycles;
}

// ── Prediction Engine (Phase 1 — Statistical) ──

/**
 * Weighted rolling average of cycle lengths.
 * More weight on recent cycles: [0.4, 0.3, 0.2, 0.1] for last 4.
 */
function weightedAverage(values: number[]): number {
  if (values.length === 0) return 28; // Default
  if (values.length === 1) return values[0];

  const weights = [0.4, 0.3, 0.2, 0.1];
  const recent = values.slice(-Math.min(values.length, weights.length)).reverse();

  let weightedSum = 0;
  let weightSum = 0;
  recent.forEach((val, i) => {
    const w = weights[i] || 0.05;
    weightedSum += val * w;
    weightSum += w;
  });

  return Math.round(weightedSum / weightSum);
}

/**
 * Standard deviation of an array of numbers.
 */
function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map(v => (v - mean) ** 2);
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Generate predictions from cycle history.
 */
export function generatePrediction(cycles: CyclePeriod[]): Prediction | null {
  // Need at least 1 completed cycle (with a known cycle length)
  const completedCycles = cycles.filter(c => c.cycleLength !== undefined);
  if (completedCycles.length === 0 && cycles.length === 0) return null;

  const cycleLengths = completedCycles.map(c => c.cycleLength!);
  const periodLengths = cycles.map(c => c.periodLength);

  const predictedCycleLength = cycleLengths.length > 0
    ? weightedAverage(cycleLengths)
    : 28;

  const predictedPeriodLength = periodLengths.length > 0
    ? Math.round(periodLengths.reduce((a, b) => a + b, 0) / periodLengths.length)
    : 5;

  // Confidence based on cycle length variability
  const stdDev = cycleLengths.length >= 2
    ? standardDeviation(cycleLengths)
    : 5; // Unknown variability
  const confidence = Math.max(0, Math.min(1, 1 - stdDev / 7));

  // Calculate next period start from the most recent cycle
  const lastCycle = cycles[cycles.length - 1];
  const nextPeriodStart = addDays(lastCycle.startDate, predictedCycleLength);
  const nextPeriodEnd = addDays(nextPeriodStart, predictedPeriodLength - 1);

  // Ovulation ≈ next period − 14 days (luteal phase assumption)
  const ovulationDate = addDays(nextPeriodStart, -14);
  const fertileWindowStart = addDays(ovulationDate, -5);
  const fertileWindowEnd = addDays(ovulationDate, 1);

  return {
    nextPeriodStart,
    nextPeriodEnd,
    fertileWindowStart,
    fertileWindowEnd,
    ovulationDate,
    confidence,
    predictedCycleLength,
    predictedPeriodLength,
  };
}

// ── Phase Detection ──

/**
 * Determine the current cycle phase based on today's date.
 */
export function getCurrentPhase(
  cycles: CyclePeriod[],
  prediction: Prediction | null,
  dateStr?: string
): PhaseInfo {
  const currentDate = dateStr || today();

  // Default when no data
  if (cycles.length === 0) {
    return {
      phase: 'follicular',
      dayInCycle: 1,
      dayInPhase: 1,
      phaseName: 'Getting Started',
      phaseDescription: 'Log your first period to start tracking!',
      daysUntilNextPeriod: 0,
      mascotState: 'neutral',
    };
  }

  const lastCycle = cycles[cycles.length - 1];
  const dayInCycle = daysBetween(lastCycle.startDate, currentDate) + 1;
  const cycleLength = prediction?.predictedCycleLength || 28;
  const periodLength = lastCycle.periodLength;

  // Phase boundaries
  const menstrualEnd = periodLength;
  const ovulationDay = cycleLength - 14;
  const follicularEnd = ovulationDay - 1;
  const ovulationEnd = ovulationDay + 1;

  let phase: CyclePhase;
  let dayInPhase: number;
  let phaseName: string;
  let phaseDescription: string;
  let mascotState: MascotState;

  if (dayInCycle <= menstrualEnd) {
    phase = 'menstrual';
    dayInPhase = dayInCycle;
    phaseName = 'Menstrual Phase';
    phaseDescription = 'Take it easy, your body is doing amazing work.';
    mascotState = 'comforted';
  } else if (dayInCycle <= follicularEnd) {
    phase = 'follicular';
    dayInPhase = dayInCycle - menstrualEnd;
    phaseName = 'Follicular Phase';
    phaseDescription = 'Rising energy, a great time for new projects!';
    mascotState = 'energetic';
  } else if (dayInCycle <= ovulationEnd) {
    phase = 'ovulation';
    dayInPhase = dayInCycle - follicularEnd;
    phaseName = 'Ovulation';
    phaseDescription = 'Peak energy and fertility window.';
    mascotState = 'energetic';
  } else {
    phase = 'luteal';
    dayInPhase = dayInCycle - ovulationEnd;
    phaseName = 'Luteal Phase';
    phaseDescription = 'Winding down, be gentle with yourself.';
    mascotState = 'tired';
  }

  const daysUntilNextPeriod = Math.max(0, cycleLength - dayInCycle);

  return {
    phase,
    dayInCycle,
    dayInPhase,
    phaseName,
    phaseDescription,
    daysUntilNextPeriod,
    mascotState,
  };
}

// ── Mascot State Mapping ──

export function getMascotForPhase(phase: CyclePhase): MascotState {
  switch (phase) {
    case 'menstrual': return 'comforted';
    case 'follicular': return 'energetic';
    case 'ovulation': return 'energetic';
    case 'luteal': return 'tired';
  }
}

// ── Insight Calculations ──

export interface CycleInsights {
  averageCycleLength: number;
  averagePeriodLength: number;
  shortestCycle: number;
  longestCycle: number;
  variability: number;   // std dev
  totalCycles: number;
  streakDays: number;     // consecutive logged days ending today
  symptomFrequency: Record<string, number>; // symptom → count
  regularityScore: number;
  regularityLabel: 'Very regular' | 'Somewhat regular' | 'Irregular' | 'Building history';
  currentCycleDeviation: number | null;
  weeklyDaysLogged: number;
  ovulationConfidenceReason: string;
}

export function calculateInsights(
  cycles: CyclePeriod[],
  logs: Record<string, DayLog>
): CycleInsights {
  const completedCycles = cycles.filter(c => c.cycleLength !== undefined);
  const cycleLengths = completedCycles.map(c => c.cycleLength!);
  const periodLengths = cycles.map(c => c.periodLength);
  const recentLengths = cycleLengths.slice(-6);
  const recentDeviation = recentLengths.length >= 2 ? standardDeviation(recentLengths) : 0;
  const regularityScore = recentLengths.length >= 2 ? Math.max(0, Math.round(100 - recentDeviation * 12)) : 0;
  const regularityLabel = recentLengths.length < 6 ? 'Building history' : recentDeviation <= 2 ? 'Very regular' : recentDeviation <= 5 ? 'Somewhat regular' : 'Irregular';
  const latestCycle = cycles[cycles.length - 1];
  const averageCycleLength = cycleLengths.length ? Math.round(cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length) : 28;
  const currentCycleDeviation = latestCycle ? daysBetween(latestCycle.startDate, today()) + 1 - averageCycleLength : null;
  const weeklyDaysLogged = Array.from({ length: 7 }, (_, i) => logs[addDays(today(), -i)] ? 1 : 0).reduce<number>((a, b) => a + b, 0);

  // Streak calculation
  let streakDays = 0;
  let checkDate = today();
  while (logs[checkDate]) {
    streakDays++;
    checkDate = addDays(checkDate, -1);
  }

  // Symptom frequency
  const symptomFrequency: Record<string, number> = {};
  Object.values(logs).forEach(log => {
    log.symptoms?.forEach(s => {
      symptomFrequency[s] = (symptomFrequency[s] || 0) + 1;
    });
    log.moods?.forEach(m => {
      symptomFrequency[m] = (symptomFrequency[m] || 0) + 1;
    });
  });

  return {
    averageCycleLength,
    averagePeriodLength: periodLengths.length > 0
      ? Math.round(periodLengths.reduce((a, b) => a + b, 0) / periodLengths.length)
      : 5,
    shortestCycle: cycleLengths.length > 0 ? Math.min(...cycleLengths) : 0,
    longestCycle: cycleLengths.length > 0 ? Math.max(...cycleLengths) : 0,
    variability: cycleLengths.length >= 2 ? Math.round(standardDeviation(cycleLengths) * 10) / 10 : 0,
    totalCycles: cycles.length,
    streakDays,
    symptomFrequency,
    regularityScore,
    regularityLabel,
    currentCycleDeviation,
    weeklyDaysLogged,
    ovulationConfidenceReason: cycleLengths.length >= 6 ? `Based on ${cycleLengths.length} tracked cycles${recentDeviation <= 2 ? ' with a consistent pattern' : ''}.` : `Based on ${cycleLengths.length} tracked cycle${cycleLengths.length === 1 ? '' : 's'} — accuracy improves as you log more.`,
  };
}

// ── Calendar Helpers ──

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

/** Get array of dates for a calendar month grid */
export function getCalendarGrid(year: number, month: number): (string | null)[] {
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const grid: (string | null)[] = [];

  // Leading empty slots
  for (let i = 0; i < firstDay; i++) {
    grid.push(null);
  }

  // Days
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    grid.push(dateStr);
  }

  return grid;
}
