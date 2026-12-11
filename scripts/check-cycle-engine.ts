// Self-check for the prediction model. Run: node scripts/check-cycle-engine.ts
import assert from 'node:assert/strict';
import { addDays, calculateInsights, phaseOnDay, regularity, groupPeriodTaps, repairTappedImports, symptomTiming, symptomsByPhase, withoutSkipped, comingUp, detectCycles, filterCycleOutliers, generatePrediction, getCurrentPhase, modelCorrection, type DayLog } from '../src/services/CycleEngine.ts';

function periodLogs(starts: string[], len = 5): Record<string, DayLog> {
  const logs: Record<string, DayLog> = {};
  for (const s of starts) for (let i = 0; i < len; i++) logs[addDays(s, i)] = { date: addDays(s, i), flow: 'medium' };
  return logs;
}
function startsEvery(first: string, gaps: number[]): string[] {
  const out = [first];
  for (const g of gaps) out.push(addDays(out[out.length - 1], g));
  return out;
}

// Outliers: a missed period log (60-day "cycle") is ignored.
assert.deepEqual(filterCycleOutliers([30, 31, 60, 29, 30]), [30, 31, 29, 30]);

// Regular 30-day cycles predict 30 even though the prior says 28.
{
  const logs = periodLogs(startsEvery('2026-01-01', [30, 30, 30, 30, 30, 30]));
  const p = generatePrediction(detectCycles(logs), 28, logs)!;
  assert.equal(p.predictedCycleLength, 30);
  assert.equal(p.lutealLength, 14);
  assert.ok(p.confidence > 0.6, `confidence ${p.confidence}`);
}

// One missed log doesn't drag the prediction to 40+.
{
  const logs = periodLogs(startsEvery('2026-01-01', [29, 29, 58, 29, 29]));
  assert.equal(generatePrediction(detectCycles(logs), 29, logs)!.predictedCycleLength, 29);
}

// New user with one period: the onboarding estimate is used, not a hard 28.
{
  const logs = periodLogs(['2026-06-01']);
  assert.equal(generatePrediction(detectCycles(logs), 33, logs)!.predictedCycleLength, 33);
}

// Spotting between periods doesn't split a cycle.
{
  const logs = periodLogs(startsEvery('2026-01-01', [28, 28]));
  logs['2026-01-15'] = { date: '2026-01-15', flow: 'spotting' };
  assert.equal(detectCycles(logs).length, 3);
}

// BBT thermal shift → personal luteal phase (ovulation 12 days before period).
{
  const starts = startsEvery('2026-01-01', [28, 28, 28]);
  const logs = periodLogs(starts);
  for (let c = 0; c < 3; c++) {
    for (let d = 0; d < 28; d++) {
      const date = addDays(starts[c], d);
      logs[date] = { ...(logs[date] ?? { date }), bbt: d < 17 ? 36.3 : 36.7 }; // temps rise on day index 17, ovulation the day before
    }
  }
  assert.equal(generatePrediction(detectCycles(logs), 28, logs)!.lutealLength, 12);
}

console.log('cycle engine checks passed');

// Day counting: next period is day length+1; after that it's late, not "period day".
{
  const logs = periodLogs(startsEvery('2026-01-01', [28, 28]));
  const cycles = detectCycles(logs);
  const p = generatePrediction(cycles, 28, logs)!;
  assert.equal(getCurrentPhase(cycles, p, p.ovulationDate).phase, 'ovulation');
  assert.equal(getCurrentPhase(cycles, p, addDays(p.nextPeriodStart, -1)).daysUntilNextPeriod, 1);
  assert.equal(getCurrentPhase(cycles, p, addDays(p.nextPeriodStart, 3)).daysLate, 3);
}

// Day 1 of a first-ever period: use the onboarding period length, not "1 day".
{
  const logs = periodLogs(['2026-06-01'], 1);
  const cycles = detectCycles(logs);
  const p = generatePrediction(cycles, 28, logs, 5)!;
  assert.equal(p.predictedPeriodLength, 5);
  assert.equal(getCurrentPhase(cycles, p, '2026-06-03').phase, 'menstrual');
}
console.log('day-count checks passed');

// Trained model: silent with no history, and only ever a small nudge.
assert.equal(modelCorrection([], 28, 3.5, 28, 28), 0);
for (const len of [21, 28, 35]) {
  const c = modelCorrection([len, len, len], len, 0, len, len);
  assert.ok(Math.abs(c) < 1, `correction ${c} at ${len}`);
}
console.log('model checks passed');

// Symptom timing: median cycle day, and only after three sightings.
{
  const logs = periodLogs(startsEvery('2026-01-01', [28, 28]));
  for (const date of ['2026-01-24', '2026-02-21', '2026-03-23']) logs[date] = { date, symptoms: ['cramps'], moods: [] };
  logs['2026-01-10'] = { date: '2026-01-10', symptoms: ['acne'], moods: [] };
  assert.deepEqual(symptomTiming(logs, detectCycles(logs)), [{ name: 'cramps', day: 24, count: 3 }]);
}
console.log('symptom timing check passed');

// Symptoms by phase: counted in the phase of the cycle they were logged in.
{
  const logs = periodLogs(startsEvery('2026-01-01', [28, 28]));
  for (const date of ['2026-01-02', '2026-01-24', '2026-02-21']) logs[date] = { ...logs[date], date, symptoms: ['cramps'] };
  assert.deepEqual(symptomsByPhase(logs, detectCycles(logs), 28), [{ name: 'cramps', counts: { menstrual: 1, follicular: 0, ovulation: 0, luteal: 2 } }]);
}
console.log('symptoms by phase check passed');

