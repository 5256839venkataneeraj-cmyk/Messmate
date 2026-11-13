import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, TrendingUp, Calendar, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatINR } from '../lib/money';

export const BurnRateGauge: React.FC = () => {
  const burnRate = useAppStore(state => state.burnRate);
  const budgetPaise = useAppStore(state => state.budgetPaise);
  const expenses = useAppStore(state => state.expenses);

  if (!burnRate) return null;

  const {
    remainingPaise,
    safeDailyPaise,
    avgDailyPaise,
    projectedTotalPaise,
    runOutDate,
    gaugeFill,
    paceMarkerFill,
    zone,
    daysLeft,
    percentSpent,
  } = burnRate;

  // Calculate today's spend
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayExpenses = expenses.filter(e => e.createdAt >= todayStart.getTime());
  const todaySpendPaise = todayExpenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const todaySafeFraction = safeDailyPaise > 0 ? Math.min(1.5, todaySpendPaise / safeDailyPaise) : 1;

  // Arc math: 220 degree arc from 160 deg to 380 deg (-20 deg to 200 deg)
  // Let radius = 90, center = (120, 110)
  const radius = 85;
  const strokeWidth = 14;
  const arcLength = Math.PI * radius * (220 / 180); // length of 220 degree arc

  // Zone colors
  const zoneColors = {
    calm: 'var(--color-safe)',
    watch: 'var(--color-watch)',
    danger: 'var(--color-danger)',
    overspent: 'var(--color-zone-over)',
  };
  const activeColor = zoneColors[zone];

  // Pace marker angle (relative to 220 degrees)
  // Arc starts at -200 degrees (or 160 deg) and sweeps 220 degrees to 20 deg
  const startAngle = 160;
  const totalSweep = 220;
  const paceAngleDeg = startAngle + Math.min(1, paceMarkerFill) * totalSweep;
  const paceRad = (paceAngleDeg * Math.PI) / 180;
  const paceX = 120 + (radius) * Math.cos(paceRad);
  const paceY = 110 + (radius) * Math.sin(paceRad);

  // SVG arc path generator
  const createArc = (startDeg: number, sweepDeg: number) => {
    const endDeg = startDeg + sweepDeg;
    const startR = (startDeg * Math.PI) / 180;
    const endR = (endDeg * Math.PI) / 180;
    const x1 = 120 + radius * Math.cos(startR);
    const y1 = 110 + radius * Math.sin(startR);
    const x2 = 120 + radius * Math.cos(endR);
    const y2 = 110 + radius * Math.sin(endR);
    const largeArc = sweepDeg > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;
  };

  const bgArcPath = createArc(startAngle, totalSweep);
  const fillArcPath = createArc(startAngle, Math.max(0.01, Math.min(1.2, gaugeFill) * totalSweep));

  return (
    <div
      className="glass-card relative rounded-3xl p-6 border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl flex flex-col items-center"
      aria-label={`Burn rate gauge: ${percentSpent}% of budget used. Status is ${zone}.`}
    >
      {/* Soft radial glow behind center numbers */}
      <div
        className="absolute top-16 w-44 h-44 rounded-full blur-3xl pointer-events-none opacity-20 transition-all duration-700"
        style={{ backgroundColor: activeColor }}
      />

      {/* SVG Arc Gauge */}
      <div className="relative w-64 h-48 flex items-center justify-center">
        <svg viewBox="0 0 240 180" className="w-full h-full overflow-visible">
          {/* Background track */}
          <path
            d={bgArcPath}
            fill="none"
            stroke="var(--color-raised)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Active fill arc */}
          <motion.path
            d={fillArcPath}
            fill="none"
            stroke={activeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />

          {/* Pace marker tick (where spending should be today) */}
          <circle
            cx={paceX}
            cy={paceY}
            r="4.5"
            fill="#FFFFFF"
            stroke="var(--color-bg)"
            strokeWidth="2"
            className="filter drop-shadow-md"
          />
        </svg>

        {/* Center Numbers */}
        <div className="absolute top-14 flex flex-col items-center text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
            Remaining
          </span>
          <span className="text-3xl font-extrabold font-mono tracking-tight text-[var(--color-text)] tabular-nums my-0.5">
            {formatINR(remainingPaise)}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: activeColor }}
            />
            <span className="text-xs font-medium capitalize" style={{ color: activeColor }}>
              {zone === 'overspent' ? 'Over budget' : `${zone} pace (${percentSpent}%)`}
            </span>
          </div>
        </div>
      </div>

      {/* Key Metrics Row: Safe Daily, Days Left */}
      <div className="grid grid-cols-2 gap-3 w-full mt-1 pt-4 border-t border-[var(--color-border-sm)]">
        <div className="flex flex-col p-3 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)]">
          <div className="flex items-center gap-1.5 text-[var(--color-muted)] text-xs mb-1">
            <ShieldCheck size={14} className="text-[var(--color-safe)]" />
            <span>Safe Daily</span>
          </div>
          <span className="font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
            {formatINR(safeDailyPaise)}
            <span className="text-xs text-[var(--color-muted)] font-normal"> /day</span>
          </span>
        </div>

        <div className="flex flex-col p-3 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)]">
          <div className="flex items-center gap-1.5 text-[var(--color-muted)] text-xs mb-1">
            <Calendar size={14} className="text-[var(--color-primary)]" />
            <span>Cycle Left</span>
          </div>
          <span className="font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
            {daysLeft}
            <span className="text-xs text-[var(--color-muted)] font-normal"> days</span>
          </span>
        </div>
      </div>

      {/* Today's Spend vs Safe Daily Limit */}
      <div className="w-full mt-4 flex flex-col gap-1.5">
        <div className="flex justify-between items-center text-xs">
          <span className="text-[var(--color-muted)]">Today's spend</span>
          <span className="font-mono text-[var(--color-text)] tabular-nums font-semibold">
            {formatINR(todaySpendPaise)} / {formatINR(safeDailyPaise)}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[var(--color-raised)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, todaySafeFraction * 100)}%`,
              backgroundColor:
                todaySafeFraction > 1
                  ? 'var(--color-danger)'
                  : todaySafeFraction > 0.8
                  ? 'var(--color-watch)'
                  : 'var(--color-safe)',
            }}
          />
        </div>
      </div>

      {/* Run-Out Warning or Projection */}
      {runOutDate && zone !== 'calm' && (
        <div className="w-full mt-3 p-3 rounded-2xl bg-[rgba(255,93,93,0.1)] border border-[rgba(255,93,93,0.25)] flex items-center gap-2.5 text-xs text-[var(--color-danger)] font-medium">
          <AlertTriangle size={16} className="shrink-0" />
          <span>
            At this pace, you'll run dry on{' '}
            <strong className="underline decoration-dotted">
              {runOutDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
            </strong>{' '}
            (projected {formatINR(projectedTotalPaise)}).
          </span>
        </div>
      )}

      {zone === 'calm' && avgDailyPaise > 0 && (
        <div className="w-full mt-3 p-2.5 rounded-2xl bg-[rgba(61,220,151,0.08)] border border-[rgba(61,220,151,0.2)] flex items-center gap-2 text-xs text-[var(--color-safe)] font-medium">
          <TrendingUp size={14} className="shrink-0" />
          <span>Spending is on track! Projected month-end: {formatINR(projectedTotalPaise)}.</span>
        </div>
      )}
    </div>
  );
};
