/**
 * timetableStorage.ts – Robust persistence module for class timetable data
 * Supports IndexedDB (via Dexie) with dual localStorage fallback, schema versioning,
 * multi-tab synchronization, and export/import capabilities.
 */
import { db } from '../../../db';
import type { Course, ClassSlot } from '../../../db/schema';
import { downloadFile } from '../../../lib/export';
import { enqueueDeletedRecords } from '../../../lib/sync/firestoreSync';

export const TIMETABLE_SCHEMA_VERSION = 1;
export const TIMETABLE_STORAGE_KEY = 'messmate_timetable_v1';
export const TIMETABLE_SYNC_KEY = 'messmate_timetable_sync';
export const TIMETABLE_CLEARED_KEY = 'messmate_timetable_cleared';
export const TIMETABLE_BROADCAST_CHANNEL = 'messmate_timetable_channel';

export interface TimetableData {
  version: number;
  lastUpdated: number; // Unix timestamp in milliseconds
  courses: Course[];
  slots: ClassSlot[];
}

export interface TimetableBackupJSON {
  version: number;
  type: 'messmate_timetable';
  exportedAt: string;
  lastUpdated: number;
  courses: Course[];
  slots: ClassSlot[];
}

/**
 * Broadcasts an event to notify other open tabs and components
 */
function notifyChange(action: 'saved' | 'cleared') {
  if (typeof window === 'undefined') return;

  // 1. Cross-tab localStorage event trigger
  try {
    localStorage.setItem(TIMETABLE_SYNC_KEY, `${action}_${Date.now()}`);
  } catch {
    // ignore if storage blocked
  }

  // 2. BroadcastChannel for modern browsers
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(TIMETABLE_BROADCAST_CHANNEL);
      channel.postMessage({ action, timestamp: Date.now() });
      channel.close();
    }
  } catch {
    // BroadcastChannel unsupported or blocked
  }

  // 3. Same-tab CustomEvent
  try {
    window.dispatchEvent(
      new CustomEvent(action === 'saved' ? 'messmate_timetable_updated' : 'messmate_timetable_cleared', {
        detail: { timestamp: Date.now() },
      })
    );
  } catch {
    // ignore
  }
}

/**
 * Checks storage health and detects private/incognito mode or quota limitations
 */
export function checkStorageStatus(): {
  isRestricted: boolean;
  isBlocked: boolean;
  warning: string | null;
} {
  if (typeof window === 'undefined') {
    return { isRestricted: false, isBlocked: false, warning: null };
  }

  let isRestricted = false;
  let isBlocked = false;
  let warning: string | null = null;

  try {
    const testKey = '__mm_storage_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
  } catch (err: any) {
    isRestricted = true;
    if (err?.name === 'QuotaExceededError' || err?.code === 22) {
      warning = 'Browser storage is full. Please clear space to ensure your timetable remains saved.';
    } else {
      isBlocked = true;
      warning = 'Private/Incognito mode or restricted storage detected. Timetable may not persist across browser restarts.';
    }
  }

  if (!window.indexedDB) {
    isRestricted = true;
    warning = warning || 'IndexedDB is disabled in this browser. Falling back to temporary local storage.';
  }

  return { isRestricted, isBlocked, warning };
}

/**
 * Synchronously retrieves cached timetable from localStorage if available.
 * Used during component initialization to prevent empty state flash on page load.
 */
export function getInitialCachedTimetable(): TimetableData | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(TIMETABLE_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.slots) && parsed.slots.length > 0) {
      return {
        version: typeof parsed.version === 'number' ? parsed.version : TIMETABLE_SCHEMA_VERSION,
        lastUpdated: typeof parsed.lastUpdated === 'number' ? parsed.lastUpdated : Date.now(),
        courses: Array.isArray(parsed.courses) ? parsed.courses : [],
        slots: parsed.slots,
      };
    }
  } catch (err) {
    console.warn('[TimetableStorage] Failed to read initial localStorage cache:', err);
  }
  return null;
}

