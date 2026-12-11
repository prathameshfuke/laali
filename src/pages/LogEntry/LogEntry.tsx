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
import { ALL_SYMPTOMS, formatDisplayDate, today, type FlowIntensity } from '@/services/CycleEngine';
import './LogEntry.css';

export function LogEntry() {
  const { logs, logDay, deleteLog, settings } = useCycleStore();
  const { selectedDate, setActiveTab, triggerPetalBurst, showPetalBurst } = useUIStore();

  const dateStr = selectedDate || today();
  const existingLog = logs[dateStr];

  const [flow, setFlow] = useState<FlowIntensity | undefined>(existingLog?.flow);
  const [symptoms, setSymptoms] = useState<string[]>(existingLog?.symptoms || []);
  const [notes, setNotes] = useState(existingLog?.notes || '');
  const [addedTags, setAddedTags] = useState<string[]>([]);
  // Custom tags from earlier entries stay available (they used to vanish).
  const customTags = [...new Set([...Object.values(logs).flatMap((l) => l.symptoms ?? []), ...addedTags])]
    .filter((tag) => !(ALL_SYMPTOMS as string[]).includes(tag));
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
  }, [dateStr, existingLog]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only a date change hides the "Logged!" screen; saving used to hide it at once.
  useEffect(() => setSaved(false), [dateStr]);

  const isFuture = dateStr > today();
  const isEmpty = !flow && symptoms.length === 0 && !notes.trim() && !bbt && !cervicalMucus && !existingLog?.moods?.length;
  // The database stores temperatures below 100, and body temperature has a narrow range anyway.
  const [bbtMin, bbtMax] = settings.tempUnit === 'C' ? [34, 42] : [93, 99.9];
  const bbtInvalid = bbt !== '' && !(Number(bbt) >= bbtMin && Number(bbt) <= bbtMax) && Number(bbt) !== existingLog?.bbt;

  const handleSave = () => {
    if (isEmpty) {
      deleteLog(dateStr);
    } else {
      logDay(dateStr, {
        date: dateStr,
        flow,
        symptoms: symptoms.length > 0 ? symptoms : undefined,
        moods: existingLog?.moods,
        notes: notes.trim() || undefined,
        bbt: bbt ? parseFloat(bbt) : undefined,
        cervicalMucus: cervicalMucus || undefined,
      });
    }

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
            {isToday ? 'Log today' : 'Edit log'}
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
                background: ['#C42E55', '#D98A16', '#F5CFD8', '#FBEBD3'][i % 4],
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
              onAddCustomTag={(tag) => setAddedTags(prev => [...prev, tag])}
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
                  step="0.01"
                  min={bbtMin}
                  max={bbtMax}
                  inputMode="decimal"
                  value={bbt}
                  onChange={(e) => setBbt(e.target.value)}
                  placeholder={settings.tempUnit === 'C' ? '36.5' : '97.7'}
                  className="log-entry__field-input"
                />
              </div>

              <div className="log-entry__field">
                <label className="log-entry__field-label">Cervical mucus</label>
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
                  <option value="egg-white">Egg white</option>
                </select>
              </div>
            </motion.div>
          )}

          {isFuture && <p className="text-muted">This day hasn't happened yet. You can log it once it does.</p>}
          {bbtInvalid && <p className="text-muted">Temperature should be between {bbtMin} and {bbtMax}.</p>}

          {/* Save Button */}
          <div className="log-entry__actions">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleSave}
              disabled={isFuture || bbtInvalid || (isEmpty && !existingLog)}
            >
              {existingLog ? (isEmpty ? 'Remove log' : 'Update log') : 'Save log'}
            </Button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
