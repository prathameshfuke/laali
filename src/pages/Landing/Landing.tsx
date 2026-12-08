/* ===========================
   Laali Landing Page
   First thing visitors see — warm, inviting, on-brand
   No emojis — SVG illustrations only
   =========================== */

import { motion } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import './Landing.css';

interface LandingProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}



function FeatureIcon({ variant }: { variant: 'track' | 'private' | 'insights' }) {
  const colors = {
    track: 'var(--color-accent-rose, #C42E55)',
    private: 'var(--color-accent-sage, #2F8A7E)',
    insights: 'var(--color-accent-apricot, #D98A16)',
  };
  const bgColors = {
    track: 'var(--color-phase-menstrual-bg, #FBE7EC)',
    private: 'var(--color-accent-sage-light, #DCEFEA)',
    insights: 'var(--color-phase-follicular-bg, #E4F2EE)',
  };

  return (
    <div className="landing-feature-icon" style={{ background: bgColors[variant] }}>
      {variant === 'track' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors[variant]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      )}
      {variant === 'private' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors[variant]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      )}
      {variant === 'insights' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors[variant]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 20h18" />
          <path d="M5 20V10c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v10" />
          <path d="M11 20V6c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v14" />
          <path d="M17 20v-4c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v4" />
        </svg>
      )}
    </div>
  );
}

export function Landing({ onGetStarted, onSignIn }: LandingProps) {
  return (
    <div className="landing">
      <div className="landing-hero">
        <motion.img
          src="/icon.png"
          alt=""
          className="landing-icon"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.img
          src="/logo.png"
          alt="Laali"
          className="landing-logo"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        />

        <motion.h1
          className="landing-title"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          Your cycle,<br />understood
        </motion.h1>

        <motion.p
          className="landing-subtitle"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6 }}
        >
          Beautiful tracking, smart predictions, and total privacy.
          A companion that actually gets it.
        </motion.p>

        <motion.div
          className="landing-cta-group"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.5 }}
        >
          <Button variant="primary" size="lg" fullWidth onClick={onGetStarted}>
            Get started
          </Button>
          <button className="landing-signin-link" onClick={onSignIn}>
            Already have an account? <span>Sign in</span>
          </button>
        </motion.div>
      </div>

      <motion.div
        className="landing-features"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.6 }}
      >
        <div className="landing-feature">
          <FeatureIcon variant="track" />
          <div>
            <h3 className="landing-feature-title">Log in seconds</h3>
            <p className="landing-feature-desc">
              Flow, symptoms, and mood in a few taps. Predictions get sharper with every cycle.
            </p>
          </div>
        </div>

        <div className="landing-feature">
          <FeatureIcon variant="private" />
          <div>
            <h3 className="landing-feature-title">Private by default</h3>
            <p className="landing-feature-desc">
              Your log belongs to your account. A partner sees your phase only if you choose to share it.
            </p>
          </div>
        </div>

        <div className="landing-feature">
          <FeatureIcon variant="insights" />
          <div>
            <h3 className="landing-feature-title">See your patterns</h3>
            <p className="landing-feature-desc">
              Cycle trends, symptom history, and a report you can take to your doctor.
            </p>
          </div>
        </div>
      </motion.div>

      <motion.div
        className="landing-footer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.1 }}
      >
        <p className="landing-footer-text">Made with care. Your health, your rules.</p>
      </motion.div>
    </div>
  );
}