/**
 * Saves timetable data to persistent storage immediately.
 * Replaces existing timetable data cleanly without duplicates.
 * Dual-persists into IndexedDB (Dexie) and localStorage for instant recovery.
 */
export async function saveTimetable(
  data: {
    courses: Course[];
    slots: ClassSlot[];
    lastUpdated?: number;
    version?: number;
  }
): Promise<void> {
  const version = typeof data.version === 'number' ? data.version : TIMETABLE_SCHEMA_VERSION;
  const lastUpdated = typeof data.lastUpdated === 'number' ? data.lastUpdated : Date.now();
  const courses = Array.isArray(data.courses) ? data.courses : [];
  const slots = Array.isArray(data.slots) ? data.slots : [];

  const timetableRecord: TimetableData = {
    version,
    lastUpdated,
    courses,
    slots,
  };

  let idbSaved = false;

  // 1. Persist to IndexedDB via Dexie transaction
  let removedSlotIds: string[] = [];
  let removedCourseIds: string[] = [];
  try {
    await db.transaction('rw', [db.courses, db.classSlots, db.settings], async () => {
      const [prevSlots, prevCourses] = await Promise.all([
        db.classSlots.toArray(),
        db.courses.toArray(),
      ]);
      const nextSlotIds = new Set(slots.map((s) => s.id));
      const nextCourseIds = new Set(courses.map((c) => c.id));
      removedSlotIds = prevSlots.map((s) => s.id).filter((id) => !nextSlotIds.has(id));
      removedCourseIds = prevCourses.map((c) => c.id).filter((id) => !nextCourseIds.has(id));

      // Clear old slots to avoid duplication when replacing or updating
      await db.classSlots.clear();
      // Replace courses
      await db.courses.clear();

      if (courses.length > 0) {
        await db.courses.bulkPut(courses);
      }
      if (slots.length > 0) {
        await db.classSlots.bulkPut(slots);
      }

      await db.settings.put({
        key: 'timetable_meta',
        value: JSON.stringify({ version, lastUpdated }),
      });
    });
    idbSaved = true;
    await Promise.all([
      enqueueDeletedRecords('classSlots', removedSlotIds),
      enqueueDeletedRecords('courses', removedCourseIds),
    ]);
  } catch (idbErr) {
    console.warn('[TimetableStorage] IndexedDB save failed, trying localStorage fallback:', idbErr);
  }

  // 2. Dual persist to localStorage for instant startup and offline backup
  let lsSaved = false;
  try {
    localStorage.removeItem(TIMETABLE_CLEARED_KEY);
    localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(timetableRecord));
    lsSaved = true;
  } catch (lsErr) {
    console.warn('[TimetableStorage] localStorage save failed:', lsErr);
  }

  if (!idbSaved && !lsSaved) {
    throw new Error('Unable to write timetable to persistent storage (storage may be full or blocked).');
  }

  // 3. Notify tabs and components
  notifyChange('saved');
}

/**
 * Loads the saved timetable from persistent storage before rendering.
 * Safely falls back to localStorage or returns null if no data or corrupted.
 */
