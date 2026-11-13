import { create } from 'zustand';
import type { ModuleId, ModuleSettings } from '../db/schema';
import { getSetting, setSetting } from '../db';

const DEFAULT_MODULE_SETTINGS: ModuleSettings = {
  enabledModules: {
    money: true,
    mess: true,
    tasks: true,
    timetable: true,
    assignments: true,
    exams: true,
    habits: true,
    notes: true,
  },
  widgetOrder: ['habits', 'now_next', 'tasks', 'radar', 'exam_chip', 'money_snapshot'],
  hiddenWidgets: [],
  tabBarSlots: ['today', 'money', 'add', 'plan', 'settings'],
  quickAddDefault: 'expense',
};

interface ModuleStoreState {
  settings: ModuleSettings;
  isLoading: boolean;
  loadModuleSettings: () => Promise<void>;
  toggleModule: (id: ModuleId) => Promise<void>;
  isModuleEnabled: (id: ModuleId) => boolean;
  setWidgetOrder: (order: string[]) => Promise<void>;
  toggleWidgetHidden: (id: string) => Promise<void>;
  setTabBarSlots: (slots: string[]) => Promise<void>;
  setQuickAddDefault: (mode: string) => Promise<void>;
  enableAllModules: () => Promise<void>;
  disableAllProductivityModules: () => Promise<void>;
}

export const useModuleStore = create<ModuleStoreState>((set, get) => ({
  settings: DEFAULT_MODULE_SETTINGS,
  isLoading: true,

  loadModuleSettings: async () => {
    try {
      const saved = await getSetting<ModuleSettings>('modules', DEFAULT_MODULE_SETTINGS);
      // Merge with default so new modules are safely recognized
      const merged: ModuleSettings = {
        ...DEFAULT_MODULE_SETTINGS,
        ...saved,
        enabledModules: {
          ...DEFAULT_MODULE_SETTINGS.enabledModules,
          ...(saved.enabledModules || {}),
        },
      };
      set({ settings: merged, isLoading: false });
    } catch {
      set({ settings: DEFAULT_MODULE_SETTINGS, isLoading: false });
    }
  },

  toggleModule: async (id: ModuleId) => {
    const current = get().settings;
    const updated = {
      ...current,
      enabledModules: {
        ...current.enabledModules,
        [id]: !current.enabledModules[id],
      },
    };
    set({ settings: updated });
    await setSetting('modules', updated);
  },

  isModuleEnabled: (id: ModuleId) => {
    return !!get().settings.enabledModules[id];
  },

  setWidgetOrder: async (order: string[]) => {
    const updated = { ...get().settings, widgetOrder: order };
    set({ settings: updated });
    await setSetting('modules', updated);
  },

  toggleWidgetHidden: async (id: string) => {
    const current = get().settings;
    const isHidden = current.hiddenWidgets.includes(id);
    const hidden = isHidden
      ? current.hiddenWidgets.filter(w => w !== id)
      : [...current.hiddenWidgets, id];
    const updated = { ...current, hiddenWidgets: hidden };
    set({ settings: updated });
    await setSetting('modules', updated);
  },

  setTabBarSlots: async (slots: string[]) => {
    const updated = { ...get().settings, tabBarSlots: slots };
    set({ settings: updated });
    await setSetting('modules', updated);
  },

  setQuickAddDefault: async (mode: string) => {
    const updated = { ...get().settings, quickAddDefault: mode };
    set({ settings: updated });
    await setSetting('modules', updated);
  },

  enableAllModules: async () => {
    const updated: ModuleSettings = {
      ...get().settings,
      enabledModules: {
        money: true,
        mess: true,
        tasks: true,
        timetable: true,
        assignments: true,
        exams: true,
        habits: true,
        notes: true,
      },
    };
    set({ settings: updated });
    await setSetting('modules', updated);
  },

  disableAllProductivityModules: async () => {
    const updated: ModuleSettings = {
      ...get().settings,
      enabledModules: {
        money: true,
        mess: false,
        tasks: false,
        timetable: false,
        assignments: false,
        exams: false,
        habits: false,
        notes: false,
      },
    };
    set({ settings: updated });
    await setSetting('modules', updated);
  },
}));
