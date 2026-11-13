/**
 * burnRate.ts – Pure burn-rate math functions (fully unit-tested)
 *
 * All monetary values are in PAISE (integer) to avoid float errors.
 * Dates use the device local timezone.
 */

export type GaugeZone = 'calm' | 'watch' | 'danger' | 'overspent';

export interface BurnRateInput {
  /** Total monthly budget in paise */
  budgetPaise: number;
  /** Amount spent so far this cycle, in paise */
  spentPaise: number;
  /** Cycle length in days */
  cycleLengthDays: number;
  /** Days elapsed since cycle start (minimum 1) */
  daysElapsed: number;
  /** Reference date/time (defaults to now) */
  now?: Date;
}

export interface BurnRateResult {
  /** Remaining budget in paise */
  remainingPaise: number;
  /** Safe daily spend going forward, in paise */
  safeDailyPaise: number;
  /** Average daily spend so far, in paise */
  avgDailyPaise: number;
  /** Projected total spend at current pace, in paise */
  projectedTotalPaise: number;
  /** Date when money runs out (null if won't run out or no spend) */
  runOutDate: Date | null;
  /** Where spending "should" be today (paise) */
  paceTargetPaise: number;
  /** Gauge fill fraction 0–1 (clamped to [0, 1.2]) */
  gaugeFill: number;
  /** Position of pace marker on gauge (0–1) */
  paceMarkerFill: number;
  /** Current zone */
  zone: GaugeZone;
  /** Days remaining in cycle (including today) */
  daysLeft: number;
  /** Whether spending is on track */
  onTrack: boolean;
  /** Percentage of budget spent */
  percentSpent: number;
}

/**
 * Compute all burn-rate metrics.
 *
 * Edge cases handled:
 * - day 1 of cycle (daysElapsed = 1 — still works with min(1))
 * - zero spend (avgDaily = 0, runOutDate = null)
 * - overspent (remaining < 0, gauge > 1)
 * - cycleStartDay > days in month (clamp to last day)
 */
export function computeBurnRate(input: BurnRateInput): BurnRateResult {
  const {
    budgetPaise,
    spentPaise,
    cycleLengthDays,
    now = new Date(),
  } = input;

  // Guard against bad inputs
  const N = Math.max(1, Math.round(cycleLengthDays));
  const d = Math.max(1, Math.min(Math.round(input.daysElapsed), N));
  const L = Math.max(1, N - d + 1); // days left including today

  const remainingPaise = budgetPaise - spentPaise;
  const safeDailyPaise = remainingPaise > 0 ? Math.floor(remainingPaise / L) : 0;
  const avgDailyPaise = Math.floor(spentPaise / d);
  const projectedTotalPaise = avgDailyPaise * N;
  const paceTargetPaise = Math.floor((d / N) * budgetPaise);

  // Run-out date: if spending rate > 0 and remaining > 0
  let runOutDate: Date | null = null;
  if (avgDailyPaise > 0 && remainingPaise > 0) {
    const daysUntilRunOut = Math.floor(remainingPaise / avgDailyPaise);
    const runOut = new Date(now);
    runOut.setDate(runOut.getDate() + daysUntilRunOut);
    runOut.setHours(23, 59, 59, 999);
    runOutDate = runOut;
  }

  // Gauge fill: fraction of budget spent (can exceed 1 when overspent)
  const rawGaugeFill = budgetPaise > 0 ? spentPaise / budgetPaise : 0;
  const gaugeFill = Math.max(0, Math.min(1.2, rawGaugeFill));
  const paceMarkerFill = budgetPaise > 0 ? Math.min(1, paceTargetPaise / budgetPaise) : 0;
  const percentSpent = Math.round(rawGaugeFill * 100);

  // Zone determination
  let zone: GaugeZone;
  if (spentPaise > budgetPaise) {
    zone = 'overspent';
  } else if (
    remainingPaise < budgetPaise * 0.15 ||
    spentPaise > paceTargetPaise * 1.15
  ) {
    zone = 'danger';
  } else if (spentPaise > paceTargetPaise) {
    zone = 'watch';
  } else {
    zone = 'calm';
  }

  const onTrack = zone === 'calm';

  return {
    remainingPaise,
    safeDailyPaise,
    avgDailyPaise,
    projectedTotalPaise,
    runOutDate,
    paceTargetPaise,
    gaugeFill,
    paceMarkerFill,
    zone,
    daysLeft: L,
    onTrack,
    percentSpent,
  };
}

/**
 * Determine which day of the current cycle we're on, and the cycle length.
 *
 * @param cycleStartDay – 1–28 (day of month when new cycle begins)
 * @param now – reference date
 */
export interface CycleInfo {
  cycleStartDate: Date;
  cycleEndDate: Date;
  daysElapsed: number;
  cycleLengthDays: number;
}

export function computeCycleInfo(cycleStartDay: number, now = new Date()): CycleInfo {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  // Clamp cycle start day to valid days in current/previous month
  const clampDay = (y: number, m: number, d: number): Date => {
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(d, daysInMonth));
  };

  // Determine if current cycle started this month or last month
  let cycleStart: Date;
  if (day >= cycleStartDay) {
    cycleStart = clampDay(year, month, cycleStartDay);
  } else {
    // Started last month
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    cycleStart = clampDay(prevYear, prevMonth, cycleStartDay);
  }

  // Cycle end: day before cycleStartDay next month
  const cycleEnd = new Date(cycleStart);
  cycleEnd.setMonth(cycleEnd.getMonth() + 1);
  cycleEnd.setDate(cycleEnd.getDate() - 1);
  cycleEnd.setHours(23, 59, 59, 999);

  const msPerDay = 24 * 60 * 60 * 1000;
  const cycleStartMidnight = new Date(cycleStart);
  cycleStartMidnight.setHours(0, 0, 0, 0);
  const nowMidnight = new Date(now);
  nowMidnight.setHours(0, 0, 0, 0);

  const daysElapsed = Math.max(
    1,
    Math.floor((nowMidnight.getTime() - cycleStartMidnight.getTime()) / msPerDay) + 1
  );
  const cycleLengthDays = Math.max(
    1,
    Math.floor((cycleEnd.getTime() - cycleStartMidnight.getTime()) / msPerDay) + 1
  );

  return {
    cycleStartDate: cycleStart,
    cycleEndDate: cycleEnd,
    daysElapsed,
    cycleLengthDays,
  };
}