export async function loadTimetable(): Promise<TimetableData | null> {
  try {
    // 1. Try reading from IndexedDB
    let courses: Course[] = [];
    let slots: ClassSlot[] = [];
    let metaSetting: any = null;

    try {
      courses = await db.courses.toArray();
      slots = await db.classSlots.toArray();
      metaSetting = await db.settings.get('timetable_meta');
    } catch (idbErr) {
      console.warn('[TimetableStorage] IndexedDB read error:', idbErr);
    }

    if (slots.length > 0 || courses.length > 0) {
      let version = TIMETABLE_SCHEMA_VERSION;
      let lastUpdated = Date.now();

      if (metaSetting && metaSetting.value) {
        try {
          const parsed = JSON.parse(metaSetting.value);
          if (parsed.version) version = parsed.version;
          if (parsed.lastUpdated) lastUpdated = parsed.lastUpdated;
        } catch {
          // ignore parsing error
        }
      }

      const loaded: TimetableData = {
        version,
        lastUpdated,
        courses,
        slots,
      };

      // Keep localStorage in sync
      try {
        localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(loaded));
      } catch {
        // ignore
      }

      return loaded;
    }

    // 2. Fallback to localStorage
    const cached = getInitialCachedTimetable();
    if (cached && (cached.slots.length > 0 || cached.courses.length > 0)) {
      // Restore back into IndexedDB in background
      saveTimetable(cached).catch(() => {});
      return cached;
    }

    // 3. Auto-load user's saved default timetable if nothing is saved yet and not explicitly deleted
    let wasCleared = false;
    try {
      wasCleared = typeof window !== 'undefined' && localStorage.getItem(TIMETABLE_CLEARED_KEY) === '1';
    } catch {
      wasCleared = false;
    }

    if (!wasCleared && SAMPLE_TIMETABLE_SLOTS.length > 0) {
      const seeded: TimetableData = {
        version: TIMETABLE_SCHEMA_VERSION,
        lastUpdated: Date.now(),
        courses: SAMPLE_TIMETABLE_COURSES,
        slots: SAMPLE_TIMETABLE_SLOTS,
      };
      await saveTimetable(seeded);
      return seeded;
    }

    return null;
  } catch (err) {
    console.error('[TimetableStorage] Error loading timetable:', err);
    // Safe fallback: return null to display empty upload screen
    return null;
  }
}

/**
 * Clears timetable data from all storage layers.
 */
export async function clearTimetable(): Promise<void> {
  try {
    // 1. Clear IndexedDB
    try {
      let deletedSlotIds: string[] = [];
      let deletedCourseIds: string[] = [];
      await db.transaction('rw', [db.courses, db.classSlots, db.settings], async () => {
        const [prevSlots, prevCourses] = await Promise.all([
          db.classSlots.toArray(),
          db.courses.toArray(),
        ]);
        deletedSlotIds = prevSlots.map((s) => s.id);
        deletedCourseIds = prevCourses.map((c) => c.id);
        await db.classSlots.clear();
        await db.courses.clear();
        await db.settings.delete('timetable_meta');
      });
      await Promise.all([
        enqueueDeletedRecords('classSlots', deletedSlotIds),
        enqueueDeletedRecords('courses', deletedCourseIds),
      ]);
    } catch (idbErr) {
      console.warn('[TimetableStorage] IndexedDB clear error:', idbErr);
    }

    // 2. Clear localStorage & mark explicitly cleared
    try {
      localStorage.removeItem(TIMETABLE_STORAGE_KEY);
      localStorage.setItem(TIMETABLE_CLEARED_KEY, '1');
    } catch {
      // ignore
    }

    // 3. Notify tabs and components
    notifyChange('cleared');
  } catch (err) {
    console.error('[TimetableStorage] Error clearing timetable:', err);
    // Ensure localStorage is cleared even if IDB threw
    try {
      localStorage.removeItem(TIMETABLE_STORAGE_KEY);
    } catch {}
    notifyChange('cleared');
  }
}

/**
 * Exports current timetable data as a downloadable JSON backup file
 */
export function exportTimetableBackup(data: TimetableData): void {
  const backup: TimetableBackupJSON = {
    version: data.version || TIMETABLE_SCHEMA_VERSION,
    type: 'messmate_timetable',
    exportedAt: new Date().toISOString(),
    lastUpdated: data.lastUpdated || Date.now(),
    courses: data.courses,
    slots: data.slots,
  };

  const jsonStr = JSON.stringify(backup, null, 2);
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(jsonStr, `messmate-timetable-backup-${dateStr}.json`, 'application/json');
}

/**
 * Validates and parses imported JSON timetable text into valid TimetableData.
 * Throws friendly, descriptive errors if the file is invalid, empty, or malformed.
 */
