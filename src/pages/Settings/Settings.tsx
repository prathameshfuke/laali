/* ===========================
   Laali Settings Page
   Profile, privacy, data management
   Staggered entrance animations & tactile press feedback
   =========================== */

import { useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { Toggle } from '@/components/ui/Toggle';
import { Button } from '@/components/ui/Button';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DoctorReportModal } from '@/components/DoctorReport/DoctorReportModal';
import { CouplePairingModal } from '@/components/CouplePairing/CouplePairingModal';
import { useClerk, useUser } from '@clerk/react';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { SupabaseSyncService } from '@/services/SupabaseSyncService';
import { useCycleStore } from '@/stores/cycleStore';
import { ExportService } from '@/services/ExportService';
import './Settings.css';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 300, damping: 24 },
  },
};

export function Settings() {
  const { signOut } = useClerk();
  const { user } = useUser();
  const { supabase } = useSupabaseClient();
  const { settings, updateSettings, logs, cycles, deleteAllData } = useCycleStore();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showDoctorReport, setShowDoctorReport] = useState(false);
  const [showCouplePairing, setShowCouplePairing] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [photoStatus, setPhotoStatus] = useState('');

  // Clerk stores the photo; the header avatar updates from the same user object.
  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // let the same file be picked again
    if (!file || !user) return;
    if (file.size > 10 * 1024 * 1024) return setPhotoStatus('Pick a photo under 10 MB.');
    setPhotoStatus('Uploading...');
    try {
      await user.setProfileImage({ file });
      await user.reload();
      setPhotoStatus('Photo updated.');
    } catch {
      setPhotoStatus("Couldn't upload that photo. Try a JPG or PNG.");
    }
  };

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  const handleExportJSON = () => {
    triggerHaptic();
    ExportService.exportJSON(logs, cycles);
  };

  const handleExportCSV = () => {
    triggerHaptic();
    ExportService.exportCSV(logs);
  };

  const handleDelete = async () => {
    if (deleteConfirmText.toLowerCase() === 'delete') {
      triggerHaptic();
      // Delete the cloud copy too; otherwise everything came back on next sign-in.
      if (user?.id && !(await SupabaseSyncService.deleteAllUserData(supabase, user.id))) {
        setDeleteError("Couldn't delete your cloud data. Check your connection and try again.");
        return;
      }
      deleteAllData();
      setShowDeleteConfirm(false);
      setDeleteConfirmText('');
      try {
        await signOut();
      } catch {
        // Ignore offline sign-out errors
      }
    }
  };

  return (
    <motion.div
      className="settings-page"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      <motion.h1 className="settings-page__title" variants={itemVariants}>Settings</motion.h1>

      {/* Profile */}
      <motion.div variants={itemVariants}>
        <Card variant="elevated" padding="md">
          <h2 className="settings-page__section-title">Profile</h2>
          <div className="settings-page__photo">
            {user?.imageUrl && <img src={user.imageUrl} alt="Your profile" />}
            <label className="settings-page__photo-button">
              Change photo
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handlePhoto} />
            </label>
            <span role="status" className="text-muted">{photoStatus}</span>
          </div>
          <div className="settings-page__field">
            <label className="settings-page__label" htmlFor="settings-name">Name</label>
            <input
              id="settings-name"
              type="text"
              value={settings.name}
              onChange={(e) => updateSettings({ name: e.target.value })}
              placeholder="Your name"
              className="settings-page__input"
            />
          </div>
          <div className="settings-page__field">
            <label className="settings-page__label" htmlFor="settings-mascot">Companion name</label>
            <input
              id="settings-mascot"
              type="text"
              value={settings.mascotName || 'Laali'}
              onChange={(e) => updateSettings({ mascotName: e.target.value })}
              placeholder="Laali"
              className="settings-page__input"
            />
          </div>
        </Card>
      </motion.div>

      {/* Couples Mode */}
      <motion.div variants={itemVariants}>
        <Card variant="elevated" padding="md">
          <h2 className="settings-page__section-title">Couples mode</h2>
          <p className="text-muted" style={{ fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-3)' }}>
            {settings.role === 'partner'
              ? 'Connect with your partner using their pairing code.'
              : 'Share your cycle updates and phase info with your partner.'}
          </p>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={() => { triggerHaptic(); setShowCouplePairing(true); }}
          >
            {settings.role === 'partner' ? 'Enter pairing code' : 'View my pairing code'}
          </Button>
          {settings.role !== 'partner' && (
            <>
              <div className="settings-page__divider" />
              <Toggle
                label="Share my current phase with my partner"
                checked={settings.sharePhase !== false}
                onChange={(v) => updateSettings({ sharePhase: v })}
              />
              {settings.sharePhase !== false && (
                <Toggle
                  label="Also share how I feel today (moods and symptoms, never notes)"
                  checked={settings.shareFeeling === true}
                  onChange={(v) => updateSettings({ shareFeeling: v })}
                />
              )}
            </>
          )}
        </Card>
      </motion.div>

      {/* Cycle Settings */}
      {settings.role !== 'partner' && (
      <motion.div variants={itemVariants}>
        <Card variant="elevated" padding="md">
          <h2 className="settings-page__section-title">Cycle defaults</h2>
          <div className="settings-page__field">
            <label className="settings-page__label">Default period length</label>
            <div className="settings-page__stepper">
              <motion.button whileTap={{ scale: 0.88 }} onClick={() => { triggerHaptic(); updateSettings({ periodLength: Math.max(1, settings.periodLength - 1) }); }}>−</motion.button>
              <span>{settings.periodLength} days</span>
              <motion.button whileTap={{ scale: 0.88 }} onClick={() => { triggerHaptic(); updateSettings({ periodLength: Math.min(14, settings.periodLength + 1) }); }}>+</motion.button>
            </div>
          </div>
          <div className="settings-page__field">
            <label className="settings-page__label">Default cycle length</label>
            <div className="settings-page__stepper">
              <motion.button whileTap={{ scale: 0.88 }} onClick={() => { triggerHaptic(); updateSettings({ cycleLength: Math.max(18, settings.cycleLength - 1) }); }}>−</motion.button>
              <span>{settings.cycleLength} days</span>
              <motion.button whileTap={{ scale: 0.88 }} onClick={() => { triggerHaptic(); updateSettings({ cycleLength: Math.min(45, settings.cycleLength + 1) }); }}>+</motion.button>
            </div>
          </div>
          <div className="settings-page__field">
            <label className="settings-page__label">Temperature unit</label>
            <div className="settings-page__radio-group">
              <motion.button
                whileTap={{ scale: 0.94 }}
                className={`settings-page__radio ${settings.tempUnit === 'C' ? 'settings-page__radio--active' : ''}`}
                onClick={() => { triggerHaptic(); updateSettings({ tempUnit: 'C' }); }}
              >
                °C
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.94 }}
                className={`settings-page__radio ${settings.tempUnit === 'F' ? 'settings-page__radio--active' : ''}`}
                onClick={() => { triggerHaptic(); updateSettings({ tempUnit: 'F' }); }}
              >
                °F
              </motion.button>
            </div>
          </div>
        </Card>
      </motion.div>
      )}

      {/* Preferences */}
      <motion.div variants={itemVariants}>
        <Card variant="elevated" padding="md">
          <h2 className="settings-page__section-title">Preferences</h2>
          {settings.role !== 'partner' && (
            <>
              <Toggle
                label="Advanced tracking (BBT, cervical mucus)"
                checked={settings.advancedTracking}
                onChange={(v) => updateSettings({ advancedTracking: v })}
              />
              <div className="settings-page__divider" />
            </>
          )}
          <Toggle
            label="Reduce motion"
            checked={settings.reduceMotion}
            onChange={(v) => updateSettings({ reduceMotion: v })}
          />
        </Card>
      </motion.div>

      {/* Data */}
      <motion.div variants={itemVariants}>
        <Card variant="elevated" padding="md">
          <h2 className="settings-page__section-title">Your data</h2>
          {settings.role !== 'partner' && (
            <>
          <p className="settings-page__data-info text-muted">
            Your cycle data is securely synchronized with your private account via cloud storage.
          </p>

          <div className="settings-page__data-stats">
            <span>{Object.keys(logs).length} days logged</span>
            <span>•</span>
            <span>{cycles.length} {cycles.length === 1 ? 'cycle' : 'cycles'} detected</span>
          </div>

          <div className="settings-page__actions">
            <Button variant="secondary" size="sm" onClick={handleExportJSON}>
              Export JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCSV}>
              Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { triggerHaptic(); setShowDoctorReport(true); }}>
              Doctor report
            </Button>
          </div>

          <div className="settings-page__divider" />
            </>
          )}

          <Button
            variant="danger"
            size="sm"
            onClick={() => { triggerHaptic(); setShowDeleteConfirm(true); }}
          >
            Delete all data
          </Button>
        </Card>
      </motion.div>

      {/* Privacy */}
      <motion.div variants={itemVariants}>
        <Card variant="outlined" padding="md">
          <motion.button
            className="settings-page__privacy-btn"
            onClick={() => { triggerHaptic(); setShowPrivacy(true); }}
            whileTap={{ scale: 0.98 }}
          >
            <span className="settings-page__privacy-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <div>
              <strong>Privacy policy</strong>
              <p className="text-muted" style={{ fontSize: 'var(--font-size-small)', marginTop: '2px' }}>
                How your data is stored and shared
              </p>
            </div>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </motion.button>
        </Card>
      </motion.div>

      {/* About */}
      <motion.div className="settings-page__about" variants={itemVariants}>
        <img src="/logo.png" alt="laali" className="settings-page__logo" />
        <MascotDisplay state="neutral" size="sm" />
        <p className="text-subtle">v0.1.0</p>
        <p className="text-subtle">Made with care</p>
      </motion.div>

      {/* Delete Confirmation Sheet */}
      <BottomSheet
        isOpen={showDeleteConfirm}
        onClose={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }}
        title="Delete all data?"
      >
        <div className="settings-page__delete-confirm">
          <MascotDisplay state="tired" size="sm" />
          <p>
            This will permanently delete all your cycle data, logs, and settings.
            <strong> This cannot be undone.</strong>
          </p>
          <p className="text-muted" style={{ fontSize: 'var(--font-size-small)' }}>
            Type "delete" to confirm:
          </p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder='Type "delete"'
            className="settings-page__input"
          />
          <div className="settings-page__delete-actions">
            <Button variant="ghost" onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deleteConfirmText.toLowerCase() !== 'delete'}
              onClick={handleDelete}
            >
              Delete Everything
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Privacy Sheet */}
      <BottomSheet
        isOpen={showPrivacy}
        onClose={() => setShowPrivacy(false)}
        title="Privacy Policy"
      >
        <div className="settings-page__privacy-content">
          <h3>Your data, your control</h3>
          <p>
            Laali syncs your data securely to your private account. We do not sell your health information or track you for advertising.
          </p>

          <h3>What we store</h3>
          <ul>
            <li>Period dates and flow intensity</li>
            <li>Symptoms and mood logs</li>
            <li>Notes you write</li>
            <li>Your app preferences</li>
          </ul>

          <h3>Where it lives</h3>
          <p>
            A copy stays on this device and one is stored in your account (database by Supabase,
            sign-in by Clerk), so it follows you between devices. To predict your next period, your
            recent cycle lengths (numbers only, no name or dates) are sent to our prediction service. Ideas on a partner's screen are written by an AI
            service (Groq), which receives only the cycle phase and days until the next period.
          </p>

          <h3>Partner sharing</h3>
          <p>
            A paired partner sees your name, current phase, cycle day and next expected period.
            They never see your logs or notes. You can turn sharing off or disconnect at any time.
          </p>

          <h3>What we do not do</h3>
          <ul className="settings-page__no-list">
            <li>Sell your data</li>
            <li>Show ads</li>
            <li>Track you for advertising</li>
            <li>Use your data for AI training</li>
          </ul>

          <h3>Your rights</h3>
          <p>
            You can export all your data at any time (JSON or CSV). "Delete All Data" removes it
            from this device and from your cloud account.
          </p>
        </div>
      </BottomSheet>

      <DoctorReportModal
        isOpen={showDoctorReport}
        onClose={() => setShowDoctorReport(false)}
      />
      <CouplePairingModal
        isOpen={showCouplePairing}
        onClose={() => setShowCouplePairing(false)}
      />
    </motion.div>
  );
}
