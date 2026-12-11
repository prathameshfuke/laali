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
  rangeDays: number;       // 80% window: the period lands within this many days either side of the date
  lutealLength: number;    // Days from ovulation to next period (personalised from BBT when available)
}

export interface PhaseInfo {
  phase: CyclePhase;
  dayInCycle: number;
  dayInPhase: number;
  phaseName: string;
  phaseDescription: string;
  daysUntilNextPeriod: number;
  daysLate: number;        // Days past the predicted start with nothing logged
  mascotState: MascotState;
  periodEndDay?: number;   // last cycle day counted as period (for the partner to roll forward)
  ovulationDay?: number;
}

// ── Symptom & Mood Presets ──

export const SYMPTOM_CATEGORIES = {
  physical: [
    'Cramps', 'Headache', 'Bloating', 'Fatigue', 'Backache',
    'Tender breasts', 'Acne', 'Nausea', 'Insomnia', 'Hot flashes',
    'Dizziness', 'Joint pain', 'Diarrhea', 'Constipation', 'Pelvic pain', 'Chills', 'Oily skin'
  ],
  emotional: [
    'Happy', 'Energetic', 'Calm', 'Irritable', 'Anxious',
    'Sad', 'Sensitive', 'Mood swings', 'Confident', 'Unfocused',
    'Stressed', 'Restless', 'Tearful', 'Motivated'
  ],
  other: [
    'Cravings', 'Light exercise', 'Heavy exercise', 'High libido',
    'Low libido', 'Spotting', 'Discharge',
    'Slept well', 'Slept badly', 'Low appetite'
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
    // Spotting alone isn't a period; counting it split cycles in two and
    // dragged the average cycle length down.
    .filter(([, log]) => log.flow && log.flow !== 'spotting')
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

/**
 * Turn the days someone tapped in the history picker into periods. Taps within
 * a week of a period's first tap are that period's bleeding days (people tap
 * every day, not only the first); a lone tap gets the usual period length.
 */
export function groupPeriodTaps(dates: string[], periodLength: number): CyclePeriod[] {
  const groups: string[][] = [];
  for (const d of [...new Set(dates)].sort()) {
    const g = groups[groups.length - 1];
    if (g && daysBetween(g[0], d) < 7) g.push(d); else groups.push([d]);
  }
  return groups.map((g) => {
    const endDate = g.length > 1 ? g[g.length - 1] : addDays(g[0], periodLength - 1);
    return { startDate: g[0], endDate, periodLength: daysBetween(g[0], endDate) + 1 };
  });
}

/**
 * Older imports filled `periodLength` days after EVERY tapped day, so tapping
 * 4 bleeding days made a 7-day period. Returns the fixed import list and the
 * auto-filled log days to remove (only ones holding nothing but that flow).
 */
export function repairTappedImports(imported: CyclePeriod[], logs: Record<string, DayLog>): { cycles: CyclePeriod[]; drop: string[] } {
  const len = imported[0]?.periodLength ?? 5;
  const cycles = groupPeriodTaps(imported.map((c) => c.startDate), len);
  if (cycles.length === imported.length) return { cycles: imported, drop: [] };
  const keep = new Set(cycles.flatMap((c) => Array.from({ length: c.periodLength }, (_, i) => addDays(c.startDate, i))));
  const drop = new Set<string>();
  for (const c of imported) {
    for (let i = 0; i < c.periodLength; i++) {
      const d = addDays(c.startDate, i);
      const log = logs[d];
      // Synced logs come back with empty lists and undefined fields, so judge by content, not keys.
      const onlyAutoFlow = log && !log.symptoms?.length && !log.moods?.length && !log.notes && !log.bbt && !log.cervicalMucus && (log.flow === 'light' || log.flow === 'medium');
      if (!keep.has(d) && onlyAutoFlow) drop.add(d);
    }
  }
  return { cycles, drop: [...drop] };
}

// ── Prediction Engine (on-device statistical model) ──
//
// Small, explainable model that runs entirely on the device:
//  1. Drop implausible cycle lengths (a missed or extra period log produces
//     a 56-day or 9-day "cycle" that wrecks a plain average).
//  2. Recency-weighted mean/SD (exponential decay), so the model follows
//     gradual drift without being whipsawed by one odd month.
//  3. Bayesian shrinkage toward the user's own onboarding estimate: with 0-2
//     cycles logged the prior dominates, and it fades as history builds.
//  4. Personal luteal length from BBT thermal shifts when temperatures are
//     logged (otherwise the textbook 14 days), which moves ovulation and the
//     fertile window to where this user actually ovulates.
//  5. A small ridge regression, trained on Kaggle with scripts/train_cycle_model.py
//     (159 women, 1665 cycles), nudges the estimate from (2)+(3). It runs here on
//     the device. Measured gain on unseen women is tiny: mean error 2.14 vs 2.16
//     days, so retrain on richer data before expecting more from it.

const MIN_CYCLE = 18;
const MAX_CYCLE = 50;
const DECAY = 0.8;          // weight of each older cycle relative to the next
const PRIOR_STRENGTH = 2;   // the onboarding estimate counts as this many cycles
const DEFAULT_SD = 3.5;     // typical cycle-to-cycle SD before we have data
const DEFAULT_LUTEAL = 14;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Output of scripts/train_cycle_model.py; feature order must match features() there.
const MODEL = { intercept: 0.34412, weights: [0.13591, -0.0702, 0.09246, -0.01617, 0.07794, -0.46447, -0.03437] };

/** Days to add to the statistical estimate. Needs at least one completed cycle. */
export function modelCorrection(lengths: number[], mean: number, sd: number, base: number, prior: number): number {
  const n = lengths.length;
  if (n === 0) return 0; // nothing to learn from yet: keep the user's own estimate
  const recent = lengths.slice(-3);
  const x = [
    mean - base,
    lengths[n - 1] - base,
    median(lengths) - base,
    recent.reduce((a, b) => a + b, 0) / recent.length - base,
    sd,
    n / 12,
    prior - base,
  ];
  return MODEL.weights.reduce((sum, w, i) => sum + w * x[i], MODEL.intercept);
}

/** Remove cycle lengths that are implausible or far from this user's median. */
export function filterCycleOutliers(lengths: number[]): number[] {
  const plausible = lengths.filter(l => l >= MIN_CYCLE && l <= MAX_CYCLE);
  if (plausible.length < 3) return plausible;
  const m = median(plausible);
  const mad = median(plausible.map(l => Math.abs(l - m)));
  const limit = Math.max(7, 3 * 1.4826 * mad);
  return plausible.filter(l => Math.abs(l - m) <= limit);
}

/** Exponentially recency-weighted mean and SD (oldest first input). */
function weightedStats(values: number[]): { mean: number; sd: number } {
  let wSum = 0, mean = 0;
  values.forEach((v, i) => {
    const w = DECAY ** (values.length - 1 - i);
    wSum += w;
    mean += w * v;
  });
  mean /= wSum;
  let variance = 0;
  values.forEach((v, i) => {
    variance += DECAY ** (values.length - 1 - i) * (v - mean) ** 2;
  });
  const sd = values.length >= 2 ? Math.sqrt(variance / wSum * values.length / (values.length - 1)) : DEFAULT_SD;
  return { mean, sd };
}

/**
 * Detect the BBT thermal shift in one cycle (classic "3 over 6" rule): the
 * first of three consecutive readings all above the highest of the previous
 * six. Returns the estimated ovulation date (the day before the shift).
 */
function detectOvulationByBBT(logs: Record<string, DayLog>, start: string, end: string): string | null {
  const readings: { date: string; bbt: number }[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) {
    const bbt = logs[d]?.bbt;
    if (bbt) readings.push({ date: d, bbt });
  }
  if (readings.length < 9) return null;
  const rise = readings[0].bbt > 50 ? 0.1 : 0.05; // °F vs °C
  for (let i = 6; i + 2 < readings.length; i++) {
    const coverline = Math.max(...readings.slice(i - 6, i).map(r => r.bbt));
    if (readings.slice(i, i + 3).every(r => r.bbt >= coverline + rise)) {
      return addDays(readings[i].date, -1);
    }
  }
  return null;
}

/** Personal luteal length from BBT across completed cycles, else 14. */
export function estimateLutealLength(cycles: CyclePeriod[], logs: Record<string, DayLog>): number {
  const lengths: number[] = [];
  for (let i = 0; i < cycles.length - 1; i++) {
    const ovulation = detectOvulationByBBT(logs, cycles[i].startDate, cycles[i + 1].startDate);
    if (ovulation) lengths.push(daysBetween(ovulation, cycles[i + 1].startDate));
  }
  const plausible = lengths.filter(l => l >= 9 && l <= 18);
  if (plausible.length === 0) return DEFAULT_LUTEAL;
  return Math.round(Math.min(16, Math.max(10, median(plausible))));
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

/** How steady the cycles are, from the spread of recent lengths. */
export function regularity(cycles: CyclePeriod[]): 'steady' | 'varies' | 'irregular' | null {
  const lengths = modelLengths(cycles);
  if (lengths.length < 3) return null;
  const sd = standardDeviation(lengths);
  return sd <= 2 ? 'steady' : sd <= 4.5 ? 'varies' : 'irregular';
}

/** What the model sees: recent completed cycle lengths with bad logs removed. */
export function modelLengths(cycles: CyclePeriod[]): number[] {
  return filterCycleOutliers(
    cycles.filter(c => c.cycleLength !== undefined).map(c => c.cycleLength!)
  ).slice(-12);
}

/**
 * Generate predictions from cycle history.
 * @param priorCycleLength the user's own estimate from onboarding/settings
 * @param logs daily logs (used for BBT-based ovulation detection)
 */
export function generatePrediction(
  cycles: CyclePeriod[],
  priorCycleLength = 28,
  logs: Record<string, DayLog> = {},
  priorPeriodLength = 5,
  serverCycleLength?: number
): Prediction | null {
  if (cycles.length === 0) return null;

  const prior = priorCycleLength >= MIN_CYCLE && priorCycleLength <= MAX_CYCLE ? priorCycleLength : 28;
  const lengths = modelLengths(cycles);
  const n = lengths.length;
  const { mean, sd } = n > 0 ? weightedStats(lengths) : { mean: prior, sd: DEFAULT_SD };
  const base = (n * mean + PRIOR_STRENGTH * prior) / (n + PRIOR_STRENGTH);
  // The server model when we have its answer, the on-device one otherwise (offline).
  const predictedCycleLength = Math.round(serverCycleLength ?? base + modelCorrection(lengths, mean, sd, base, prior));

  // The latest period may still be in progress (1 day logged so far), so it
  // only counts once there's another period after it.
  // A 1-day period means only the start was logged: its length is unknown, not 1.
  const recentPeriods = cycles.slice(0, -1).slice(-6).map(c => c.periodLength).filter(l => l >= 2 && l <= 10);
  const predictedPeriodLength = recentPeriods.length
    ? Math.round(median(recentPeriods))
    : Math.max(priorPeriodLength, cycles[cycles.length - 1].periodLength);

  // Confidence: high when cycles are consistent AND we have enough of them.
  const consistency = Math.max(0, 1 - sd / 7);
  const evidence = n / (n + PRIOR_STRENGTH);
  const confidence = Math.round(consistency * (0.4 + 0.6 * evidence) * 100) / 100;

  const lutealLength = estimateLutealLength(cycles, logs);

  const lastCycle = cycles[cycles.length - 1];
  const nextPeriodStart = addDays(lastCycle.startDate, predictedCycleLength);
  const nextPeriodEnd = addDays(nextPeriodStart, predictedPeriodLength - 1);
  const ovulationDate = addDays(nextPeriodStart, -lutealLength);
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
    rangeDays: n >= 2 ? Math.min(7, Math.max(1, Math.round(1.28 * sd))) : 3,
    lutealLength,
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
      daysLate: 0,
      mascotState: 'neutral',
    };
  }

  const lastCycle = cycles[cycles.length - 1];
  const dayInCycle = daysBetween(lastCycle.startDate, currentDate) + 1;
  const cycleLength = prediction?.predictedCycleLength || 28;
  // Bleeding logged up to yesterday may still be going, so expect the usual
  // length; same when only the first day was logged (many people log just
  // that). Once someone logging day by day skips two days, it's over.
  const ongoing = lastCycle.periodLength === 1 || daysBetween(lastCycle.endDate, currentDate) <= 1;
  const periodLength = ongoing ? Math.max(lastCycle.periodLength, prediction?.predictedPeriodLength ?? 0) : lastCycle.periodLength;

  // Phase boundaries
  const menstrualEnd = periodLength;
  // Day 1 is the first day of the period, so the next period is day length+1.
  const ovulationDay = cycleLength + 1 - (prediction?.lutealLength ?? 14);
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

  const daysUntilNextPeriod = Math.max(0, cycleLength + 1 - dayInCycle);
  const daysLate = Math.max(0, dayInCycle - cycleLength - 1);
  if (daysLate > 0) {
    phaseName = 'Period may be late';
    phaseDescription = 'Log your period when it starts to update predictions.';
  }

  return {
    phase,
    dayInCycle,
    dayInPhase,
    phaseName,
    phaseDescription,
    daysUntilNextPeriod,
    daysLate,
    mascotState,
    periodEndDay: menstrualEnd,
    ovulationDay,
  };
}

/** Phase on a given cycle day, from the boundaries getCurrentPhase shares. */
export function phaseOnDay(day: number, periodEndDay: number, ovulationDay: number): CyclePhase {
  if (day <= periodEndDay) return 'menstrual';
  if (day <= ovulationDay - 1) return 'follicular';
  if (day <= ovulationDay + 1) return 'ovulation';
  return 'luteal';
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
  logs: Record<string, DayLog>,
  prior: { cycleLength?: number; periodLength?: number } = {}
): CycleInsights {
  const completedCycles = cycles.filter(c => c.cycleLength !== undefined);
  const cycleLengths = completedCycles.map(c => c.cycleLength!);
  // Periods with a known length: not start-only (1 day) logs, and not one still under way.
  const last = cycles[cycles.length - 1];
  const lastOngoing = last ? daysBetween(last.endDate, today()) <= 1 : false;
  const periodLengths = cycles.filter(c => c !== last || !lastOngoing).map(c => c.periodLength).filter(l => l >= 2 && l <= 10);
  const recentLengths = cycleLengths.slice(-6);
  const recentDeviation = recentLengths.length >= 2 ? standardDeviation(recentLengths) : 0;
  const regularityScore = recentLengths.length >= 2 ? Math.max(0, Math.round(100 - recentDeviation * 12)) : 0;
  const regularityLabel = recentLengths.length < 6 ? 'Building history' : recentDeviation <= 2 ? 'Very regular' : recentDeviation <= 5 ? 'Somewhat regular' : 'Irregular';
  const latestCycle = cycles[cycles.length - 1];
  const usual = filterCycleOutliers(cycleLengths);
  const averageCycleLength = usual.length ? Math.round(usual.reduce((a, b) => a + b, 0) / usual.length) : (prior.cycleLength ?? 28);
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
      : (prior.periodLength ?? 5),
    // Same cleaned lengths as the average, so a missed log can't show a 60-day "longest".
    shortestCycle: usual.length > 0 ? Math.min(...usual) : 0,
    longestCycle: usual.length > 0 ? Math.max(...usual) : 0,
    variability: cycleLengths.length >= 2 ? Math.round(standardDeviation(cycleLengths) * 10) / 10 : 0,
    totalCycles: cycles.length,
    streakDays,
    symptomFrequency,
    regularityScore,
    regularityLabel,
    currentCycleDeviation,
    weeklyDaysLogged,
    ovulationConfidenceReason: cycleLengths.length >= 6 ? `Based on ${cycleLengths.length} tracked cycles${recentDeviation <= 2 ? ' with a consistent pattern' : ''}.` : `Based on ${cycleLengths.length} tracked cycle${cycleLengths.length === 1 ? '' : 's'}. Accuracy improves as you log more.`,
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

/**
 * When each symptom or mood usually shows up: the median cycle day over every
 * log that has it. Needs 3 sightings; non-period days past 60 are ignored.
 */
export function symptomTiming(logs: Record<string, DayLog>, cycles: CyclePeriod[]): { name: string; day: number; count: number }[] {
  const seen: Record<string, number[]> = {};
  for (const [date, log] of Object.entries(logs)) {
    const start = cycles.filter(c => c.startDate <= date).at(-1)?.startDate;
    if (!start) continue;
    const day = daysBetween(start, date) + 1;
    if (day > 60) continue;
    for (const name of [...(log.symptoms ?? []), ...(log.moods ?? [])]) (seen[name] ??= []).push(day);
  }
  return Object.entries(seen)
    .filter(([, days]) => days.length >= 3)
    .map(([name, days]) => ({ name, day: days.sort((a, b) => a - b)[Math.floor(days.length / 2)], count: days.length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

/** How often each symptom or mood was logged in each phase, most logged first. */
export function symptomsByPhase(logs: Record<string, DayLog>, cycles: CyclePeriod[], cycleLength: number, luteal = 14): { name: string; counts: Record<CyclePhase, number> }[] {
  const seen: Record<string, Record<CyclePhase, number>> = {};
  for (const [date, log] of Object.entries(logs)) {
    const cycle = cycles.filter(c => c.startDate <= date).at(-1);
    if (!cycle) continue;
    const day = daysBetween(cycle.startDate, date) + 1;
    if (day > 60) continue;
    const ovulation = (cycle.cycleLength ?? cycleLength) - luteal;
    const phase: CyclePhase = day <= cycle.periodLength ? 'menstrual'
      : day < ovulation - 1 ? 'follicular'
      : day <= ovulation + 1 ? 'ovulation' : 'luteal';
    for (const name of [...(log.symptoms ?? []), ...(log.moods ?? [])]) {
      (seen[name] ??= { menstrual: 0, follicular: 0, ovulation: 0, luteal: 0 })[phase]++;
    }
  }
  const total = (c: Record<CyclePhase, number>) => c.menstrual + c.follicular + c.ovulation + c.luteal;
  return Object.entries(seen)
    .map(([name, counts]) => ({ name, counts }))
    .sort((a, b) => total(b.counts) - total(a.counts))
    .slice(0, 6);
}

/** Cycles for the maths: ones the user chose to skip keep their dates but not their length. */
export function withoutSkipped(cycles: CyclePeriod[], skipped: string[] = []): CyclePeriod[] {
  return skipped.length ? cycles.map(c => (skipped.includes(c.startDate) ? { ...c, cycleLength: undefined } : c)) : cycles;
}

/** Symptoms or moods the user usually logs around this point in the cycle, soonest first. */
export function comingUp(timing: { name: string; day: number; count: number }[], dayInCycle: number, within = 5): { name: string; day: number; inDays: number; count: number }[] {
  return timing
    .map(t => ({ ...t, inDays: t.day - dayInCycle }))
    .filter(t => t.inDays >= 0 && t.inDays <= within)
    .sort((a, b) => a.inDays - b.inDays);
}