export function validateAndParseTimetableJSON(rawText: string): TimetableData {
  if (!rawText || !rawText.trim()) {
    throw new Error('The imported file is empty (0 bytes). Please upload a valid JSON backup.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON format. Please check the file formatting or upload a valid backup.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid timetable backup: File does not contain a valid JSON object.');
  }

  let courses: Course[] = [];
  let slots: ClassSlot[] = [];
  let version = TIMETABLE_SCHEMA_VERSION;
  let lastUpdated = Date.now();

  // Case 1: Standard MessMate Timetable Backup
  if (Array.isArray(parsed.slots)) {
    slots = parsed.slots.map((s: any, idx: number) => {
      const weekday = typeof s.weekday === 'number' ? s.weekday : 1;
      const startMin = typeof s.startMin === 'number' ? s.startMin : 540; // 09:00 default
      const endMin = typeof s.endMin === 'number' ? s.endMin : 600;   // 10:00 default
      return {
        id: s.id || `slot_${Date.now()}_${idx}`,
        courseId: s.courseId || `c_imported_${idx}`,
        weekday: weekday >= 0 && weekday <= 6 ? weekday : 1,
        startMin,
        endMin: endMin > startMin ? endMin : startMin + 60,
        room: s.room || undefined,
        type: s.type === 'lab' || s.type === 'tutorial' ? s.type : 'lecture',
      };
    });

    if (Array.isArray(parsed.courses)) {
      courses = parsed.courses.map((c: any, idx: number) => ({
        id: c.id || `c_imported_${idx}`,
        name: c.name || c.code || 'Course',
        code: c.code || undefined,
        color: c.color || '#FFB020',
        faculty: c.faculty || undefined,
        room: c.room || undefined,
        requiredAttendancePct: typeof c.requiredAttendancePct === 'number' ? c.requiredAttendancePct : 75,
      }));
    } else {
      // Derive minimal courses from unique courseIds
      const uniqueCourseIds = Array.from(new Set(slots.map((s) => s.courseId)));
      courses = uniqueCourseIds.map((cid, idx) => ({
        id: cid,
        name: `Course ${idx + 1}`,
        code: `CRS${idx + 1}`,
        color: '#FFB020',
        requiredAttendancePct: 75,
      }));
    }

    if (typeof parsed.version === 'number') version = parsed.version;
    if (typeof parsed.lastUpdated === 'number') lastUpdated = parsed.lastUpdated;
  }
  // Case 2: Simplified classes array (e.g. { classes: [...] } or direct array)
  else if (Array.isArray(parsed.classes) || Array.isArray(parsed)) {
    const rawList: any[] = Array.isArray(parsed.classes) ? parsed.classes : parsed;
    const courseMap = new Map<string, Course>();

    rawList.forEach((item: any, idx: number) => {
      const subjectName = String(item.subject || item.courseName || item.courseCode || item.name || `Class ${idx + 1}`).trim();
      const codeMatch = subjectName.match(/^[A-Za-z]{2,5}\s?\d{2,4}/);
      const code = codeMatch ? codeMatch[0].toUpperCase() : subjectName.substring(0, 8).toUpperCase();
      const courseId = `c_${code.replace(/\s+/g, '_').toLowerCase()}`;

      if (!courseMap.has(courseId)) {
        courseMap.set(courseId, {
          id: courseId,
          code,
          name: subjectName,
          color: '#FFB020',
          faculty: item.faculty || undefined,
          room: item.room || undefined,
          requiredAttendancePct: 75,
        });
      }

      let weekday = 1;
      const dayVal = item.day || item.dayOfWeek || item.weekday;
      if (typeof dayVal === 'number') {
        weekday = dayVal >= 0 && dayVal <= 6 ? dayVal : 1;
      } else if (typeof dayVal === 'string') {
        const s = dayVal.toUpperCase().trim();
        if (s.startsWith('MON')) weekday = 1;
        else if (s.startsWith('TUE')) weekday = 2;
        else if (s.startsWith('WED')) weekday = 3;
        else if (s.startsWith('THU')) weekday = 4;
        else if (s.startsWith('FRI')) weekday = 5;
        else if (s.startsWith('SAT')) weekday = 6;
        else if (s.startsWith('SUN')) weekday = 0;
      }

      const parseTimeStr = (t: string, defMin: number): number => {
        if (!t) return defMin;
        const [h, m] = t.split(':').map((v) => parseInt(v, 10) || 0);
        return h * 60 + m;
      };

      const startMin = typeof item.startMin === 'number' ? item.startMin : parseTimeStr(item.startTime, 540);
      const endMin = typeof item.endMin === 'number' ? item.endMin : parseTimeStr(item.endTime, 600);

      slots.push({
        id: `slot_${Date.now()}_${idx}`,
        courseId,
        weekday,
        startMin,
        endMin: endMin > startMin ? endMin : startMin + 60,
        room: item.room || undefined,
        type: item.type === 'lab' || item.type === 'tutorial' ? item.type : 'lecture',
      });
    });

    courses = Array.from(courseMap.values());
  } else {
    throw new Error('Unsupported timetable format: Could not find "slots" or "classes" list in this file.');
  }

  if (slots.length === 0) {
    throw new Error('No class schedule entries found in this timetable file.');
  }

  return {
    version,
    lastUpdated,
    courses,
    slots,
  };
}

