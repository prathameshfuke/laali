/* ===========================
   Laali Web Companion App Shell
   Auth-gated & Supabase Cloud DB Synced
   =========================== */

import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useUser, AuthenticateWithRedirectCallback } from '@clerk/react';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { SupabaseSyncService } from '@/services/SupabaseSyncService';
import { Header } from '@/components/Header/Header';
import { BottomNav } from '@/components/BottomNav/BottomNav';
import { Landing } from '@/pages/Landing/Landing';
import { Home } from '@/pages/Home/Home';
import { Calendar } from '@/pages/Calendar/Calendar';
import { LogEntry } from '@/pages/LogEntry/LogEntry';
import { Insights } from '@/pages/Insights/Insights';
import { Settings } from '@/pages/Settings/Settings';
import { Onboarding } from '@/pages/Onboarding/Onboarding';
import { Today } from '@/pages/Today/Today';
import { PhaseGuide } from '@/pages/PhaseGuide/PhaseGuide';
import { PartnerDashboard } from '@/pages/PartnerDashboard/PartnerDashboard';
import { LaaliAuthModal } from '@/components/auth/LaaliAuthModal';
import { DoctorReportModal } from '@/components/DoctorReport/DoctorReportModal';
import { CouplePairingModal } from '@/components/CouplePairing/CouplePairingModal';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};

// ── Primary app content ───────────────────────────────────────────────────

function PrimaryAppContent() {
  const { activeTab } = useUIStore();

  const renderPage = () => {
    switch (activeTab) {
      case 'home':     return <Home />;
      case 'calendar': return <Calendar />;
      case 'log':      return <LogEntry />;
      case 'insights': return <Insights />;
      case 'settings': return <Settings />;
      case 'today':    return <Today />;
      case 'phase':    return <PhaseGuide />;
      default:         return <Home />;
    }
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeTab}
        className="page-content"
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      >
        {renderPage()}
      </motion.div>
    </AnimatePresence>
  );
}

// ── Partner app content ──────────────────────────────────────────────────

function PartnerAppContent() {
  const { activeTab } = useUIStore();

  const renderPage = () => {
    switch (activeTab) {
      case 'settings':     return <Settings />;
      case 'partner-home':
      default:             return <PartnerDashboard />;
    }
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeTab}
        className="page-content"
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      >
        {renderPage()}
      </motion.div>
    </AnimatePresence>
  );
}

// ── Loading splash ────────────────────────────────────────────────────────

function LoadingSplash() {
  return (
    <div className="app-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', opacity: 0.7 }}>
        <img src="/logo.png" alt="Laali" style={{ height: 44, margin: '0 auto 12px', display: 'block' }} />
        <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>Signing in...</p>
      </div>
    </div>
  );
}

// ── Root App ──────────────────────────────────────────────────────────────

