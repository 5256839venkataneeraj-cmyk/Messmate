/**
 * scheduleStatus.ts – Pure weekly & live-time status helpers for timetable slots.
 * Ensures "Passed" state is computed dynamically per current week/day and resets automatically every week.
 */

export interface SlotLiveStatus {
  isToday: boolean;
  isLiveNow: boolean;
  isPast: boolean;
  weekKey: string;
}

/**
 * Returns the Monday-based ISO date key (YYYY-MM-DD) for the week containing `date`.
 * Changes every Monday at 00:00 local time.
 */
export function getWeekStartISO(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dayNum = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayNum}`;
}

/**
 * Normalizes JS Date.getDay() (0 = Sun .. 6 = Sat) to timetable weekday numbers (1 = Mon .. 7 = Sun).
 */
export function getNormalizedWeekday(date: Date): number {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

/**
 * Computes whether a timetable slot is Live Now or Passed for `now`.
 * Never persisted, so every new day and every new week starts completely fresh.
 */
export function getSlotLiveStatus(
  slotWeekday: number,
  startMin: number,
  endMin: number,
  now: Date
): SlotLiveStatus {
  const todayWeekday = getNormalizedWeekday(now);
  const isToday = slotWeekday === todayWeekday;
  const currentMinuteOfDay = now.getHours() * 60 + now.getMinutes();

  const isLiveNow = isToday && startMin <= currentMinuteOfDay && currentMinuteOfDay < endMin;
  const isPast = isToday && endMin <= currentMinuteOfDay;

  return {
    isToday,
    isLiveNow,
    isPast,
    weekKey: getWeekStartISO(now),
  };
}
