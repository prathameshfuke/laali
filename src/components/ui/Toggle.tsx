/* ===========================
   Laali Toggle Component
   Interactive switch with Framer Motion spring physics & haptics
   =========================== */

import { motion } from 'framer-motion';
import './Toggle.css';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  id?: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, id, disabled = false }: ToggleProps) {
  const toggleId = id || `toggle-${Math.random().toString(36).slice(2, 9)}`;

  const handleClick = () => {
    if (disabled) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
    onChange(!checked);
  };

  return (
    <div
      id={toggleId}
      className={`toggle ${disabled ? 'toggle--disabled' : ''}`}
      onClick={handleClick}
      role="switch"
      aria-checked={checked}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {label && <span className="toggle__label">{label}</span>}
      <div className={`toggle__track ${checked ? 'toggle__track--on' : ''}`}>
        <motion.div
          className="toggle__thumb"
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        />
      </div>
    </div>
  );
}
