import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Sparkles, ArrowRight, Check, Flame } from 'lucide-react';
import { db } from '../db';
import type { TaskItem, Habit, HabitLog, ClassSlot, Course, Assignment, Exam } from '../db/schema';
import { computeDayScore } from '../lib/dayScore';
import { triggerHaptic } from '../lib/haptics';

export const TodayDashboard: React.FC = () => {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [todaySpendPaise, setTodaySpendPaise] = useState<number>(0);
  const [safeDailyLimitPaise, setSafeDailyLimitPaise] = useState<number>(20000);
  const [courses, setCourses] = useState<Course[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  const todayISO = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const loadData = async () => {
      try {
        const t = await db.tasks.toArray();
        const h = await db.habits.toArray();
        const hl = await db.habitLogs.toArray();
        const exp = await db.expenses.toArray();
        const c = await db.courses.toArray();
        const s = await db.classSlots.toArray();
        const a = await db.assignments.toArray();
        const e = await db.exams.toArray();

        setTasks(t.filter((item) => !item.deletedAt));
        setHabits(h.filter((item) => !item.archived));
        setHabitLogs(hl);
        setCourses(c);
        setSlots(s);
        setAssignments(a);
        setExams(e);

        const startOfToday = new Date().setHours(0, 0, 0, 0);
        const endOfToday = new Date().setHours(23, 59, 59, 999);
        const spentToday = exp
          .filter((item) => !item.deletedAt && item.createdAt >= startOfToday && item.createdAt <= endOfToday)
          .reduce((sum, item) => sum + item.amountPaise, 0);
        setTodaySpendPaise(spentToday);

        const budgetSetting = await db.settings.get('monthlyBudget');
        if (budgetSetting && typeof budgetSetting.value === 'number') {
          const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
          setSafeDailyLimitPaise(Math.round((budgetSetting.value * 100) / daysInMonth));
        }
      } catch {
        // local-first fallback
      }
    };
    loadData();
  }, []);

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

  const hour = new Date().getHours();
  const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  // Toggle habit tap with tactile feedback
  const handleToggleHabit = async (habitId: string) => {
    triggerHaptic(12);
    const existing = habitLogs.find((l) => l.habitId === habitId && l.dateISO === todayISO);
    const nextVal = existing && existing.value > 0 ? 0 : 1;

    if (existing) {
      await db.habitLogs.update(existing.id, { value: nextVal, updatedAt: Date.now() });
    } else {
      await db.habitLogs.add({
        id: `hl_${Date.now()}`,
        habitId,
        dateISO: todayISO,
        value: 1,
        updatedAt: Date.now(),
      });
    }

    const hl = await db.habitLogs.toArray();
    setHabitLogs(hl);
  };

  // Dayline schedule items for today
  const daylineItems = [
    { time: '08:30', title: 'Data Structures & Algorithms', detail: 'Prof. Sharma • Room 304', color: '#38BDF8', done: hour >= 10 },
    { time: '11:15', title: 'Database Management Systems', detail: 'Lab Complex 2 • Hall B', color: '#FFB020', done: hour >= 13 },
    { time: '13:00', title: 'Hostel Mess Lunch', detail: 'North Wing • Special Thali', color: '#34D399', done: hour >= 14 },
    { time: '15:30', title: 'Computer Networks Seminar', detail: 'Auditorium • Guest Lecture', color: '#A78BFA', done: hour >= 17 },
    { time: '19:30', title: 'Dinner & Study Group', detail: 'Library Floor 3', color: '#FF4D36', done: false },
  ];

  return (
    <div className="relative pt-2 pb-16">
      {/* Living Sky Ambient Gradient Overlay */}
      <div
        aria-hidden="true"
        className="absolute -top-12 left-0 right-0 h-[380px] pointer-events-none -z-10 bg-[radial-gradient(ellipse_at_top,#102A45_0%,#0A121D_45%,transparent_75%)] opacity-70"
      />

      {/* 1. EDITORIAL GREETING */}
      <div className="mb-8">
        <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase block mb-1">
          {format(new Date(), 'EEEE • MMMM d')}
        </span>
        <h1 className="text-4xl sm:text-5xl font-extralight tracking-tight leading-[0.95] text-[var(--color-text)]">
          Good {timeOfDay}, <br />
          <span className="font-extrabold text-[#F4F1EA]">Scholar.</span>
        </h1>
      </div>

      {/* 2. HERO DAY SCORE RING (Freestanding, No Card Container) */}
      <div className="py-4 mb-8 flex items-center justify-between border-y border-white/5">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[#FFB020] text-xs font-mono font-bold tracking-wider uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Balance Score</span>
          </div>
          <p className="text-xs text-[#8A93A0] font-light max-w-[210px] leading-relaxed">
            {dayScore.summary}
          </p>

          <div className="flex items-center gap-3 pt-2">
            <span className="text-[10px] font-mono text-[#38BDF8]">
              Tasks {dayScore.tasksScore}%
            </span>
            <span className="text-[10px] font-mono text-[#34D399]">
              Habits {dayScore.habitsScore}%
            </span>
            <span className="text-[10px] font-mono text-[#FFB020]">
              Budget {dayScore.moneyScore}%
            </span>
          </div>
        </div>

        {/* Circular Progress Gauge */}
        <div className="relative flex items-center justify-center w-24 h-24 shrink-0">
          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-white/5 stroke-current"
              strokeWidth="3.2"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              className="text-[#FFB020] stroke-current transition-all duration-700 ease-out"
              strokeWidth="3.2"
              strokeDasharray={`${dayScore.score}, 100`}
              strokeLinecap="round"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <div className="absolute text-center flex flex-col items-center">
            <span className="font-extrabold text-2xl tabular-nums leading-none text-[#F4F1EA]">
              {dayScore.score}
            </span>
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#FFB020] mt-0.5 font-bold">
              {dayScore.score >= 80 ? 'Zen' : dayScore.score >= 50 ? 'Steady' : 'Focus'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. HABIT STREAK ROW (Floating Pills) */}
      {habits.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#FFB020]" />
              Daily Habits
            </span>
            <button
              type="button"
              onClick={() => navigate('/app/plan')}
              className="text-[11px] font-mono text-[#8A93A0] hover:text-[#FFB020] flex items-center gap-1"
            >
              All <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none">
            {habits.slice(0, 4).map((h) => {
              const isDone = habitLogs.some((l) => l.habitId === h.id && l.dateISO === todayISO && l.value > 0);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleToggleHabit(h.id)}
                  className={`pressable shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full border transition-all ${
                    isDone
                      ? 'bg-[#34D399]/15 border-[#34D399]/40 text-[#34D399]'
                      : 'bg-white/5 border-white/10 text-[#8A93A0] hover:text-[#F4F1EA]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center border text-[9px] ${
                      isDone ? 'bg-[#34D399] text-black border-[#34D399]' : 'border-current'
                    }`}
                  >
                    {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span className="text-xs font-medium tracking-tight">{h.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. THE DAYLINE (Big Numerals, Glowing NOW Line, No Cards) */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-6">
          <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase">
            Dayline Schedule
          </span>
          <span className="text-[11px] font-mono text-[#38BDF8] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-ping" />
            {format(new Date(), 'hh:mm a')}
          </span>
        </div>

        <div className="relative pl-2">
          {/* Vertical connecting spine */}
          <div className="absolute top-2 bottom-2 left-[58px] w-px bg-white/10" />

          {/* Glowing Laser NOW Line */}
          <div
            className="relative py-2.5 flex items-center gap-3 my-2"
            style={{
              transform: `translateY(${Math.min(220, Math.max(0, (hour - 8) * 28))}px)`,
            }}
          >
            <div className="w-[52px] text-right font-mono text-[10px] font-bold text-[#38BDF8] tracking-wider">
              NOW
            </div>
            <div className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] shadow-[0_0_12px_#38BDF8] shrink-0" />
            <div className="flex-1 h-px bg-gradient-to-r from-[#38BDF8] to-transparent shadow-[0_0_8px_#38BDF8]" />
          </div>

          {/* Schedule Rows */}
          <div className="space-y-6">
            {daylineItems.map((item, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-4 transition-opacity duration-300 ${
                  item.done ? 'opacity-40' : 'opacity-100'
                }`}
              >
                {/* Big Time Numeral on left */}
                <div className="w-[52px] pt-0.5 text-right font-mono text-sm font-semibold tracking-tight text-[#8A93A0] tabular-nums">
                  {item.time}
                </div>

                {/* Accent Color Bar */}
                <div
                  className="w-1 self-stretch rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />

                {/* Event Typography */}
                <div className="flex-1 pb-1">
                  <h3 className="text-sm font-semibold text-[#F4F1EA] tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#8A93A0] font-light mt-0.5">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. URGENT EXAM BANNER (If Any) */}
      {exams.length > 0 && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            triggerHaptic(10);
            navigate('/app/plan');
          }}
          className="pressable mt-4 p-4 rounded-2xl bg-gradient-to-r from-[#140705] to-[#1F0C08] border border-[#FF4D36]/30 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF4D36] animate-pulse" />
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#FF4D36] font-bold block">
                EXAM COUNTDOWN
              </span>
              <h4 className="text-sm font-extrabold text-[#F4F1EA]">
                {exams[0].courseId || 'Semester Finals'}
              </h4>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#FF4D36]" />
        </div>
      )}
    </div>
  );
};
