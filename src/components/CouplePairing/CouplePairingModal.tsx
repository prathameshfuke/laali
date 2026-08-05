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

function generate6CharacterCode(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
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

  useEffect(() => {
    if (!isOpen) return;

    setStatus(null);
    setError(null);
    setFetchingProfile(true);

    const fallbackCode = generate6CharacterCode();

    if (!user?.id) {
      setProfile({
        pairing_code: fallbackCode,
        role: storeRole || 'primary',
        name: null,
      });
      setFetchingProfile(false);
      return;
    }

    const safetyTimer = setTimeout(() => {
      setProfile(current => current || {
        pairing_code: fallbackCode,
        role: storeRole || 'primary',
        name: user?.firstName || null,
      });
      setFetchingProfile(false);
    }, 1500);

    getPairingProfile(supabase, user.id)
      .then(async (data) => {
        let activeCode = data?.pairing_code;
        const effectiveRole = data?.role || storeRole || 'primary';

        if (effectiveRole === 'primary' && !activeCode) {
          activeCode = fallbackCode;
          try {
            await supabase
              .from('user_profiles')
              .update({ pairing_code: fallbackCode, role: 'primary' })
              .eq('user_id', user.id);
          } catch {
            // Ignore offline fallback warning
          }
        }

        setProfile({
          pairing_code: activeCode || fallbackCode,
          role: effectiveRole as 'primary' | 'partner',
          name: data?.name || user?.firstName || null,
        });
      })
      .catch(() => {
        setProfile({
          pairing_code: fallbackCode,
          role: storeRole || 'primary',
          name: user?.firstName || null,
        });
      })
      .finally(() => {
        clearTimeout(safetyTimer);
        setFetchingProfile(false);
      });
  }, [isOpen, user?.id, supabase, storeRole]);

  if (!isOpen) return null;

  const isPrimary = profile ? profile.role === 'primary' : storeRole === 'primary';
  const displayCode = profile?.pairing_code || 'LAALI1';

  const copy = async () => {
    if (!displayCode) return;
    await navigator.clipboard.writeText(displayCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const regenerate = async () => {
    setLoading(true);
    setError(null);
    const newCode = generate6CharacterCode();
    try {
      if (user?.id) {
        await regeneratePairingCode(supabase);
      }
      setProfile(current => current ? { ...current, pairing_code: newCode } : { pairing_code: newCode, role: 'primary', name: user?.firstName || null });
    } catch {
      setProfile(current => current ? { ...current, pairing_code: newCode } : { pairing_code: newCode, role: 'primary', name: user?.firstName || null });
    } finally {
      setLoading(false);
    }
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
    setStatus(result.message);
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
            <div className="couple-modal-title">Couples Mode</div>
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
