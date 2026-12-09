/* ===========================
   Laali UI Store
   Transient UI state: not persisted
   =========================== */

import { create } from 'zustand';

interface UIState {
  // Navigation
  activeTab: 'home' | 'calendar' | 'log' | 'insights' | 'settings' | 'today' | 'phase' | 'partner-home';
  setActiveTab: (tab: UIState['activeTab']) => void;

  // Ask Laali chat
  askOpen: boolean;
  setAskOpen: (open: boolean) => void;

  // Calendar
  selectedDate: string | null;
  calendarMonth: number;  // 0-indexed
  calendarYear: number;
  setSelectedDate: (date: string | null) => void;
  setCalendarMonth: (month: number, year: number) => void;

  // Bottom sheet
  isBottomSheetOpen: boolean;
  bottomSheetContent: string | null;
  openBottomSheet: (content: string) => void;
  closeBottomSheet: () => void;

  // Animations
  showPetalBurst: boolean;
  triggerPetalBurst: () => void;

  // Onboarding
  onboardingStep: number;
  setOnboardingStep: (step: number) => void;
}

const now = new Date();

export const useUIStore = create<UIState>((set) => ({
  // Navigation
  activeTab: 'home',
  setActiveTab: (tab) => set({ activeTab: tab }),

  askOpen: false,
  setAskOpen: (open) => set({ askOpen: open }),

  // Calendar
  selectedDate: null,
  calendarMonth: now.getMonth(),
  calendarYear: now.getFullYear(),
  setSelectedDate: (date) => set({ selectedDate: date }),
  setCalendarMonth: (month, year) => set({ calendarMonth: month, calendarYear: year }),

  // Bottom sheet
  isBottomSheetOpen: false,
  bottomSheetContent: null,
  openBottomSheet: (content) => set({ isBottomSheetOpen: true, bottomSheetContent: content }),
  closeBottomSheet: () => set({ isBottomSheetOpen: false, bottomSheetContent: null }),

  // Animations
  showPetalBurst: false,
  triggerPetalBurst: () => {
    set({ showPetalBurst: true });
    setTimeout(() => set({ showPetalBurst: false }), 1500);
  },

  // Onboarding
  onboardingStep: 0,
  setOnboardingStep: (step) => set({ onboardingStep: step }),
}));
