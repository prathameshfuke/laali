/* Phase map, 5-week diary and period lengths, drawn with plain HTML and CSS. */
import { Card } from '@/components/ui/Card';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, getDayOfWeek, today } from '@/services/CycleEngine';

const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const FLOW_LEVEL: Record<string, number> = { spotting: 1, light: 2, medium: 3, heavy: 4 };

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

  // Five whole weeks, Sunday first, ending with this one.
  const start = addDays(now, -getDayOfWeek(now) - 28);
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i));

  const recent = cycles.slice(-6);
  const longest = Math.max(1, ...recent.map((c) => c.periodLength));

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
