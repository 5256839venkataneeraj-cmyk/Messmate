import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Flame, AlertCircle, TrendingDown, Award, Calendar, BarChart3, Clock, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatINR } from '../lib/money';
import { computeCycleInfo } from '../lib/burnRate';
import { getAiEnabled, getAiFeatureEnabled, getAiUsageToday, getTodayDateISO, type AiUsageStatus } from '../db';
import { getWeeklyMoneyCoach, type MoneyCoachAdvice, type MoneyCoachInput } from '../lib/ai/features';

export const Insights: React.FC = () => {
  const expenses = useAppStore(state => state.expenses);
  const categories = useAppStore(state => state.categories);
  const cycleStartDay = useAppStore(state => state.cycleStartDay);
  const burnRate = useAppStore(state => state.burnRate);

  const catMap = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);

  // Current cycle expenses
  const { cycleExpenses, daysInCycle, cycleStartDate } = useMemo(() => {
    const info = computeCycleInfo(cycleStartDay, new Date());
    const filtered = expenses.filter(
      e => e.createdAt >= info.cycleStartDate.getTime() && e.createdAt <= info.cycleEndDate.getTime()
    );
    return {
      cycleExpenses: filtered,
      daysInCycle: info.cycleLengthDays,
      cycleStartDate: info.cycleStartDate,
    };
  }, [expenses, cycleStartDay]);

  // 1. Category Breakdown
  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    cycleExpenses.forEach(e => {
      map.set(e.categoryId, (map.get(e.categoryId) || 0) + e.amountPaise);
    });

    const total = Array.from(map.values()).reduce((a, b) => a + b, 0);

    return Array.from(map.entries())
      .map(([catId, amountPaise]) => ({
        cat: catMap.get(catId),
        amountPaise,
        percentage: total > 0 ? (amountPaise / total) * 100 : 0,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise);
  }, [cycleExpenses, catMap]);

  // 2. Biggest Leak
  const biggestLeak = categoryTotals[0];

  // 3. Daily Spending Bar Chart for last 14 days
  const dailySpendData = useMemo(() => {
    const days: { dateStr: string; label: string; amountPaise: number }[] = [];
    const now = new Date();
    const safeDaily = burnRate?.safeDailyPaise || 13300;

    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);

      const nextD = new Date(d);
      nextD.setDate(nextD.getDate() + 1);

      const dayExpenses = expenses.filter(
        e => e.createdAt >= d.getTime() && e.createdAt < nextD.getTime()
      );
      const total = dayExpenses.reduce((sum, e) => sum + e.amountPaise, 0);

      days.push({
        dateStr: getTodayDateISO(d),
        label: d.toLocaleDateString('en-IN', { weekday: 'narrow', day: 'numeric' }),
        amountPaise: total,
      });
    }
    return days;
  }, [expenses, burnRate]);

  // 4. Streak: Consecutive days under safe daily limit
  const streak = useMemo(() => {
    const safeDaily = burnRate?.safeDailyPaise || 13300;
    let count = 0;
    const now = new Date();

    for (let i = 1; i <= 30; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const nextD = new Date(d);
      nextD.setDate(nextD.getDate() + 1);

      const dayExp = expenses.filter(
        e => e.createdAt >= d.getTime() && e.createdAt < nextD.getTime()
      );
      const dayTotal = dayExp.reduce((sum, e) => sum + e.amountPaise, 0);

      if (dayTotal <= safeDaily) {
        count++;
      } else {
        break;
      }
    }
    return count;
  }, [expenses, burnRate]);

  // 5. Hotspot Heatmap: Weekday (0-6) x Time Blocks (Morning 6-12, Afternoon 12-17, Evening 17-21, Night 21-2)
  const heatmap = useMemo(() => {
    // 7 weekdays, 4 time buckets:
    // 0: Morning (6am-12pm)
    // 1: Afternoon (12pm-5pm)
    // 2: Evening (5pm-9pm)
    // 3: Late Night (9pm-2am)
    const grid: number[][] = Array.from({ length: 7 }, () => [0, 0, 0, 0]);

    cycleExpenses.forEach(e => {
      const d = new Date(e.createdAt);
      const day = d.getDay(); // 0 = Sun
      const hour = d.getHours();

      let bucket = 0;
      if (hour >= 6 && hour < 12) bucket = 0;
      else if (hour >= 12 && hour < 17) bucket = 1;
      else if (hour >= 17 && hour < 21) bucket = 2;
      else bucket = 3;

      grid[day][bucket] += e.amountPaise;
    });

    let maxVal = 1;
    grid.forEach(row => row.forEach(val => { if (val > maxVal) maxVal = val; }));

    return { grid, maxVal };
  }, [cycleExpenses]);

  const timeBuckets = ['Morning (6-12)', 'Afternoon (12-5)', 'Evening (5-9)', 'Late Night (9-2)'];
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const maxDailySpend = Math.max(
    ...dailySpendData.map(d => d.amountPaise),
    (burnRate?.safeDailyPaise || 13300) * 1.5
  );

  // 6. Phase 5.2: Weekly Money Coach state (explicit tap only)
  const [coachEnabled, setCoachEnabled] = useState(false);
  const [coachAdvice, setCoachAdvice] = useState<MoneyCoachAdvice | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [aiUsage, setAiUsage] = useState<AiUsageStatus | null>(null);

  useEffect(() => {
    Promise.all([getAiEnabled(), getAiFeatureEnabled('moneyCoach'), getAiUsageToday()])
      .then(([master, feature, usage]) => {
        setCoachEnabled(master && feature);
        setAiUsage(usage);
      })
      .catch(() => setCoachEnabled(false));
  }, []);

  const weeklyCoachInput = useMemo<MoneyCoachInput>(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekExp = expenses.filter(e => e.createdAt >= sevenDaysAgo);
    const weeklySpentPaise = weekExp.reduce((s, e) => s + e.amountPaise, 0);
    const safeDailyPaise = burnRate?.safeDailyPaise || 13300;
    const weeklySafeBudgetPaise = safeDailyPaise * 7;

    const byCat = new Map<string, number>();
    let lateNightPaise = 0;
    weekExp.forEach(e => {
      byCat.set(e.categoryId, (byCat.get(e.categoryId) || 0) + e.amountPaise);
      const hr = new Date(e.createdAt).getHours();
      if (hr >= 21 || hr < 2) lateNightPaise += e.amountPaise;
    });

    const topCategories = Array.from(byCat.entries())
      .map(([catId, amountPaise]) => ({
        name: catMap.get(catId)?.name || 'Other',
        amountPaise,
        pct: weeklySpentPaise > 0 ? (amountPaise / weeklySpentPaise) * 100 : 0,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise)
      .slice(0, 3);

    const daysOverSafe = dailySpendData
      .slice(-7)
      .filter(d => d.amountPaise > safeDailyPaise).length;

    return {
      weeklySpentPaise,
      weeklySafeBudgetPaise,
      safeDailyPaise,
      daysOverSafe,
      topCategories,
      lateNightPct: weeklySpentPaise > 0 ? (lateNightPaise / weeklySpentPaise) * 100 : 0,
      streakDays: streak,
    };
  }, [expenses, burnRate, catMap, dailySpendData, streak]);

  const handleGenerateCoach = async () => {
    if (coachLoading) return;
    setCoachLoading(true);
    try {
      const advice = await getWeeklyMoneyCoach(weeklyCoachInput);
      setCoachAdvice(advice);
      getAiUsageToday().then(setAiUsage).catch(() => {});
    } finally {
      setCoachLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      {/* Page Title */}
      <div className="pt-2">
        <h1 className="text-2xl font-extrabold font-display text-[var(--color-text)] tracking-tight">
          Money Insights
        </h1>
        <p className="text-xs text-[var(--color-muted)]">
          Hostel spending leaks, hotspots, and habits
        </p>
      </div>

      {/* Streak & Key Metric Row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-card p-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between">
          <div className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <Award size={15} className="text-[var(--color-primary)]" />
            <span>Budget Streak</span>
          </div>
          <div className="mt-2">
            <span className="font-mono text-3xl font-extrabold text-[var(--color-text)] tabular-nums">
              {streak}
            </span>
            <span className="text-xs text-[var(--color-muted)] ml-1">days under safe limit</span>
          </div>
        </div>

        <div className="glass-card p-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between">
          <div className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <Flame size={15} className="text-[var(--color-danger)]" />
            <span>Biggest Leak</span>
          </div>
          <div className="mt-2">
            <span className="text-sm font-bold text-[var(--color-text)] block truncate">
              {biggestLeak?.cat?.name || 'None'}
            </span>
            <span className="text-xs font-mono text-[var(--color-danger)] font-semibold tabular-nums">
              {biggestLeak ? `${biggestLeak.percentage.toFixed(0)}% of total` : '0%'}
            </span>
          </div>
        </div>
      </div>

      {/* Weekly Money Coach Card (on-demand Gemini AI) */}
      {coachEnabled && (
        <div className="glass-card p-5 rounded-3xl border border-[rgba(255,176,32,0.3)] bg-[var(--color-surface)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[var(--color-primary)]" />
              <div>
                <h2 className="text-sm font-bold text-[var(--color-text)]">Weekly Money Coach</h2>
                <span className="text-[11px] text-[var(--color-muted)]">
                  {aiUsage ? `${aiUsage.remaining}/${aiUsage.cap} AI calls left today` : 'On-demand 7-day review'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleGenerateCoach}
              disabled={coachLoading}
              className="px-3.5 py-1.5 rounded-xl bg-[var(--color-primary)] text-black text-xs font-bold disabled:opacity-60 active:scale-95 transition-all shrink-0"
            >
              {coachLoading ? 'Analyzing...' : coachAdvice ? 'Refresh Coach' : 'Get Weekly Coaching'}
            </button>
          </div>

          {coachAdvice ? (
            <div className="p-3.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[var(--color-primary)]">{coachAdvice.headline}</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-muted)]">
                  {coachAdvice.source === 'ai' ? 'Gemini AI' : coachAdvice.source === 'cache' ? 'Cached' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-[var(--color-text)] leading-relaxed">{coachAdvice.diagnosis}</p>
              <p className="text-xs text-[var(--color-safe)] font-medium leading-relaxed">
                Tip: {coachAdvice.actionTip}
                {coachAdvice.targetSaveRupees > 0 ? ` (Target save: ₹${coachAdvice.targetSaveRupees}/wk)` : ''}
              </p>
              {coachAdvice.warning && (
                <p className="text-[11px] text-[var(--color-watch)]">{coachAdvice.warning}</p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--color-muted)]">
              Tap &ldquo;Get Weekly Coaching&rdquo; to review your last 7 days ({formatINR(weeklyCoachInput.weeklySpentPaise)} spent) and get a concrete savings tip.
            </p>
          )}
        </div>
      )}

      {/* Daily Spending Trend (Last 14 Days) */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-[var(--color-primary)]" />
            <h2 className="text-sm font-bold text-[var(--color-text)]">Daily Spending vs Safe Limit</h2>
          </div>
          <span className="text-[11px] font-mono text-[var(--color-safe)]">
            Safe: {formatINR(burnRate?.safeDailyPaise || 0)}/d
          </span>
        </div>

        {/* SVG Bar Chart */}
        <div className="h-40 w-full pt-4 relative flex items-end justify-between gap-1">
          {/* Safe daily threshold line */}
          {burnRate && burnRate.safeDailyPaise > 0 && (
            <div
              className="absolute left-0 right-0 border-b border-dashed border-[var(--color-safe)] z-10 pointer-events-none"
              style={{
                bottom: `${(burnRate.safeDailyPaise / maxDailySpend) * 100}%`,
              }}
            >
              <span className="absolute -top-3.5 right-0 text-[9px] font-mono text-[var(--color-safe)] bg-[var(--color-surface)] px-1 rounded">
                Safe
              </span>
            </div>
          )}

          {dailySpendData.map((d, i) => {
            const heightPct = maxDailySpend > 0 ? (d.amountPaise / maxDailySpend) * 100 : 0;
            const isOverSafe = burnRate ? d.amountPaise > burnRate.safeDailyPaise : false;

            return (
              <div key={d.dateStr} className="flex-1 flex flex-col items-center h-full justify-end group">
                <div className="w-full flex justify-center h-full items-end">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(4, heightPct)}%` }}
                    transition={{ duration: 0.5, delay: i * 0.02 }}
                    className={`w-full max-w-[16px] rounded-t-md transition-all ${
                      isOverSafe
                        ? 'bg-[var(--color-danger)]'
                        : d.amountPaise > 0
                        ? 'bg-[var(--color-primary)]'
                        : 'bg-[var(--color-raised)]'
                    }`}
                  />
                </div>
                <span className="text-[9px] text-[var(--color-muted-sm)] font-mono mt-1 group-hover:text-[var(--color-text)]">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Breakdown (Stacked Progress & Ranking) */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Spending by Category</h2>

        {/* Stacked Bar */}
        <div className="w-full h-3 rounded-full bg-[var(--color-raised)] overflow-hidden flex">
          {categoryTotals.map(item => (
            <div
              key={item.cat?.id || Math.random()}
              style={{
                width: `${item.percentage}%`,
                backgroundColor: item.cat?.color || '#FFB020',
              }}
              className="h-full transition-all"
              title={`${item.cat?.name}: ${item.percentage.toFixed(1)}%`}
            />
          ))}
        </div>

        {/* Category List */}
        <div className="flex flex-col gap-2.5">
          {categoryTotals.map(item => (
            <div key={item.cat?.id} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: item.cat?.color || '#FFB020' }}
                />
                <span className="font-medium text-[var(--color-text)]">{item.cat?.name}</span>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono text-[var(--color-muted)]">{item.percentage.toFixed(0)}%</span>
                <span className="font-mono font-bold text-[var(--color-text)] tabular-nums">
                  {formatINR(item.amountPaise)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Hotspot Heatmap: Weekday x Time Block */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-[var(--color-primary)]" />
            <h2 className="text-sm font-bold text-[var(--color-text)]">Hostel Hotspots Heatmap</h2>
          </div>
          <span className="text-[11px] text-[var(--color-muted)]">When do you spend?</span>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[280px] grid grid-cols-5 gap-1.5 text-center text-xs">
            <span className="text-[10px] text-[var(--color-muted-sm)] text-left">Day</span>
            {timeBuckets.map((b, idx) => (
              <span key={idx} className="text-[10px] text-[var(--color-muted-sm)] truncate">
                {idx === 0 ? 'Morn' : idx === 1 ? 'Noon' : idx === 2 ? 'Eve' : 'Night'}
              </span>
            ))}

            {dayLabels.map((dayName, dayIdx) => (
              <React.Fragment key={dayName}>
                <span className="text-[11px] font-mono text-[var(--color-muted)] text-left self-center">
                  {dayName}
                </span>
                {heatmap.grid[dayIdx].map((val, bIdx) => {
                  const intensity = heatmap.maxVal > 0 ? val / heatmap.maxVal : 0;
                  return (
                    <div
                      key={bIdx}
                      title={`${dayName} ${timeBuckets[bIdx]}: ${formatINR(val)}`}
                      className="h-8 rounded-lg flex items-center justify-center font-mono text-[10px] transition-all"
                      style={{
                        backgroundColor:
                          intensity > 0.6
                            ? 'rgba(255, 176, 32, 0.85)'
                            : intensity > 0.3
                            ? 'rgba(255, 176, 32, 0.45)'
                            : intensity > 0
                            ? 'rgba(255, 176, 32, 0.15)'
                            : 'var(--color-raised)',
                        color: intensity > 0.6 ? '#000000' : 'var(--color-muted)',
                      }}
                    >
                      {val > 0 ? (val / 100).toFixed(0) : ''}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
