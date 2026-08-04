/* ===========================
   Laali Auth Modal
   Clerk Auth Integration & Guest Entry
   Clean authentication handling with zero background flashes
   =========================== */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSignIn, useSignUp, useClerk } from '@clerk/react';
import { Button } from '@/components/ui/Button';
import { useCycleStore } from '@/stores/cycleStore';
import './LaaliAuthModal.css';

interface LaaliAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'sign-in' | 'sign-up';
}

export function LaaliAuthModal({
  isOpen,
  onClose,
  initialMode = 'sign-in',
}: LaaliAuthModalProps) {
  const clerk = useClerk();
  const setAuthenticated = useCycleStore((s) => s.setAuthenticated);

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const clerkSignIn = useSignIn() as any;
  const clerkSignUp = useSignUp() as any;

  const signIn = clerkSignIn?.signIn || clerkSignIn;
  const signUp = clerkSignUp?.signUp || clerkSignUp;

  if (!isOpen) return null;

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  const handleGuestContinue = () => {
    triggerHaptic();
    setAuthenticated(true);
    onClose();
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    triggerHaptic();

    try {
      if (signIn?.create) {
        const result = await signIn.create({ identifier: email, password });

        if (result?.status === 'complete') {
          const activeFn = clerkSignIn?.setActive || clerk?.setActive;
          if (activeFn) {
            await activeFn({ session: result.createdSessionId });
          }
          setAuthenticated(true);
          onClose();
          return;
        } else {
          setErrorMsg('Sign in incomplete. Please check your details.');
        }
      } else {
        // Standalone offline guest fallback
        setAuthenticated(true);
        onClose();
      }
    } catch (err: any) {
      const message = err.errors?.[0]?.longMessage || err.errors?.[0]?.message || err.message || 'Failed to sign in.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please provide an email and password.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    triggerHaptic();

    try {
      if (signUp?.create) {
        await signUp.create({ emailAddress: email, password });

        if (signUp.prepareEmailAddressVerification) {
          await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
          setPendingVerification(true);
          setInfoMsg('Verification code sent to your email.');
          return;
        }
      } else {
        setAuthenticated(true);
        onClose();
      }
    } catch (err: any) {
      const message = err.errors?.[0]?.longMessage || err.errors?.[0]?.message || err.message || 'Failed to create account.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) {
      setErrorMsg('Please enter the verification code.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    triggerHaptic();

    try {
      if (signUp?.attemptEmailAddressVerification) {
        const completeSignUp = await signUp.attemptEmailAddressVerification({ code });

        if (completeSignUp?.status === 'complete') {
          const activeFn = clerkSignUp?.setActive || clerk?.setActive;
          if (activeFn) {
            await activeFn({ session: completeSignUp.createdSessionId });
          }
          setAuthenticated(true);
          onClose();
          return;
        } else {
          setErrorMsg('Verification incomplete. Please check the code and try again.');
        }
      } else {
        setAuthenticated(true);
        onClose();
      }
    } catch (err: any) {
      const message = err.errors?.[0]?.longMessage || err.errors?.[0]?.message || err.message || 'Invalid verification code.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSocialSignIn = async (strategy: 'oauth_google' | 'oauth_apple') => {
    setErrorMsg(null);
    triggerHaptic();
    try {
      const redirectFn =
        (signIn as any)?.authenticateWithRedirect ||
        (clerk as any)?.authenticateWithRedirect ||
        (clerk as any)?.client?.signIn?.authenticateWithRedirect ||
        (signUp as any)?.authenticateWithRedirect;

      if (redirectFn) {
        // Initiate OAuth redirect — do NOT set authenticated state prematurely!
        await redirectFn.call(signIn || clerk, {
          strategy,
          redirectUrl: window.location.origin,
          redirectUrlComplete: window.location.origin,
        });
      } else {
        setErrorMsg('Social auth not initialized. Please use email or guest mode.');
      }
    } catch (err: any) {
      console.error('Social sign in error:', err);
      const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Social sign in failed.';
      setErrorMsg(message);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="laali-auth-overlay"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          className="laali-auth-card"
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

          <div className="laali-auth-header">
            <img src="/logo.png" alt="Laali" className="laali-auth-logo-img" />
            <p className="laali-auth-subtitle">
              {mode === 'sign-in' ? 'Welcome back' : 'Create your account'}
            </p>
          </div>

          {/* Tab Switcher */}
          {!pendingVerification && (
            <div className="laali-auth-tabs">
              <motion.button
                className={`laali-auth-tab ${mode === 'sign-in' ? 'laali-auth-tab--active' : ''}`}
                onClick={() => { triggerHaptic(); setMode('sign-in'); setErrorMsg(null); setInfoMsg(null); }}
                whileTap={{ scale: 0.95 }}
              >
                Sign In
              </motion.button>
              <motion.button
                className={`laali-auth-tab ${mode === 'sign-up' ? 'laali-auth-tab--active' : ''}`}
                onClick={() => { triggerHaptic(); setMode('sign-up'); setErrorMsg(null); setInfoMsg(null); }}
                whileTap={{ scale: 0.95 }}
              >
                Create Account
              </motion.button>
            </div>
          )}

          {errorMsg && <div className="auth-error-msg">{errorMsg}</div>}
          {infoMsg && <div className="auth-info-msg">{infoMsg}</div>}

          {pendingVerification ? (
            <form className="laali-auth-form" onSubmit={handleVerify}>
              <div className="form-group">
                <label className="form-label">Verification Code</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter 6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>
              <Button variant="primary" fullWidth loading={loading} type="submit">
                Verify and Continue
              </Button>
              <Button variant="ghost" fullWidth onClick={() => setPendingVerification(false)}>
                Back
              </Button>
            </form>
          ) : (
            <>
              {/* Social Logins */}
              <div className="laali-auth-socials">
                <motion.button
                  type="button"
                  className="social-btn"
                  onClick={() => handleSocialSignIn('oauth_google')}
                  whileTap={{ scale: 0.96 }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  Continue with Google
                </motion.button>

                <motion.button
                  type="button"
                  className="social-btn"
                  onClick={() => handleSocialSignIn('oauth_apple')}
                  whileTap={{ scale: 0.96 }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.32c.67-.82 1.13-1.97.99-3.12-1.01.04-2.22.67-2.92 1.49-.62.71-1.16 1.87-1.01 2.99 1.13.09 2.27-.55 2.94-1.36z" />
                  </svg>
                  Continue with Apple
                </motion.button>
              </div>

              <div className="laali-auth-divider">or continue with email</div>

              <form className="laali-auth-form" onSubmit={mode === 'sign-in' ? handleSignIn : handleSignUp}>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button variant="primary" fullWidth loading={loading} type="submit" style={{ marginTop: '0.5rem' }}>
                  {mode === 'sign-in' ? 'Sign In' : 'Create Account'}
                </Button>
              </form>

              <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                <button
                  type="button"
                  onClick={handleGuestContinue}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-ink-muted)',
                    fontSize: '0.8125rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Continue without account (Offline mode)
                </button>
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
