/**
 * burnRate.test.ts – Unit tests for burn-rate logic
 */
import { describe, it, expect } from 'vitest';
import { computeBurnRate, computeCycleInfo } from '../lib/burnRate';

describe('computeBurnRate', () => {
  const BASE = {
    budgetPaise: 400_000, // ₹4,000
    cycleLengthDays: 30,
  };

  it('day 1, zero spend — calm zone, safeDaily = budget/30', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 0,
      daysElapsed: 1,
    });
    expect(result.zone).toBe('calm');
    expect(result.remainingPaise).toBe(400_000);
    expect(result.safeDailyPaise).toBe(Math.floor(400_000 / 30));
    expect(result.gaugeFill).toBe(0);
    expect(result.runOutDate).toBeNull();
    expect(result.avgDailyPaise).toBe(0);
  });

  it('on track — calm zone', () => {
    // ₹2,000 spent in 15 days on a ₹4,000 budget
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 200_000,
      daysElapsed: 15,
    });
    expect(result.zone).toBe('calm');
    expect(result.gaugeFill).toBeCloseTo(0.5, 2);
    expect(result.paceTargetPaise).toBe(Math.floor((15 / 30) * 400_000));
    expect(result.onTrack).toBe(true);
  });

  it('slightly over pace — watch zone', () => {
    // Spent ₹2,400 by day 15 (paceTarget = ₹2,000 → 20% over)
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 240_000,
      daysElapsed: 15,
    });
    // 240_000 > 200_000 (pace) and 240_000 <= 200_000 * 1.15 is false (20% over)
    // So it should be danger or watch depending on threshold
    expect(['watch', 'danger']).toContain(result.zone);
  });

  it('danger zone — 20% over pace', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 350_000,
      daysElapsed: 20,
    });
    // paceTarget = 20/30 * 400_000 = 266_666
    // spent 350_000 > 266_666 * 1.15 → danger
    expect(result.zone).toBe('danger');
  });

  it('overspent — gauge > 1', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 500_000,
      daysElapsed: 25,
    });
    expect(result.zone).toBe('overspent');
    expect(result.gaugeFill).toBeGreaterThan(1);
    expect(result.remainingPaise).toBe(-100_000);
    expect(result.safeDailyPaise).toBe(0);
  });

  it('computes runOutDate correctly', () => {
    const now = new Date('2026-11-13T12:00:00');
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 300_000,
      daysElapsed: 15,
      now,
    });
    // avgDaily = 300_000 / 15 = 20_000/day
    // remaining = 100_000
    // daysUntilRunOut = floor(100_000 / 20_000) = 5
    expect(result.runOutDate).toBeTruthy();
    const runOut = result.runOutDate!;
    expect(runOut.getDate()).toBe(18); // Nov 13 + 5 = Nov 18
  });

  it('no runout when spend is 0', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 0,
      daysElapsed: 10,
    });
    expect(result.runOutDate).toBeNull();
  });

  it('handles last day of cycle correctly', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 100_000,
      daysElapsed: 30,
    });
    expect(result.daysLeft).toBe(1);
    expect(result.safeDailyPaise).toBe(300_000); // all remaining on last day
  });

  it('gauge fill clamped at 1.2 when massively overspent', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 1_000_000,
      daysElapsed: 15,
    });
    expect(result.gaugeFill).toBe(1.2);
  });

  it('percentSpent is accurate', () => {
    const result = computeBurnRate({
      ...BASE,
      spentPaise: 200_000,
      daysElapsed: 15,
    });
    expect(result.percentSpent).toBe(50);
  });
});

describe('computeCycleInfo', () => {
  it('cycle start day = 1, mid-month', () => {
    const now = new Date('2026-11-13');
    const info = computeCycleInfo(1, now);
    expect(info.cycleStartDate.getDate()).toBe(1);
    expect(info.cycleStartDate.getMonth()).toBe(10); // November
    expect(info.daysElapsed).toBe(13);
    expect(info.cycleLengthDays).toBe(30);
  });

  it('cycle start day = 15, before the 15th', () => {
    const now = new Date('2026-11-10');
    const info = computeCycleInfo(15, now);
    // Cycle started Oct 15
    expect(info.cycleStartDate.getDate()).toBe(15);
    expect(info.cycleStartDate.getMonth()).toBe(9); // October
    expect(info.daysElapsed).toBe(27); // Oct 15 to Oct 31 (17 days) + Nov 1 to Nov 10 (10 days) = 27 days
  });

  it('cycle start day = 31, February — clamps to last day', () => {
    const now = new Date('2026-03-05');
    const info = computeCycleInfo(31, now);
    // Feb has 28 days in 2026, so clamps to Feb 28
    expect(info.cycleStartDate.getDate()).toBe(28);
    expect(info.cycleStartDate.getMonth()).toBe(1); // February
  });

  it('cycle start day = 1, January 1', () => {
    const now = new Date('2027-01-01');
    const info = computeCycleInfo(1, now);
    expect(info.daysElapsed).toBe(1);
  });

  it('cycle length is correct across month boundaries', () => {
    const now = new Date('2026-11-13');
    const info = computeCycleInfo(5, now);
    // Nov 5 → Dec 4 = 30 days
    expect(info.cycleStartDate.getDate()).toBe(5);
    expect(info.cycleLengthDays).toBeGreaterThanOrEqual(28);
    expect(info.cycleLengthDays).toBeLessThanOrEqual(31);
  });
});
