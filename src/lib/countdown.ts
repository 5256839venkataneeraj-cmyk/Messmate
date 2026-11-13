/**
 * countdown.ts – Generalized, pure, unit-tested countdown engine
 * Used by Mess, Class Timetable, and Exam Countdowns.
 * Uses device local time throughout.
 */

export interface TimeSlot {
  id: string;
  weekday?: number;       // 0 = Sunday, 1 = Monday, etc.
  dateISO?: string;       // 'YYYY-MM-DD' for date-specific slots
  name: string;
  startMin: number;       // Minutes since midnight (0–1439)
  endMin: number;
  location?: string;
  metadata?: Record<string, any>;
}

export type CountdownState =
  | 'active'              // Happening right now
  | 'upcoming'            // Upcoming today
  | 'future'              // Upcoming in future day
  | 'none';               // No scheduled events found

export interface CountdownResult {
  state: CountdownState;
  item: TimeSlot | null;
  secondsRemaining: number;
  secondsUntilStart: number;
  secondsUntilEnd: number;
  eventDateISO: string;
  isToday: boolean;
}

export function formatDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMinutesSinceMidnight(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * Format total seconds into a clean countdown string.
 * @param totalSeconds Number of seconds
 * @param showSeconds If true or in last hour, show mm:ss.
 */
export function formatDuration(totalSeconds: number, showSeconds?: boolean): string {
  if (totalSeconds <= 0) return '00:00';
  const totalSec = Math.floor(totalSeconds);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  const inLastHour = totalSec < 3600;
  const shouldShowSec = showSeconds ?? inLastHour;

  if (h > 0 && !shouldShowSec) {
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
  }
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  if (shouldShowSec) {
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

/** Format minutes-since-midnight into 12-hour AM/PM string */
export function formatMinutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ampm = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

/**
 * Compute the next event and active countdown from a list of time slots.
 * Evaluates today and the next `maxDaysAhead` days (default 7).
 */
export function computeNextEventCountdown(
  slots: TimeSlot[],
  now: Date = new Date(),
  maxDaysAhead = 7
): CountdownResult {
  if (slots.length === 0) {
    return {
      state: 'none',
      item: null,
      secondsRemaining: 0,
      secondsUntilStart: 0,
      secondsUntilEnd: 0,
      eventDateISO: '',
      isToday: false,
    };
  }

  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  for (let dayOffset = 0; dayOffset < maxDaysAhead; dayOffset++) {
    const checkDate = new Date(now);
    checkDate.setDate(checkDate.getDate() + dayOffset);
    checkDate.setHours(0, 0, 0, 0);

    const checkISO = formatDateISO(checkDate);
    const checkWeekday = checkDate.getDay();

    // Filter slots matching this date
    const daySlots = slots
      .filter(s => {
        if (s.dateISO) return s.dateISO === checkISO;
        if (s.weekday !== undefined) return s.weekday === checkWeekday;
        return true;
      })
      .sort((a, b) => a.startMin - b.startMin);

    for (const slot of daySlots) {
      const startSec = slot.startMin * 60;
      const endSec = slot.endMin * 60;

      if (dayOffset === 0) {
        // Today
        if (nowSec >= startSec && nowSec < endSec) {
          const rem = endSec - nowSec;
          return {
            state: 'active',
            item: slot,
            secondsRemaining: rem,
            secondsUntilStart: 0,
            secondsUntilEnd: rem,
            eventDateISO: checkISO,
            isToday: true,
          };
        }
        if (nowSec < startSec) {
          const rem = startSec - nowSec;
          return {
            state: 'upcoming',
            item: slot,
            secondsRemaining: rem,
            secondsUntilStart: rem,
            secondsUntilEnd: 0,
            eventDateISO: checkISO,
            isToday: true,
          };
        }
      } else {
        // Future day
        const midnight = new Date(checkDate);
        const msUntilMidnight = midnight.getTime() - now.getTime();
        const secondsUntilMidnight = Math.floor(msUntilMidnight / 1000);
        const totalSecToStart = Math.max(0, secondsUntilMidnight + startSec);

        return {
          state: 'future',
          item: slot,
          secondsRemaining: totalSecToStart,
          secondsUntilStart: totalSecToStart,
          secondsUntilEnd: 0,
          eventDateISO: checkISO,
          isToday: false,
        };
      }
    }
  }

  return {
    state: 'none',
    item: null,
    secondsRemaining: 0,
    secondsUntilStart: 0,
    secondsUntilEnd: 0,
    eventDateISO: '',
    isToday: false,
  };
}
