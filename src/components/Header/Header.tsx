/* ===========================
   Laali Web Companion Header
   Minimal, premium top bar with logo wordmark
   =========================== */

import { LaaliUserMenu } from '@/components/auth/LaaliUserMenu';
import { useUIStore } from '@/stores/uiStore';
import './Header.css';

interface HeaderProps {
  onOpenAuth: (mode?: 'sign-in' | 'sign-up') => void;
  onOpenDoctorReport: () => void;
  onOpenCouplePairing: () => void;
}

export function Header({ onOpenAuth, onOpenDoctorReport, onOpenCouplePairing }: HeaderProps) {
  const setActiveTab = useUIStore((state) => state.setActiveTab);

  return (
    <header className="laali-companion-header">
      <button className="header-brand" onClick={() => setActiveTab('home')} aria-label="Go to home">
        <img src="/logo.png" alt="Laali" className="header-logo" />
      </button>

      <div className="header-actions">
        <LaaliUserMenu
          onOpenAuth={onOpenAuth}
          onOpenDoctorReport={onOpenDoctorReport}
          onOpenCouplePairing={onOpenCouplePairing}
        />
      </div>
    </header>
  );
}
