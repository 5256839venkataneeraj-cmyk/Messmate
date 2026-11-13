import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Search,
  CheckCircle2,
  Clock,
  ArrowRight,
  Flame,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { db } from '../db';
import type { TaskItem, Habit, HabitLog, Expense, ClassSlot, Course, Assignment } from '../db/schema';
import { computeDayScore } from '../lib/dayScore';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { hapticSuccess } from '../lib/haptics';

export const TodayDashboard: React.FC = () => {
  const navigate = useNavigate();

  // Data states
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [todaySpendPaise, setTodaySpendPaise] = useState<number>(0);
  const [safeDailyLimitPaise, setSafeDailyLimitPaise] = useState<number>(20000);
  const [courses, setCourses] = useState<Course[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const todayISO = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [t, h, hl, exp, c, s, a] = await Promise.all([
          db.tasks.toArray(),
          db.habits.toArray(),
          db.habitLogs.toArray(),
          db.expenses.toArray(),
          db.courses.toArray(),
          db.classSlots.toArray(),
          db.assignments.toArray(),
        ]);

        setTasks(t.filter((item) => !item.deletedAt));
        setHabits(h.filter((item) => !item.archived));
        setHabitLogs(hl);
        setCourses(c);
        setSlots(s);
        setAssignments(a);

        const startOfToday = new Date().setHours(0, 0, 0, 0);
        const endOfToday = new Date().setHours(23, 59, 59, 999);
        const spentToday = exp
          .filter((e) => !e.deletedAt && e.createdAt >= startOfToday && e.createdAt <= endOfToday)
          .reduce((sum, e) => sum + e.amountPaise, 0);
        setTodaySpendPaise(spentToday);

        const budgetSetting = await db.settings.get('monthlyBudget');
        if (budgetSetting && typeof budgetSetting.value === 'number') {
          const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
          setSafeDailyLimitPaise(Math.round((budgetSetting.value * 100) / daysInMonth));
        }
      } catch {
        // offline fallback
      }
    };

    loadDashboardData();
  }, []);

  // Compute 0-100 Day Score
  const dayScore = useMemo(() => {
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const endOfToday = new Date().setHours(23, 59, 59, 999);

    const todayTasks = tasks.filter((t) => !t.dueAt || (t.dueAt >= startOfToday && t.dueAt <= endOfToday));
    const completedTasks = todayTasks.filter((t) => t.status === 'done').length;

    const completedHabits = habits.filter((h) => {
      const log = habitLogs.find((l) => l.habitId === h.id && l.dateISO === todayISO);
      return log && log.value > 0;
    }).length;

    return computeDayScore({
      tasksCompleted: completedTasks,
      tasksTotalDue: todayTasks.length,
      habitsCompleted: completedHabits,
      habitsScheduled: habits.length,
      todaySpendPaise,
      safeDailyPaise: safeDailyLimitPaise,
    });
  }, [tasks, habits, habitLogs, todaySpendPaise, safeDailyLimitPaise, todayISO]);

  // Greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Toggle task complete inline
  const handleToggleTask = async (task: TaskItem) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    hapticSuccess();
    await db.tasks.update(task.id, {
      status: nextStatus,
      completedAt: nextStatus === 'done' ? Date.now() : undefined,
    });
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );
  };

  // Dayline items: unified events of the day
  const daylineItems = useMemo(() => {
    const list: Array<{
      time: string;
      title: string;
      subtitle: string;
      color: string;
      isDone?: boolean;
      action?: () => void;
    }> = [];

    // Classes for today (e.g. current day of week)
    const dayOfWeek = new Date().getDay(); // 0 is Sunday
    const todaySlots = slots.filter((s) => s.weekday === dayOfWeek);
    todaySlots.forEach((slot) => {
      const course = courses.find((c) => c.id === slot.courseId);
      const startH = Math.floor(slot.startMin / 60).toString().padStart(2, '0');
      const startM = (slot.startMin % 60).toString().padStart(2, '0');
      const endH = Math.floor(slot.endMin / 60).toString().padStart(2, '0');
      const endM = (slot.endMin % 60).toString().padStart(2, '0');
      const timeStr = `${startH}:${startM}`;
      list.push({
        time: timeStr,
        title: course ? course.name : 'Class Lecture',
        subtitle: `${slot.room || 'Hall'} · ${startH}:${startM} - ${endH}:${endM}`,
        color: '#569AFF',
      });
    });

    // Today's tasks
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const endOfToday = new Date().setHours(23, 59, 59, 999);
    tasks
      .filter((t) => !t.dueAt || (t.dueAt >= startOfToday && t.dueAt <= endOfToday))
      .forEach((t) => {
        list.push({
          time: t.dueAt ? format(new Date(t.dueAt), 'HH:mm') : 'Anytime',
          title: t.title,
          subtitle: t.status === 'done' ? 'Completed' : 'Task to finish',
          color: t.priority === 'high' ? '#FF5D5D' : '#FFB020',
          isDone: t.status === 'done',
          action: () => handleToggleTask(t),
        });
      });

    // Sort by time
    list.sort((a, b) => a.time.localeCompare(b.time));

    // Fallback if empty day
    if (list.length === 0) {
      list.push(
        {
          time: '08:30',
          title: 'Campus Day Begins',
          subtitle: 'Check timetable and assignments',
          color: '#569AFF',
        },
        {
          time: '12:30',
          title: 'Lunch Break & Quick Log',
          subtitle: 'Keep spend under daily allowance',
          color: '#FFB020',
        },
        {
          time: '18:00',
          title: 'Evening Study & Review',
          subtitle: 'Review deadlines in Plan hub',
          color: '#3DDC97',
        }
      );
    }
    return list;
  }, [slots, courses, tasks]);

  // Current time ratio for glowing NOW line (0.0 to 1.0)
  const currentHour = new Date().getHours() + new Date().getMinutes() / 60;
  const nowPercent = Math.min(Math.max(((currentHour - 7) / 16) * 100, 10), 90);

  return (
    <div className="relative min-h-screen px-5 pt-6 pb-24 text-[var(--color-text)]">
      {/* 1. Full-Bleed Living Sky Background */}
      <div className="absolute inset-0 -z-10 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-gradient-to-br from-[#FF8E72]/15 via-[#569AFF]/10 to-transparent blur-3xl" />
        <div className="absolute top-1/2 -right-32 w-80 h-80 rounded-full bg-gradient-to-tr from-[#3DDC97]/10 via-[#FFB020]/8 to-transparent blur-3xl" />
      </div>

      {/* 2. Top Editorial Greeting with Huge Light Weight */}
      <header className="mb-8">
        <span className="text-[11px] font-mono tracking-widest uppercase text-[var(--color-muted)]">
          {format(new Date(), 'EEEE · MMMM d')}
        </span>
        <h1 className="mt-1 font-extralight text-4xl sm:text-5xl tracking-tight text-[var(--color-text)] leading-tight">
          {greeting},
          <br />
          <span className="font-extrabold text-[var(--color-text)]">Scholar.</span>
        </h1>
      </header>

      {/* 3. Hero Day Score Ring (Oversized, Radial Aura, No Generic Card Box) */}
      <section className="relative my-8 flex items-center justify-between p-6 rounded-[28px] bg-gradient-to-b from-white/[0.04] to-transparent border border-white/[0.08] backdrop-blur-xl shadow-2xl">
        <div className="max-w-[200px]">
          <span className="text-[10px] font-mono tracking-widest uppercase text-[var(--color-primary)] font-bold flex items-center gap-1.5">
            <Sparkles size={12} />
            DAY BALANCE
          </span>
          <div className="mt-2 text-5xl font-black font-display tracking-tight tabular-nums">
            {dayScore.score}
            <span className="text-xl font-light text-[var(--color-muted)]"> /100</span>
          </div>
          <p className="mt-2 text-xs font-light text-[var(--color-muted)] leading-relaxed">
            {dayScore.summary}
          </p>
        </div>

        {/* Circular Progress Gauge */}
        <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-white/10 stroke-current"
              strokeWidth="3.5"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              className="stroke-current text-[var(--color-primary)] transition-all duration-1000 ease-[var(--ease-out-expo)]"
              strokeWidth="3.5"
              strokeDasharray={`${dayScore.score}, 100`}
              strokeLinecap="round"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              style={{ filter: 'drop-shadow(0 0 12px rgba(255,176,32,0.6))' }}
            />
          </svg>
          <div className="absolute text-center">
            <span className="text-xs font-mono font-bold uppercase text-[var(--color-primary)]">
              {dayScore.score >= 80 ? 'Optimal' : dayScore.score >= 50 ? 'Steady' : 'Alert'}
            </span>
          </div>
        </div>
      </section>

      {/* 4. Quick Highlights: Streaks & Budget Burn Strip */}
      <section className="grid grid-cols-2 gap-3 mb-10">
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FF5238]/15 border border-[#FF5238]/30 flex items-center justify-center text-[#FF5238]">
            <Flame size={18} />
          </div>
          <div>
            <div className="text-[10px] font-mono text-[var(--color-muted)] uppercase">STREAK</div>
            <div className="text-sm font-bold font-mono">12 Days Active</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#3DDC97]/15 border border-[#3DDC97]/30 flex items-center justify-center text-[#3DDC97]">
            <Sparkles size={18} />
          </div>
          <div>
            <div className="text-[10px] font-mono text-[var(--color-muted)] uppercase">SAFE LIMIT</div>
            <div className="text-sm font-bold font-mono tabular-nums">
              ₹{Math.round(safeDailyLimitPaise / 100)} /day
            </div>
          </div>
        </div>
      </section>

      {/* 5. The Dayline: Pure Typography, Glowing NOW Line, Large Numerals */}
      <section className="relative">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-extrabold font-display tracking-tight">The Dayline</h2>
          <span className="text-xs font-mono text-[var(--color-muted)]">Chronological Flow</span>
        </div>

        <div className="relative pl-2">
          {/* Glowing NOW Line Overlay */}
          <div
            className="absolute left-0 right-0 h-0.5 bg-[var(--color-primary)] z-20 flex items-center justify-end pr-2 transition-all duration-500"
            style={{
              top: `${nowPercent}%`,
              boxShadow: '0 0 16px var(--color-primary)',
            }}
          >
            <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-[var(--color-primary)] text-black">
              NOW
            </span>
          </div>

          {/* Timeline Row Stream */}
          <div className="space-y-6 relative border-l border-white/[0.08] ml-14 pl-6">
            {daylineItems.map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="relative group cursor-pointer"
                onClick={item.action}
              >
                {/* Large time numeral pinned on left */}
                <span className="absolute -left-[5.5rem] top-0 w-12 text-right font-mono text-sm font-extrabold text-[var(--color-muted)] group-hover:text-white transition-colors tabular-nums">
                  {item.time}
                </span>

                {/* Vertical Color indicator dot */}
                <span
                  className="absolute -left-[1.85rem] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-[var(--color-bg)] transition-transform group-hover:scale-125"
                  style={{ backgroundColor: item.color }}
                />

                {/* Event Typography details (No card background) */}
                <div className="pb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-base font-bold tracking-tight transition-all ${
                        item.isDone ? 'line-through opacity-40' : 'text-white'
                      }`}
                    >
                      {item.title}
                    </span>
                    {item.isDone && <CheckCircle2 size={14} className="text-[#3DDC97]" />}
                  </div>
                  <p className="text-xs font-light text-[var(--color-muted)] mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Footer Link to Full Plan Hub */}
      <div className="mt-12 text-center">
        <button
          onClick={() => navigate('/app/plan')}
          className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[var(--color-primary)] hover:underline active:scale-95 transition-transform"
        >
          View Full Plan & Deadlines
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default TodayDashboard;
