/* ===========================
   Laali Tag Selector
   Multi-select chip sheet for symptoms and moods
   =========================== */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SYMPTOM_CATEGORIES } from '@/services/CycleEngine';
import './TagSelector.css';

interface TagSelectorProps {
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  customTags?: string[];
  onAddCustomTag?: (tag: string) => void;
}

export function TagSelector({
  selectedTags,
  onChange,
  customTags = [],
  onAddCustomTag,
}: TagSelectorProps) {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customValue, setCustomValue] = useState('');

  const toggleTag = (tag: string) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
    if (selectedTags.includes(tag)) {
      onChange(selectedTags.filter(t => t !== tag));
    } else {
      onChange([...selectedTags, tag]);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customValue.trim();
    if (trimmed && onAddCustomTag) {
      onAddCustomTag(trimmed);
      toggleTag(trimmed);
      setCustomValue('');
      setShowCustomInput(false);
    }
  };

  const categories = [
    { key: 'physical', label: 'Physical', items: SYMPTOM_CATEGORIES.physical },
    { key: 'emotional', label: 'Emotional', items: SYMPTOM_CATEGORIES.emotional },
    { key: 'other', label: 'Other', items: SYMPTOM_CATEGORIES.other },
  ] as const;

  return (
    <div className="tag-selector">
      {categories.map(({ key, label, items }) => (
        <div key={key} className="tag-selector__category">
          <span className="tag-selector__category-label">{label}</span>
          <div className="tag-selector__chips">
            {items.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <motion.button
                  key={tag}
                  className={`tag-selector__chip ${isSelected ? 'tag-selector__chip--selected' : ''}`}
                  onClick={() => toggleTag(tag)}
                  whileTap={{ scale: 0.92 }}
                  animate={isSelected ? { scale: [1, 1.08, 1] } : {}}
                  transition={{ duration: 0.2 }}
                >
                  {tag}
                  {isSelected && (
                    <motion.span
                      className="tag-selector__check"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 400 }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </motion.span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Custom tags */}
      {customTags.length > 0 && (
        <div className="tag-selector__category">
          <span className="tag-selector__category-label">Custom</span>
          <div className="tag-selector__chips">
            {customTags.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <motion.button
                  key={tag}
                  className={`tag-selector__chip ${isSelected ? 'tag-selector__chip--selected' : ''}`}
                  onClick={() => toggleTag(tag)}
                  whileTap={{ scale: 0.92 }}
                >
                  {tag}
                  {isSelected && (
                    <span className="tag-selector__check">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* Add custom tag */}
      <AnimatePresence>
        {showCustomInput ? (
          <motion.div
            className="tag-selector__custom-input"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            <input
              type="text"
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddCustom()}
              placeholder="Type a custom tag..."
              autoFocus
              className="tag-selector__input"
            />
            <button className="tag-selector__add-btn" onClick={handleAddCustom}>Add</button>
            <button className="tag-selector__cancel-btn" onClick={() => setShowCustomInput(false)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </motion.div>
        ) : (
          <motion.button
            className="tag-selector__add-custom"
            onClick={() => setShowCustomInput(true)}
            whileTap={{ scale: 0.95 }}
          >
            + Add custom tag
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
