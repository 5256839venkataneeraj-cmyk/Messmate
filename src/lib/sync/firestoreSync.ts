import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { Table } from 'dexie';
import { db, getSetting, setSetting } from '../../db';
import type { SyncQueueItem, SyncableTableName } from '../../db/schema';
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  isFirebaseConfigured,
} from '../firebase';

export const SYNCABLE_TABLES: readonly SyncableTableName[] = [
  'expenses',
  'categories',
  'mealSlots',
  'mealOverrides',
  'skippedMeals',
  'tasks',
  'taskLists',
  'courses',
  'classSlots',
  'classOverrides',
  'holidays',
  'attendance',
  'semesters',
  'assignments',
  'exams',
  'habits',
  'habitLogs',
  'notes',
  'settings',
] as const;

const SOFT_DELETE_TABLES = new Set<SyncableTableName>(['expenses', 'tasks', 'notes']);
const LOCAL_ONLY_SETTING_KEYS = new Set<string>([
  'syncEnabled',
  'syncLastPulledAt',
  'syncLastSyncedAt',
]);

const DEBOUNCE_WRITE_MS = 2500;
const MAX_BATCH_OPS = 450;
const RETRY_BACKOFF_MS = [5000, 15000, 45000, 60000];

export type SyncStateKind = 'off' | 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncStatus {
  state: SyncStateKind;
  syncEnabled: boolean;
  configured: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;
  lastError: string | null;
  uid: string | null;
  isAnonymous: boolean;
  email: string | null;
  displayName: string | null;
}

export interface RestoreSummary {
  restoredCount: number;
  deletedCount: number;
  tablesChecked: number;
}

type StatusListener = (status: SyncStatus) => void;

const listeners = new Set<StatusListener>();
let hooksInstalled = false;
let isApplyingRemoteChanges = false;
let syncActive = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let flushInFlight: Promise<void> | null = null;

let currentStatus: SyncStatus = {
  state: 'off',
  syncEnabled: false,
  configured: isFirebaseConfigured(),
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
  uid: null,
  isAnonymous: true,
  email: null,
  displayName: null,
};

function emitStatus(patch: Partial<SyncStatus>) {
  currentStatus = { ...currentStatus, ...patch };
  listeners.forEach((cb) => {
    try {
      cb(currentStatus);
    } catch {
      // ignore listener errors
    }
  });
}

export function getSyncStatus(): SyncStatus {
  return currentStatus;
}

export function subscribeSyncStatus(listener: StatusListener): () => void {
  listeners.add(listener);
  listener(currentStatus);
  return () => {
    listeners.delete(listener);
  };
}

function getTable(tableName: SyncableTableName): Table<Record<string, unknown>, string> {
  return db.table(tableName) as unknown as Table<Record<string, unknown>, string>;
}

function getDocId(tableName: SyncableTableName, record: Record<string, unknown>, primaryKey?: unknown): string {
  if (typeof primaryKey === 'string' && primaryKey.length > 0) return primaryKey;
  if (tableName === 'settings' && typeof record.key === 'string') return record.key;
  if (typeof record.id === 'string') return record.id;
  return String(primaryKey ?? '');
}

/**
 * Strips attachment blobs and undefined values before sending to Firestore.
 */
export function stripAttachmentAndUndefined(
  record: Record<string, unknown>,
  updatedAt: number,
  deleted: boolean
): DocumentData {
  const clean: DocumentData = {};
  for (const [k, v] of Object.entries(record)) {
    if (k === 'attachment' || v === undefined) continue;
    clean[k] = v;
  }
  clean.updatedAt = updatedAt;
  clean.deleted = deleted;
  return clean;
}

function getLastPulledStorageKey(uid: string): string {
  return `messmate_sync_last_pulled_${uid}`;
}

function getLastPulledAt(uid: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(getLastPulledStorageKey(uid));
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function setLastPulledAt(uid: string, timestamp: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getLastPulledStorageKey(uid), String(timestamp));
  } catch {
    // ignore
  }
}

async function refreshPendingCount(): Promise<number> {
  try {
    const count = await db.syncQueue.count();
    emitStatus({ pendingCount: count });
    return count;
  } catch {
    return 0;
  }
}

function scheduleDebouncedFlush(delayMs = DEBOUNCE_WRITE_MS): void {
  if (!syncActive) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushSyncQueue();
  }, delayMs);
}

