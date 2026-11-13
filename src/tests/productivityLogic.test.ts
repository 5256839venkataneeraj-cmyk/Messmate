import { describe, it, expect } from 'vitest';
import { computeNextEventCountdown, formatDuration, formatMinutesToTime, type TimeSlot } from '../lib/countdown';
import { parseNaturalLanguageTask } from '../features/tasks/lib/taskParser';
import { getNextOccurrence } from '../features/tasks/lib/recurrence';
import { calculateAttendance } from '../features/timetable/lib/attendance';
import { computeHabitStreaks, type HabitStreakResult } from '../features/habits/lib/habitStreak';
import { computeDayScore } from '../lib/dayScore';
import type { Habit, HabitLog } from '../db/schema';

// -------------------------------------------------------------
// 1. Generalized Countdown Tests
// -------------------------------------------------------------
describe('Generalized Countdown Engine', () => {
  const testSlots: TimeSlot[] = [
    { id: '1', weekday: 1, name: 'DBMS Lecture', startMin: 9 * 60, endMin: 10 * 60 },
    { id: '2', weekday: 1, name: 'OS Lab', startMin: 14 * 60, endMin: 16 * 60 },
  ];

  it('detects active in-progress event', () => {
    // Monday at 9:30 AM (in DBMS Lecture)
    const now = new Date('2026-11-16T09:30:00');
    const res = computeNextEventCountdown(testSlots, now);
    expect(res.state).toBe('active');
    expect(res.item?.name).toBe('DBMS Lecture');
    expect(res.secondsRemaining).toBe(30 * 60);
  });

  it('detects upcoming event later today', () => {
    // Monday at 8:00 AM (before DBMS Lecture)
    const now = new Date('2026-11-16T08:00:00');
    const res = computeNextEventCountdown(testSlots, now);
    expect(res.state).toBe('upcoming');
    expect(res.item?.name).toBe('DBMS Lecture');
    expect(res.secondsUntilStart).toBe(60 * 60);
  });

  it('formats duration correctly with hours and minutes', () => {
    expect(formatDuration(3660)).toBe('01h 01m');
    expect(formatDuration(45 * 60 + 20)).toBe('45:20'); // In last hour, shows mm:ss
  });

  it('formats minutes to 12-hour AM/PM', () => {
    expect(formatMinutesToTime(9 * 60 + 30)).toBe('9:30 AM');
    expect(formatMinutesToTime(14 * 60 + 15)).toBe('2:15 PM');
  });
});

// -------------------------------------------------------------
// 2. Chrono Natural-Language Task Parser Tests
// -------------------------------------------------------------
describe('Natural Language Task Parser', () => {
  it('parses title, date, priority, and tags', () => {
    const input = 'submit DBMS record fri 5pm !high #college';
    const ref = new Date('2026-11-16T10:00:00'); // Monday
    const parsed = parseNaturalLanguageTask(input, ref);

    expect(parsed.cleanTitle.toLowerCase()).toContain('submit dbms record');
    expect(parsed.priority).toBe('high');
    expect(parsed.tags).toContain('college');
    expect(parsed.dueAt).toBeDefined();
    expect(parsed.hasTime).toBe(true);

    const dueDate = new Date(parsed.dueAt!);
    expect(dueDate.getDay()).toBe(5); // Friday
    expect(dueDate.getHours()).toBe(17); // 5 PM
  });

  it('handles untimed task with medium priority', () => {
    const input = 'buy blue pens tomorrow !med #stationery';
    const ref = new Date('2026-11-16T10:00:00');
    const parsed = parseNaturalLanguageTask(input, ref);

    expect(parsed.cleanTitle.toLowerCase()).toContain('buy blue pens');
    expect(parsed.priority).toBe('med');
    expect(parsed.tags).toContain('stationery');
    expect(parsed.dueAt).toBeDefined();
  });
});

// -------------------------------------------------------------
// 3. Recurrence Engine Tests
// -------------------------------------------------------------
describe('Recurrence Engine', () => {
  it('daily recurrence increments by 1 day', () => {
    const start = new Date('2026-11-16T10:00:00').getTime();
    const next = getNextOccurrence(start, 'daily', new Date('2026-11-16T10:00:00'));
    const nextD = new Date(next);
    expect(nextD.getDate()).toBe(17);
  });

  it('weekdays recurrence skips weekends', () => {
    // Friday
    const fri = new Date('2026-11-20T10:00:00').getTime();
    const next = getNextOccurrence(fri, 'weekdays', new Date('2026-11-20T10:00:00'));
    const nextD = new Date(next);
    expect(nextD.getDay()).toBe(1); // Monday
    expect(nextD.getDate()).toBe(23);
  });

  it('monthly recurrence handles month-end clamping', () => {
    // Jan 31
    const jan31 = new Date('2026-01-31T10:00:00').getTime();
    const next = getNextOccurrence(jan31, 'monthly', new Date('2026-01-31T10:00:00'));
    const nextD = new Date(next);
    expect(nextD.getMonth()).toBe(1); // February
    expect(nextD.getDate()).toBe(28); // 2026 is non-leap year
  });
});

