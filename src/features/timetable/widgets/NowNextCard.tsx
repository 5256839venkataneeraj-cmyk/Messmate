import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Clock, MapPin, Check, X } from 'lucide-react';
import { computeNextEventCountdown, formatDuration, formatMinutesToTime, type TimeSlot } from '../../../lib/countdown';
import { db, getTodayDateISO } from '../../../db';
import type { ClassSlot, Course, AttendanceStatus } from '../../../db/schema';
import { subscribeToTimetableChanges } from '../lib/timetableStorage';

export const NowNextCard: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [markedToday, setMarkedToday] = useState<Record<string, AttendanceStatus>>({});

  useEffect(() => {
    const loadData = async () => {
      try {
        const todayISO = getTodayDateISO();
        const [cList, sList, todayAtt] = await Promise.all([
          db.courses.toArray(),
          db.classSlots.toArray(),
          db.attendance.where('dateISO').equals(todayISO).toArray(),
        ]);
        setCourses(cList);
        setSlots(sList);
        const restored: Record<string, AttendanceStatus> = {};
        for (const rec of todayAtt) {
          restored[rec.slotId] = rec.status;
        }
        setMarkedToday(restored);
      } catch {
        // offline fallback
      }
    };
    loadData();

    // Subscribe to timetable persistence changes (save, replace, delete, multi-tab)
    const unsubscribe = subscribeToTimetableChanges(() => {
      loadData();
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setCurrentTime(new Date());
        loadData();
      }
    };
    window.addEventListener('focus', loadData);
    document.addEventListener('visibilitychange', onVisibility);

    // Live clock update every 15 seconds
    let lastDateISO = getTodayDateISO();
    const interval = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      const nextDateISO = getTodayDateISO(now);
      if (nextDateISO !== lastDateISO) {
        lastDateISO = nextDateISO;
        loadData();
      }
    }, 15000);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', loadData);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(interval);
    };
  }, []);

  // Map ClassSlots to TimeSlots for the countdown engine
  const timeSlots: TimeSlot[] = slots.map((s) => {
    const course = courses.find((c) => c.id === s.courseId);
    return {
      id: s.id,
      weekday: s.weekday,
      startMin: s.startMin,
      endMin: s.endMin,
      name: course ? `${course.code || ''} – ${course.name}` : 'Class',
      location: s.room || course?.room,
    };
  });

  const countdown = computeNextEventCountdown(timeSlots, currentTime);

  const handleMark = async (slotId: string, status: AttendanceStatus) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }
    const todayISO = getTodayDateISO();
    const id = `att_${todayISO}_${slotId}`;
    await db.attendance.put({
      id,
      slotId,
      dateISO: todayISO,
      status,
    });
    setMarkedToday((prev) => ({ ...prev, [slotId]: status }));
  };

  if (slots.length === 0) {
    return (
      <div className="p-4 rounded-3xl cosmic-glass-card">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-secondary/15 text-secondary shadow-[0_0_12px_var(--color-secondary-glow)]">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text">No celestial classes scheduled</h4>
            <p className="text-xs text-muted mt-0.5">Map your timetable in Plan → Schedule</p>
          </div>
        </div>
      </div>
    );
  }

  // Active in class
  if (countdown.state === 'active' && countdown.item) {
    const totalDuration = (countdown.item.endMin - countdown.item.startMin) * 60;
    const progress = Math.min(100, Math.max(0, ((totalDuration - countdown.secondsRemaining) / totalDuration) * 100));

    return (
      <div className="relative overflow-hidden p-5 rounded-3xl cosmic-glass-card border border-primary/40 shadow-lg shadow-primary/10 animate-cosmic-live">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-secondary"></span>
            </span>
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-secondary">
              ✦ NOW IN CLASS
            </span>
          </div>
          <span className="text-xs font-mono font-semibold text-text">
            {formatDuration(countdown.secondsRemaining)} left
          </span>
        </div>

        <h3 className="font-display font-bold text-lg text-text truncate">
          {countdown.item.name}
        </h3>

        {countdown.item.location && (
          <p className="flex items-center gap-1.5 text-xs text-muted mt-1">
            <MapPin className="w-3.5 h-3.5 text-primary" /> {countdown.item.location}
          </p>
        )}

        {/* Progress bar */}
        <div className="mt-4 w-full h-2 rounded-full bg-black/40 border border-white/10 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-primary to-secondary rounded-full shadow-[0_0_10px_var(--color-primary)]"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>

        {/* Attendance quick mark */}
        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
          <span className="text-xs text-muted">Attendance:</span>
          {markedToday[countdown.item.id] ? (
            <span className="text-xs font-mono font-semibold text-safe capitalize">
              ✓ Marked {markedToday[countdown.item.id]}
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleMark(countdown.item!.id, 'present')}
                className="px-3 py-1 rounded-xl bg-safe/15 hover:bg-safe/25 text-safe text-xs font-semibold flex items-center gap-1 transition-colors border border-safe/20"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" /> Present
              </button>
              <button
                type="button"
                onClick={() => handleMark(countdown.item!.id, 'absent')}
                className="px-3 py-1 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold flex items-center gap-1 transition-colors border border-rose-500/20"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" /> Bunk
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Upcoming later today
  if (countdown.state === 'upcoming' && countdown.item) {
    return (
      <div className="p-4 rounded-3xl cosmic-glass-card">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-primary" /> NEXT CLASS
          </span>
          <span className="text-xs font-mono font-bold text-accent">
            in {formatDuration(countdown.secondsUntilStart)}
          </span>
        </div>

        <h4 className="font-display font-semibold text-text text-base truncate">
          {countdown.item.name}
        </h4>

        <div className="flex items-center gap-3 mt-1.5 text-xs text-muted">
          <span>{formatMinutesToTime(countdown.item.startMin)} - {formatMinutesToTime(countdown.item.endMin)}</span>
          {countdown.item.location && (
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-primary" /> {countdown.item.location}
            </span>
          )}
        </div>
      </div>
    );
  }

  // No more classes today
  return (
    <div className="p-4 rounded-3xl cosmic-glass-card">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted">TIMETABLE</span>
          <h4 className="font-medium text-text text-sm mt-0.5">Orbit complete for today</h4>
          <p className="text-xs text-muted mt-0.5">Rest up or tackle pending academic research</p>
        </div>
        <div className="p-2.5 rounded-2xl bg-safe/15 text-safe shadow-[0_0_12px_rgba(52,211,153,0.3)]">
          <Check className="w-5 h-5 stroke-[2.5]" />
        </div>
      </div>
    </div>
  );
};