function scheduleRetry(): void {
  if (!syncActive) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitStatus({ state: 'offline' });
    return;
  }
  if (retryTimer) clearTimeout(retryTimer);
  const delay = RETRY_BACKOFF_MS[Math.min(retryAttempt, RETRY_BACKOFF_MS.length - 1)];
  retryAttempt++;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushSyncQueue();
  }, delay);
}

function enqueueDelta(
  table: SyncableTableName,
  docId: string,
  deleted: boolean,
  updatedAt: number
): void {
  if (!syncActive || isApplyingRemoteChanges || !docId) return;
  if (table === 'settings' && LOCAL_ONLY_SETTING_KEYS.has(docId)) return;

  const item: SyncQueueItem = {
    queueId: `${table}:${docId}`,
    table,
    docId,
    deleted,
    updatedAt,
    enqueuedAt: Date.now(),
  };

  void db.syncQueue
    .put(item)
    .then(() => refreshPendingCount())
    .then(() => scheduleDebouncedFlush())
    .catch(() => {
      // ignore if DB closing
    });
}

/**
 * Explicitly records deleted document IDs (e.g. when a table uses .clear() during timetable replacement).
 */
export async function enqueueDeletedRecords(
  table: SyncableTableName,
  docIds: string[]
): Promise<void> {
  if (!syncActive || isApplyingRemoteChanges || docIds.length === 0) return;
  const now = Date.now();
  const items: SyncQueueItem[] = docIds
    .filter((id) => id && !(table === 'settings' && LOCAL_ONLY_SETTING_KEYS.has(id)))
    .map((docId) => ({
      queueId: `${table}:${docId}`,
      table,
      docId,
      deleted: true,
      updatedAt: now,
      enqueuedAt: now,
    }));

  if (items.length === 0) return;
  await db.syncQueue.bulkPut(items);
  await refreshPendingCount();
  scheduleDebouncedFlush();
}

/**
 * Installs idempotent Dexie hooks on all syncable tables to capture local deltas.
 */
export function installSyncHooks(): void {
  if (hooksInstalled) return;
  hooksInstalled = true;

  for (const tableName of SYNCABLE_TABLES) {
    const tbl = getTable(tableName);

    tbl.hook('creating', function (primKey, obj) {
      if (!syncActive || isApplyingRemoteChanges) return;
      const now = Date.now();
      const rec = obj as Record<string, unknown>;
      const updatedAt = typeof rec.updatedAt === 'number' ? rec.updatedAt : now;
      if (typeof rec.updatedAt !== 'number') {
        rec.updatedAt = updatedAt;
      }
      const docId = getDocId(tableName, rec, primKey);
      const deleted = Boolean(rec.deletedAt || rec.deleted);
      if (docId) {
        enqueueDelta(tableName, docId, deleted, updatedAt);
      } else {
        this.onsuccess = (createdKey) => {
          const resolvedId = getDocId(tableName, rec, createdKey);
          enqueueDelta(tableName, resolvedId, deleted, updatedAt);
        };
      }
    });

    tbl.hook('updating', function (modifications, primKey, obj) {
      if (!syncActive || isApplyingRemoteChanges) return;
      const mods = modifications as Record<string, unknown>;
      const base = obj as Record<string, unknown>;
      const updatedAt = typeof mods.updatedAt === 'number' ? mods.updatedAt : Date.now();
      const docId = getDocId(tableName, base, primKey);
      const deleted = Boolean(
        ('deletedAt' in mods ? mods.deletedAt : base.deletedAt) ||
          ('deleted' in mods ? mods.deleted : base.deleted)
      );
      enqueueDelta(tableName, docId, deleted, updatedAt);
      if (!('updatedAt' in mods)) {
        return { updatedAt };
      }
      return undefined;
    });

    tbl.hook('deleting', function (primKey, obj) {
      if (!syncActive || isApplyingRemoteChanges) return;
      const rec = (obj || {}) as Record<string, unknown>;
      const docId = getDocId(tableName, rec, primKey);
      enqueueDelta(tableName, docId, true, Date.now());
    });
  }
}

function updateUserInStatus(user: User | null): void {
  emitStatus({
    uid: user?.uid ?? null,
    isAnonymous: user ? user.isAnonymous : true,
    email: user?.email ?? null,
    displayName: user?.displayName ?? null,
  });
}

