/* Ask Laali: a short cycle-education chat. Full-screen over the app. Nothing is saved. */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import './AskLaali.css';

interface Msg { role: 'user' | 'assistant'; content: string }

const STARTERS: Record<string, string[]> = {
  menstrual: ['What helps with cramps?', 'Is my flow normal?'],
  follicular: ['Why do I feel more energetic?', 'What happens in my cycle?'],
  ovulation: ['What is ovulation?', 'Why do I feel different now?'],
  luteal: ['Why am I tired before my period?', 'What helps with PMS?'],
};

export function AskLaali() {
  const setAskOpen = useUIStore((s) => s.setAskOpen);
  const phaseInfo = useCycleStore((s) => s.phaseInfo);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  // iPhone keyboards shrink the visual viewport, not the layout one: follow it so the input stays visible.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !root.current) return;
    const el = root.current;
    // iOS also scrolls the page under the keyboard: pin to the visible area
    // and freeze the page behind so Home never shows through.
    const fit = () => { el.style.height = `${vv.height}px`; el.style.top = `${vv.offsetTop}px`; };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
      document.body.style.overflow = overflow;
    };
  }, []);

  const send = async (q: string) => {
    const content = q.trim();
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content }];
    setMsgs(next);
    setText('');
    setBusy(true);
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(-6), phase: phaseInfo.phase, day: phaseInfo.dayInCycle }),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { reply } = await res.json();
      if (typeof reply !== 'string') throw new Error('bad reply');
      setMsgs([...next, { role: 'assistant', content: reply }]);
    } catch {
      setMsgs([...next, { role: 'assistant', content: 'I could not answer just now. Please try again in a moment.' }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div ref={root} className="ask" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }} role="dialog" aria-label="Ask Laali">
      <header className="ask__header">
        <button type="button" onClick={() => setAskOpen(false)} aria-label="Close">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
        </button>
        <strong>Ask Laali</strong>
      </header>

      <div className="ask__list" aria-live="polite">
        {msgs.length === 0 && (
          <div className="ask__intro">
            <MascotDisplay state={phaseInfo.mascotState} size="md" showLabel={false} />
            <h1>What would you like to know?</h1>
            <p>Questions about your cycle, symptoms, or how to use Laali.</p>
            <div className="ask__chips">
              {(STARTERS[phaseInfo.phase] ?? STARTERS.follicular).map((s) => (
                <button key={s} type="button" onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => <p key={i} className={`ask__msg ask__msg--${m.role}`}>{m.content}</p>)}
        {busy && <p className="ask__msg ask__msg--assistant ask__typing" aria-label="Laali is typing"><i /><i /><i /></p>}
        <div ref={end} />
      </div>

      <form className="ask__bar" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder="Ask a question" aria-label="Your question" enterKeyHint="send" />
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>
        </button>
      </form>
      <p className="ask__fine">General information, not medical advice. Only your questions and current phase are sent, and nothing is saved.</p>
    </motion.div>
  );
}
