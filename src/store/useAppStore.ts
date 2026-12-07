import { create } from 'zustand';
import type { Expense, Category } from '../db/schema';
import {
  getActiveExpenses,
  getCategories,
  getSetting,
  setSetting,
  softDeleteExpense,
  restoreExpense,
  addExpense,
  initPersistentStorage,
} from '../db';
import { seedDefaultsIfEmpty } from '../db/seed';
import { computeBurnRate, computeCycleInfo, type BurnRateResult } from '../lib/burnRate';
import { setHapticsEnabled, hapticSuccess, hapticMedium } from '../lib/haptics';
import { initSyncEngine, setSyncEnabledState } from '../lib/sync/firestoreSync';

export interface ToastMessage {
  id: string;
  message: string;
  undoAction?: () => Promise<void> | void;
  duration?: number;
}

interface AppState {
  // Data
  expenses: Expense[];
  categories: Category[];

  // Settings
  budgetPaise: number;
  cycleStartDay: number;
  theme: 'dark' | 'light' | 'system';
  haptics: boolean;
  onboarded: boolean;
  syncEnabled: boolean;
  reducedMotion: boolean;

  // Computed state
  burnRate: BurnRateResult | null;

  // UI state
  isQuickAddOpen: boolean;
  toast: ToastMessage | null;
  isLoading: boolean;

  // Actions
  loadInitialData: () => Promise<void>;
  refreshAll: () => Promise<void>;
  openQuickAdd: () => void;
  closeQuickAdd: () => void;
  showToast: (message: string, undoAction?: () => Promise<void> | void, duration?: number) => void;
  hideToast: () => void;
  logQuickExpense: (categoryId: string, amountPaise: number, note?: string) => Promise<void>;
  deleteExpenseWithUndo: (id: string) => Promise<void>;
  updateSettings: (newSettings: Partial<{
    budgetPaise: number;
    cycleStartDay: number;
    theme: 'dark' | 'light' | 'system';
    haptics: boolean;
    onboarded: boolean;
    syncEnabled: boolean;
    reducedMotion: boolean;
  }>) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  expenses: [],
  categories: [],

  budgetPaise: 400000,
  cycleStartDay: 1,
  theme: 'dark',
  haptics: true,
  onboarded: false,
  syncEnabled: false,
  reducedMotion: false,

  burnRate: null,

  isQuickAddOpen: false,
  toast: null,
  isLoading: true,

  loadInitialData: async () => {
    try {
      void initPersistentStorage();
      await seedDefaultsIfEmpty();

      const [
        budgetPaise,
        cycleStartDay,
        theme,
        haptics,
        onboarded,
        syncEnabled,
        reducedMotion,
        categories,
        expenses,
      ] = await Promise.all([
        getSetting<number>('budgetPaise', 400000),
        getSetting<number>('cycleStartDay', 1),
        getSetting<'dark' | 'light' | 'system'>('theme', 'dark'),
        getSetting<boolean>('haptics', true),
        getSetting<boolean>('onboarded', false),
        getSetting<boolean>('syncEnabled', false),
        getSetting<boolean>('reducedMotion', false),
        getCategories(),
        getActiveExpenses(),
      ]);

      setHapticsEnabled(haptics);

      // Apply theme
      const effectiveTheme = theme === 'system'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : theme;
      document.documentElement.setAttribute('data-theme', effectiveTheme);

      // Recompute metrics
      const now = new Date();
      const cycleInfo = computeCycleInfo(cycleStartDay, now);
      const cycleExpenses = expenses.filter(
        e => e.createdAt >= cycleInfo.cycleStartDate.getTime() && e.createdAt <= cycleInfo.cycleEndDate.getTime()
      );
      const spentPaise = cycleExpenses.reduce((sum, e) => sum + e.amountPaise, 0);

      const burnRate = computeBurnRate({
        budgetPaise,
        spentPaise,
        cycleLengthDays: cycleInfo.cycleLengthDays,
        daysElapsed: cycleInfo.daysElapsed,
        now,
      });

      set({
        budgetPaise,
        cycleStartDay,
        theme,
        haptics,
        onboarded,
        syncEnabled,
        reducedMotion,
        categories,
        expenses,
        burnRate,
        isLoading: false,
      });

      // Initialize sync hooks (zero network calls if syncEnabled is false)
      void initSyncEngine(syncEnabled);
    } catch (err) {
      console.error('Failed to load initial data:', err);
      set({ isLoading: false });
    }
  },

  refreshAll: async () => {
    const { budgetPaise, cycleStartDay } = get();
    const [categories, expenses] = await Promise.all([
      getCategories(),
      getActiveExpenses(),
    ]);

    const now = new Date();
    const cycleInfo = computeCycleInfo(cycleStartDay, now);
    const cycleExpenses = expenses.filter(
      e => e.createdAt >= cycleInfo.cycleStartDate.getTime() && e.createdAt <= cycleInfo.cycleEndDate.getTime()
    );
    const spentPaise = cycleExpenses.reduce((sum, e) => sum + e.amountPaise, 0);

    const burnRate = computeBurnRate({
      budgetPaise,
      spentPaise,
      cycleLengthDays: cycleInfo.cycleLengthDays,
      daysElapsed: cycleInfo.daysElapsed,
      now,
    });

    set({
      categories,
      expenses,
      burnRate,
    });
  },

  openQuickAdd: () => {
    hapticMedium();
    set({ isQuickAddOpen: true });
  },

  closeQuickAdd: () => {
    set({ isQuickAddOpen: false });
  },

  showToast: (message, undoAction, duration = 5000) => {
    const id = Math.random().toString(36).substring(2, 9);
    set({ toast: { id, message, undoAction, duration } });
  },

  hideToast: () => {
    set({ toast: null });
  },

  logQuickExpense: async (categoryId, amountPaise, note) => {
    hapticSuccess();
    const newExpense: Expense = {
      id: crypto.randomUUID ? crypto.randomUUID() : 'exp-' + Date.now(),
      amountPaise,
      categoryId,
      note,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await addExpense(newExpense);
    await get().refreshAll();

    const cat = get().categories.find(c => c.id === categoryId);
    const catName = cat ? cat.name : 'Expense';
    const rupees = amountPaise / 100;

    get().showToast(
      `Logged ₹${rupees} for ${catName}`,
      async () => {
        await softDeleteExpense(newExpense.id);
        await get().refreshAll();
      },
      5000
    );
  },

  deleteExpenseWithUndo: async (id) => {
    hapticMedium();
    await softDeleteExpense(id);
    await get().refreshAll();

    get().showToast(
      'Expense deleted',
      async () => {
        await restoreExpense(id);
        await get().refreshAll();
      },
      5000
    );
  },

  updateSettings: async (newSettings) => {
    for (const [k, v] of Object.entries(newSettings)) {
      await setSetting(k, v);
    }
    if (newSettings.theme) {
      const effectiveTheme = newSettings.theme === 'system'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : newSettings.theme;
      document.documentElement.setAttribute('data-theme', effectiveTheme);
    }
    if (newSettings.haptics !== undefined) {
      setHapticsEnabled(newSettings.haptics);
    }
    if (newSettings.syncEnabled !== undefined) {
      try {
        await setSyncEnabledState(newSettings.syncEnabled);
      } catch (err) {
        set({ syncEnabled: false });
        throw err;
      }
    }
    set(newSettings as any);
    await get().refreshAll();
  },
}));
