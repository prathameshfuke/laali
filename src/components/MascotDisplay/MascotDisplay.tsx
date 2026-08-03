/* ===========================
   Laali Mascot Display
   Phase-aware mascot renderer with crossfade
   =========================== */

import { motion, AnimatePresence } from 'framer-motion';
import type { MascotState } from '@/services/CycleEngine';
import './MascotDisplay.css';

const MASCOT_IMAGES: Record<MascotState, string> = {
  neutral: '/mascot/neutral.png',
  energetic: '/mascot/energetic.png',
  tired: '/mascot/tired.png',
  comforted: '/mascot/comforted.png',
  celebratory: '/mascot/celebratory.png',
  sleepy: '/mascot/sleepy.png',
  distracted: '/mascot/distracted.png',
};

interface MascotDisplayProps {
  state: MascotState;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export function MascotDisplay({
  state,
  size = 'md',
  showLabel = false,
  className = '',
}: MascotDisplayProps) {
  const sizeMap = { sm: 64, md: 100, lg: 140 };
  const imgSize = sizeMap[size];

  return (
    <div className={`mascot mascot--${size} ${className}`}>
      <AnimatePresence mode="wait">
        <motion.div
          key={state}
          className="mascot__image-wrapper"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        >
          <motion.img
            src={MASCOT_IMAGES[state]}
            alt={`Laali mascot ${state}`}
            width={imgSize}
            height={imgSize}
            className="mascot__image"
            animate={{ y: [0, -4, 0] }}
            transition={{
              repeat: Infinity,
              duration: 3,
              ease: 'easeInOut',
            }}
          />
        </motion.div>
      </AnimatePresence>
      {showLabel && (
        <motion.span
          className="mascot__label"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {getMascotLabel(state)}
        </motion.span>
      )}
    </div>
  );
}

function getMascotLabel(state: MascotState): string {
  switch (state) {
    case 'neutral': return 'Feeling content';
    case 'energetic': return 'Full of energy';
    case 'tired': return 'Taking it easy';
    case 'comforted': return 'Cozy and comforted';
    case 'celebratory': return 'Celebrating';
    case 'sleepy': return 'Time to rest';
    case 'distracted': return 'Noticing something';
  }
}
