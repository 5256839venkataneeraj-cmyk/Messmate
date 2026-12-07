import { describe, it, expect } from 'vitest';
import { getSlotLiveStatus, getWeekStartISO } from '../features/timetable/lib/scheduleStatus';

describe('Timetable weekly Passed reset logic', () => {
  it('marks finished classes on the current day as Passed', () => {
    // Friday Dec 4, 2026 at 22:25 (1345 min)
    const fridayNight = new Date(2026, 11, 4, 22, 25, 0);
    const fridayMorningClass = getSlotLiveStatus(5, 480, 530, fridayNight);
    expect(fridayMorningClass.isToday).toBe(true);
    expect(fridayMorningClass.isPast).toBe(true);
    expect(fridayMorningClass.isLiveNow).toBe(false);
  });

  it('does not mark classes on other days of the week as Passed', () => {
    const fridayNight = new Date(2026, 11, 4, 22, 25, 0);
    const mondayMorningClass = getSlotLiveStatus(1, 480, 530, fridayNight);
    expect(mondayMorningClass.isToday).toBe(false);
    expect(mondayMorningClass.isPast).toBe(false);
  });

  it('resets Passed status when a new week begins on Monday 00:00', () => {
    const fridayNight = new Date(2026, 11, 4, 22, 25, 0);
    const nextMondayMorning = new Date(2026, 11, 7, 7, 30, 0);

    expect(getWeekStartISO(fridayNight)).toBe('2026-11-30');
    expect(getWeekStartISO(nextMondayMorning)).toBe('2026-12-07');

    // Monday 08:00-08:50 is fresh (not Passed) at 07:30 in the new week
    const monStatus = getSlotLiveStatus(1, 480, 530, nextMondayMorning);
    expect(monStatus.isToday).toBe(true);
    expect(monStatus.isPast).toBe(false);

    // Friday class is also not Passed in the new week
    const friStatus = getSlotLiveStatus(5, 480, 530, nextMondayMorning);
    expect(friStatus.isPast).toBe(false);
  });
});
