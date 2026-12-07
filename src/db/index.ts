/**
 * db/index.ts – Versioned Dexie database with full module schemas & repositories
 */
import Dexie, { type Table } from 'dexie';
import type {
  Expense,
  Category,
  MealSlotRecord,
  MealOverrideRecord,
  SkippedMealRecord,
  TaskItem,
  TaskList,
  Course,
  ClassSlot,
  ClassOverride,
  Holiday,
  AttendanceRecord,
  Semester,
  Assignment,
  Exam,
  Habit,
  HabitLog,
  Note,
  Setting,
  ModuleSettings,
  AiCacheEntry,
  AiUsageRecord,
  SyncQueueItem,
} from './schema';

export class MessMateDB extends Dexie {
  expenses!: Table<Expense, string>;
  categories!: Table<Category, string>;
  mealSlots!: Table<MealSlotRecord, string>;
  mealOverrides!: Table<MealOverrideRecord, string>;
  skippedMeals!: Table<SkippedMealRecord, string>;
  settings!: Table<Setting, string>;

  // Productivity modules
  tasks!: Table<TaskItem, string>;
  taskLists!: Table<TaskList, string>;
  courses!: Table<Course, string>;
  classSlots!: Table<ClassSlot, string>;
  classOverrides!: Table<ClassOverride, string>;
  holidays!: Table<Holiday, string>;
  attendance!: Table<AttendanceRecord, string>;
  semesters!: Table<Semester, string>;
  assignments!: Table<Assignment, string>;
  exams!: Table<Exam, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  notes!: Table<Note, string>;

  // AI cache & local daily quota counter
  aiCache!: Table<AiCacheEntry, string>;
  aiUsage!: Table<AiUsageRecord, string>;

  // Offline cloud sync retry queue
  syncQueue!: Table<SyncQueueItem, string>;

  constructor(databaseName = 'MessMateDB') {
    super(databaseName);

    // Schema v1
    this.version(1).stores({
      expenses:      '&id, categoryId, createdAt, deletedAt',
      categories:    '&id, sortOrder, archived',
      mealSlots:     '&id, weekday',
      mealOverrides: '&id, dateISO, slotName',
      skippedMeals:  '&id, dateISO',
      settings:      '&key',
    });

    // Schema v2: Add tasks, courses, classSlots, attendance, assignments, exams, habits, notes
    this.version(2).stores({
      expenses:        '&id, categoryId, createdAt, deletedAt',
      categories:      '&id, sortOrder, archived',
      mealSlots:       '&id, weekday',
      mealOverrides:   '&id, dateISO, slotName',
      skippedMeals:    '&id, dateISO',
      settings:        '&key',
      tasks:           '&id, listId, status, dueAt, priority, createdAt, deletedAt',
      taskLists:       '&id, sortOrder, archived',
      courses:         '&id, code',
      classSlots:      '&id, courseId, weekday',
      classOverrides:  '&id, dateISO, slotId',
      holidays:        '&id, startDateISO, endDateISO',
      attendance:      '&id, dateISO, slotId',
      semesters:       '&id, active',
      assignments:     '&id, courseId, dueAt, status',
      exams:           '&id, courseId, dateTime',
      habits:          '&id, sortOrder, archived',
      habitLogs:       '&id, habitId, dateISO',
      notes:           '&id, pinned, inbox, createdAt, deletedAt',
    }).upgrade(async tx => {
      // Safe migration: v1 data remains untouched.
      // Initialize default module settings if not present
      const settingsTable = tx.table('settings');
      const existingModules = await settingsTable.get('modules');
      if (!existingModules) {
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
          widgetOrder: ['habits', 'now_next', 'tasks', 'radar', 'exam_chip', 'money_snapshot'],
          hiddenWidgets: [],
          tabBarSlots: ['today', 'money', 'add', 'plan', 'settings'],
          quickAddDefault: 'expense',
        };
        await settingsTable.put({
          key: 'modules',
          value: JSON.stringify(defaultModuleSettings),
        });
      }
    });

