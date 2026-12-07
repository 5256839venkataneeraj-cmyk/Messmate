import { describe, it, expect, beforeEach, vi } from 'vitest';

// Node environment localStorage & window polyfill
const store: Record<string, string> = {};
const storageMock = {
  getItem: vi.fn((key: string) => store[key] ?? null),
  setItem: vi.fn((key: string, val: string) => {
    store[key] = String(val);
  }),
  removeItem: vi.fn((key: string) => {
    delete store[key];
  }),
  clear: vi.fn(() => {
    Object.keys(store).forEach((k) => delete store[k]);
  }),
};

Object.defineProperty(globalThis, 'localStorage', {
  value: storageMock,
  writable: true,
  configurable: true,
});

if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = {
    localStorage: storageMock,
    dispatchEvent: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    indexedDB: {},
  };
} else {
  (globalThis as any).window.localStorage = storageMock;
  (globalThis as any).window.indexedDB = {};
}

import {
  validateAndParseTimetableJSON,
  getInitialCachedTimetable,
  checkStorageStatus,
  TIMETABLE_SCHEMA_VERSION,
  TIMETABLE_STORAGE_KEY,
} from '../features/timetable/lib/timetableStorage';

describe('Timetable Storage & Persistence Module', () => {
  beforeEach(() => {
    storageMock.clear();
    vi.clearAllMocks();
  });

  describe('validateAndParseTimetableJSON', () => {
    it('throws friendly error for empty or blank files', () => {
      expect(() => validateAndParseTimetableJSON('')).toThrow(
        'The imported file is empty (0 bytes). Please upload a valid JSON backup.'
      );
      expect(() => validateAndParseTimetableJSON('   \n  ')).toThrow(
        'The imported file is empty (0 bytes). Please upload a valid JSON backup.'
      );
    });

    it('throws friendly error for malformed JSON', () => {
      expect(() => validateAndParseTimetableJSON('{ "slots": [ broken json')).toThrow(
        'Invalid JSON format. Please check the file formatting or upload a valid backup.'
      );
    });

    it('parses valid full timetable backup format', () => {
      const backupJson = JSON.stringify({
        version: 1,
        type: 'messmate_timetable',
        lastUpdated: 1731500000000,
        courses: [
          {
            id: 'c_os',
            code: 'CS302',
            name: 'Operating Systems',
            room: 'LH-101',
            requiredAttendancePct: 75,
            color: '#FFB020',
          },
        ],
        slots: [
          {
            id: 's_1',
            courseId: 'c_os',
            weekday: 1,
            startMin: 540,
            endMin: 600,
            room: 'LH-101',
            type: 'lecture',
          },
        ],
      });

      const parsed = validateAndParseTimetableJSON(backupJson);
      expect(parsed.version).toBe(1);
      expect(parsed.courses).toHaveLength(1);
      expect(parsed.courses[0].name).toBe('Operating Systems');
      expect(parsed.slots).toHaveLength(1);
      expect(parsed.slots[0].startMin).toBe(540);
      expect(parsed.slots[0].endMin).toBe(600);
    });

    it('parses simplified classes list format and extracts courses and slots', () => {
      const simpleJson = JSON.stringify({
        classes: [
          {
            subject: 'Computer Networks',
            day: 'MON',
            startTime: '09:00',
            endTime: '10:00',
            room: 'LH-103',
            faculty: 'Prof. Rao',
          },
          {
            subject: 'Computer Networks',
            day: 'WED',
            startTime: '11:00',
            endTime: '12:00',
            room: 'LH-103',
            faculty: 'Prof. Rao',
          },
        ],
      });

      const parsed = validateAndParseTimetableJSON(simpleJson);
      expect(parsed.version).toBe(TIMETABLE_SCHEMA_VERSION);
      expect(parsed.courses).toHaveLength(1);
      expect(parsed.courses[0].name).toBe('Computer Networks');
      expect(parsed.slots).toHaveLength(2);
      expect(parsed.slots[0].weekday).toBe(1);
      expect(parsed.slots[1].weekday).toBe(3);
    });

    it('rejects JSON without slots or classes', () => {
      const invalidJson = JSON.stringify({ note: 'hello world' });
      expect(() => validateAndParseTimetableJSON(invalidJson)).toThrow(
        'Unsupported timetable format: Could not find "slots" or "classes" list in this file.'
      );
    });
  });

  describe('Initial synchronous cache loading', () => {
    it('returns null if localStorage has no saved timetable', () => {
      expect(getInitialCachedTimetable()).toBeNull();
    });

    it('returns parsed timetable if localStorage contains valid saved data', () => {
      const fixture = {
        version: 1,
        lastUpdated: 1731600000000,
        courses: [{ id: 'c_test', name: 'Test Course', color: '#3DDC97', requiredAttendancePct: 75 }],
        slots: [{ id: 's_test', courseId: 'c_test', weekday: 1, startMin: 540, endMin: 600, type: 'lecture' }],
      };
      storageMock.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(fixture));

      const loaded = getInitialCachedTimetable();
      expect(loaded).not.toBeNull();
      expect(loaded?.courses[0].name).toBe('Test Course');
      expect(loaded?.slots[0].weekday).toBe(1);
    });

    it('returns null safely if localStorage content is corrupted', () => {
      storageMock.setItem(TIMETABLE_STORAGE_KEY, 'corrupted{json');
      expect(getInitialCachedTimetable()).toBeNull();
    });
  });

  describe('checkStorageStatus', () => {
    it('reports healthy storage in standard environment', () => {
      const status = checkStorageStatus();
      expect(status.isBlocked).toBe(false);
      expect(status.isRestricted).toBe(false);
      expect(status.warning).toBeNull();
    });

    it('detects quota exceeded error gracefully', () => {
      storageMock.setItem.mockImplementationOnce(() => {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      });

      const status = checkStorageStatus();
      expect(status.isRestricted).toBe(true);
      expect(status.warning).toContain('Browser storage is full');
    });

    it('detects private/incognito security error gracefully', () => {
      storageMock.setItem.mockImplementationOnce(() => {
        const err = new Error('Access denied');
        err.name = 'SecurityError';
        throw err;
      });

      const status = checkStorageStatus();
      expect(status.isBlocked).toBe(true);
      expect(status.warning).toContain('Private/Incognito');
    });
  });
});
