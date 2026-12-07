import { describe, it, expect } from 'vitest';
import { getTodayDateISO } from '../db';
import { formatDateISO } from '../lib/countdown';
import { aggregateCourseAttendance } from '../features/timetable/lib/attendance';

describe('Local Date Formatting (Prevents UTC Midnight Day Shift)', () => {
  it('formats local early-morning Date objects using local calendar day rather than UTC', () => {
    const earlyMorning = new Date(2026, 11, 7, 0, 30, 0); // Dec 7, 2026 00:30 local
    expect(getTodayDateISO(earlyMorning)).toBe('2026-12-07');
    expect(formatDateISO(earlyMorning)).toBe('2026-12-07');
  });

  it('formats late-night local Date objects using local calendar day', () => {
    const lateNight = new Date(2026, 11, 7, 23, 55, 0); // Dec 7, 2026 23:55 local
    expect(getTodayDateISO(lateNight)).toBe('2026-12-07');
    expect(formatDateISO(lateNight)).toBe('2026-12-07');
  });
});

describe('Course Attendance Aggregation Across Entry Points', () => {
  const slots = [
    { id: 'mon_1', courseId: 'c_os' },
    { id: 'wed_2', courseId: 'c_os' },
    { id: 'tue_1', courseId: 'c_dbms' },
  ];

  it('aggregates both slot-level marks (NowNextCard) and course-level marks (Bunk Radar), excluding cancelled', () => {
    const records = [
      { slotId: 'mon_1', status: 'present' as const },
      { slotId: 'wed_2', status: 'absent' as const },
      { slotId: 'course_c_os', status: 'present' as const },
      { slotId: 'course_c_os', status: 'cancelled' as const },
      { slotId: 'tue_1', status: 'absent' as const },
    ];

    const osAgg = aggregateCourseAttendance('c_os', slots, records);
    expect(osAgg).toEqual({ present: 2, absent: 1, totalHeld: 3 });

    const dbmsAgg = aggregateCourseAttendance('c_dbms', slots, records);
    expect(dbmsAgg).toEqual({ present: 0, absent: 1, totalHeld: 1 });
  });

  it('returns zeroes when no attendance records exist for a course', () => {
    const agg = aggregateCourseAttendance('c_empty', slots, []);
    expect(agg).toEqual({ present: 0, absent: 0, totalHeld: 0 });
  });
});
