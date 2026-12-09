/* Phase map, 5-week diary and period lengths, drawn with plain HTML and CSS. */
import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, getDayOfWeek, symptomsByPhase, today } from '@/services/CycleEngine';

const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const FLOW_LEVEL: Record<string, number> = { spotting: 1, light: 2, medium: 3, heavy: 4 };

const PHASES = [['menstrual', 'Period'], ['follicular', 'Follic.'], ['ovulation', 'Ovul.'], ['luteal', 'Luteal']] as const;

export function InsightCharts() {
  const { cycles, prediction, phaseInfo, logs, insights } = useCycleStore();
  const now = today();

  const total = prediction?.predictedCycleLength ?? 0;
  const bleed = prediction?.predictedPeriodLength ?? 0;
  const ovulation = total - (prediction?.lutealLength ?? 14);
  const fertileFrom = Math.max(bleed + 1, ovulation - 1);
  const phases = [
    { key: 'menstrual', name: 'Period', from: 1, to: bleed },
    { key: 'follicular', name: 'Follicular', from: bleed + 1, to: fertileFrom - 1 },
    { key: 'ovulation', name: 'Ovulation', from: fertileFrom, to: ovulation + 1 },
    { key: 'luteal', name: 'Luteal', from: ovulation + 2, to: total },
  ].filter((p) => p.to >= p.from);

  // Average flow on each day of the period, across every logged cycle.
  const flowByDay = Array.from({ length: 8 }, (_, i) => {
    const levels = cycles.map((c) => FLOW_LEVEL[logs[addDays(c.startDate, i)]?.flow ?? ''] ?? 0).filter((l, j) => l > 0 && i < cycles[j].periodLength + 1);
    return { day: i + 1, avg: levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0, n: levels.length };
  });
  const showFlow = flowByDay.filter((d) => d.n > 0).length >= 2;
  const spanMin = insights.shortestCycle, spanMax = insights.longestCycle, spanAvg = insights.averageCycleLength;
  const showSpan = insights.totalCycles >= 2 && spanMax > spanMin;
  const scaleLo = Math.max(0, Math.min(spanMin, total - (prediction?.rangeDays ?? 0)) - 3);
  const scaleHi = Math.max(spanMax, total + (prediction?.rangeDays ?? 0)) + 3;
  const pct = (v: number) => `${((v - scaleLo) / (scaleHi - scaleLo)) * 100}%`;

  // Five whole weeks, Sunday first, ending with this one.
  const start = addDays(now, -getDayOfWeek(now) - 28);
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i));

  const recent = cycles.slice(-6);
  const longest = Math.max(1, ...recent.map((c) => c.periodLength));

  const byPhase = symptomsByPhase(logs, cycles, total || 28, prediction?.lutealLength);
  const most = Math.max(1, ...byPhase.flatMap((row) => Object.values(row.counts)));

  const [copied, setCopied] = useState(false);
  const shareSummary = async () => {
    const text = [
      `Cycle summary, ${shortDate(now)}`,
      `Average cycle: ${insights.averageCycleLength} days. Average period: ${insights.averagePeriodLength} days.`,
      '',
      ...cycles.slice(-6).reverse().map((c) => `${c.startDate}: ${c.periodLength}-day period${c.cycleLength ? `, ${c.cycleLength}-day cycle` : ' (current)'}`),
      ...(byPhase.length ? ['', `Logged most: ${byPhase.map((row) => row.name).join(', ')}`] : []),
    ].join('\n');
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); }
    } catch { /* share sheet closed */ }
  };

  const logged = Object.keys(logs).length;
  const badges = [
    { name: 'First log', art: 'neutral', have: logged, need: 1 },
    { name: '3-day streak', art: 'energetic', have: insights.streakDays, need: 3 },
    { name: '30 days logged', art: 'comforted', have: logged, need: 30 },
    { name: '3 cycles', art: 'celebratory', have: cycles.length, need: 3 },
  ];

  return (
    <>
      {total > 0 && (
        <Card variant="outlined" padding="md">
          <h2 className="insights-page__chart-title">Where you are this cycle</h2>
          <div className="phase-map" role="img" aria-label={`Day ${phaseInfo.dayInCycle} of about ${total}`}>
            <div className="phase-map__you" style={{ left: `clamp(32px, ${(Math.min(phaseInfo.dayInCycle, total) - 0.5) / total * 100}%, calc(100% - 32px))` }}>
              <MascotDisplay state={phaseInfo.mascotState} size="sm" />
            </div>
            <div className="phase-map__bar">
              {phases.map((p) => <span key={p.key} style={{ flexGrow: p.to - p.from + 1, background: `var(--color-phase-${p.key})` }} />)}
            </div>
          </div>
          <ul className="chart-legend">
            {phases.map((p) => (
              <li key={p.key}>
                <i style={{ background: `var(--color-phase-${p.key})` }} />
                {p.name} <b>{p.from === p.to ? `day ${p.from}` : `days ${p.from}–${p.to}`}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card variant="outlined" padding="md">
        <h2 className="insights-page__chart-title">Your last 5 weeks</h2>
        <div className="diary">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <small key={i}>{d}</small>)}
          {days.map((date) => {
            const log = logs[date];
            const flow = log?.flow ? FLOW_LEVEL[log.flow] : 0;
            const what = log?.flow ? `${log.flow} flow` : log ? 'logged' : 'nothing logged';
            return (
              <span
                key={date}
                role="img"
                aria-label={`${shortDate(date)}: ${what}`}
                title={`${shortDate(date)}: ${what}`}
                className={`diary__day diary__day--${flow || (log ? 'note' : 'none')}${date === now ? ' diary__day--today' : ''}${date > now ? ' diary__day--future' : ''}`}
              >
                {Number(date.slice(8))}
              </span>
            );
          })}
        </div>
        <ul className="chart-legend">
          <li><i className="diary__day--1" />Lighter flow</li>
          <li><i className="diary__day--4" />Heavier flow</li>
          <li><i className="diary__day--note" />Other notes</li>
        </ul>
      </Card>

      {recent.length > 1 && (
        <Card variant="outlined" padding="md">
          <h2 className="insights-page__chart-title">Period length, in days</h2>
          <div className="bars">
            {recent.map((c) => (
              <div key={c.startDate} title={`${shortDate(c.startDate)}: ${c.periodLength} days`}>
                <b>{c.periodLength}</b>
                <span style={{ height: `${(c.periodLength / longest) * 80}px` }} />
                <small>{shortDate(c.startDate)}</small>
              </div>
            ))}
          </div>
        </Card>
      )}

      {showFlow && (
        <Card variant="outlined" padding="md">
          <h2 className="insights-page__chart-title">Flow, day by day</h2>
          <div className="bars">
            {flowByDay.map((d) => (
              <div key={d.day} title={`Day ${d.day}: ${d.n} cycle${d.n === 1 ? '' : 's'} logged`}>
                <span style={{ height: `${Math.max(d.avg ? 8 : 2, (d.avg / 4) * 80)}px`, opacity: d.avg ? 1 : 0.25 }} />
                <small>Day {d.day}</small>
              </div>
            ))}
          </div>
          <p className="insights-page__fine">Average of the flow you logged, from spotting to heavy. Taller means heavier.</p>
        </Card>
      )}

      {showSpan && (
        <Card variant="outlined" padding="md">
          <h2 className="insights-page__chart-title">How much your cycle varies</h2>
          <div className="span">
            <i className="span__range" style={{ left: pct(spanMin), width: `calc(${pct(spanMax)} - ${pct(spanMin)})` }} />
            {prediction && <i className="span__window" style={{ left: pct(total - prediction.rangeDays), width: `calc(${pct(total + prediction.rangeDays)} - ${pct(total - prediction.rangeDays)})` }} />}
            <b className="span__avg" style={{ left: pct(spanAvg) }} />
          </div>
          <div className="span__labels"><span>{spanMin} days</span><span>average {Math.round(spanAvg)}</span><span>{spanMax} days</span></div>
          <p className="insights-page__fine">Your shortest to longest cycle{prediction ? `. The dark bar is where the next one is most likely to land (${total - prediction.rangeDays} to ${total + prediction.rangeDays} days).` : '.'}</p>
        </Card>
      )}

      {byPhase.length > 0 && (
        <Card variant="outlined" padding="md">
          <h2 className="insights-page__chart-title">How you feel, by phase</h2>
          <table className="heat">
            <thead>
              <tr><td />{PHASES.map(([key, name]) => <th key={key} scope="col">{name}</th>)}</tr>
            </thead>
            <tbody>
              {byPhase.map((row) => (
                <tr key={row.name}>
                  <th scope="row">{row.name}</th>
                  {PHASES.map(([key]) => {
                    const share = row.counts[key] / most;
                    return (
                      <td key={key} style={{ background: `color-mix(in srgb, var(--color-accent-rose) ${Math.round(share * 100)}%, var(--color-bg))`, color: share > 0.5 ? '#fff' : undefined }}>
                        {row.counts[key] || ''}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="insights-page__fine">Times logged. Darker means more often.</p>
        </Card>
      )}

      {cycles.length > 0 && (
        <Card variant="outlined" padding="md">
          <h2 className="insights-page__chart-title">For your doctor</h2>
          <p className="insights-page__fine">A short text summary of your last cycles. You choose who gets it.</p>
          <button type="button" className="insights-page__action" onClick={shareSummary}>{copied ? 'Copied' : 'Share summary'}</button>
        </Card>
      )}

      <Card variant="outlined" padding="md">
        <h2 className="insights-page__chart-title">Your little wins</h2>
        <ul className="badges">
          {badges.map((b) => (
            <li key={b.name} className={b.have >= b.need ? 'is-won' : ''}>
              <img src={`/mascot/${b.art}.png`} alt="" width={52} height={52} />
              <span>{b.name}</span>
              <small>{b.have >= b.need ? 'Earned' : `${b.have} of ${b.need}`}</small>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
