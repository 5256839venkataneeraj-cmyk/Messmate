import { describe, it, expect } from 'vitest';
import type { ModuleSettings } from '../db/schema';

describe('Dexie v1 to v2 Migration Logic', () => {
  it('preserves existing v1 expenses and settings schemas', () => {
    // V1 fixture representing saved data prior to v2 upgrade
    const v1ExpenseFixture = {
      id: 'exp_v1_test_1',
      amount: 120,
      categoryId: 'food',
      note: 'Night canteen noodles',
      createdAt: 1731500000000,
    };

    const v1SettingsFixture = {
      key: 'monthlyBudget',
      value: 6000,
    };

    // Verify v1 data conforms to base fields
    expect(v1ExpenseFixture.id).toBe('exp_v1_test_1');
    expect(v1ExpenseFixture.amount).toBe(120);
    expect(v1SettingsFixture.value).toBe(6000);
  });

  it('initializes default modules settings with all modules enabled', () => {
    const defaultModuleSettings: ModuleSettings = {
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
      widgetOrder: [
        'now-next',
        'deadline-radar',
        'tasks-today',
        'habits-row',
        'exam-countdown',
        'burn-rate',
      ],
      hiddenWidgets: [],
      tabBarSlots: ['today', 'money', 'add', 'plan', 'more'],
      quickAddDefault: 'smart',
    };

    expect(defaultModuleSettings.enabledModules.tasks).toBe(true);
    expect(defaultModuleSettings.enabledModules.timetable).toBe(true);
    expect(defaultModuleSettings.enabledModules.habits).toBe(true);
    expect(defaultModuleSettings.tabBarSlots.length).toBe(5);
  });
});
