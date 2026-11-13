import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db } from '../db';
import type { Expense } from '../db/schema';
import { useAppStore } from '../store/useAppStore';
import { triggerHaptic } from '../lib/haptics';
import { format } from 'date-fns';
import { Coffee, Utensils, Car, Printer, ShoppingBag, Plus, RotateCcw } from 'lucide-react';

export const Home: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);
  const showToast = useAppStore((state) => state.showToast);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgetPaise, setBudgetPaise] = useState<number>(1000000); // default ₹10,000
  const [spentPaise, setSpentPaise] = useState<number>(0);
  const [safeDailyPaise, setSafeDailyPaise] = useState<number>(24000); // ₹240

  const loadFinances = async () => {
    try {
      const allExpenses = await db.expenses.toArray();
      const nonDeleted = allExpenses.filter((e) => !e.deletedAt);
      setExpenses(nonDeleted.sort((a, b) => b.createdAt - a.createdAt));

      // Calculate total spend this month
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const monthExpenses = nonDeleted.filter((e) => e.createdAt >= startOfMonth);
      const totalMonthSpent = monthExpenses.reduce((sum, e) => sum + e.amountPaise, 0);
      setSpentPaise(totalMonthSpent);

      // Budget setting
      const budgetSetting = await db.settings.get('monthlyBudget');
      if (budgetSetting && typeof budgetSetting.value === 'number') {
        const b = budgetSetting.value * 100;
        setBudgetPaise(b);
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
        const remaining = Math.max(0, b - totalMonthSpent);
        setSafeDailyPaise(Math.round(remaining / daysLeft));
      }
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    loadFinances();
  }, []);

  // Handle deep link /app?action=quickadd
  useEffect(() => {
    if (searchParams.get('action') === 'quickadd') {
      openQuickAdd();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, openQuickAdd]);

  // 1-Tap Quick Chip Logging
  const handleQuickLog = async (title: string, amountPaise: number, category: string) => {
    triggerHaptic(15);
    const newId = `exp_${Date.now()}`;
    const newExpense: Expense = {
      id: newId,
      amountPaise,
      categoryId: category,
      note: title,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await db.expenses.add(newExpense);
    await loadFinances();

    showToast(`Logged ₹${(amountPaise / 100).toFixed(0)} for ${title}`, async () => {
      await db.expenses.delete(newId);
      await loadFinances();
    });
  };

  const remainingPaise = Math.max(0, budgetPaise - spentPaise);
  const remainingRupees = Math.round(remainingPaise / 100);
  const safeDailyRupees = Math.round(safeDailyPaise / 100);

  // Tide water level percentage (higher remaining = higher water level)
  const tidePercent = Math.min(85, Math.max(25, (remainingPaise / budgetPaise) * 100));

  // Quick chips floating as buoys
  const quickBuoys = [
    { title: 'Chai', amountPaise: 1500, cat: 'tea', icon: Coffee },
    { title: 'Auto', amountPaise: 4000, cat: 'travel', icon: Car },
    { title: 'Snacks', amountPaise: 5000, cat: 'food', icon: Utensils },
    { title: 'Print', amountPaise: 2000, cat: 'stationery', icon: Printer },
  ];

  return (
    <div className="relative pt-4 pb-20">
      {/* 1. EDGE-TO-EDGE LIVING TIDE BACKGROUND */}
      <div
        aria-hidden="true"
        className="absolute -top-12 left-0 right-0 h-[480px] pointer-events-none -z-10 overflow-hidden"
      >
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#040D14] via-[#0E7490]/25 to-transparent transition-all duration-700"
          style={{
            clipPath: `polygon(0 0, 100% 0, 100% ${tidePercent}%, 0 ${tidePercent}%)`,
          }}
        />
        {/* Animated wave crest */}
        <div
          className="absolute left-0 right-0 h-4 bg-gradient-to-r from-transparent via-[#2DD4BF]/40 to-transparent blur-sm"
          style={{ top: `${tidePercent}%` }}
        />
      </div>

      {/* 2. FLOATING BALANCE & NUMBERS (64px Bold) */}
      <div className="pt-6 mb-8 text-center sm:text-left">
        <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase block mb-1">
          REMAINING POCKET WATER
        </span>

        {/* 64px Bold Floating Numerals */}
        <div className="flex items-baseline justify-center sm:justify-start gap-2">
          <span className="text-3xl font-extralight text-[#8A93A0]">₹</span>
          <span className="text-6xl sm:text-7xl font-black tracking-tight text-[#F4F1EA] tabular-nums">
            {remainingRupees.toLocaleString('en-IN')}
          </span>
        </div>

        {/* Safe Pace Waterline */}
        <div className="mt-3 flex items-center justify-center sm:justify-start gap-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#34D399]/10 border border-[#34D399]/25 text-[#34D399] text-xs font-mono font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
            ₹{safeDailyRupees} / day safe pace
          </div>
          <span className="text-xs text-[#8A93A0] font-light">
            ₹{Math.round(spentPaise / 100)} burned
          </span>
        </div>
      </div>

      {/* 3. QUICK CHIPS AS FLOATING BUOYS */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase">
            1-Tap Quick Buoys
          </span>
          <button
            type="button"
            onClick={openQuickAdd}
            className="text-[11px] font-mono text-[#FFB020] hover:underline flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> Custom
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {quickBuoys.map((buoy, i) => {
            const Icon = buoy.icon;
            return (
              <button
                key={i}
                type="button"
                onClick={() => handleQuickLog(buoy.title, buoy.amountPaise, buoy.cat)}
                className="pressable group flex flex-col items-start p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#FFB020]/40 transition-all text-left"
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <Icon className="w-4 h-4 text-[#FFB020] group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-mono font-bold text-[#F4F1EA] tabular-nums">
                    ₹{buoy.amountPaise / 100}
                  </span>
                </div>
                <span className="text-xs font-medium text-[#8A93A0] group-hover:text-[#F4F1EA]">
                  {buoy.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. RECENT TRANSACTIONS (Clean Editorial Rows, Zero Bulk Cards) */}
      <div>
        <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-2">
          <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase">
            Recent Ebb & Flow
          </span>
          <span className="text-xs text-[#8A93A0] font-mono">
            {expenses.length} logs
          </span>
        </div>

        {expenses.length === 0 ? (
          <div className="py-12 text-center text-[#8A93A0] font-light text-sm">
            No expenses logged yet. Tap any buoy above to start.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {expenses.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex items-center justify-between transition-colors hover:bg-white/[0.02] px-1"
              >
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FFB020]/60 shrink-0" />
                  <div>
                    <h4 className="text-sm font-medium text-[#F4F1EA]">
                      {item.note || item.categoryId}
                    </h4>
                    <span className="text-[11px] font-mono text-[#8A93A0]">
                      {format(new Date(item.createdAt), 'hh:mm a • MMM d')}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="font-mono text-sm font-bold text-[#F4F1EA] tabular-nums">
                    -₹{(item.amountPaise / 100).toFixed(0)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
