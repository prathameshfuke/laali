/* ===========================
   Laali Web Companion App Shell
   Auth-gated & Supabase Cloud DB Synced
   =========================== */

import { useState, useEffect } from 'react';
import { modelLengths, regularity, today as todayIso } from '@/services/CycleEngine';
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
import { AskLaali } from '@/components/AskLaali/AskLaali';
import { DoctorReportModal } from '@/components/DoctorReport/DoctorReportModal';
import { CouplePairingModal } from '@/components/CouplePairing/CouplePairingModal';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';

// Retry a Supabase read a few times with a per-attempt timeout, so a cold
// start or a slow token refresh doesn't look like "no data".
async function withRetry<T>(fn: () => Promise<T>, attempts = 3, timeoutMs = 8000): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await Promise.race([
        fn(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Request timed out')), timeoutMs)),
      ]);
    } catch (err) {
      if (i >= attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
}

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
  const askOpen = useUIStore((state) => state.askOpen);
  const setActiveTab = useUIStore((state) => state.setActiveTab);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [doctorReportOpen, setDoctorReportOpen] = useState(false);
  const [couplePairingOpen, setCouplePairingOpen] = useState(false);
  const [dbProfileLoading, setDbProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  // Bumped when the app comes back online or to the foreground, to retry uploads.
  const [syncTick, setSyncTick] = useState(0);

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
    if (!isSignedIn || !user?.id) {
      setDbProfileLoading(false);
      return;
    }
    const uid = user.id;
    let cancelled = false;
    setProfileError(false);
    setDbProfileLoading(true);

    // Local data belongs to a different account (shared device / account
    // switch): wipe it so it is never shown to, or pushed into, this account.
    const localOwner = useCycleStore.getState().settings.ownerId;
    if (localOwner && localOwner !== uid) {
      useCycleStore.getState().deleteAllData();
    }
    updateSettings({ ownerId: uid });
    setAuthenticated(true);

    // 1. Profile. A failed request is NOT a new user: retry, and if the
    // server stays unreachable keep whatever this device already has
    // instead of sending the user back through onboarding.
    withRetry(() => SupabaseSyncService.fetchUserProfile(supabase, uid))
      .then((profile) => {
        if (cancelled) return;
        const local = useCycleStore.getState().settings;
        if (profile?.onboardingComplete) {
          // Never let a missing remote role clobber a known local role.
          const merged = profile.role ? profile : { ...profile, role: local.role };
          updateSettings({ ...merged, onboardingComplete: true });
          if (!profile.role && local.role) {
            SupabaseSyncService.syncUserProfile(supabase, uid, useCycleStore.getState().settings);
          }
        } else if (local.onboardingComplete) {
          // Remote row missing/incomplete but this device finished onboarding: push it up.
          SupabaseSyncService.syncUserProfile(supabase, uid, local);
        } else {
          updateSettings({ name: local.name || user.firstName || '', onboardingComplete: false, role: null });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('Could not load profile from Supabase:', err);
        // Only block the user if there's nothing local to fall back on.
        if (!useCycleStore.getState().settings.onboardingComplete) setProfileError(true);
      })
      .finally(() => {
        if (!cancelled) setDbProfileLoading(false);
      });

    // 2. Logs: the cloud wins, except for days changed here that haven't
    // uploaded yet (offline edits and deletions used to be overwritten).
    Promise.all([
      withRetry(() => SupabaseSyncService.fetchCycleLogs(supabase, uid)),
      SupabaseSyncService.fetchImportedCycles(supabase, uid),
    ])
      .then(([remoteLogs, remoteImported]) => {
        if (cancelled) return;
        useCycleStore.setState((state) => {
          const logs = { ...state.logs };
          const pending = { ...state.pending };
          // Days only this device has were never uploaded: queue them.
          for (const date of Object.keys(logs)) if (!(date in remoteLogs)) pending[date] = true;
          for (const [date, log] of Object.entries(remoteLogs)) if (!pending[date]) logs[date] = log;
          return { logs, pending, importedCycles: remoteImported.length ? remoteImported : state.importedCycles };
        });
        recalculate();
      })
      .catch((err) => console.warn('Keeping local logs; Supabase fetch failed:', err));

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, user?.id, user?.firstName, supabase, updateSettings, setAuthenticated, recalculate, retryKey]);

  // Auto-sync profile — only after the remote profile has been read, so a
  // stale copy on this device can't overwrite newer cloud data.
  useEffect(() => {
    if (isSignedIn && user?.id && settings.onboardingComplete && !dbProfileLoading) {
      SupabaseSyncService.syncUserProfile(supabase, user.id, settings);
    }
  }, [settings, isSignedIn, user?.id, supabase, dbProfileLoading]);

  // Auto-sync logs: upload the days in `pending` and only clear each one once
  // the server has accepted it, so a failed upload is retried later.
  useEffect(() => {
    if (!isSignedIn || !user?.id || !settings.onboardingComplete) return;
    const { logs: current, pending: queued } = useCycleStore.getState();
    for (const date of Object.keys(queued)) {
      const log = current[date];
      SupabaseSyncService.syncCycleLog(supabase, user.id, date, log ?? null).then((ok) => {
        // Edited again while uploading? Leave it queued for the newer upload.
        if (!ok || useCycleStore.getState().logs[date] !== log) return;
        useCycleStore.setState((state) => {
          const pending = { ...state.pending };
          delete pending[date];
          return { pending };
        });
      });
    }
  }, [logs, isSignedIn, user?.id, supabase, settings.onboardingComplete, syncTick]);

  // A PWA stays open for days: refresh "today" and retry uploads on return.
  useEffect(() => {
    const resume = () => {
      if (document.visibilityState === 'hidden') return;
      recalculate();
      setSyncTick((t) => t + 1);
    };
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [recalculate]);

  // Share a small snapshot with a paired partner (phase only; never raw logs).
  // Kept out of syncUserProfile so a database without the shared_snapshot
  // column (migration not yet run) can't break the main profile sync.
  // Anyone paired as a partner is a partner, whatever this device remembers.
  // Without this, a phone that once tracked a cycle keeps the tracker screens
  // and even writes role 'primary' over the partner's saved profile.
  const [partnerChecked, setPartnerChecked] = useState(false);
  useEffect(() => {
    setPartnerChecked(false);
    if (!isSignedIn || !user?.id || dbProfileLoading) return;
    let cancelled = false;
    supabase
      .from('couple_pairings')
      .select('status')
      .eq('partner_id', user.id)
      .eq('status', 'paired')
      .limit(1)
      .then(({ data }) => {
        if (cancelled) return;
        if (data?.length && useCycleStore.getState().settings.role !== 'partner') {
          updateSettings({ role: 'partner', onboardingComplete: true });
          SupabaseSyncService.syncUserProfile(supabase, user.id, useCycleStore.getState().settings);
        }
        setPartnerChecked(true);
      }, () => !cancelled && setPartnerChecked(true));
    return () => { cancelled = true; };
  }, [isSignedIn, user?.id, dbProfileLoading, supabase, updateSettings]);

  const phaseInfo = useCycleStore((s) => s.phaseInfo);
  const prediction = useCycleStore((s) => s.prediction);
  const cycles = useCycleStore((s) => s.cycles);
  const cycleCount = cycles.length;
  const reg = regularity(cycles);
  const cycleHistory = modelLengths(cycles).slice(-6).join(',');
  const todayLog = logs[todayIso()];
  const feelingKey = [...(todayLog?.moods ?? []), ...(todayLog?.symptoms ?? [])].join('|');
  const feeling = feelingKey ? feelingKey.split('|') : [];
  useEffect(() => {
    if (!isSignedIn || !user?.id || dbProfileLoading || !partnerChecked || !settings.onboardingComplete || settings.role !== 'primary') return;
    const snapshot = settings.sharePhase === false || cycleCount === 0 ? null : {
      phase: phaseInfo.phase,
      dayInCycle: phaseInfo.dayInCycle,
      periodEndDay: phaseInfo.periodEndDay ?? null,
      ovulationDay: phaseInfo.ovulationDay ?? null,
      daysUntilNextPeriod: phaseInfo.daysUntilNextPeriod,
      nextPeriodStart: prediction?.nextPeriodStart ?? null,
      updatedAt: todayIso(),
      need: settings.need ?? null,
      cycleLength: prediction?.predictedCycleLength ?? null,
      rangeDays: prediction?.rangeDays ?? null,
      history: cycleHistory ? cycleHistory.split(',').map(Number) : [],
      regularity: reg,
      feeling: settings.shareFeeling ? feeling : null,
    };
    supabase
      .from('user_profiles')
      // Upsert: right after onboarding the profile row may not exist yet, and
      // an update would silently share nothing with the partner.
      .upsert({ user_id: user.id, role: 'primary', shared_snapshot: snapshot }, { onConflict: 'user_id' })
      .then(({ error }) => {
        if (error) console.warn('Partner snapshot not shared:', error.message);
      });
  }, [isSignedIn, user?.id, dbProfileLoading, settings.role, settings.sharePhase, settings.need, settings.shareFeeling, feelingKey, cycleHistory, reg, partnerChecked, settings.onboardingComplete, phaseInfo.phase, phaseInfo.dayInCycle, phaseInfo.periodEndDay, phaseInfo.ovulationDay, phaseInfo.daysUntilNextPeriod, prediction?.nextPeriodStart, prediction?.predictedCycleLength, prediction?.rangeDays, cycleCount, supabase]); // eslint-disable-line react-hooks/exhaustive-deps -- feeling follows feelingKey

  // Recalculate predictions on mount
  useEffect(() => {
    recalculate();
  }, [recalculate]);

  // Keep the tab matching the role (it outlives sign-out / account switches).
  useEffect(() => {
    if (!_hydrated) return;
    if (settings.role === 'partner' && activeTab === 'home') setActiveTab('partner-home');
    if (settings.role === 'primary' && activeTab === 'partner-home') setActiveTab('home');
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
  // With data already on this device, show it now and let the fetch finish
  // behind (it left a weak connection staring at the splash).
  const isProfileLoading = Boolean(isSignedIn && dbProfileLoading && !settings.onboardingComplete);
  if (isClerkLoading || !_hydrated || isProfileLoading) {
    return <LoadingSplash />;
  }

  // ── Gate 1b: Couldn't reach the server and nothing local to show ──
  if (isSignedIn && profileError) {
    return (
      <div className="app-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', padding: 24 }}>
          <img src="/logo.png" alt="Laali" style={{ height: 44, margin: '0 auto 12px', display: 'block' }} />
          <p style={{ marginBottom: 16 }}>We couldn't load your account. Check your connection and try again.</p>
          <Button onClick={() => setRetryKey((k) => k + 1)}>Try again</Button>
        </div>
      </div>
    );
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
          key={authMode}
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

      {askOpen && !isPartner && <AskLaali />}

      <LaaliAuthModal
        isOpen={authModalOpen}
        key={authMode}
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
