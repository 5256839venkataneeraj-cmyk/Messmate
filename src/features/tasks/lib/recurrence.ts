/**
 * recurrence.ts – Pure recurring task calculation engine
 */

export function getNextOccurrence(
  currentDueMs: number,
  repeatRule: string,
  referenceDate: Date = new Date()
): number {
  if (!repeatRule) return currentDueMs;

  let next = new Date(currentDueMs);
  const refTime = referenceDate.getTime();

  const stepForward = () => {
    if (repeatRule === 'daily') {
      next.setDate(next.getDate() + 1);
    } else if (repeatRule === 'weekdays') {
      do {
        next.setDate(next.getDate() + 1);
      } while (next.getDay() === 0 || next.getDay() === 6);
    } else if (repeatRule === 'weekly') {
      next.setDate(next.getDate() + 7);
    } else if (repeatRule === 'monthly') {
      const origDay = new Date(currentDueMs).getDate();
      const nextMonth = next.getMonth() + 1;
      const nextYear = nextMonth > 11 ? next.getFullYear() + 1 : next.getFullYear();
      const targetMonth = nextMonth % 12;

      // Clamp to days in target month (e.g. Jan 31 -> Feb 28)
      const daysInTargetMonth = new Date(nextYear, targetMonth + 1, 0).getDate();
      next.setFullYear(nextYear, targetMonth, Math.min(origDay, daysInTargetMonth));
    } else if (repeatRule.startsWith('every_') && repeatRule.endsWith('_days')) {
      const match = repeatRule.match(/every_(\d+)_days/);
      const days = match ? parseInt(match[1], 10) : 1;
      next.setDate(next.getDate() + days);
    } else {
      next.setDate(next.getDate() + 1);
    }
  };

  stepForward();

  // If the next calculated date is still in the past compared to referenceDate,
  // skip missed occurrences until it is strictly in the future.
  let iterations = 0;
  while (next.getTime() <= refTime && iterations < 365) {
    stepForward();
    iterations++;
  }

  return next.getTime();
}
