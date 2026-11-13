/**
 * habitStreak.ts – Pure habit streak and consistency calculation engine
 */
import type { Habit, HabitLog } from '../../../db/schema';
import { formatDateISO } from '../../../lib/countdown';

export interface HabitStreakResult {
  currentStreak: number;
  bestStreak: number;
  isCompletedToday: boolean;
  rate7Days: number;     // 0-100 percentage
  rate30Days: number;    // 0-100 percentage
  rate90Days: number;    // 0-100 percentage
}

/** Check if a habit was scheduled on a given date */
export function isHabitScheduledOn(habit: Habit, date: Date): boolean {
  const schedule = habit.schedule;
  if (!schedule || schedule.type === 'daily') return true;
  if (schedule.type === 'weekdays') {
    const day = date.getDay();
    return day >= 1 && day <= 5;
  }
  if (schedule.type === 'specific_days' && Array.isArray(schedule.days)) {
    return schedule.days.includes(date.getDay());
  }
  // times_per_week is evaluated on a weekly basis
  return true;
}

/** Check if habit achieved its target on a given date */
export function isHabitSuccess(habit: Habit, logValue: number | undefined): boolean {
  if (logValue === undefined || logValue === null) return false;
  if (habit.kind === 'check') return logValue > 0;
  const target = habit.target || 1;
  return logValue >= target;
}

/**
 * Compute current streak, best streak, and completion rates.
 */
export function computeHabitStreaks(
  habit: Habit,
  logs: HabitLog[],
  referenceDate: Date = new Date()
): HabitStreakResult {
  const logMap = new Map<string, number>();
  logs.forEach(l => {
    if (l.habitId === habit.id) {
      logMap.set(l.dateISO, l.value);
    }
  });

  const todayISO = formatDateISO(referenceDate);
  const isCompletedToday = isHabitSuccess(habit, logMap.get(todayISO));

  // Determine starting point for counting current streak:
  // If completed today, start checking from today (0).
  // If not completed today, today is still "pending", so start from yesterday (1).
  let currentStreak = 0;
  let checkOffset = isCompletedToday ? 0 : 1;

  while (checkOffset < 365) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - checkOffset);
    d.setHours(0, 0, 0, 0);

    const isScheduled = isHabitScheduledOn(habit, d);
    if (!isScheduled) {
      // Days not on schedule NEVER break a streak!
      checkOffset++;
      continue;
    }

    const iso = formatDateISO(d);
    const success = isHabitSuccess(habit, logMap.get(iso));

    if (success) {
      currentStreak++;
      checkOffset++;
    } else {
      // Streak ends
      break;
    }
  }

  // Calculate best streak historically across the past 365 days
  let bestStreak = currentStreak;
  let runningStreak = 0;

  for (let offset = 365; offset >= 0; offset--) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - offset);
    d.setHours(0, 0, 0, 0);

    if (!isHabitScheduledOn(habit, d)) continue;

    const iso = formatDateISO(d);
    const success = isHabitSuccess(habit, logMap.get(iso));

    if (success) {
      runningStreak++;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else {
      runningStreak = 0;
    }
  }

  // Calculate completion rates for 7, 30, and 90 days
  const computeRate = (windowDays: number) => {
    let scheduledDays = 0;
    let completedDays = 0;

    for (let offset = windowDays - 1; offset >= 0; offset--) {
      const d = new Date(referenceDate);
      d.setDate(d.getDate() - offset);
      d.setHours(0, 0, 0, 0);

      if (isHabitScheduledOn(habit, d)) {
        scheduledDays++;
        const iso = formatDateISO(d);
        if (isHabitSuccess(habit, logMap.get(iso))) {
          completedDays++;
        }
      }
    }

    return scheduledDays > 0 ? Math.round((completedDays / scheduledDays) * 100) : 0;
  };

  return {
    currentStreak,
    bestStreak,
    isCompletedToday,
    rate7Days: computeRate(7),
    rate30Days: computeRate(30),
    rate90Days: computeRate(90),
  };
}
