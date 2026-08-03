import { motion } from 'framer-motion';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import './PhaseGuide.css';

export function PhaseGuide() {
  const { phaseInfo } = useCycleStore();
  const { setActiveTab } = useUIStore();
  const ritual = phaseInfo.phase === 'menstrual' ? 'Warmth and a lower-stakes plan are both useful forms of care.' : phaseInfo.phase === 'luteal' ? 'Choose a good-enough version of one thing on your list.' : phaseInfo.phase === 'ovulation' ? 'If you feel social or energetic, let yourself enjoy the lift.' : 'Try something that feels fresh—your energy may be finding its way back.';
  return <main className="phase-guide">
    <header className="phase-guide__header"><button onClick={() => setActiveTab('home')} aria-label="Back to home"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg></button><span>Phase guide</span></header>
    <motion.section className={`phase-guide__hero phase-guide__hero--${phaseInfo.phase}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', damping: 20 }}><span>YOU ARE HERE</span><h1>{phaseInfo.phaseName}</h1><p>{phaseInfo.phaseDescription}</p><MascotDisplay state={phaseInfo.mascotState} size="lg" showLabel={false} /></motion.section>
    <section className="phase-guide__stats"><div><span>Cycle day</span><strong>{phaseInfo.dayInCycle}</strong></div><div><span>Phase day</span><strong>{phaseInfo.dayInPhase}</strong></div>{phaseInfo.daysUntilNextPeriod > 0 && <div><span>Until period</span><strong>{phaseInfo.daysUntilNextPeriod}</strong></div>}</section>
    <section className="phase-guide__ritual"><span>A NOTE FOR TODAY</span><h2>What might help</h2><p>{ritual}</p></section>
  </main>;
}
