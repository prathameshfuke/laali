/* ===========================
   Laali Log Entry Page
   Daily logging: flow, symptoms, moods, notes
   =========================== */

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FlowPicker } from '@/components/FlowPicker/FlowPicker';
import { TagSelector } from '@/components/TagSelector/TagSelector';
import { Button } from '@/components/ui/Button';
import { MascotDisplay } from '@/components/MascotDisplay/MascotDisplay';
import { useCycleStore } from '@/stores/cycleStore';
import { useUIStore } from '@/stores/uiStore';
import { formatDisplayDate, today, type FlowIntensity } from '@/services/CycleEngine';
import './LogEntry.css';

export function LogEntry() {
  const { logs, logDay, settings } = useCycleStore();
  const { selectedDate, setActiveTab, triggerPetalBurst, showPetalBurst } = useUIStore();

  const dateStr = selectedDate || today();
  const existingLog = logs[dateStr];

  const [flow, setFlow] = useState<FlowIntensity | undefined>(existingLog?.flow);
  const [symptoms, setSymptoms] = useState<string[]>(existingLog?.symptoms || []);
  const [notes, setNotes] = useState(existingLog?.notes || '');
  const [customTags, setCustomTags] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(settings.advancedTracking);
  const [bbt, setBbt] = useState<string>(existingLog?.bbt?.toString() || '');
  const [cervicalMucus, setCervicalMucus] = useState(existingLog?.cervicalMucus || '');

  // Reset when date changes
  useEffect(() => {
    const log = logs[dateStr];
    setFlow(log?.flow);
    setSymptoms(log?.symptoms || []);
    setNotes(log?.notes || '');
    setBbt(log?.bbt?.toString() || '');
    setCervicalMucus(log?.cervicalMucus || '');
    setSaved(false);
  }, [dateStr, logs]);

  const handleSave = () => {
    logDay(dateStr, {
      date: dateStr,
      flow,
      symptoms: symptoms.length > 0 ? symptoms : undefined,
      moods: undefined, // Moods are part of symptoms in this implementation
      notes: notes.trim() || undefined,
      bbt: bbt ? parseFloat(bbt) : undefined,
      cervicalMucus: cervicalMucus || undefined,
    });

    setSaved(true);
    triggerPetalBurst();

    // Haptic
    if (navigator.vibrate) {
      navigator.vibrate([15, 50, 15]);
    }

    // Navigate back after a moment
    setTimeout(() => {
      setActiveTab('home');
    }, 1200);
  };

  const isToday = dateStr === today();
  return (
    <div className="log-entry">
      {/* Header */}
      <div className="log-entry__header">
        <button className="log-entry__back" onClick={() => setActiveTab('home')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="log-entry__date-info">
          <h1 className="log-entry__title">
            {isToday ? 'Log Today' : 'Edit Log'}
          </h1>
          <p className="log-entry__date text-muted">{formatDisplayDate(dateStr)}</p>
        </div>
      </div>

      {/* Petal burst overlay */}
      {showPetalBurst && (
        <div className="log-entry__burst">
          {Array.from({ length: 12 }).map((_, i) => (
            <motion.div
              key={i}
              className="log-entry__petal"
              initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              animate={{
                opacity: 0,
                x: (Math.random() - 0.5) * 200,
                y: -(Math.random() * 150 + 50),
                scale: 0.3,
                rotate: Math.random() * 360,
              }}
              transition={{ duration: 1 + Math.random() * 0.5, ease: 'easeOut' }}
              style={{
                background: ['#E8879E', '#F3C89A', '#F4C2CE', '#FAE4C8'][i % 4],
                left: `${40 + Math.random() * 20}%`,
                top: '40%',
              }}
            />
          ))}
        </div>
      )}

      {/* Saved confirmation */}
      {saved && (
        <motion.div
          className="log-entry__saved"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring' }}
        >
          <MascotDisplay state="celebratory" size="md" />
          <h2>Logged!</h2>
          <p className="text-muted">Your entry has been saved.</p>
        </motion.div>
      )}

      {/* Form */}
      {!saved && (
        <motion.div
          className="log-entry__form"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Flow */}
          <FlowPicker value={flow} onChange={setFlow} />

          {/* Symptoms & Moods */}
          <div className="log-entry__section">
            <h2 className="log-entry__section-title">How are you feeling?</h2>
            <TagSelector
              selectedTags={symptoms}
              onChange={setSymptoms}
              customTags={customTags}
              onAddCustomTag={(tag) => setCustomTags(prev => [...prev, tag])}
            />
          </div>

          {/* Notes */}
          <div className="log-entry__section">
            <h2 className="log-entry__section-title">Notes</h2>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything you want to remember about today..."
              className="log-entry__notes"
              rows={3}
            />
          </div>

          {/* Advanced Tracking Toggle */}
          <button
            className="log-entry__advanced-toggle"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transform: showAdvanced ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
            <span>Advanced tracking</span>
          </button>

          {showAdvanced && (
            <motion.div
              className="log-entry__advanced"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <div className="log-entry__field">
                <label className="log-entry__field-label">
                  Basal Body Temp ({settings.tempUnit === 'C' ? '°C' : '°F'})
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={bbt}
                  onChange={(e) => setBbt(e.target.value)}
                  placeholder={settings.tempUnit === 'C' ? '36.5' : '97.7'}
                  className="log-entry__field-input"
                />
              </div>

              <div className="log-entry__field">
                <label className="log-entry__field-label">Cervical Mucus</label>
                <select
                  value={cervicalMucus}
                  onChange={(e) => setCervicalMucus(e.target.value)}
                  className="log-entry__field-input"
                >
                  <option value="">Not tracked</option>
                  <option value="dry">Dry</option>
                  <option value="sticky">Sticky</option>
                  <option value="creamy">Creamy</option>
                  <option value="watery">Watery</option>
                  <option value="egg-white">Egg White</option>
                </select>
              </div>
            </motion.div>
          )}

          {/* Save Button */}
          <div className="log-entry__actions">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleSave}
              disabled={!flow && symptoms.length === 0 && !notes.trim()}
            >
              {existingLog ? 'Update Entry' : 'Save Entry'}
            </Button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
