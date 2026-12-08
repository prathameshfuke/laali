/* ===========================
   Laali Button Component
   =========================== */

import { type ButtonHTMLAttributes } from 'react';
import { motion } from 'framer-motion';
import './Button.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  onClick,
  ...props
}: ButtonProps) {
  const tap = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !loading && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
    onClick?.(event);
  };
  return (
    <motion.button
      whileTap={{ scale: 0.95, y: 2 }}
      transition={{ type: 'spring', stiffness: 320, damping: 15 }}
      className={`btn btn--${variant} btn--${size} ${fullWidth ? 'btn--full' : ''} ${className}`}
      disabled={disabled || loading}
      {...(props as any)}
      onClick={tap}
    >
      {loading && <span className="btn__spinner" />}
      {icon && !loading && <span className="btn__icon">{icon}</span>}
      {children && <span className="btn__label">{children}</span>}
    </motion.button>
  );
}