// -------------------------------------------------------------
// 4. Attendance & Bunk Calculator Tests
// -------------------------------------------------------------
describe('Attendance & Bunk Calculator', () => {
  it('calculates canSkip when safely above 75%', () => {
    // 30 present out of 32 total (30 present, 2 absent)
    // 30 / 0.75 = 40. 40 - 32 = 8 classes can be skipped.
    const res = calculateAttendance(30, 2, 75);
    expect(res.percentage).toBe(94);
    expect(res.canSkip).toBe(8);
    expect(res.isDanger).toBe(false);
  });

  it('calculates mustAttend when below 75%', () => {
    // 12 present out of 20 total = 60%
    // To reach 75%: (0.75 * 20 - 12) / (1 - 0.75) = (15 - 12) / 0.25 = 12 classes
    const res = calculateAttendance(12, 8, 75);
    expect(res.percentage).toBe(60);
    expect(res.mustAttend).toBe(12);
    expect(res.isDanger).toBe(true);
  });

  it('handles edge case of 0 classes held', () => {
    const res = calculateAttendance(0, 0, 75);
    expect(res.percentage).toBe(100);
    expect(res.canSkip).toBe(0);
    expect(res.isDanger).toBe(false);
  });
});

// -------------------------------------------------------------
// 5. Habit Streak Engine Tests
// -------------------------------------------------------------
describe('Habit Streak Engine', () => {
  const sampleHabit: Habit = {
    id: 'h1',
    name: 'Drink Water',
    icon: 'Droplets',
    color: '#3DDC97',
    kind: 'check',
    schedule: { type: 'daily' },
    archived: false,
    sortOrder: 0,
    createdAt: Date.now(),
  };

  it('computes current streak correctly when completed today', () => {
    const today = new Date('2026-11-16T12:00:00');
    const logs: HabitLog[] = [
      { id: 'l1', habitId: 'h1', dateISO: '2026-11-16', value: 1, updatedAt: 0 },
      { id: 'l2', habitId: 'h1', dateISO: '2026-11-15', value: 1, updatedAt: 0 },
      { id: 'l3', habitId: 'h1', dateISO: '2026-11-14', value: 1, updatedAt: 0 },
    ];
    const res = computeHabitStreaks(sampleHabit, logs, today);
    expect(res.currentStreak).toBe(3);
    expect(res.isCompletedToday).toBe(true);
  });

  it('keeps streak pending when not yet completed today', () => {
    const today = new Date('2026-11-16T12:00:00');
    const logs: HabitLog[] = [
      { id: 'l2', habitId: 'h1', dateISO: '2026-11-15', value: 1, updatedAt: 0 },
      { id: 'l3', habitId: 'h1', dateISO: '2026-11-14', value: 1, updatedAt: 0 },
    ];
    const res = computeHabitStreaks(sampleHabit, logs, today);
    // Does NOT break: yesterday's streak of 2 is preserved
    expect(res.currentStreak).toBe(2);
    expect(res.isCompletedToday).toBe(false);
  });

  it('non-scheduled days do not break a streak', () => {
    const weekdayHabit: Habit = {
      ...sampleHabit,
      id: 'h2',
      schedule: { type: 'weekdays' },
    };
    // Monday Nov 16
    const today = new Date('2026-11-16T12:00:00');
    // Completed on Mon Nov 16 and Fri Nov 13. Sat/Sun not scheduled.
    const logs: HabitLog[] = [
      { id: 'l1', habitId: 'h2', dateISO: '2026-11-16', value: 1, updatedAt: 0 },
      { id: 'l2', habitId: 'h2', dateISO: '2026-11-13', value: 1, updatedAt: 0 },
    ];
    const res = computeHabitStreaks(weekdayHabit, logs, today);
    expect(res.currentStreak).toBe(2);
  });
});

// -------------------------------------------------------------
// 6. Day Score Calculation Tests
// -------------------------------------------------------------
describe('Day Score Calculation', () => {
  it('gives 100 for all tasks, habits, and spending under limit', () => {
    const res = computeDayScore({
      tasksTotalDue: 4,
      tasksCompleted: 4,
      habitsScheduled: 3,
      habitsCompleted: 3,
      todaySpendPaise: 8000,
      safeDailyPaise: 15000,
    });
    expect(res.score).toBe(100);
    expect(res.tasksScore).toBe(100);
    expect(res.moneyScore).toBe(100);
  });

  it('penalizes overspending gracefully', () => {
    const res = computeDayScore({
      tasksTotalDue: 2,
      tasksCompleted: 2,
      habitsScheduled: 2,
      habitsCompleted: 2,
      todaySpendPaise: 30000, // double the safe daily limit
      safeDailyPaise: 15000,
    });
    expect(res.moneyScore).toBe(0);
    expect(res.score).toBe(70); // 100*0.35 + 100*0.35 + 0*0.3 = 70
  });
});
