import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Flame, Check, Plus, ArrowRight } from 'lucide-react';
import { db, getTodayDateISO } from '../../../db';
import type { Habit, HabitLog } from '../../../db/schema';
import { computeHabitStreaks } from '../lib/habitStreak';

interface HabitsRowWidgetProps {
  onNavigate?: () => void;
}

export const HabitsRowWidget: React.FC<HabitsRowWidgetProps> = ({ onNavigate }) => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);

  const [todayISO, setTodayISO] = useState<string>(() => getTodayDateISO());

  const loadData = async () => {
    setTodayISO(getTodayDateISO());
    try {
      const hList = await db.habits.toArray();
      const lList = await db.habitLogs.toArray();
      setHabits(hList.filter((h) => !h.archived));
      setLogs(lList);

      if (hList.length === 0) {
        await seedDefaultHabits();
      }
    } catch {
      // offline fallback
    }
  };

  const seedDefaultHabits = async () => {
    const demoHabits: Habit[] = [
      { id: 'h_water', name: 'Drink 2.5L Water', kind: 'count', target: 5, unit: 'glasses', schedule: { type: 'daily' }, icon: 'droplet', color: '#6AA9FF', sortOrder: 1, archived: false, createdAt: Date.now() },
      { id: 'h_read', name: 'DSA Revision (30m)', kind: 'duration', target: 30, unit: 'mins', schedule: { type: 'daily' }, icon: 'book', color: '#FFB020', sortOrder: 2, archived: false, createdAt: Date.now() },
      { id: 'h_walk', name: 'Evening Walk / Gym', kind: 'check', target: 1, schedule: { type: 'daily' }, icon: 'activity', color: '#3DDC97', sortOrder: 3, archived: false, createdAt: Date.now() },
      { id: 'h_sleep', name: 'Sleep Before 1 AM', kind: 'check', target: 1, schedule: { type: 'daily' }, icon: 'moon', color: '#FFC857', sortOrder: 4, archived: false, createdAt: Date.now() },
    ];
    await db.habits.bulkPut(demoHabits);
    loadData();
  };

  useEffect(() => {
    loadData();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') loadData();
    };
    window.addEventListener('focus', loadData);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', loadData);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handleToggle = async (habit: Habit) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }

    const existingLog = logs.find((l) => l.habitId === habit.id && l.dateISO === todayISO);
    const id = existingLog?.id || `${habit.id}_${todayISO}`;
    const nextCompleted = !(existingLog && existingLog.value > 0);

    await db.habitLogs.put({
      id,
      habitId: habit.id,
      dateISO: todayISO,
      value: nextCompleted ? (habit.target || 1) : 0,
      updatedAt: Date.now(),
    });

    loadData();
  };

  return (
    <div className="p-4 rounded-3xl bg-surface/70 border border-border backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-success/10 text-success">
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text">Daily Habits</h4>
            <p className="text-[11px] text-text-muted">Keep your hostel streaks alive</p>
          </div>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="p-1.5 rounded-lg text-text-muted hover:text-text transition-colors"
            aria-label="View habits"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Habit items */}
      <div className="grid grid-cols-2 gap-2">
        {habits.slice(0, 4).map((habit) => {
          const habitLogs = logs.filter((l) => l.habitId === habit.id);
          const streak = computeHabitStreaks(habit, habitLogs);
          const isDoneToday = streak.isCompletedToday;

          return (
            <motion.button
              key={habit.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => handleToggle(habit)}
              className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-2 ${
                isDoneToday
                  ? 'bg-success/10 border-success/30 text-text'
                  : 'bg-raised-surface/60 border-border/60 hover:border-border text-text'
              }`}
            >
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold block truncate">{habit.name}</span>
                <span className="text-[10px] text-text-muted flex items-center gap-1 mt-0.5 font-mono">
                  <Flame className={`w-3 h-3 ${isDoneToday ? 'text-warning fill-warning' : 'text-text-muted'}`} />
                  {streak.currentStreak}d streak
                </span>
              </div>

              {/* Check circle */}
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                  isDoneToday
                    ? 'bg-success border-success text-background'
                    : 'border-border-focus hover:border-primary'
                }`}
              >
                {isDoneToday && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
