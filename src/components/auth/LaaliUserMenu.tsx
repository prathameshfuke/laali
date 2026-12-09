/* ===========================
   Laali User Menu Component
   No emojis — SVG icons only
   =========================== */

import { useState, useRef, useEffect } from 'react';
import { useUser, useClerk } from '@clerk/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { useCycleStore } from '@/stores/cycleStore';
import './LaaliUserMenu.css';

interface LaaliUserMenuProps {
  onOpenAuth: (mode?: 'sign-in' | 'sign-up') => void;
  onOpenDoctorReport: () => void;
  onOpenCouplePairing: () => void;
}

export function LaaliUserMenu({ onOpenAuth, onOpenDoctorReport, onOpenCouplePairing }: LaaliUserMenuProps) {
  const { user, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const { settings, setAuthenticated } = useCycleStore();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    setAuthenticated(false);
    try {
      await signOut();
    } catch (err) {
      console.error('Error signing out:', err);
    }
    setIsOpen(false);
  };

  const authenticated = Boolean(isSignedIn);

  if (!authenticated) {
    return (
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <Button variant="ghost" size="sm" onClick={() => onOpenAuth('sign-in')}>
          Sign In
        </Button>
        <Button variant="primary" size="sm" onClick={() => onOpenAuth('sign-up')}>
          Get started
        </Button>
      </div>
    );
  }

  const displayName = settings.name || user?.fullName || user?.firstName || 'Account';
  const initial = displayName[0]?.toUpperCase() || 'L';
  const email = user?.primaryEmailAddress?.emailAddress || 'Local device storage';

  return (
    <div className="laali-user-menu" ref={menuRef}>
      <button className="user-trigger-btn" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}>
        {user?.imageUrl ? (
          <img src={user.imageUrl} alt={displayName} className="user-avatar-circle" style={{ objectFit: 'cover' }} />
        ) : (
          <div className="user-avatar-circle">{initial}</div>
        )}
        {/* The name stays tucked away until the menu opens, then slides out. */}
        <motion.span
          initial={false}
          animate={{ width: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0, marginRight: isOpen ? 4 : 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        >
          {displayName}
        </motion.span>
        <motion.svg
          width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ opacity: 0.5 }}
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
        >
          <polyline points="6 9 12 15 18 9" />
        </motion.svg>
      </button>

      <AnimatePresence>
      {isOpen && (
        <motion.div
          className="laali-dropdown-menu"
          style={{ transformOrigin: 'top right' }}
          initial={{ opacity: 0, scale: 0.92, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: -4, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        >
          <div className="dropdown-user-info">
            {user?.imageUrl ? (
              <img src={user.imageUrl} alt={displayName} className="dropdown-avatar-lg" style={{ objectFit: 'cover' }} />
            ) : (
              <div className="dropdown-avatar-lg">{initial}</div>
            )}
            <div style={{ overflow: 'hidden' }}>
              <div className="user-email-text">{email}</div>
            </div>
          </div>

          <div className="dropdown-sync-status">
            <span className="sync-dot" />
            <span>Cloud sync active</span>
          </div>

          <button
            className="dropdown-action-item"
            onClick={() => { setIsOpen(false); onOpenCouplePairing(); }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            Pair with partner
          </button>

          {settings.role !== 'partner' && (
          <button
            className="dropdown-action-item"
            onClick={() => { setIsOpen(false); onOpenDoctorReport(); }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            Doctor report
          </button>
          )}

          <button
            className="dropdown-action-item dropdown-action-item--danger"
            onClick={handleSignOut}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sign out
          </button>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