/**
 * Subscribes to timetable change events (storage events, custom events, BroadcastChannel)
 */
export function subscribeToTimetableChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustomEvent = () => callback();

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === TIMETABLE_SYNC_KEY || e.key === TIMETABLE_STORAGE_KEY) {
      callback();
    }
  };

  let broadcastChannel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      broadcastChannel = new BroadcastChannel(TIMETABLE_BROADCAST_CHANNEL);
      broadcastChannel.onmessage = () => callback();
    }
  } catch {
    // ignore
  }

  window.addEventListener('messmate_timetable_updated', handleCustomEvent);
  window.addEventListener('messmate_timetable_cleared', handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);

  return () => {
    window.removeEventListener('messmate_timetable_updated', handleCustomEvent);
    window.removeEventListener('messmate_timetable_cleared', handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
    if (broadcastChannel) {
      broadcastChannel.close();
    }
  };
}

/**
 * Pre-defined FFCS timetable (BAMAT205, BAPHY105, BACSE104, BACSE106, BACSE105, BACSE103)
 */
export const SAMPLE_TIMETABLE_COURSES: Course[] = [
  { id: 'c_bamat205', code: 'BAMAT205', name: 'BAMAT205', room: 'PRP112', color: '#38BDF8', requiredAttendancePct: 75 },
  { id: 'c_baphy105', code: 'BAPHY105', name: 'BAPHY105', room: 'PRPG10', color: '#EC4899', requiredAttendancePct: 75 },
  { id: 'c_bacse104', code: 'BACSE104', name: 'BACSE104', room: 'PRPG06', color: '#8B5CF6', requiredAttendancePct: 75 },
  { id: 'c_bacse106', code: 'BACSE106', name: 'BACSE106', room: 'PRPG03', color: '#EAB308', requiredAttendancePct: 75 },
  { id: 'c_bacse105', code: 'BACSE105', name: 'BACSE105', room: 'PRP116', color: '#2DD4BF', requiredAttendancePct: 75 },
  { id: 'c_bacse103', code: 'BACSE103', name: 'BACSE103', room: 'PRP117', color: '#EF4444', requiredAttendancePct: 75 },
];

