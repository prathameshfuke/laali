/* ===========================
   Laali Auth Modal
   Custom Beautiful UI — Google and email (with password reset)
   =========================== */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
// Core 2 style hooks. The default ones in @clerk/react 6 have a different API
// (no setActive, no prepareEmailAddressVerification) and silently did nothing here.
import { useSignIn, useSignUp } from '@clerk/react/legacy';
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
  const setAuthenticated = useCycleStore((s) => s.setAuthenticated);

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Which emailed code we're waiting for, if any.
  const [step, setStep] = useState<'sign-up' | 'sign-in' | 'reset' | null>(null);
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { signIn, setActive, isLoaded: signInLoaded } = useSignIn();
  const { signUp, isLoaded: signUpLoaded } = useSignUp();

  if (!isOpen) return null;

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  const run = async (action: () => Promise<void>) => {
    if (!signInLoaded || !signUpLoaded) {
      setErrorMsg('Sign-in is still loading. Please try again in a moment.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    triggerHaptic();
    try {
      await action();
    } catch (err: any) {
      if (err.errors?.[0]?.code === 'form_identifier_exists') {
        // Already has an account: send them to sign in instead of a dead end.
        setMode('sign-in');
        setErrorMsg('You already have a Laali account with this email. Sign in instead.');
        return;
      }
      setErrorMsg(err.errors?.[0]?.longMessage || err.errors?.[0]?.message || err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const finish = async (sessionId: string | null) => {
    await setActive!({ session: sessionId });
    setAuthenticated(true);
    onClose();
  };

  const askForCode = (next: 'sign-up' | 'sign-in' | 'reset') => {
    setCode('');
    setStep(next);
    setInfoMsg('We emailed you a verification code.');
  };

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const result = await signIn!.create({ identifier: email, password });
      if (result.status === 'complete') return finish(result.createdSessionId);
      // Clerk asks for an emailed code on a new device or with 2-step on.
      if (result.status === 'needs_second_factor' || (result.status as string) === 'needs_client_trust') {
        await signIn!.prepareSecondFactor({ strategy: 'email_code' });
        return askForCode('sign-in');
      }
      setErrorMsg('Sign in incomplete. Try Google, or use "Forgot password".');
    });
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await signUp!.create({ emailAddress: email, password });
      await signUp!.prepareEmailAddressVerification({ strategy: 'email_code' });
      askForCode('sign-up');
    });
  };

  const handleForgotPassword = () => {
    if (!email) {
      setErrorMsg('Enter your email first.');
      return;
    }
    run(async () => {
      await signIn!.create({ strategy: 'reset_password_email_code', identifier: email });
      setPassword('');
      askForCode('reset');
    });
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const result =
        step === 'sign-up' ? await signUp!.attemptEmailAddressVerification({ code })
        : step === 'reset' ? await signIn!.attemptFirstFactor({ strategy: 'reset_password_email_code', code, password })
        : await signIn!.attemptSecondFactor({ strategy: 'email_code', code });
      if (result.status === 'complete') return finish(result.createdSessionId);
      setErrorMsg('Verification incomplete. Please check the code and try again.');
    });
  };

  const handleGoogle = () =>
    run(() =>
      signIn!.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: '/sso-callback',
        redirectUrlComplete: '/',
      })
    );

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
          {!step && (
            <div className="laali-auth-tabs">
              <motion.button
                className={`laali-auth-tab ${mode === 'sign-in' ? 'laali-auth-tab--active' : ''}`}
                onClick={() => { triggerHaptic(); setMode('sign-in'); setErrorMsg(null); setInfoMsg(null); }}
                whileTap={{ scale: 0.95 }}
              >
                Sign in
              </motion.button>
              <motion.button
                className={`laali-auth-tab ${mode === 'sign-up' ? 'laali-auth-tab--active' : ''}`}
                onClick={() => { triggerHaptic(); setMode('sign-up'); setErrorMsg(null); setInfoMsg(null); }}
                whileTap={{ scale: 0.95 }}
              >
                Create account
              </motion.button>
            </div>
          )}

          {errorMsg && <div className="auth-error-msg">{errorMsg}</div>}
          {infoMsg && <div className="auth-info-msg">{infoMsg}</div>}

          {step ? (
            <form className="laali-auth-form" onSubmit={handleVerify}>
              <div className="form-group">
                <label className="form-label">Verification code</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter 6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
              </div>
              {step === 'reset' && (
                <div className="form-group">
                  <label className="form-label">New password</label>
                  <input
                    type="password"
                    className="form-input"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              )}
              <Button variant="primary" fullWidth loading={loading} type="submit">
                Verify and Continue
              </Button>
              <Button variant="ghost" fullWidth onClick={() => { setStep(null); setErrorMsg(null); setInfoMsg(null); }}>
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
                  onClick={handleGoogle}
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
              </div>

              <div className="laali-auth-divider">or continue with email</div>

              <form className="laali-auth-form" onSubmit={mode === 'sign-in' ? handleSignIn : handleSignUp}>
                <div className="form-group">
                  <label className="form-label">Email</label>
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
                {/* Clerk's bot protection mounts its widget here during sign-up */}
                <div id="clerk-captcha" />
                <Button variant="primary" fullWidth loading={loading} type="submit" style={{ marginTop: '0.5rem' }}>
                  {mode === 'sign-in' ? 'Sign in' : 'Create account'}
                </Button>
                {mode === 'sign-in' && (
                  <Button variant="ghost" fullWidth type="button" onClick={handleForgotPassword}>
                    Forgot password?
                  </Button>
                )}
              </form>

            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
