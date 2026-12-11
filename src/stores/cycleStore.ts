/* ===========================
   Laali Cycle Store
   Central state for cycle data, predictions, and logging
   =========================== */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  repairTappedImports,
  type DayLog,
  type CyclePeriod,
  type Prediction,
  type PhaseInfo,
  detectCycles,
  withoutSkipped,
  modelLengths,
  generatePrediction,
  getCurrentPhase,
  calculateInsights,
  type CycleInsights,
  today,
  addDays,
} from '@/services/CycleEngine';

export type UserRole = 'primary' | 'partner' | null;

export interface UserSettings {
  name: string;
  mascotName: string;
  role: UserRole;              // 'primary' = cycle tracker, 'partner' = couple partner view
  periodLength: number;        // Default/initial period length
  cycleLength: number;         // Default/initial cycle length
  tempUnit: 'C' | 'F';
  advancedTracking: boolean;   // Show BBT/cervical mucus fields
  reduceMotion: boolean;
  pinEnabled: boolean;
  pin?: string;
  onboardingComplete: boolean;
  isAuthenticated: boolean;    // Session authentication state (persisted locally)
  ownerId?: string;            // Clerk user id this local data belongs to
  need?: { text: string; date: string }; // What would help today, shown to the partner
  skippedCycles?: string[];    // Start dates of cycles whose length is left out of predictions and averages
  shareFeeling?: boolean;      // Also share today's moods and symptoms (default off)
  sharePhase?: boolean;        // Share phase snapshot with a paired partner (default on)
}

interface CycleState {
  // Data
  logs: Record<string, DayLog>;
  importedCycles: CyclePeriod[];   // Manually imported history
  pending: Record<string, true>;   // Dates changed here that the cloud doesn't have yet
  serverModel: { key: string; cycleLength: number } | null; // last /api/predict answer

  // Settings
  settings: UserSettings;

  // Computed (cached)
  cycles: CyclePeriod[];
  prediction: Prediction | null;
  phaseInfo: PhaseInfo;
  insights: CycleInsights;

  // Hydration sentinel — true after persist middleware rehydrates from localStorage
  _hydrated: boolean;

  // Actions
  logDay: (date: string, log: DayLog) => void;
  updateLog: (date: string, updates: Partial<DayLog>) => void;
  deleteLog: (date: string) => void;
  importHistory: (cycles: CyclePeriod[]) => void;
  updateSettings: (updates: Partial<UserSettings>) => void;
  setAuthenticated: (authenticated: boolean) => void;
  recalculate: () => void;
  deleteAllData: () => void;
}

const defaultSettings: UserSettings = {
  name: '',
  mascotName: 'Laali',
  role: null,
  periodLength: 5,
  cycleLength: 28,
  tempUnit: 'C',
  advancedTracking: false,
  reduceMotion: false,
  pinEnabled: false,
  onboardingComplete: false,
  isAuthenticated: false,
};

const defaultPhase: PhaseInfo = {
  phase: 'follicular',
  dayInCycle: 1,
  dayInPhase: 1,
  phaseName: 'Getting Started',
  phaseDescription: 'Log your first period to start tracking!',
  daysUntilNextPeriod: 0,
  daysLate: 0,
  mascotState: 'neutral',
};

const defaultInsights: CycleInsights = {
  averageCycleLength: 28,
  averagePeriodLength: 5,
  shortestCycle: 0,
  longestCycle: 0,
  variability: 0,
  totalCycles: 0,
  streakDays: 0,
  symptomFrequency: {},
  regularityScore: 0,
  regularityLabel: 'Building history',
  currentCycleDeviation: null,
  weeklyDaysLogged: 0,
  ovulationConfidenceReason: 'Log more cycles to improve predictions.',
};

