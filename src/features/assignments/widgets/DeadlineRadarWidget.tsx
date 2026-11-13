import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, AlertTriangle, ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import { db } from '../../../db';
import type { Assignment, Course } from '../../../db/schema';
import { formatDistanceToNow, format } from 'date-fns';

interface DeadlineRadarWidgetProps {
  onNavigate?: () => void;
}

export const DeadlineRadarWidget: React.FC<DeadlineRadarWidgetProps> = ({ onNavigate }) => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const aList = await db.assignments.toArray();
        const cList = await db.courses.toArray();
        setCourses(cList);

        const active = aList
          .filter((a) => a.status !== 'submitted')
          .sort((a, b) => a.dueAt - b.dueAt)
          .slice(0, 3);

        setAssignments(active);
      } catch {
        // offline fallback
      }
    };
    loadData();
  }, []);

  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  const threeDays = 3 * oneDay;

  return (
    <div className="p-4 rounded-3xl bg-surface/70 border border-border backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-danger/10 text-danger">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text">Deadline Radar</h4>
            <p className="text-[11px] text-text-muted">{assignments.length} pending deadlines</p>
          </div>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="p-1.5 rounded-lg text-text-muted hover:text-text transition-colors"
            aria-label="View deadlines"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Assignment List */}
      <div className="space-y-2">
        {assignments.length === 0 ? (
          <div className="py-3 text-center">
            <p className="text-xs text-text-muted">No upcoming deadlines on your radar.</p>
          </div>
        ) : (
          assignments.map((item) => {
            const course = courses.find((c) => c.id === item.courseId);
            const timeLeft = item.dueAt - now;
            const isCritical = timeLeft < oneDay;
            const isApproaching = timeLeft >= oneDay && timeLeft < threeDays;

            return (
              <div
                key={item.id}
                className={`p-2.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                  isCritical
                    ? 'bg-danger/10 border-danger/30'
                    : isApproaching
                    ? 'bg-warning/10 border-warning/30'
                    : 'bg-raised-surface/60 border-border/50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {course && (
                      <span className="text-[9px] font-mono px-1 rounded bg-surface border border-border text-text-muted font-bold">
                        {course.code}
                      </span>
                    )}
                    <h5 className="text-xs font-semibold text-text truncate">{item.title}</h5>
                  </div>
                  <p className="text-[10px] text-text-muted mt-0.5">
                    Due {format(new Date(item.dueAt), 'MMM d, h:mm a')}
                  </p>
                </div>

                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                    isCritical
                      ? 'bg-danger text-background'
                      : isApproaching
                      ? 'bg-warning text-background'
                      : 'bg-success/15 text-success'
                  }`}
                >
                  {formatDistanceToNow(new Date(item.dueAt), { addSuffix: true })}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
