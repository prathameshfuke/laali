/* ===========================
   Laali Couple Pairing Modal
   Partnership code sharing & cycle synchronization
   No emojis — SVG icons only
   Includes celebratory mascot & petal burst animation on success
   =========================== */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@clerk/react';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { pairWithCode, updateSharingPreferences, getOrCreatePairCode } from '@/services/coupleService';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import './CouplePairingModal.css';

interface CouplePairingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CouplePairingModal({ isOpen, onClose }: CouplePairingModalProps) {
  const { user } = useUser();
  const { supabase } = useSupabaseClient();

  const [partnerCodeInput, setPartnerCodeInput] = useState('');
  const [pairedPartnerName, setPairedPartnerName] = useState<string | null>(() => {
    return localStorage.getItem('laali_paired_partner_name');
  });

  const [shareSymptoms, setShareSymptoms] = useState(() => {
    return localStorage.getItem('laali_share_symptoms') !== 'false';
  });

  const [shareMoods, setShareMoods] = useState(() => {
    return localStorage.getItem('laali_share_moods') !== 'false';
  });

  const [sharePredictions, setSharePredictions] = useState(() => {
    return localStorage.getItem('laali_share_predictions') !== 'false';
  });

  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  // Generate deterministic 6-character personal pairing code from Clerk user ID or fallback
  const myPairCode = user?.id
    ? `LAALI-${user.id.slice(-5).toUpperCase()}`
    : 'LAALI-8X92P';

  // Sync personal code and pairing status with Supabase when modal opens
  useEffect(() => {
    if (isOpen && user?.id) {
      getOrCreatePairCode(supabase, user.id).then((record) => {
        if (record && record.status === 'paired') {
          const partnerName = record.partner_name || 'Partner';
          setPairedPartnerName(partnerName);
          localStorage.setItem('laali_paired_partner_name', partnerName);
        }
      });
    }
  }, [isOpen, user?.id, supabase]);

  useEffect(() => {
    localStorage.setItem('laali_share_symptoms', String(shareSymptoms));
    localStorage.setItem('laali_share_moods', String(shareMoods));
    localStorage.setItem('laali_share_predictions', String(sharePredictions));

    if (user?.id) {
      updateSharingPreferences(supabase, user.id, {
        share_symptoms: shareSymptoms,
        share_moods: shareMoods,
        share_predictions: sharePredictions,
      });
    }
  }, [shareSymptoms, shareMoods, sharePredictions, user?.id, supabase]);

  if (!isOpen) return null;

  const triggerCelebration = () => {
    setShowCelebration(true);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([15, 50, 25, 50, 40]);
    }
    setTimeout(() => setShowCelebration(false), 3000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(myPairCode);
    setCopied(true);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePairAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = partnerCodeInput.trim().toUpperCase();

    if (!cleanCode) {
      setErrorMsg('Please enter a partner code.');
      return;
    }

    if (cleanCode === myPairCode) {
      setErrorMsg('You cannot pair with your own code.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    try {
      if (user?.id) {
        const result = await pairWithCode(supabase, user.id, cleanCode);
        if (result.success) {
          const name = result.partnerName || 'Partner';
          setPairedPartnerName(name);
          localStorage.setItem('laali_paired_partner_name', name);
          localStorage.setItem('laali_partner_code', cleanCode);
          setSuccessMsg(result.message);
          triggerCelebration();
        } else {
          setErrorMsg(result.message);
        }
      } else {
        // Fallback for offline mode
        setPairedPartnerName('Partner');
        localStorage.setItem('laali_paired_partner_name', 'Partner');
        localStorage.setItem('laali_partner_code', cleanCode);
        setSuccessMsg('Successfully paired accounts! Your partner can now view your shared cycle phase.');
        triggerCelebration();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to pair accounts.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnpair = () => {
    setPairedPartnerName(null);
    localStorage.removeItem('laali_paired_partner_name');
    localStorage.removeItem('laali_partner_code');
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  return (
    <AnimatePresence>
      <motion.div
        className="couple-modal-overlay"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          className="couple-modal-card"
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        >
          <motion.button
            className="laali-auth-close"
            onClick={onClose}
            aria-label="Close"
            whileTap={{ scale: 0.88 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </motion.button>

          {/* Petal burst celebration overlay */}
          {showCelebration && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 10, overflow: 'hidden', borderRadius: 'inherit' }}>
              {Array.from({ length: 16 }).map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  animate={{
                    opacity: 0,
                    x: (Math.random() - 0.5) * 240,
                    y: -(Math.random() * 160 + 40),
                    scale: 0.2,
                    rotate: Math.random() * 360,
                  }}
                  transition={{ duration: 1.2 + Math.random() * 0.5, ease: 'easeOut' }}
                  style={{
                    position: 'absolute',
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: ['#E8879E', '#F3C89A', '#F4C2CE', '#A9BCA0'][i % 4],
                    left: `${35 + Math.random() * 30}%`,
                    top: '50%',
                  }}
                />
              ))}
            </div>
          )}

          <div className="couple-modal-header">
            <div className="couple-modal-title">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent-rose-deep, #D06E86)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              <span>Couples Mode & Pairing</span>
            </div>
            <p className="couple-modal-subtitle">
              Connect with your partner to share cycle phases and mood updates
            </p>
          </div>

          {errorMsg && <div className="auth-error-msg" style={{ marginBottom: '1rem' }}>{errorMsg}</div>}
          {successMsg && (
            <motion.div
              className="auth-info-msg"
              style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <MascotDisplay state="celebratory" size="sm" />
              <span>{successMsg}</span>
            </motion.div>
          )}

          {pairedPartnerName ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
            >
              <div className="couple-paired-card">
                <div className="couple-paired-header">
                  <div className="couple-paired-avatar">
                    {pairedPartnerName[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="couple-paired-name">{pairedPartnerName}</div>
                    <div className="couple-paired-status">Connected & Syncing</div>
                  </div>
                </div>
              </div>

              <div style={{ margin: '1.25rem 0' }}>
                <div className="form-label" style={{ marginBottom: '0.75rem' }}>Sharing Preferences</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <Toggle
                    label="Share current phase & mood"
                    checked={shareMoods}
                    onChange={(v) => setShareMoods(v)}
                  />
                  <Toggle
                    label="Share symptoms & logs"
                    checked={shareSymptoms}
                    onChange={(v) => setShareSymptoms(v)}
                  />
                  <Toggle
                    label="Share period predictions"
                    checked={sharePredictions}
                    onChange={(v) => setSharePredictions(v)}
                  />
                </div>
              </div>

              <Button variant="danger" fullWidth size="sm" onClick={handleUnpair}>
                Unpair Partner Account
              </Button>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
            >
              <div className="couple-code-box">
                <div className="couple-code-label">Your Personal Pairing Code</div>
                <div className="couple-code-value">{myPairCode}</div>
                <motion.button
                  className="couple-copy-btn"
                  onClick={handleCopyCode}
                  whileTap={{ scale: 0.92 }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  {copied ? 'Copied!' : 'Copy Code'}
                </motion.button>
              </div>

              <div className="couple-divider">or pair with partner</div>

              <form onSubmit={handlePairAccount}>
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label">Partner's Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. LAALI-9K2P"
                    value={partnerCodeInput}
                    onChange={(e) => setPartnerCodeInput(e.target.value)}
                    style={{ textAlign: 'center', letterSpacing: '0.05em', textTransform: 'uppercase' }}
                    required
                  />
                </div>

                <Button variant="primary" fullWidth loading={loading} type="submit">
                  Link & Pair Accounts
                </Button>
              </form>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