// Returns the cached server prediction for this history, or fetches it and
// recalculates when it arrives. Any failure leaves the on-device estimate.
let asked = '';
function askServerModel(cycles: CyclePeriod[], prior: number, cached: CycleState['serverModel']): number | undefined {
  const lengths = modelLengths(cycles);
  if (lengths.length === 0) return undefined;
  const key = JSON.stringify({ lengths, prior });
  if (cached?.key === key) return cached.cycleLength;
  if (typeof window !== 'undefined' && asked !== key) {
    asked = key;
    fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key, signal: AbortSignal.timeout(8000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(({ cycleLength }) => {
        if (!(cycleLength >= 18 && cycleLength <= 50) || asked !== key) return;
        useCycleStore.setState({ serverModel: { key, cycleLength } });
        useCycleStore.getState().recalculate();
      })
      .catch(() => { asked = ''; }); // retry on the next recalculation
  }
  return undefined;
}

export const useCycleStore = create<CycleState>()(
  persist(
    (set, get) => ({
      // Initial state
      logs: {},
      importedCycles: [],
      pending: {},
      serverModel: null,
      settings: { ...defaultSettings },
      cycles: [],
      prediction: null,
      phaseInfo: { ...defaultPhase },
      insights: { ...defaultInsights },
      _hydrated: false,

      // Log a day
      logDay: (date: string, log: DayLog) => {
        set(state => ({
          logs: { ...state.logs, [date]: { ...log, date } },
          pending: { ...state.pending, [date]: true },
        }));
        get().recalculate();
      },

      // Update existing log
      updateLog: (date: string, updates: Partial<DayLog>) => {
        set(state => {
          const existing = state.logs[date] || { date };
          return {
            logs: { ...state.logs, [date]: { ...existing, ...updates } },
            pending: { ...state.pending, [date]: true },
          };
        });
        get().recalculate();
      },

      // Delete a day's log
      deleteLog: (date: string) => {
        set(state => {
          const newLogs = { ...state.logs };
          delete newLogs[date];
          return { logs: newLogs, pending: { ...state.pending, [date]: true } };
        });
        get().recalculate();
      },

      // Import historical cycles
      importHistory: (cycles: CyclePeriod[]) => {
        set(state => {
          const newLogs = { ...state.logs };
          const pending = { ...state.pending };
          cycles.forEach(cycle => {
            for (let i = 0; i < cycle.periodLength; i++) {
              // Local-date math (toISOString is UTC and can shift the day across DST).
              const dateStr = addDays(cycle.startDate, i);
              if (!newLogs[dateStr]) {
                pending[dateStr] = true;
                newLogs[dateStr] = {
                  date: dateStr,
                  flow: i === 0 || i === cycle.periodLength - 1 ? 'light' : 'medium',
                };
              }
            }
          });

          return {
            importedCycles: [...state.importedCycles, ...cycles],
            logs: newLogs,
            pending,
          };
        });
        get().recalculate();
      },

      // Update settings
      updateSettings: (updates: Partial<UserSettings>) => {
        set(state => ({
          settings: { ...state.settings, ...updates },
        }));
        if ('cycleLength' in updates || 'periodLength' in updates || 'skippedCycles' in updates) get().recalculate();
      },

      // Set authentication state
      setAuthenticated: (authenticated: boolean) => {
        set(state => ({
          settings: { ...state.settings, isAuthenticated: authenticated },
        }));
      },

      // Recalculate derived state
      recalculate: () => {
        const fix = repairTappedImports(get().importedCycles, get().logs);
        if (fix.drop.length || fix.cycles !== get().importedCycles) {
          set((st) => {
            const logs = { ...st.logs };
            const pending = { ...st.pending };
            for (const d of fix.drop) { delete logs[d]; pending[d] = true; }
            return { logs, pending, importedCycles: fix.cycles };
          });
        }
        const state = get();
        const cycles = detectCycles(state.logs);
        const counted = withoutSkipped(cycles, state.settings.skippedCycles);
        const prediction = generatePrediction(
          counted, state.settings.cycleLength, state.logs, state.settings.periodLength,
          askServerModel(counted, state.settings.cycleLength, state.serverModel),
        );
        const phaseInfo = getCurrentPhase(cycles, prediction, today());
        const insights = calculateInsights(counted, state.logs, state.settings);

        set({ cycles, prediction, phaseInfo, insights });
      },

      // Complete fresh start — wipe all stored data & reset settings
      deleteAllData: () => {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.removeItem('laali-cycle-store');
          localStorage.removeItem('laali_paired_partner_name');
          localStorage.removeItem('laali_partner_code');
          localStorage.removeItem('laali_share_symptoms');
          localStorage.removeItem('laali_share_moods');
          localStorage.removeItem('laali_share_predictions');
        }

        set({
          logs: {},
          importedCycles: [],
          pending: {},
          serverModel: null,
          settings: { ...defaultSettings },
          cycles: [],
          prediction: null,
          phaseInfo: { ...defaultPhase },
          insights: { ...defaultInsights },
        });
      },
    }),
    {
      name: 'laali-cycle-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        logs: state.logs,
        importedCycles: state.importedCycles,
        pending: state.pending,
        serverModel: state.serverModel,
        settings: state.settings,
      }),
      onRehydrateStorage: () => {
        return (state) => {
          if (state) {
            state.recalculate();
          }
          useCycleStore.setState({ _hydrated: true });
        };
      },
    }
  )
);
