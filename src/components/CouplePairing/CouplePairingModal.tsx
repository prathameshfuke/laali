import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@clerk/react';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { getPairingProfile, pairWithCode, regeneratePairingCode } from '@/services/coupleService';
import { useCycleStore } from '@/stores/cycleStore';
import { Button } from '@/components/ui/Button';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import './CouplePairingModal.css';

interface CouplePairingModalProps {
  isOpen: boolean;
  onClose: () => void;
}


export function CouplePairingModal({ isOpen, onClose }: CouplePairingModalProps) {
  const { user } = useUser();
  const { supabase } = useSupabaseClient();
  const storeRole = useCycleStore((s) => s.settings.role);

  const [profile, setProfile] = useState<{ pairing_code: string | null; role: 'primary' | 'partner' | null; name: string | null } | null>(null);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fetchingProfile, setFetchingProfile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [paired, setPaired] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    setStatus(null);
    setError(null);

    if (!user?.id) return; // wait until Clerk user is ready

    setFetchingProfile(true);

    supabase
      .from('couple_pairings')
      .select('status')
      .or(`partner_id.eq.${user.id},user_id.eq.${user.id}`)
      .then(({ data }) => setPaired(Boolean(data?.some((row) => row.status === 'paired'))));

    getPairingProfile(supabase, user.id, storeRole || 'primary')
      .then((data) => {
        if (data) setProfile(data);
        else setError('Could not load pairing profile. Please try again.');
      })
      .catch((err: Error) => {
        setError(err.message);
      })
      .finally(() => {
        setFetchingProfile(false);
      });
  }, [isOpen, user?.id, supabase, storeRole]);

  if (!isOpen) return null;

  // profile.role is the source of truth once it's actually set; only fall
  // back to the locally-known role (from onboarding) when the remote row's
  // role is missing entirely, so a blank/unsynced server row can't force
  // the primary tracker into the "enter a partner's code" view.
  const isPrimary = profile?.role ? profile.role === 'primary' : storeRole === 'primary';
  // Only show the code if it actually came from Supabase
  const displayCode = profile?.pairing_code ?? null;

  const copy = async () => {
    if (!displayCode) return;
    await navigator.clipboard.writeText(displayCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const regenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const newCode = await regeneratePairingCode(supabase);
      setProfile(current => current ? { ...current, pairing_code: newCode } : null);
    } catch (err: any) {
      setError(err.message || 'Failed to generate a new code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect from your partner? They will stop seeing your updates.')) return;
    setLoading(true);
    setError(null);
    const { error: unpairError } = await supabase.rpc('unpair');
    setLoading(false);
    if (unpairError) setError("Couldn't disconnect. Please try again.");
    else setPaired(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const result = await pairWithCode(supabase, code);
    setLoading(false);
    if (!result.success) {
      setError(result.message);
      return;
    }
    localStorage.setItem('laali_paired_partner_name', result.partnerName || 'Partner');
    localStorage.setItem('laali_partner_code', code.trim().toUpperCase());
    // Entering a code is what makes someone the partner: switch views now, not at next sign-in.
    if (storeRole !== 'partner') useCycleStore.getState().updateSettings({ role: 'partner', onboardingComplete: true });
    setStatus(result.message);
    setPaired(true);
  };

  return (
    <AnimatePresence>
      <motion.div
        className="couple-modal-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.section
          className="couple-modal-card"
          role="dialog"
          aria-modal="true"
          aria-label="Couple pairing"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          onClick={event => event.stopPropagation()}
        >
          <button className="couple-modal-close" onClick={onClose} aria-label="Close">×</button>
          <div className="couple-modal-header">
            <div className="couple-modal-title">Couples mode</div>
            <p className="couple-modal-subtitle">Share only what feels right for you.</p>
          </div>

          {error && <p className="auth-error-msg">{error}</p>}

          {status ? (
            <div className="couple-success">
              <MascotDisplay state="celebratory" size="sm" />
              <h2>{status}</h2>
              <p>Your shared updates will now appear on the Partner dashboard.</p>
              <Button fullWidth onClick={onClose}>Done</Button>
            </div>
          ) : fetchingProfile ? (
            <div className="couple-code-box">
              <div className="couple-code-label">Loading pairing info…</div>
            </div>
          ) : paired ? (
            <div className="couple-code-box">
              <div className="couple-code-label">You're connected</div>
              <p className="couple-code-help">
                {isPrimary ? 'Your partner can see your current phase.' : "Your partner's updates are on your dashboard."}
              </p>
              <div className="couple-code-actions">
                <Button size="sm" variant="ghost" loading={loading} onClick={disconnect}>Disconnect</Button>
              </div>
            </div>
          ) : isPrimary ? (
            <div className="couple-code-box">
              <div className="couple-code-label">Your pairing code</div>
              <div className="couple-code-value">{displayCode}</div>
              <p className="couple-code-help">Give this code to your partner. They are the only person who enters it.</p>
              <div className="couple-code-actions">
                <Button size="sm" variant="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy code'}</Button>
                <Button size="sm" variant="ghost" loading={loading} onClick={regenerate}>New code</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="couple-partner-form">
              <MascotDisplay state="comforted" size="sm" />
              <h2>Connect with your partner</h2>
              <p>Ask the person tracking their cycle for their six-character pairing code.</p>
              <label className="form-label" htmlFor="pair-code">Pairing code</label>
              <input
                id="pair-code"
                value={code}
                onChange={event => setCode(event.target.value.toUpperCase())}
                placeholder="ABC234"
                autoCapitalize="characters"
                maxLength={6}
                required
              />
              <Button type="submit" fullWidth loading={loading}>Connect</Button>
            </form>
          )}
        </motion.section>
      </motion.div>
    </AnimatePresence>
  );
}
