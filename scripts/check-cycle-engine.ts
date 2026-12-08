// Self-check for the prediction model. Run: node scripts/check-cycle-engine.ts
import assert from 'node:assert/strict';
import { addDays, detectCycles, filterCycleOutliers, generatePrediction, type DayLog } from '../src/services/CycleEngine.ts';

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