// ---- Firebase Authentication Helpers (Anonymous + Optional Google Link) ----

export async function ensureSignedInForSync(): Promise<User> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* variables to .env.');
  }
  if (auth.currentUser) {
    updateUserInStatus(auth.currentUser);
    return auth.currentUser;
  }
  const cred = await signInAnonymously(auth);
  updateUserInStatus(cred.user);
  return cred.user;
}

export async function linkOrSignInWithGoogle(): Promise<{
  user: User;
  switchedAccount: boolean;
}> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* variables to .env.');
  }

  const provider = new GoogleAuthProvider();

  if (!auth.currentUser) {
    const res = await signInWithPopup(auth, provider);
    updateUserInStatus(res.user);
    return { user: res.user, switchedAccount: false };
  }

  if (!auth.currentUser.isAnonymous) {
    updateUserInStatus(auth.currentUser);
    return { user: auth.currentUser, switchedAccount: false };
  }

  try {
    const res = await linkWithPopup(auth.currentUser, provider);
    updateUserInStatus(res.user);
    return { user: res.user, switchedAccount: false };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';

    if (code === 'auth/credential-already-in-use') {
      const credential = GoogleAuthProvider.credentialFromError(err as never);
      if (credential) {
        const res = await signInWithCredential(auth, credential);
        updateUserInStatus(res.user);
        return { user: res.user, switchedAccount: true };
      }
    }
    throw err;
  }
}

export async function signOutFromSync(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth && auth.currentUser) {
    await signOut(auth);
  }
  updateUserInStatus(null);
}

// ---- Batched Delta Push & Offline Retry Queue ----

export async function flushSyncQueue(): Promise<void> {
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    if (!syncActive) {
      emitStatus({ state: 'off', syncEnabled: false });
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await refreshPendingCount();
      emitStatus({ state: 'offline' });
      return;
    }

    const firestore = getFirebaseFirestore();
    if (!firestore) {
      emitStatus({
        state: 'error',
        configured: false,
        lastError: 'Firebase is not configured (.env)',
      });
      return;
    }

    let user: User;
    try {
      user = await ensureSignedInForSync();
    } catch (authErr) {
      emitStatus({
        state: 'error',
        lastError: authErr instanceof Error ? authErr.message : 'Firebase Auth failed',
      });
      scheduleRetry();
      return;
    }

    const queued = await db.syncQueue.orderBy('updatedAt').limit(MAX_BATCH_OPS).toArray();
    if (queued.length === 0) {
      retryAttempt = 0;
      emitStatus({ state: 'idle', pendingCount: 0, lastError: null });
      return;
    }

    emitStatus({ state: 'syncing', lastError: null });

    try {
      const batch = writeBatch(firestore);
      const processedIds: string[] = [];

      for (const item of queued) {
        const ref = doc(firestore, 'users', user.uid, item.table, item.docId);
        const tbl = getTable(item.table);
        const localRecord = await tbl.get(item.docId);

        if (!localRecord || item.deleted) {
          const base: Record<string, unknown> = localRecord ? { ...localRecord } : {};
          if (item.table === 'settings') {
            base.key = item.docId;
          } else {
            base.id = item.docId;
          }
          const payload = stripAttachmentAndUndefined(base, item.updatedAt, true);
          batch.set(ref, payload, { merge: true });
        } else {
          const isSoftDeleted = Boolean(localRecord.deletedAt || localRecord.deleted);
          const payload = stripAttachmentAndUndefined(
            localRecord,
            typeof localRecord.updatedAt === 'number' ? localRecord.updatedAt : item.updatedAt,
            isSoftDeleted
          );
          batch.set(ref, payload, { merge: true });
        }
        processedIds.push(item.queueId);
      }

      await batch.commit();
      await db.syncQueue.bulkDelete(processedIds);

      retryAttempt = 0;
      const now = Date.now();
      await setSetting('syncLastSyncedAt', now);
      const remaining = await refreshPendingCount();

      emitStatus({
        state: remaining > 0 ? 'syncing' : 'idle',
        lastSyncedAt: now,
        lastError: null,
      });

      if (remaining > 0) {
        scheduleDebouncedFlush(300);
      }
    } catch (err) {
      const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
      emitStatus({
        state: offlineNow ? 'offline' : 'error',
        lastError: offlineNow
          ? 'Offline — changes queued for retry'
          : err instanceof Error
          ? err.message
          : 'Cloud sync failed',
      });
      scheduleRetry();
    }
  })().finally(() => {
    flushInFlight = null;
  });

  return flushInFlight;
}

