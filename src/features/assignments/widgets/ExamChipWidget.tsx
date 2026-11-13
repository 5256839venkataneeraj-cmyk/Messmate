import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, ArrowRight, Calendar, MapPin } from 'lucide-react';
import { db } from '../../../db';
import type { Exam, Course } from '../../../db/schema';
import { format } from 'date-fns';

interface ExamChipWidgetProps {
  onNavigate?: () => void;
}

export const ExamChipWidget: React.FC<ExamChipWidgetProps> = ({ onNavigate }) => {
  const [nextExam, setNextExam] = useState<Exam | null>(null);
  const [course, setCourse] = useState<Course | null>(null);

  useEffect(() => {
    const loadNextExam = async () => {
      try {
        const exams = await db.exams.toArray();
        const future = exams
          .filter((e) => e.dateTime > Date.now())
          .sort((a, b) => a.dateTime - b.dateTime);

        if (future.length > 0) {
          const first = future[0];
          setNextExam(first);
          if (first.courseId) {
            const c = await db.courses.get(first.courseId);
            if (c) setCourse(c);
          }
        }
      } catch {
        // offline fallback
      }
    };
    loadNextExam();
  }, []);

  if (!nextExam) {
    return null;
  }

  const daysLeft = Math.ceil((nextExam.dateTime - Date.now()) / (1000 * 60 * 60 * 24));
  const syllabus = nextExam.syllabus?.length > 0
    ? Math.round((nextExam.syllabus.filter((s) => s.done).length / nextExam.syllabus.length) * 100)
    : 0;

  return (
    <div
      onClick={onNavigate}
      className="cursor-pointer p-4 rounded-3xl bg-gradient-to-br from-raised-surface to-surface border border-warning/30 hover:border-warning/50 transition-all shadow-lg shadow-warning/5"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-warning flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4" /> EXAM COUNTDOWN
        </span>
        <span className="text-xs font-mono font-bold text-text">
          {daysLeft <= 0 ? 'Today!' : `${daysLeft} days left`}
        </span>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-display font-semibold text-text text-sm">
            {course?.code ? `${course.code}: ` : ''}{nextExam.title}
          </h4>
          <p className="text-[11px] text-text-muted mt-0.5 flex items-center gap-2">
            <span>{format(new Date(nextExam.dateTime), 'EEE, MMM d • h:mm a')}</span>
            {nextExam.venue && (
              <span className="flex items-center gap-0.5">
                <MapPin className="w-3 h-3 text-warning" /> {nextExam.venue}
              </span>
            )}
          </p>
        </div>

        <div className="text-right">
          <span className="text-[11px] font-mono text-warning font-semibold">
            {syllabus}% ready
          </span>
        </div>
      </div>

      {/* Syllabus Progress Bar */}
      <div className="mt-3 w-full h-1.5 rounded-full bg-surface border border-border/60 overflow-hidden">
        <motion.div
          className="h-full bg-warning rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${syllabus}%` }}
          transition={{ duration: 0.6 }}
        />
      </div>
    </div>
  );
};