export const SAMPLE_TIMETABLE_SLOTS: ClassSlot[] = [
  // Monday
  { id: 'mon_1', courseId: 'c_bamat205', weekday: 1, startMin: 480, endMin: 530, room: 'PRP112', type: 'lecture' },
  { id: 'mon_2', courseId: 'c_baphy105', weekday: 1, startMin: 540, endMin: 590, room: 'PRPG10', type: 'lecture' },
  { id: 'mon_3', courseId: 'c_bacse104', weekday: 1, startMin: 600, endMin: 650, room: 'PRPG06', type: 'lecture' },
  { id: 'mon_4', courseId: 'c_bacse106', weekday: 1, startMin: 660, endMin: 710, room: 'PRPG03', type: 'lecture' },
  { id: 'mon_5', courseId: 'c_bacse104', weekday: 1, startMin: 951, endMin: 1050, room: 'PRP118 (L33+L34)', type: 'lab' },
  // Tuesday
  { id: 'tue_1', courseId: 'c_bacse106', weekday: 2, startMin: 480, endMin: 530, room: 'PRPG03', type: 'lecture' },
  { id: 'tue_2', courseId: 'c_bacse105', weekday: 2, startMin: 600, endMin: 650, room: 'PRP116', type: 'lecture' },
  { id: 'tue_3', courseId: 'c_bacse103', weekday: 2, startMin: 660, endMin: 710, room: 'PRP117', type: 'lecture' },
  { id: 'tue_4', courseId: 'c_bamat205', weekday: 2, startMin: 720, endMin: 770, room: 'PRP112', type: 'lecture' },
  { id: 'tue_5', courseId: 'c_baphy105', weekday: 2, startMin: 840, endMin: 940, room: 'PRPG17 (L37+L38)', type: 'lab' },
  { id: 'tue_6', courseId: 'c_bacse103', weekday: 2, startMin: 951, endMin: 1050, room: 'PRP117 (L39+L40)', type: 'lab' },
  { id: 'tue_7', courseId: 'c_bacse105', weekday: 2, startMin: 1060, endMin: 1160, room: 'PRP136 (L41+L42)', type: 'lab' },
  // Wednesday
  { id: 'wed_1', courseId: 'c_bacse103', weekday: 3, startMin: 480, endMin: 530, room: 'PRP117', type: 'lecture' },
  { id: 'wed_2', courseId: 'c_bamat205', weekday: 3, startMin: 540, endMin: 590, room: 'PRP112', type: 'lecture' },
  { id: 'wed_3', courseId: 'c_baphy105', weekday: 3, startMin: 600, endMin: 650, room: 'PRPG10', type: 'lecture' },
  // Thursday
  { id: 'thu_1', courseId: 'c_bacse104', weekday: 4, startMin: 480, endMin: 530, room: 'PRPG06', type: 'lecture' },
  { id: 'thu_2', courseId: 'c_bacse106', weekday: 4, startMin: 540, endMin: 590, room: 'PRPG03', type: 'lecture' },
  { id: 'thu_3', courseId: 'c_bacse105', weekday: 4, startMin: 660, endMin: 710, room: 'PRP116', type: 'lecture' },
  { id: 'thu_4', courseId: 'c_bacse104', weekday: 4, startMin: 840, endMin: 940, room: 'PRP118 (L49+L50)', type: 'lab' },
  // Friday
  { id: 'fri_1', courseId: 'c_bacse105', weekday: 5, startMin: 480, endMin: 530, room: 'PRP116', type: 'lecture' },
  { id: 'fri_2', courseId: 'c_bacse103', weekday: 5, startMin: 540, endMin: 590, room: 'PRP117', type: 'lecture' },
  { id: 'fri_3', courseId: 'c_bamat205', weekday: 5, startMin: 600, endMin: 650, room: 'PRP112', type: 'lecture' },
  { id: 'fri_4', courseId: 'c_baphy105', weekday: 5, startMin: 660, endMin: 710, room: 'PRPG10', type: 'lecture' },
  { id: 'fri_5', courseId: 'c_bacse106', weekday: 5, startMin: 951, endMin: 1050, room: 'PRP136 (L57+L58)', type: 'lab' },
];