// ---- Last-Write-Wins Delta Pull & Full Cloud Restore ----

async function applyRemoteDocsToDexie(
  tableName: SyncableTableName,
  docs: Array<{ id: string; data: DocumentData }>
): Promise<{ restored: number; deleted: number }> {
  if (docs.length === 0) return { restored: 0, deleted: 0 };

  let restored = 0;
  let deleted = 0;
  const tbl = getTable(tableName);

  await db.transaction('rw', tbl, async () => {
    for (const { id, data } of docs) {
      if (tableName === 'settings' && LOCAL_ONLY_SETTING_KEYS.has(id)) {
        continue;
      }

      const remoteUpdatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : 0;
      const remoteDeleted = Boolean(data.deleted || data.deletedAt);
      const localRecord = await tbl.get(id);
      const localUpdatedAt =
        localRecord && typeof localRecord.updatedAt === 'number' ? localRecord.updatedAt : 0;

      // Last-write-wins: only overwrite local if remote is strictly newer (or missing locally)
      if (localRecord && remoteUpdatedAt <= localUpdatedAt) {
        continue;
      }

      if (remoteDeleted) {
        if (SOFT_DELETE_TABLES.has(tableName) && localRecord) {
          await tbl.put({
            ...localRecord,
            deletedAt: typeof data.deletedAt === 'number' ? data.deletedAt : remoteUpdatedAt,
            updatedAt: remoteUpdatedAt,
          });
        } else if (localRecord) {
          await tbl.delete(id);
        }
        deleted++;
        continue;
      }

      const merged: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) {
        if (k === 'deleted' || k === 'attachment') continue;
        merged[k] = v;
      }

      if (tableName === 'settings') {
        merged.key = id;
      } else {
        merged.id = id;
      }
      merged.updatedAt = remoteUpdatedAt || Date.now();

      // Never wipe local offline attachment blobs during cloud sync
      if (localRecord && 'attachment' in localRecord && localRecord.attachment) {
        merged.attachment = localRecord.attachment;
      }

      await tbl.put(merged);
      restored++;
    }
  });

  return { restored, deleted };
}

/**
 * Pulls remote changes from Firestore (delta-only by default, or full collection on Restore from cloud)
 * using last-write-wins (`updatedAt`).
 */
export async function pullFromCloud(options?: {
  forceFullRestore?: boolean;
}): Promise<RestoreSummary> {
  const forceFullRestore = Boolean(options?.forceFullRestore);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitStatus({ state: 'offline', lastError: 'Offline — connect to internet to restore from cloud.' });
    throw new Error('Offline — connect to internet to restore from cloud.');
  }

  const firestore = getFirebaseFirestore();
  if (!firestore) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* variables to .env.');
  }

  const user = await ensureSignedInForSync();
  const lastPulledAt = forceFullRestore ? 0 : getLastPulledAt(user.uid);

  emitStatus({ state: 'syncing', lastError: null });

  let totalRestored = 0;
  let totalDeleted = 0;
  let timetableChanged = false;

  isApplyingRemoteChanges = true;
  try {
    for (const tableName of SYNCABLE_TABLES) {
      const colRef = collection(firestore, 'users', user.uid, tableName);
      const q =
        lastPulledAt > 0
          ? query(colRef, where('updatedAt', '>', lastPulledAt))
          : colRef;
      const snap = await getDocs(q);
      if (snap.empty) continue;

      const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      const { restored, deleted } = await applyRemoteDocsToDexie(tableName, docs);
      totalRestored += restored;
      totalDeleted += deleted;

      if ((restored > 0 || deleted > 0) && (tableName === 'courses' || tableName === 'classSlots')) {
        timetableChanged = true;
      }
    }

    const now = Date.now();
    setLastPulledAt(user.uid, now);
    await setSetting('syncLastSyncedAt', now);
    emitStatus({ state: syncActive ? 'idle' : 'off', lastSyncedAt: now, lastError: null });

    if (timetableChanged && typeof window !== 'undefined') {
      try {
        const [courses, slots] = await Promise.all([db.courses.toArray(), db.classSlots.toArray()]);
        localStorage.setItem(
          'messmate_timetable_v1',
          JSON.stringify({ version: 1, lastUpdated: now, courses, slots })
        );
        window.dispatchEvent(new CustomEvent('messmate_timetable_updated'));
      } catch {
        // ignore storage errors
      }
    }

    return {
      restoredCount: totalRestored,
      deletedCount: totalDeleted,
      tablesChecked: SYNCABLE_TABLES.length,
    };
  } catch (err) {
    const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
    const message = offlineNow
      ? 'Offline — connect to internet to restore from cloud.'
      : err instanceof Error
      ? err.message
      : 'Cloud restore failed.';
    emitStatus({ state: offlineNow ? 'offline' : 'error', lastError: message });
    throw new Error(message);
  } finally {
    isApplyingRemoteChanges = false;
  }
}

