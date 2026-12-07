import { describe, it, expect } from 'vitest';
import {
  stripAttachmentAndUndefined,
  SYNCABLE_TABLES,
  getSyncStatus,
} from '../lib/sync/firestoreSync';

describe('Firestore Sync Helpers', () => {
  it('strips attachment blobs and undefined fields while enforcing updatedAt and deleted', () => {
    const record = {
      id: 'task_1',
      title: 'Lab record',
      notes: undefined,
      attachment: {
        name: 'sheet.pdf',
        type: 'application/pdf',
        size: 1024,
        dataUrl: 'data:application/pdf;base64,AAA',
        uploadedAt: 1700000000000,
      },
      createdAt: 1700000000000,
    };

    const sanitized = stripAttachmentAndUndefined(record, 1700000005000, false);

    expect(sanitized.id).toBe('task_1');
    expect(sanitized.title).toBe('Lab record');
    expect(sanitized.updatedAt).toBe(1700000005000);
    expect(sanitized.deleted).toBe(false);
    expect('attachment' in sanitized).toBe(false);
    expect('notes' in sanitized).toBe(false);
  });

  it('includes all 19 syncable Dexie tables and excludes local-only tables', () => {
    expect(SYNCABLE_TABLES).toHaveLength(19);
    expect(SYNCABLE_TABLES).toContain('expenses');
    expect(SYNCABLE_TABLES).toContain('tasks');
    expect(SYNCABLE_TABLES).toContain('settings');
    expect(SYNCABLE_TABLES).not.toContain('aiCache');
    expect(SYNCABLE_TABLES).not.toContain('aiUsage');
    expect(SYNCABLE_TABLES).not.toContain('syncQueue');
  });

  it('defaults sync status to off so zero-login works offline', () => {
    const status = getSyncStatus();
    expect(status.syncEnabled).toBe(false);
    expect(status.state).toBe('off');
  });
});