    // Schema v3: Add AI response cache and daily usage counter tables
    this.version(3).stores({
      expenses:        '&id, categoryId, createdAt, deletedAt',
      categories:      '&id, sortOrder, archived',
      mealSlots:       '&id, weekday',
      mealOverrides:   '&id, dateISO, slotName',
      skippedMeals:    '&id, dateISO',
      settings:        '&key',
      tasks:           '&id, listId, status, dueAt, priority, createdAt, deletedAt',
      taskLists:       '&id, sortOrder, archived',
      courses:         '&id, code',
      classSlots:      '&id, courseId, weekday',
      classOverrides:  '&id, dateISO, slotId',
      holidays:        '&id, startDateISO, endDateISO',
      attendance:      '&id, dateISO, slotId',
      semesters:       '&id, active',
      assignments:     '&id, courseId, dueAt, status',
      exams:           '&id, courseId, dateTime',
      habits:          '&id, sortOrder, archived',
      habitLogs:       '&id, habitId, dateISO',
      notes:           '&id, pinned, inbox, createdAt, deletedAt',
      aiCache:         '&hash, type, createdAt',
      aiUsage:         '&dateISO',
    });

    // Schema v4: Add offline sync delta retry queue table
    this.version(4).stores({
      expenses:        '&id, categoryId, createdAt, deletedAt',
      categories:      '&id, sortOrder, archived',
      mealSlots:       '&id, weekday',
      mealOverrides:   '&id, dateISO, slotName',
      skippedMeals:    '&id, dateISO',
      settings:        '&key',
      tasks:           '&id, listId, status, dueAt, priority, createdAt, deletedAt',
      taskLists:       '&id, sortOrder, archived',
      courses:         '&id, code',
      classSlots:      '&id, courseId, weekday',
      classOverrides:  '&id, dateISO, slotId',
      holidays:        '&id, startDateISO, endDateISO',
      attendance:      '&id, dateISO, slotId',
      semesters:       '&id, active',
      assignments:     '&id, courseId, dueAt, status',
      exams:           '&id, courseId, dateTime',
      habits:          '&id, sortOrder, archived',
      habitLogs:       '&id, habitId, dateISO',
      notes:           '&id, pinned, inbox, createdAt, deletedAt',
      aiCache:         '&hash, type, createdAt',
      aiUsage:         '&dateISO',
      syncQueue:       '&queueId, table, updatedAt',
    });
  }
}

export const db = new MessMateDB();

// ---- Settings Repositories ----
export async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  const row = await db.settings.get(key);
  if (!row) return defaultValue;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return defaultValue;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value: JSON.stringify(value) });
}

// ---- Expenses Repositories ----
export async function getActiveExpenses(since?: number): Promise<Expense[]> {
  const all = await db.expenses.filter(e => !e.deletedAt).toArray();
  if (since !== undefined) {
    return all.filter(e => e.createdAt >= since);
  }
  return all;
}

export async function addExpense(expense: Expense): Promise<void> {
  await db.expenses.put(expense);
}

export async function softDeleteExpense(id: string): Promise<void> {
  await db.expenses.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
}

export async function restoreExpense(id: string): Promise<void> {
  await db.expenses.update(id, { deletedAt: undefined, updatedAt: Date.now() });
}

export async function getCategories(): Promise<Category[]> {
  return db.categories.orderBy('sortOrder').filter(c => !c.archived).toArray();
}

export async function upsertCategory(cat: Category): Promise<void> {
  await db.categories.put(cat);
}

// ---- Mess Repositories ----
export async function getMealSlots(): Promise<MealSlotRecord[]> {
  return db.mealSlots.toArray();
}

export async function upsertMealSlot(slot: MealSlotRecord): Promise<void> {
  await db.mealSlots.put(slot);
}

export async function deleteMealSlot(id: string): Promise<void> {
  await db.mealSlots.delete(id);
}

export async function getMealOverrides(dateISO?: string): Promise<MealOverrideRecord[]> {
  if (dateISO) {
    return db.mealOverrides.where('dateISO').equals(dateISO).toArray();
  }
  return db.mealOverrides.toArray();
}

export async function upsertMealOverride(override: MealOverrideRecord): Promise<void> {
  await db.mealOverrides.put(override);
}

export async function deleteMealOverride(id: string): Promise<void> {
  await db.mealOverrides.delete(id);
}

export async function getSkippedMeals(dateISO?: string): Promise<SkippedMealRecord[]> {
  if (dateISO) {
    return db.skippedMeals.where('dateISO').equals(dateISO).toArray();
  }
  return db.skippedMeals.toArray();
}

export async function skipMeal(meal: SkippedMealRecord): Promise<void> {
  await db.skippedMeals.put(meal);
}

export async function unskipMeal(dateISO: string, slotName: string): Promise<void> {
  const records = await db.skippedMeals.where('dateISO').equals(dateISO).toArray();
  const toDelete = records.filter(r => r.slotName === slotName);
  await Promise.all(toDelete.map(r => db.skippedMeals.delete(r.id)));
}

