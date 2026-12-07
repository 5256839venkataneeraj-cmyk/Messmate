import React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, AlertTriangle, AlertOctagon, Check, X, Ban } from 'lucide-react';
import type { AttendanceStatus } from '../../../db/schema';
import { calculateAttendance, type AttendanceMetrics } from '../lib/attendance';

interface AttendanceCardProps {
  courseName: string;
  courseCode: string;
  attended: number;
  totalHeld: number;
  targetPercent?: number;
  onMark?: (status: AttendanceStatus) => void;
}

export const AttendanceCard: React.FC<AttendanceCardProps> = ({
  courseName,
  courseCode,
  attended,
  totalHeld,
  targetPercent = 75,
  onMark,
}) => {
  const missed = Math.max(0, totalHeld - attended);
  const result: AttendanceMetrics = calculateAttendance(attended, missed, targetPercent);

  const isSafe = !result.isDanger && result.canSkip > 0;
  const isWarning = !result.isDanger && result.canSkip === 0;

  const statusColor = isSafe
    ? 'text-success border-success/30 bg-success/10'
    : isWarning
    ? 'text-warning border-warning/30 bg-warning/10'
    : 'text-danger border-danger/30 bg-danger/10';

  return (
    <div className="p-4 sm:p-5 rounded-3xl cosmic-glass-card">
      <div className="flex items-start justify-between">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted px-2 py-0.5 rounded-md bg-raised-surface border border-border/50">
            {courseCode}
          </span>
          <h4 className="font-semibold text-text text-sm mt-1">{courseName}</h4>
        </div>

        {/* Circular Percentage Ring */}
        <div className="relative flex items-center justify-center w-14 h-14">
          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-raised-surface stroke-current"
              strokeWidth="3.5"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              className={`stroke-current ${
                isSafe
                  ? 'text-success'
                  : isWarning
                  ? 'text-warning'
                  : 'text-danger'
              }`}
              strokeWidth="3.5"
              strokeDasharray={`${result.percentage}, 100`}
              strokeLinecap="round"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <span className="absolute font-mono text-xs font-bold text-text">
            {result.percentage}%
          </span>
        </div>
      </div>

      {/* Bunk status advice */}
      <div className="mt-3 flex items-center gap-2">
        <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-xl border ${statusColor}`}>
          {isSafe ? (
            <ShieldCheck className="w-3.5 h-3.5" />
          ) : isWarning ? (
            <AlertTriangle className="w-3.5 h-3.5" />
          ) : (
            <AlertOctagon className="w-3.5 h-3.5" />
          )}
          {totalHeld === 0 ? (
            <span>No classes held yet</span>
          ) : isSafe ? (
            <span>Can safely skip <strong>{result.canSkip}</strong> {result.canSkip === 1 ? 'class' : 'classes'}</span>
          ) : (
            <span>Must attend next <strong>{result.mustAttend}</strong> {result.mustAttend === 1 ? 'class' : 'classes'}</span>
          )}
        </span>
        <span className="text-[11px] font-mono text-text-muted">
          {attended}/{totalHeld} held
        </span>
      </div>

      {/* Quick Mark Attendance buttons */}
      {onMark && (
        <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-between gap-2">
          <span className="text-[11px] text-text-muted font-medium">Today's Class:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onMark('present')}
              className="px-2.5 py-1 rounded-lg bg-success/15 hover:bg-success/25 text-success text-[11px] font-semibold flex items-center gap-1 transition-colors"
            >
              <Check className="w-3 h-3 stroke-[2.5]" /> Present
            </button>
            <button
              type="button"
              onClick={() => onMark('absent')}
              className="px-2.5 py-1 rounded-lg bg-danger/15 hover:bg-danger/25 text-danger text-[11px] font-semibold flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3 stroke-[2.5]" /> Bunk
            </button>
            <button
              type="button"
              onClick={() => onMark('cancelled')}
              className="px-2 py-1 rounded-lg bg-raised-surface text-text-muted hover:text-text text-[11px] flex items-center gap-0.5 transition-colors"
            >
              <Ban className="w-3 h-3" /> Cancelled
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
