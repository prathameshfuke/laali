/* Personal cards on Home: ask your partner for something, and hear from last cycle's you. */
import { Card } from '@/components/ui/Card';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, comingUp, symptomTiming, today } from '@/services/CycleEngine';
import './ForYou.css';

const NEEDS = ['A hug', 'Some quiet', 'Snacks', 'A heat pad', 'To talk', 'Help with chores'];

export function ForYou() {
  const { settings, updateSettings, cycles, logs, phaseInfo } = useCycleStore();
  // Several can be picked; stored as one comma list so the partner's app reads it as before.
  const picked = settings.need?.date === today() ? settings.need.text.split(', ').filter(Boolean) : [];
  const toggle = (text: string) => {
    const next = picked.includes(text) ? picked.filter((t) => t !== text) : [...picked, text];
    updateSettings({ need: next.length ? { text: next.join(', '), date: today() } : undefined });
  };

  // Same cycle day, one cycle ago. Stays on her side; never shared.
  const previous = cycles.at(-2);
  const thenDate = previous ? addDays(previous.startDate, phaseInfo.dayInCycle - 1) : null;
  const then = thenDate && thenDate < (cycles.at(-1)?.startDate ?? '') ? logs[thenDate] : undefined;
  const felt = [...(then?.symptoms ?? []), ...(then?.moods ?? [])];

  // Things she usually logs around now, from her own history.
  const soon = comingUp(symptomTiming(logs, cycles), phaseInfo.dayInCycle, 4).slice(0, 2);
  const when = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

  return (
    <>
      {soon.length > 0 && (
        <Card variant="outlined" padding="md">
          <h3 className="for-you__title">Coming up for you</h3>
          {soon.map((s) => (
            <p key={s.name} className="for-you__text">You often log {s.name.toLowerCase()} around day {s.day}, {when(s.inDays)}.</p>
          ))}
          <p className="for-you__hint">Based on your own past cycles. Only you can see it.</p>
        </Card>
      )}

      <Card variant="outlined" padding="md">
        <h3 className="for-you__title">What would help today?</h3>
        <p className="for-you__hint">Pick as many as you like.</p>
        <div className="for-you__chips">
          {NEEDS.map((text) => (
            <button
              key={text}
              type="button"
              aria-pressed={picked.includes(text)}
              onClick={() => toggle(text)}
            >
              {text}
            </button>
          ))}
        </div>
        <p className="for-you__hint">
          {settings.sharePhase === false || cycles.length === 0
            ? 'Only you can see this for now.'
            : 'Your paired partner sees this today.'}
        </p>
      </Card>

      {(felt.length > 0 || then?.notes) && (
        <Card variant="outlined" padding="md">
          <h3 className="for-you__title">Last cycle, around today</h3>
          {felt.length > 0 && <p className="for-you__text">You logged {felt.join(', ').toLowerCase()}.</p>}
          {then?.notes && <blockquote className="for-you__note">{then.notes}</blockquote>}
          <p className="for-you__hint">A little heads-up from past you. Only you can see it.</p>
        </Card>
      )}
    </>
  );
}
