/* ===========================
   Laali Bottom Nav
   Role-aware: Primary (5 tabs) vs Partner (2 tabs)
   =========================== */

import { motion } from 'framer-motion';
import type { CSSProperties, ReactNode } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useCycleStore } from '@/stores/cycleStore';
import './BottomNav.css';

type TabId = 'home' | 'calendar' | 'log' | 'insights' | 'settings' | 'partner-home';

interface Tab {
  id: TabId;
  label: string;
  icon: ReactNode;
  isFab?: boolean; // floating action button style
}

// ── Icon components ─────────────────────────────────────────────────────────

const HomeIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12l9-8 9 8" />
    <path d="M5 10v10a1 1 0 001 1h3v-6h6v6h3a1 1 0 001-1V10" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="3" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="16" y1="2" x2="16" y2="6" />
  </svg>
);

const PlusIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const ChartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 20h18" />
    <path d="M5 20V10c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v10" />
    <path d="M11 20V6c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v14" />
    <path d="M17 20v-4c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v4" />
  </svg>
);

const SettingsIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

const HeartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

// ── Tab definitions ──────────────────────────────────────────────────────────

const PRIMARY_TABS: Tab[] = [
  { id: 'home',     label: 'Home',     icon: <HomeIcon /> },
  { id: 'calendar', label: 'Calendar', icon: <CalendarIcon /> },
  { id: 'log',      label: 'Log',      icon: <PlusIcon />, isFab: true },
  { id: 'insights', label: 'Insights', icon: <ChartIcon /> },
  { id: 'settings', label: 'Settings', icon: <SettingsIcon /> },
];

const PARTNER_TABS: Tab[] = [
  { id: 'partner-home', label: 'Partner', icon: <HeartIcon /> },
  { id: 'settings',     label: 'Settings', icon: <SettingsIcon /> },
];

// ── Component ────────────────────────────────────────────────────────────────

export function BottomNav() {
  const { activeTab, setActiveTab, setSelectedDate } = useUIStore();
  const role = useCycleStore((s) => s.settings.role);

  const isPartnerView = role === 'partner' || activeTab === 'partner-home';
  const tabs = isPartnerView ? PARTNER_TABS : PRIMARY_TABS;

  return (
    <nav className="bottom-nav" style={{ '--nav-tabs': tabs.length } as CSSProperties} role="tablist" aria-label="Main navigation">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id || (tab.id === 'partner-home' && activeTab === 'home');
        const isFab = tab.isFab;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            aria-label={tab.label}
            className={`bottom-nav__tab ${isActive ? 'bottom-nav__tab--active' : ''} ${isFab ? 'bottom-nav__tab--log' : ''}`}
            onClick={() => {
              // The + button always means today, not the last calendar day tapped.
              if (tab.id === 'log') setSelectedDate(null);
              setActiveTab(tab.id);
            }}
          >
            {isFab ? (
              <motion.div
                className="bottom-nav__log-fab"
                animate={{ scale: [1, 1.03, 1] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                whileTap={{ scale: 0.9, rotate: 45 }}
              >
                {tab.icon}
              </motion.div>
            ) : (
              <div className="bottom-nav__tab-content">
                <span className="bottom-nav__icon">{tab.icon}</span>
                <span className="bottom-nav__label">{tab.label}</span>
              </div>
            )}

            {isActive && !isFab && (
              <motion.div
                className="bottom-nav__indicator"
                layoutId="nav-indicator"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