/**
 * Queues all existing local records once when a user enables sync so local data backs up to Firestore.
 */
async function enqueueAllLocalDeltas(): Promise<void> {
  const now = Date.now();
  const items: SyncQueueItem[] = [];

  for (const tableName of SYNCABLE_TABLES) {
    const rows = await getTable(tableName).toArray();
    for (const row of rows) {
      const docId = getDocId(tableName, row);
      if (!docId) continue;
      if (tableName === 'settings' && LOCAL_ONLY_SETTING_KEYS.has(docId)) continue;
      const updatedAt = typeof row.updatedAt === 'number' ? row.updatedAt : now;
      const deleted = Boolean(row.deletedAt || row.deleted);
      items.push({
        queueId: `${tableName}:${docId}`,
        table: tableName,
        docId,
        deleted,
        updatedAt,
        enqueuedAt: now,
      });
    }
  }

  if (items.length > 0) {
    await db.syncQueue.bulkPut(items);
    await refreshPendingCount();
  }
}

let initializedLifecycle = false;

/**
 * Initializes the sync engine on app startup without making any network calls if sync is disabled.
 */
export async function initSyncEngine(syncEnabled: boolean): Promise<void> {
  installSyncHooks();
  syncActive = syncEnabled;

  const [lastSyncedAt, pendingCount] = await Promise.all([
    getSetting<number | null>('syncLastSyncedAt', null),
    refreshPendingCount(),
  ]);

  emitStatus({
    syncEnabled,
    configured: isFirebaseConfigured(),
    lastSyncedAt,
    pendingCount,
    state: !syncEnabled
      ? 'off'
      : typeof navigator !== 'undefined' && !navigator.onLine
      ? 'offline'
      : 'idle',
  });

  if (!initializedLifecycle && typeof window !== 'undefined') {
    initializedLifecycle = true;

    window.addEventListener('online', () => {
      if (syncActive) {
        retryAttempt = 0;
        void flushSyncQueue();
      }
    });

    window.addEventListener('offline', () => {
      if (syncActive) {
        emitStatus({ state: 'offline' });
      }
    });
  }

  if (syncEnabled && isFirebaseConfigured()) {
    const auth = getFirebaseAuth();
    if (auth) {
      onAuthStateChanged(auth, (user) => {
        updateUserInStatus(user);
      });
    }
    if (typeof navigator === 'undefined' || navigator.onLine) {
      await pullFromCloud({ forceFullRestore: false }).catch(() => {});
      await flushSyncQueue();
    }
  }
}

/**
 * Toggles sync on or off. Enabling initializes Anonymous Auth and performs an initial delta sync.
 */
export async function setSyncEnabledState(enabled: boolean): Promise<void> {
  syncActive = enabled;
  await setSetting('syncEnabled', enabled);

  if (!enabled) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    emitStatus({ syncEnabled: false, state: 'off', lastError: null });
    return;
  }

  if (!isFirebaseConfigured()) {
    syncActive = false;
    await setSetting('syncEnabled', false);
    emitStatus({
      syncEnabled: false,
      configured: false,
      state: 'error',
      lastError: 'Firebase is not configured. Add VITE_FIREBASE_* variables to .env.',
    });
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* variables to .env.');
  }

  const auth = getFirebaseAuth();
  if (auth) {
    onAuthStateChanged(auth, (user) => updateUserInStatus(user));
  }

  emitStatus({ syncEnabled: true, state: 'syncing', lastError: null });
  await ensureSignedInForSync();
  await pullFromCloud({ forceFullRestore: false }).catch(() => {});
  await enqueueAllLocalDeltas();
  await flushSyncQueue();
}
