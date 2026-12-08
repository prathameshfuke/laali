import { motion } from 'framer-motion';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import './Today.css';

export function Today() {
  const { phaseInfo, settings } = useCycleStore();
  const { setActiveTab } = useUIStore();
  const content = phaseInfo.phase === 'menstrual'
    ? { eyebrow: 'A gentler day', title: 'A softer pace is still a full day.', copy: 'Try a warm drink, an unhurried meal, or simply doing less without negotiating with yourself.', ritual: 'Put one comforting thing within easy reach.', tone: 'rose' }
    : phaseInfo.phase === 'luteal'
      ? { eyebrow: 'Make room', title: 'Choose the kind version of productive.', copy: 'The days before a period can ask for more room. A smaller list and a slower walk still count.', ritual: 'Trade one must-do for a good-enough version.', tone: 'sage' }
      : { eyebrow: 'Follow the lift', title: 'Spend your energy on something that feels like you.', copy: 'Notice what has a little more energy behind it today, then let that set the tone.', ritual: 'Take a ten-minute walk somewhere with daylight.', tone: 'apricot' };

  return <main className="today-page">
    <header className="today-page__header"><button onClick={() => setActiveTab('home')} aria-label="Back to home"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg></button><span>Today, for you</span></header>
    <motion.section className={`today-page__hero today-page__hero--${content.tone}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', damping: 20 }}>
      <span>{content.eyebrow}</span><h1>{content.title}</h1><MascotDisplay state="comforted" size="lg" showLabel={false} />
    </motion.section>
    <motion.section className="today-page__note" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .12 }}>
      <p>{content.copy}</p><div><strong>A small ritual</strong><p>{content.ritual}</p></div>
    </motion.section>
    <p className="today-page__signature">A note from {settings.mascotName || 'Laali'}</p>
  </main>;
}
