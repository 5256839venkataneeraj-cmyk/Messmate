import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Plus, Check, X } from 'lucide-react';
import { db } from '../../../db';
import type { Habit, HabitLog } from '../../../db/schema';
import { computeHabitStreaks } from '../lib/habitStreak';
import { triggerHaptic } from '../../../lib/haptics';

export const HabitsView: React.FC = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');

  const todayISO = new Date().toISOString().split('T')[0];

  const loadData = async () => {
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
  }, []);

  const handleToggle = async (habit: Habit) => {
    triggerHaptic(14);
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
      kind: 'check',
      target: 1,
      schedule: { type: 'daily' },
      icon: 'flame',
      color: '#34D399',
      sortOrder: habits.length + 1,
      archived: false,
      createdAt: Date.now(),
    });

    setNewHabitName('');
    setIsAddOpen(false);
    loadData();
  };

  // Last 14 days for glowing heatmap cells
  const last14Days: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last14Days.push(d.toISOString().split('T')[0]);
  }

  return (
    <div className="pb-16 pt-2">
      {/* Top Action */}
      <div className="flex items-center justify-between mb-6">
        <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase">
          Consistency Heatmap & Rings
        </span>
        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="pressable px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#F4F1EA] flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5 text-[#34D399]" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Add Habit Sheet */}
      <AnimatePresence>
        {isAddOpen && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleCreateHabit}
            className="mb-6 p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={newHabitName}
              onChange={(e) => setNewHabitName(e.target.value)}
              placeholder="e.g. 7 AM Gym, Drink 2L water..."
              className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[#F4F1EA] placeholder-[#8A93A0] outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="pressable px-4 py-1.5 rounded-full bg-[#34D399] text-black text-xs font-bold"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="p-1.5 rounded-full text-[#8A93A0] hover:text-[#F4F1EA]"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Habits List */}
      <div className="space-y-6">
        {habits.map((habit) => {
          const streak = computeHabitStreaks(habit, logs);
          const isDoneToday = logs.some(
            (l) => l.habitId === habit.id && l.dateISO === todayISO && l.value > 0
          );

          return (
            <div
              key={habit.id}
              className="py-4 border-b border-white/5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {/* Huge Interactive Completion Ring */}
                  <button
                    type="button"
                    onClick={() => handleToggle(habit)}
                    className={`pressable relative w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                      isDoneToday
                        ? 'bg-[#34D399] border-[#34D399] text-black shadow-[0_0_16px_rgba(52,211,153,0.4)]'
                        : 'border-white/20 hover:border-[#34D399]'
                    }`}
                  >
                    {isDoneToday ? (
                      <Check className="w-5 h-5 stroke-[3]" />
                    ) : (
                      <Flame className="w-4 h-4 text-[#8A93A0]" />
                    )}
                  </button>

                  <div>
                    <h3 className="text-base font-semibold tracking-tight text-[#F4F1EA]">
                      {habit.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs font-mono font-bold text-[#FFB020] flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 fill-[#FFB020]" />
                        {streak.currentStreak} day streak
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-sm font-mono font-bold text-[#34D399] tabular-nums">
                    {streak.rate30Days}%
                  </span>
                  <span className="text-[10px] font-mono text-[#8A93A0] block">
                    30d rate
                  </span>
                </div>
              </div>

              {/* 14-Day Glowing Heatmap Cells */}
              <div className="flex items-center gap-1.5 pt-1">
                {last14Days.map((dateStr) => {
                  const hasLog = logs.some(
                    (l) => l.habitId === habit.id && l.dateISO === dateStr && l.value > 0
                  );
                  return (
                    <div
                      key={dateStr}
                      className={`flex-1 h-3 rounded-sm transition-all ${
                        hasLog
                          ? 'bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.6)]'
                          : 'bg-white/5'
                      }`}
                      title={`${dateStr}: ${hasLog ? 'Done' : 'Missed'}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
