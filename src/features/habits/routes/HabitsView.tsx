import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Flame,
  Plus,
  Check,
  TrendingUp,
  Sparkles,
  Award,
  Calendar,
  X,
  UploadCloud,
} from 'lucide-react';
import { db, getTodayDateISO } from '../../../db';
import type { Habit, HabitLog, HabitKind } from '../../../db/schema';
import { computeHabitStreaks } from '../lib/habitStreak';
import { UploadModal } from '../../../components/upload/UploadModal';

export const HabitsView: React.FC = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [habitKind, setHabitKind] = useState<HabitKind>('check');

  const [todayISO, setTodayISO] = useState<string>(() => getTodayDateISO());

  const loadData = async () => {
    setTodayISO(getTodayDateISO());
    try {
      const h = await db.habits.toArray();
      const l = await db.habitLogs.toArray();
      setHabits(h.filter((item) => !item.archived));
      setLogs(l);
    } catch {
      // offline fallback
    }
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

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;

    const id = `habit_${Date.now()}`;
    await db.habits.add({
      id,
      name: newHabitName.trim(),
      kind: habitKind,
      target: 1,
      schedule: { type: 'daily' },
      icon: 'flame',
      color: '#FFB020',
      sortOrder: habits.length + 1,
      archived: false,
      createdAt: Date.now(),
    });

    setNewHabitName('');
    setIsAddOpen(false);
    loadData();
  };

  // Generate last 14 days for mini history dots
  const last14Days: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last14Days.push(getTodayDateISO(d));
  }

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl text-text">Habit Streaks</h1>
          <p className="text-xs text-text-muted mt-0.5">Build hostel discipline & consistency</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-border hover:border-accent-mint/50 text-xs font-semibold text-text hover:text-accent-mint transition-colors shadow-sm"
          >
            <UploadCloud className="w-4 h-4 text-accent-mint" />
            Upload
          </button>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-background font-semibold text-xs hover:bg-primary-hover shadow-lg shadow-primary/20 transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            New Habit
          </button>
        </div>
      </div>

      {habits.length === 0 && (
        <div className="py-12 text-center rounded-3xl bg-surface/30 border border-dashed border-border mb-6">
          <Flame className="w-8 h-8 text-accent-mint/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-text">No habits tracked yet</p>
          <p className="text-xs text-text-muted mt-1">Upload a photo of your habit tracker journal or routine checklist.</p>
          <div className="flex items-center justify-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-accent-mint/10 border border-accent-mint/25 hover:bg-accent-mint/20 text-xs font-semibold text-accent-mint inline-flex items-center gap-1.5 transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Upload Habits
            </button>
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-surface border border-border hover:border-primary/50 text-xs font-semibold text-text inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-primary" />
              New Habit
            </button>
          </div>
        </div>
      )}

      {/* Habit List */}
      <div className="space-y-3">
        {habits.map((habit) => {
          const habitLogs = logs.filter((l) => l.habitId === habit.id);
          const streak = computeHabitStreaks(habit, habitLogs);
          const isDoneToday = streak.isCompletedToday;

          return (
            <motion.div
              key={habit.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-3xl border transition-all ${
                isDoneToday
                  ? 'bg-success/5 border-success/30'
                  : 'bg-surface/70 border-border hover:border-border-focus'
              } backdrop-blur-md`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-semibold text-base text-text truncate">
                      {habit.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 mt-1.5 text-xs">
                    <span className="flex items-center gap-1 text-warning font-mono font-semibold">
                      <Flame className="w-3.5 h-3.5 fill-warning text-warning" />
                      {streak.currentStreak} day streak
                    </span>
                    <span className="text-text-muted font-mono">
                      Best: {streak.bestStreak}d
                    </span>
                    <span className="text-text-muted font-mono">
                      {streak.rate30Days}% (30d)
                    </span>
                  </div>
                </div>

                {/* Big 1-tap check circle */}
                <button
                  type="button"
                  onClick={() => handleToggle(habit)}
                  className={`w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all ${
                    isDoneToday
                      ? 'bg-success border-success text-background shadow-md shadow-success/20'
                      : 'border-border-focus hover:border-primary hover:bg-primary/10 text-text-muted'
                  }`}
                >
                  {isDoneToday ? (
                    <Check className="w-5 h-5 stroke-[3]" />
                  ) : (
                    <Plus className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* 14-day history dots */}
              <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono text-text-muted">14d history:</span>
                <div className="flex items-center gap-1.5">
                  {last14Days.map((dateStr) => {
                    const log = habitLogs.find((l) => l.dateISO === dateStr);
                    const completed = log && log.value > 0;
                    const isToday = dateStr === todayISO;

                    return (
                      <div
                        key={dateStr}
                        title={dateStr}
                        className={`w-3.5 h-3.5 rounded-md transition-all ${
                          completed
                            ? 'bg-success'
                            : 'bg-raised-surface border border-border/60'
                        } ${isToday ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface' : ''}`}
                      />
                    );
                  })}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* New Habit Modal */}
      <AnimatePresence>
        {isAddOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="fixed inset-0" onClick={() => setIsAddOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md bg-surface border border-border rounded-3xl p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-border/50">
                <h3 className="font-display font-semibold text-text text-base">New Habit</h3>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="p-1 rounded-full text-text-muted hover:text-text"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateHabit} className="mt-4 space-y-4">
                <div>
                  <label className="text-xs text-text-muted block mb-1">Habit Name</label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="e.g. Read 20 pages, Gym, Meditate"
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    className="w-full bg-raised-surface border border-border focus:border-primary rounded-xl px-4 py-2.5 text-xs text-text focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/50">
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newHabitName.trim()}
                    className="px-5 py-2 text-xs font-semibold rounded-xl bg-primary text-background hover:bg-primary-hover disabled:opacity-50"
                  >
                    Create Habit
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        tab="habits"
        tabTitle="Habits"
        onSaveSuccess={loadData}
      />
    </div>
  );
};