// ---- Clear All Data ----
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.expenses,
      db.categories,
      db.settings,
      db.mealSlots,
      db.mealOverrides,
      db.skippedMeals,
      db.tasks,
      db.taskLists,
      db.courses,
      db.classSlots,
      db.classOverrides,
      db.holidays,
      db.attendance,
      db.semesters,
      db.assignments,
      db.exams,
      db.habits,
      db.habitLogs,
      db.notes,
      db.aiCache,
      db.aiUsage,
      db.syncQueue,
    ],
    async () => {
      await db.expenses.clear();
      await db.categories.clear();
      await db.settings.clear();
      await db.mealSlots.clear();
      await db.mealOverrides.clear();
      await db.skippedMeals.clear();
      await db.tasks.clear();
      await db.taskLists.clear();
      await db.courses.clear();
      await db.classSlots.clear();
      await db.classOverrides.clear();
      await db.holidays.clear();
      await db.attendance.clear();
      await db.semesters.clear();
      await db.assignments.clear();
      await db.exams.clear();
      await db.habits.clear();
      await db.habitLogs.clear();
      await db.notes.clear();
      await db.aiCache.clear();
      await db.aiUsage.clear();
      await db.syncQueue.clear();
    }
  );
}

// ---- AI Settings, Usage Counter & Cache Helpers ----
export const DEFAULT_AI_DAILY_CAP = 20;

export function getTodayDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

let persistentStorageRequested = false;

/**
 * Ask the browser / WebView for persistent storage once so IndexedDB (Dexie)
 * data isn't silently evicted under storage pressure between days.
 */
export async function initPersistentStorage(): Promise<boolean> {
  if (persistentStorageRequested) return true;
  persistentStorageRequested = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Non-fatal: some environments don't expose navigator.storage.persist
  }
  return false;
}

export async function getAiEnabled(): Promise<boolean> {
  return getSetting<boolean>('aiEnabled', true);
}

export async function setAiEnabled(enabled: boolean): Promise<void> {
  await setSetting('aiEnabled', enabled);
}

export type AiFeatureKey = 'nlExpense' | 'moneyCoach' | 'bunkAdvisor';

export async function getAiFeatureEnabled(feature: AiFeatureKey): Promise<boolean> {
  return getSetting<boolean>(`aiFeature_${feature}`, true);
}

export async function setAiFeatureEnabled(feature: AiFeatureKey, enabled: boolean): Promise<void> {
  await setSetting(`aiFeature_${feature}`, enabled);
}

export async function getAiDailyCap(): Promise<number> {
  const cap = await getSetting<number>('aiDailyCap', DEFAULT_AI_DAILY_CAP);
  return Number.isFinite(cap) && cap >= 1 ? Math.floor(cap) : DEFAULT_AI_DAILY_CAP;
}

export async function setAiDailyCap(cap: number): Promise<void> {
  const normalized = Math.max(1, Math.min(200, Math.floor(cap)));
  await setSetting('aiDailyCap', normalized);
}

export interface AiUsageStatus {
  dateISO: string;
  used: number;
  cap: number;
  remaining: number;
}

export async function getAiUsageToday(): Promise<AiUsageStatus> {
  const dateISO = getTodayDateISO();
  const [record, cap] = await Promise.all([
    db.aiUsage.get(dateISO),
    getAiDailyCap(),
  ]);
  const used = record?.count ?? 0;
  return {
    dateISO,
    used,
    cap,
    remaining: Math.max(0, cap - used),
  };
}

export async function incrementAiUsage(): Promise<AiUsageStatus> {
  const dateISO = getTodayDateISO();
  const cap = await getAiDailyCap();
  let nextCount = 1;
  await db.transaction('rw', db.aiUsage, async () => {
    const existing = await db.aiUsage.get(dateISO);
    nextCount = (existing?.count ?? 0) + 1;
    await db.aiUsage.put({
      dateISO,
      count: nextCount,
      updatedAt: Date.now(),
    });
  });
  return {
    dateISO,
    used: nextCount,
    cap,
    remaining: Math.max(0, cap - nextCount),
  };
}

export async function getCachedAiResult<T>(hash: string): Promise<T | null> {
  const entry = await db.aiCache.get(hash);
  if (!entry) return null;
  try {
    return JSON.parse(entry.payloadJson) as T;
  } catch {
    return null;
  }
}

export async function setCachedAiResult(hash: string, type: string, payload: unknown): Promise<void> {
  await db.aiCache.put({
    hash,
    type,
    payloadJson: JSON.stringify(payload),
    createdAt: Date.now(),
  });
}
