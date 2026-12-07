/**
 * db/schema.ts – Comprehensive TypeScript interfaces for all Dexie tables
 */

// --- 0. Attachments ---
export interface FileAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string; // Base64 data URL for offline storage
  uploadedAt: number;
}

// --- 1. Money & Expenses ---
export interface Expense {
  id: string;             // uuid
  amountPaise: number;    // integer paise
  categoryId: string;
  note?: string;
  createdAt: number;      // Unix ms
  updatedAt: number;
  deletedAt?: number;     // soft-delete for undo + sync
}

export interface Category {
  id: string;
  name: string;
  icon: string;           // lucide icon name
  color: string;          // hex color
  presetAmountPaise?: number;
  sortOrder: number;
  archived: boolean;
}

// --- 2. Mess Module ---
export interface MealSlotRecord {
  id: string;
  weekday: number;        // 0 = Sunday
  name: string;
  startMin: number;       // minutes since midnight
  endMin: number;
  menuItems: string[];
}

export interface MealOverrideRecord {
  id: string;
  dateISO: string;        // 'YYYY-MM-DD'
  slotName: string;
  startMin?: number;
  endMin?: number;
  menuItems?: string[];
  closed?: boolean;
}

export interface SkippedMealRecord {
  id: string;
  dateISO: string;
  slotName: string;
}

// --- 3. Tasks Module ---
export type TaskPriority = 'none' | 'low' | 'med' | 'high';
export type TaskStatus = 'todo' | 'done';

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  listId?: string;
  priority: TaskPriority;
  dueAt?: number;         // Unix ms timestamp
  hasTime?: boolean;
  remindAt?: number;
  repeat?: 'daily' | 'weekdays' | 'weekly' | 'monthly' | string; // e.g. "every_3_days"
  status: TaskStatus;
  completedAt?: number;
  courseId?: string;
  parentId?: string;      // for subtasks
  tags: string[];
  sortOrder: number;
  attachment?: FileAttachment;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface TaskList {
  id: string;
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
  archived: boolean;
}

// --- 4. Timetable & Attendance ---
export interface Course {
  id: string;
  name: string;
  code?: string;
  color: string;
  faculty?: string;
  room?: string;
  credits?: number;
  requiredAttendancePct: number; // default 75
}

export type ClassType = 'lecture' | 'lab' | 'tutorial';

export interface ClassSlot {
  id: string;
  courseId: string;
  weekday: number;        // 0-6
  startMin: number;       // min since midnight
  endMin: number;
  room?: string;
  type: ClassType;
}

export type ClassOverrideKind = 'cancelled' | 'rescheduled' | 'extra';

export interface ClassOverride {
  id: string;
  dateISO: string;        // YYYY-MM-DD
  slotId?: string;
  courseId?: string;
  kind: ClassOverrideKind;
  startMin?: number;
  endMin?: number;
  room?: string;
  note?: string;
}

export interface Holiday {
  id: string;
  startDateISO: string;   // YYYY-MM-DD
  endDateISO: string;
  label: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'cancelled';

export interface AttendanceRecord {
  id: string;             // dateISO + '_' + slotId
  dateISO: string;
  slotId: string;
  status: AttendanceStatus;
}

export interface Semester {
  id: string;
  name: string;
  startDateISO: string;
  endDateISO: string;
  active: boolean;
}

// --- 5. Assignments & Exams ---
export type AssignmentStatus = 'todo' | 'in_progress' | 'submitted';

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  dueAt: number;          // Unix ms timestamp
  status: AssignmentStatus;
  weightPct?: number;
  submissionNote?: string;
  linkedTaskId?: string;
  attachment?: FileAttachment;
  createdAt: number;
  updatedAt: number;
}

export type ExamType = 'quiz' | 'midsem' | 'endsem' | 'viva' | 'lab';

export interface SyllabusTopic {
  id: string;
  topic: string;
  done: boolean;
}

export interface Exam {
  id: string;
  courseId: string;
  title: string;
  type: ExamType;
  dateTime: number;       // Unix ms timestamp
  durationMin?: number;
  venue?: string;
  seat?: string;
  syllabus: SyllabusTopic[];
  score?: string;
  attachment?: FileAttachment;
  createdAt: number;
  updatedAt: number;
}

// --- 6. Habits Module ---
export type HabitKind = 'check' | 'count' | 'duration';

export interface HabitSchedule {
  type: 'daily' | 'weekdays' | 'specific_days' | 'times_per_week';
  days?: number[];        // [1, 3, 5] for Mon, Wed, Fri
  timesPerWeek?: number;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: HabitKind;
  target?: number;        // e.g. 8 glasses, 30 mins
  unit?: string;          // e.g. "glasses", "min", "pages"
  schedule: HabitSchedule;
  reminderTime?: string;  // "HH:MM"
  archived: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface HabitLog {
  id: string;             // habitId + '_' + dateISO
  habitId: string;
  dateISO: string;        // YYYY-MM-DD
  value: number;          // 1 for checked, or count/duration
  updatedAt: number;
}

// --- 7. Notes Module ---
export type NoteKind = 'note' | 'checklist' | 'idea';

export interface Note {
  id: string;
  title?: string;
  body: string;           // markdown-lite
  kind: NoteKind;
  pinned: boolean;
  color?: string;
  tags: string[];
  courseId?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  inbox: boolean;         // true if in quick capture inbox
  attachment?: FileAttachment;
}

// --- Settings & Module Configuration ---
export interface Setting {
  key: string;
  value: string;          // JSON-serialized
}

export type ModuleId =
  | 'money'
  | 'mess'
  | 'tasks'
  | 'timetable'
  | 'assignments'
  | 'exams'
  | 'habits'
  | 'notes';

export interface ModuleSettings {
  enabledModules: Record<ModuleId, boolean>;
  widgetOrder: string[];
  hiddenWidgets: string[];
  tabBarSlots: string[];  // up to 5 tab IDs
  quickAddDefault: string; // 'expense' | 'last_used'
}

// --- 8. AI Cache & Daily Usage Tracking ---
export type ExtractionType =
  | 'classes'
  | 'deadlines'
  | 'exams'
  | 'tasks'
  | 'habits'
  | 'notes';

export interface AiCacheEntry {
  hash: string;           // SHA-256 hash of (type + input payload)
  type: string;           // ExtractionType or feature tag
  payloadJson: string;    // JSON-serialized validated output
  createdAt: number;      // Unix ms
}

export interface AiUsageRecord {
  dateISO: string;        // 'YYYY-MM-DD'
  count: number;          // AI requests sent today
  updatedAt: number;      // Unix ms
}

// --- 9. Cloud Sync Delta Queue (Firestore) ---
export type SyncableTableName =
  | 'expenses'
  | 'categories'
  | 'mealSlots'
  | 'mealOverrides'
  | 'skippedMeals'
  | 'tasks'
  | 'taskLists'
  | 'courses'
  | 'classSlots'
  | 'classOverrides'
  | 'holidays'
  | 'attendance'
  | 'semesters'
  | 'assignments'
  | 'exams'
  | 'habits'
  | 'habitLogs'
  | 'notes'
  | 'settings';

export interface SyncQueueItem {
  queueId: string;           // `${table}:${docId}`
  table: SyncableTableName;
  docId: string;
  deleted: boolean;
  updatedAt: number;         // Unix ms for LWW
  enqueuedAt: number;        // Unix ms
}
