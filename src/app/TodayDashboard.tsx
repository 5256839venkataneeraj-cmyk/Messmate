import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Search,
  CheckCircle2,
  Calendar,
  Clock,
  DollarSign,
  GraduationCap,
  UtensilsCrossed,
  ArrowRight,
} from 'lucide-react';
import { db } from '../db';
import type { TaskItem, Habit, HabitLog, Expense, ClassSlot, Course, Assignment } from '../db/schema';
import { computeDayScore } from '../lib/dayScore';
import { NowNextCard } from '../features/timetable/widgets/NowNextCard';
import { DeadlineRadarWidget } from '../features/assignments/widgets/DeadlineRadarWidget';
import { ExamChipWidget } from '../features/assignments/widgets/ExamChipWidget';
import { HabitsRowWidget } from '../features/habits/widgets/HabitsRowWidget';
import { TasksTodayWidget } from '../features/tasks/widgets/TasksTodayWidget';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';

export const TodayDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Data states for Day Score & Timeline
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [todaySpendPaise, setTodaySpendPaise] = useState<number>(0);
  const [safeDailyLimitPaise, setSafeDailyLimitPaise] = useState<number>(20000); // ₹200 default
  const [courses, setCourses] = useState<Course[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const todayISO = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const t = await db.tasks.toArray();
        const h = await db.habits.toArray();
        const hl = await db.habitLogs.toArray();
        const exp = await db.expenses.toArray();
        const c = await db.courses.toArray();
        const s = await db.classSlots.toArray();
        const a = await db.assignments.toArray();

        setTasks(t.filter((item) => !item.deletedAt));
        setHabits(h.filter((item) => !item.archived));
        setHabitLogs(hl);
        setCourses(c);
        setSlots(s);
        setAssignments(a);

        // Calculate today's spend
        const startOfToday = new Date().setHours(0, 0, 0, 0);
        const endOfToday = new Date().setHours(23, 59, 59, 999);
        const spentToday = exp
          .filter((e) => !e.deletedAt && e.createdAt >= startOfToday && e.createdAt <= endOfToday)
          .reduce((sum, e) => sum + e.amountPaise, 0);
        setTodaySpendPaise(spentToday);

        // Fetch user budget setting if available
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

  // Greeting based on time of day
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Keyboard shortcut Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="pb-28 pt-2 max-w-6xl mx-auto">
      {/* Top Bar with Greeting & Search */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </span>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-text">
            {greeting}, Scholar
          </h1>
        </div>

        {/* Global Search Button (on mobile/desktop) */}
        <button
          type="button"
          onClick={() => setIsSearchOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-surface border border-border hover:border-primary text-text-muted hover:text-text transition-all shadow-sm"
          title="Search anything (Cmd+K)"
        >
          <Search className="w-4 h-4 text-primary" />
          <span className="text-xs font-mono hidden sm:inline">Search OS</span>
          <kbd className="hidden sm:inline text-[9px] font-mono px-1.5 py-0.5 rounded bg-raised-surface border border-border/50 text-text-muted">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Responsive Grid Layout: 2 Columns on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Day Score Hero Card */}
          <div className="relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-surface to-raised-surface border border-primary/25 shadow-xl shadow-primary/5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-primary flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> TODAY'S BALANCE SCORE
                </span>
                <h3 className="font-display font-black text-4xl text-text mt-1">
                  {dayScore.score}
                  <span className="text-lg text-text-muted font-normal"> / 100</span>
                </h3>
                <p className="text-xs text-text-muted mt-1 max-w-sm">{dayScore.summary}</p>
              </div>

              {/* Circular Score Gauge */}
              <div className="relative flex items-center justify-center w-24 h-24 shrink-0">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-surface stroke-current"
                    strokeWidth="3.5"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-primary stroke-current"
                    strokeWidth="3.5"
                    strokeDasharray={`${dayScore.score}, 100`}
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-xs font-mono font-bold text-primary">
                    {dayScore.score >= 80 ? 'Zen' : dayScore.score >= 50 ? 'Steady' : 'Focus'}
                  </span>
                </div>
              </div>
            </div>

            {/* Breakdown Pills */}
            <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-border/50 text-[11px]">
              <div className="p-2.5 rounded-xl bg-surface/80 border border-border/50 text-center">
                <span className="text-text-muted block text-[10px]">Tasks</span>
                <strong className="text-info font-mono font-semibold text-xs">
                  {dayScore.tasksScore}%
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-surface/80 border border-border/50 text-center">
                <span className="text-text-muted block text-[10px]">Habits</span>
                <strong className="text-success font-mono font-semibold text-xs">
                  {dayScore.habitsScore}%
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-surface/80 border border-border/50 text-center">
                <span className="text-text-muted block text-[10px]">Budget</span>
                <strong className="text-primary font-mono font-semibold text-xs">
                  {dayScore.moneyScore}%
                </strong>
              </div>
            </div>
          </div>

          {/* Live NOW/NEXT Timetable Indicator */}
          <NowNextCard />

          {/* Deadline Radar */}
          <DeadlineRadarWidget onNavigate={() => navigate('/app/plan?tab=deadlines', { state: { tab: 'deadlines' } })} />
        </div>

        {/* Side Column (5 cols on lg) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Exam Chip Countdown */}
          <ExamChipWidget onNavigate={() => navigate('/app/plan?tab=exams', { state: { tab: 'exams' } })} />

          {/* Tasks Today Widget */}
          <TasksTodayWidget onNavigateToTasks={() => navigate('/app/plan?tab=tasks', { state: { tab: 'tasks' } })} />

          {/* Habits Row Widget */}
          <HabitsRowWidget onNavigate={() => navigate('/app/plan?tab=habits', { state: { tab: 'habits' } })} />
        </div>
      </div>

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={(route) => navigate(route)}
      />
    </div>
  );
};
