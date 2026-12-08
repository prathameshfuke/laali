/* Personal cards on Home: ask your partner for something, and hear from last cycle's you. */
import { Card } from '@/components/ui/Card';
import { useCycleStore } from '@/stores/cycleStore';
import { addDays, today } from '@/services/CycleEngine';
import './ForYou.css';

const NEEDS = ['A hug', 'Some quiet', 'Snacks', 'A heat pad', 'To talk', 'Help with chores'];

export function ForYou() {
  const { settings, updateSettings, cycles, logs, phaseInfo } = useCycleStore();
  const need = settings.need?.date === today() ? settings.need.text : null;

  // Same cycle day, one cycle ago. Stays on her side; never shared.
  const previous = cycles.at(-2);
  const thenDate = previous ? addDays(previous.startDate, phaseInfo.dayInCycle - 1) : null;
  const then = thenDate && thenDate < (cycles.at(-1)?.startDate ?? '') ? logs[thenDate] : undefined;
  const felt = [...(then?.symptoms ?? []), ...(then?.moods ?? [])];

  return (
    <>
      <Card variant="outlined" padding="md">
        <h3 className="for-you__title">What would help today?</h3>
        <div className="for-you__chips">
          {NEEDS.map((text) => (
            <button
              key={text}
              type="button"
              aria-pressed={need === text}
              onClick={() => updateSettings({ need: need === text ? undefined : { text, date: today() } })}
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
