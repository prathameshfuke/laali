/* ===========================
   Laali Flow Picker
   One-tap flow intensity selector with droplet animation
   =========================== */

import { useState } from 'react';
import { motion } from 'framer-motion';
import type { FlowIntensity } from '@/services/CycleEngine';
import './FlowPicker.css';

interface FlowPickerProps {
  value?: FlowIntensity;
  onChange: (flow: FlowIntensity | undefined) => void;
}

const FLOW_LEVELS: { key: FlowIntensity; label: string; drops: number }[] = [
  { key: 'spotting', label: 'Spotting', drops: 1 },
  { key: 'light', label: 'Light', drops: 2 },
  { key: 'medium', label: 'Medium', drops: 3 },
  { key: 'heavy', label: 'Heavy', drops: 4 },
];

function DropletIcon({ filled, count }: { filled: boolean; count: number }) {
  return (
    <svg width="32" height="40" viewBox="0 0 32 40" className="flow-picker__svg">
      {Array.from({ length: count }).map((_, i) => {
        const x = 16 + (i - (count - 1) / 2) * 8;
        const scale = 0.6 + (i === Math.floor(count / 2) ? 0.1 : 0);
        return (
          <path
            key={i}
            d={`M${x},8 C${x - 4},16 ${x - 6},24 ${x},30 C${x + 6},24 ${x + 4},16 ${x},8Z`}
            fill={filled ? 'var(--color-accent-rose)' : 'none'}
            stroke={filled ? 'var(--color-accent-rose)' : 'var(--color-ink-subtle)'}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={filled ? 1 : 0.4}
            transform={`scale(${scale})`}
            transform-origin={`${x}px 20px`}
          />
        );
      })}
    </svg>
  );
}

export function FlowPicker({ value, onChange }: FlowPickerProps) {
  const [animating, setAnimating] = useState<FlowIntensity | null>(null);

  const handleSelect = (flow: FlowIntensity) => {
    // Toggle off if already selected
    if (value === flow) {
      onChange(undefined);
      return;
    }

    setAnimating(flow);
    onChange(flow);

    // Haptic feedback
    if (navigator.vibrate) {
      navigator.vibrate(15);
    }

    setTimeout(() => setAnimating(null), 400);
  };

  return (
    <div className="flow-picker">
      <label className="flow-picker__label">Flow Intensity</label>
      <div className="flow-picker__options">
        {FLOW_LEVELS.map(({ key, label, drops }) => (
          <motion.button
            key={key}
            className={`flow-picker__option ${value === key ? 'flow-picker__option--active' : ''}`}
            onClick={() => handleSelect(key)}
            whileTap={{ scale: 0.9 }}
            animate={animating === key ? {
              scale: [1, 0.85, 1.15, 1],
            } : {}}
            transition={{ duration: 0.4 }}
          >
            <DropletIcon filled={value === key} count={drops} />
            <span className="flow-picker__option-label">{label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