// Skipped cycles keep their dates but not their length, so they leave the maths.
{
  const logs = periodLogs(startsEvery('2026-01-01', [28, 28, 40, 28, 28]));
  const cycles = detectCycles(logs);
  const skipped = withoutSkipped(cycles, [cycles[2].startDate]);
  assert.equal(skipped.length, cycles.length);
  assert.equal(skipped[2].cycleLength, undefined);
  assert.equal(skipped[2].startDate, cycles[2].startDate);
  assert.equal(withoutSkipped(cycles), cycles);
}
// Coming up: only things due in the next few days, soonest first.
assert.deepEqual(
  comingUp([{ name: 'Cramps', day: 24, count: 3 }, { name: 'Acne', day: 20, count: 3 }, { name: 'Tired', day: 22, count: 4 }, { name: 'Sad', day: 10, count: 3 }], 21, 4).map(t => [t.name, t.inDays]),
  [['Tired', 1], ['Cramps', 3]],
);
console.log('skip and coming-up checks passed');

{
  const mk = (lens: number[]) => { let d = '2026-01-01'; return [...lens, undefined].map((l) => { const c = { startDate: d, endDate: d, periodLength: 5, cycleLength: l as number | undefined }; if (l) d = addDays(d, l); return c; }); };
  const steady = generatePrediction(mk([28, 28, 29, 28, 28]), 28)!;
  const wild = generatePrediction(mk([24, 35, 27, 40, 26]), 28)!;
  if (!(wild.rangeDays > steady.rangeDays)) throw new Error('irregular cycles should widen the window');
  if (regularity(mk([28, 28, 29, 28, 28])) !== 'steady' || regularity(mk([24, 35, 27, 40, 26])) !== 'irregular') throw new Error('regularity labels wrong');
  console.log('range and regularity checks passed');
}

{
  // Tapping all 4 bleeding days used to make a 7-day period.
  const taps = ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-11-07'];
  const g = groupPeriodTaps(taps, 4);
  assert.deepEqual(g.map((c) => [c.startDate, c.periodLength]), [['2026-10-05', 4], ['2026-11-07', 4]]);
  // Repair the old fill: drop the 3 auto days after the last tap, keep a day with a note.
  const old = taps.map((t) => ({ startDate: t, endDate: addDays(t, 3), periodLength: 4 }));
  const logs: Record<string, DayLog> = {};
  for (const c of old) for (let i = 0; i < 4; i++) { const d = addDays(c.startDate, i); logs[d] ??= { date: d, flow: 'medium' }; }
  logs['2026-10-10'] = { date: '2026-10-10', flow: 'medium', notes: 'real' };
  logs['2026-10-11'] = { date: '2026-10-11', flow: 'medium', symptoms: [], moods: [] }; // as synced back from the cloud
  const fix = repairTappedImports(old, logs);
  assert.deepEqual(fix.drop.sort(), ['2026-10-09', '2026-10-11']);
  assert.equal(repairTappedImports(fix.cycles, logs).drop.length, 0);
  // Period Dec 5-9, usual length 7: by Dec 11 it's over, not "day 7 of period".
  const p = { startDate: '2026-12-05', endDate: '2026-12-09', periodLength: 5 };
  const pred = generatePrediction([{ startDate: '2026-11-01', endDate: '2026-11-07', periodLength: 7, cycleLength: 34 }, p], 33, {}, 4)!;
  assert.notEqual(getCurrentPhase([p], pred, '2026-12-11').phase, 'menstrual');
  assert.equal(getCurrentPhase([{ ...p, endDate: '2026-12-10', periodLength: 6 }], pred, '2026-12-11').phase, 'menstrual');
  console.log('tap grouping, import repair and period-end checks passed');
}

{
  // Someone who only logs the first day: period length is unknown, use her own 4, not 1.
  const starts = ['2026-06-01', '2026-07-04', '2026-08-06'];
  const logs: Record<string, DayLog> = Object.fromEntries(starts.map((d) => [d, { date: d, flow: 'medium' as const }]));
  const cycles = detectCycles(logs);
  assert.equal(generatePrediction(cycles, 33, logs, 4)!.predictedPeriodLength, 4);
  const ins = calculateInsights(cycles, logs, { cycleLength: 33, periodLength: 4 });
  assert.equal(ins.averagePeriodLength, 4);
  // No completed cycle yet: the average is her own estimate, not 28.
  assert.equal(calculateInsights(detectCycles({ '2026-06-01': { date: '2026-06-01', flow: 'heavy' } }), {}, { cycleLength: 33 }).averageCycleLength, 33);
  console.log('start-only logging and prior fallback checks passed');
}

{
  // The partner rolls the shared phase forward; it must match the tracker's own answer every day.
  const p = { startDate: '2026-12-05', endDate: '2026-12-09', periodLength: 5 };
  const prev = { startDate: '2026-11-02', endDate: '2026-11-05', periodLength: 4, cycleLength: 33 };
  const pred = generatePrediction([prev, p], 33, {}, 4)!;
  const shared = getCurrentPhase([prev, p], pred, '2026-12-11');
  for (let i = 0; i < 30; i++) {
    const day = addDays('2026-12-11', i);
    const own = getCurrentPhase([prev, p], pred, day);
    assert.equal(phaseOnDay(shared.dayInCycle + i, shared.periodEndDay!, shared.ovulationDay!), own.phase, day);
  }
  console.log('partner phase roll-forward check passed');
}
