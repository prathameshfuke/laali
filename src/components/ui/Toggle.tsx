/* ===========================
   Laali Toggle Component
   =========================== */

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

  return (
    <label className={`toggle ${disabled ? 'toggle--disabled' : ''}`} htmlFor={toggleId}>
      {label && <span className="toggle__label">{label}</span>}
      <div className="toggle__track-wrapper">
        <input
          type="checkbox"
          id={toggleId}
          className="toggle__input sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
        />
        <div className={`toggle__track ${checked ? 'toggle__track--on' : ''}`}>
          <div className="toggle__thumb" />
        </div>
      </div>
    </label>
  );
}