export default function App() {
  const { user, isSignedIn, isLoaded } = useUser();
  const { supabase } = useSupabaseClient();
  const { settings, logs, _hydrated, updateSettings, setAuthenticated, recalculate } = useCycleStore();
  const activeTab = useUIStore((state) => state.activeTab);
  const setActiveTab = useUIStore((state) => state.setActiveTab);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [doctorReportOpen, setDoctorReportOpen] = useState(false);
  const [couplePairingOpen, setCouplePairingOpen] = useState(false);
  const [dbProfileLoading, setDbProfileLoading] = useState(true);

  // Detect if browser is on the SSO callback path Clerk redirects back to
  const isClerkCallback = typeof window !== 'undefined' && (
    window.location.pathname.includes('sso-callback') ||
    window.location.search.includes('__clerk_status') ||
    window.location.hash.includes('__clerk')
  );

  // Sync Clerk's isSignedIn state to Zustand store
  useEffect(() => {
    if (isLoaded && isSignedIn) {
      setAuthenticated(true);
    }
  }, [isLoaded, isSignedIn, setAuthenticated]);

  // Check store hydration
  useEffect(() => {
    if (useCycleStore.persist?.hasHydrated?.()) {
      useCycleStore.setState({ _hydrated: true });
    }
    const timer = setTimeout(() => {
      useCycleStore.setState({ _hydrated: true });
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  // Supabase Cloud Fetch on User Sign-in
  useEffect(() => {
    if (isSignedIn && user?.id) {
      setAuthenticated(true);
      setDbProfileLoading(true);

      // Safety timeout to prevent getting stuck on LoadingSplash
      const safetyTimer = setTimeout(() => {
        setDbProfileLoading(false);
      }, 2500);

      // 1. Fetch user profile from Supabase
      SupabaseSyncService.fetchUserProfile(supabase, user.id)
        .then((profile) => {
          if (profile && profile.onboardingComplete) {
            const localRole = useCycleStore.getState().settings.role;
            // Never let a missing/null remote role clobber an already-known
            // local role — a silently-failed Supabase write during onboarding
            // (see SupabaseSyncService.syncUserProfile) can otherwise leave
            // the remote row's role blank forever, and every subsequent load
            // would re-apply that blank value locally, permanently locking
            // the primary tracker out of their own pairing code.
            const mergedProfile = profile.role ? profile : { ...profile, role: localRole };
            updateSettings({
              ...mergedProfile,
              onboardingComplete: true,
            });
            // Remote role was missing/stale relative to local — push the
            // correct local role back up so it self-heals instead of
            // re-corrupting on the next load.
            if (!profile.role && localRole) {
              SupabaseSyncService.syncUserProfile(supabase, user.id, {
                ...useCycleStore.getState().settings,
                ...mergedProfile,
              });
            }
          } else {
            // Check if local store already completed onboarding
            const isLocalComplete = useCycleStore.getState().settings.onboardingComplete;
            if (isLocalComplete) {
              // Immediately sync existing profile up to Supabase
              SupabaseSyncService.syncUserProfile(supabase, user.id, useCycleStore.getState().settings);
            } else {
              // Brand NEW user: start fresh onboarding
              updateSettings({
                name: user.firstName || '',
                onboardingComplete: false,
                role: null,
              });
            }
          }
        })
        .finally(() => {
          clearTimeout(safetyTimer);
          setDbProfileLoading(false);
        });

      // 2. Fetch cycle logs & imported cycles from Supabase
      Promise.all([
        SupabaseSyncService.fetchCycleLogs(supabase, user.id),
        SupabaseSyncService.fetchImportedCycles(supabase, user.id),
      ]).then(([fetchedLogs, fetchedImported]) => {
        useCycleStore.setState({
          logs: fetchedLogs || {},
          importedCycles: fetchedImported || [],
        });
        recalculate();
      });
    } else {
      setDbProfileLoading(false);
    }
  }, [isSignedIn, user?.id, supabase, updateSettings, setAuthenticated, recalculate]);

  // Auto-sync User Profile to Supabase Cloud DB whenever settings change
  useEffect(() => {
    if (isSignedIn && user?.id && settings.onboardingComplete) {
      SupabaseSyncService.syncUserProfile(supabase, user.id, settings);
    }
  }, [settings, isSignedIn, user?.id, supabase]);

  // Auto-sync Logs to Supabase Cloud DB whenever logs change
  useEffect(() => {
    if (isSignedIn && user?.id && settings.onboardingComplete) {
      Object.entries(logs).forEach(([logDate, log]) => {
        SupabaseSyncService.syncCycleLog(supabase, user.id, logDate, log);
      });
    }
  }, [logs, isSignedIn, user?.id, supabase, settings.onboardingComplete]);

  // Recalculate predictions on mount
  useEffect(() => {
    recalculate();
  }, [recalculate]);

  // Set default tab for partner role
  useEffect(() => {
    if (_hydrated && settings.role === 'partner' && activeTab === 'home') {
      setActiveTab('partner-home');
    }
  }, [_hydrated, settings.role, activeTab, setActiveTab]);

  // Apply reduce motion setting
  useEffect(() => {
    if (settings.reduceMotion) {
      document.documentElement.style.setProperty('--duration-fast', '0ms');
      document.documentElement.style.setProperty('--duration-normal', '0ms');
      document.documentElement.style.setProperty('--duration-slow', '0ms');
      document.documentElement.style.setProperty('--duration-ring', '0ms');
    } else {
      document.documentElement.style.removeProperty('--duration-fast');
      document.documentElement.style.removeProperty('--duration-normal');
      document.documentElement.style.removeProperty('--duration-slow');
      document.documentElement.style.removeProperty('--duration-ring');
    }
  }, [settings.reduceMotion]);

  const handleOpenAuth = (mode: 'sign-in' | 'sign-up' = 'sign-in') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  // ── Gate 0: Always render Clerk's SSO callback handler on the /sso-callback route ──
  if (isClerkCallback) {
    return <AuthenticateWithRedirectCallback />;
  }

  // ── Gate 1: Loading (Wait for Clerk loading, store hydration & DB profile fetch) ──
  const isClerkLoading = !isLoaded;
  const isProfileLoading = Boolean(isSignedIn && dbProfileLoading);
  if (isClerkLoading || !_hydrated || isProfileLoading) {
    return <LoadingSplash />;
  }

  // ── Gate 2: Signed out → Landing ──
  if (!isSignedIn) {
    return (
      <div className="app-shell">
        <Landing
          onGetStarted={() => handleOpenAuth('sign-up')}
          onSignIn={() => handleOpenAuth('sign-in')}
        />
        <LaaliAuthModal
          isOpen={authModalOpen}
          initialMode={authMode}
          onClose={() => setAuthModalOpen(false)}
        />
      </div>
    );
  }

  // ── Gate 3: Onboarding ──
  if (!settings.onboardingComplete) {
    return (
      <div className="app-shell">
        <Onboarding />
      </div>
    );
  }

  const isPartner = settings.role === 'partner';
  const hideNav = !isPartner && ['today', 'phase'].includes(activeTab);

  // ── Gate 4: App ──
  return (
    <div className="app-shell">
      <Header
        onOpenAuth={handleOpenAuth}
        onOpenDoctorReport={() => setDoctorReportOpen(true)}
        onOpenCouplePairing={() => setCouplePairingOpen(true)}
      />

      {isPartner ? <PartnerAppContent /> : <PrimaryAppContent />}

      {!hideNav && <BottomNav />}

      <LaaliAuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
      />
      <DoctorReportModal
        isOpen={doctorReportOpen}
        onClose={() => setDoctorReportOpen(false)}
      />
      <CouplePairingModal
        isOpen={couplePairingOpen}
        onClose={() => setCouplePairingOpen(false)}
      />
    </div>
  );
}
