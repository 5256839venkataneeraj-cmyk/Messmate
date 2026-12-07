/**
 * attendance.ts – Pure attendance and bunk calculator
 */
import type { AttendanceRecord, ClassSlot } from '../../../db/schema';

export interface AttendanceMetrics {
  totalConducted: number;  // present + absent (cancelled excluded)
  presentCount: number;
  absentCount: number;
  percentage: number;      // 0 to 100
  canSkip: number;         // Safe classes user can miss while staying >= requiredPct
  mustAttend: number;      // Consecutive classes user must attend to reach requiredPct
  statusText: string;
  isDanger: boolean;       // True if below requiredPct
}

/**
 * Calculate attendance metrics and bunk limit.
 * @param present Number of attended classes
 * @param absent Number of missed classes
 * @param requiredPct Target percentage threshold (e.g. 75)
 */
export function calculateAttendance(
  present: number,
  absent: number,
  requiredPct: number = 75
): AttendanceMetrics {
  const presentCount = Math.max(0, Math.round(present));
  const absentCount = Math.max(0, Math.round(absent));
  const total = presentCount + absentCount;
  const reqFraction = Math.max(0.01, Math.min(1, requiredPct / 100));

  if (total === 0) {
    return {
      totalConducted: 0,
      presentCount: 0,
      absentCount: 0,
      percentage: 100,
      canSkip: 0,
      mustAttend: 0,
      statusText: 'No classes held yet',
      isDanger: false,
    };
  }

  const rawFraction = presentCount / total;
  const percentage = Math.round(rawFraction * 100);

  let canSkip = 0;
  let mustAttend = 0;

  if (rawFraction >= reqFraction) {
    // Over or at threshold: calculate how many classes can be skipped
    // Condition: present / (total + skip) >= reqFraction
    // present >= reqFraction * (total + skip)
    // skip <= (present / reqFraction) - total
    canSkip = Math.max(0, Math.floor(presentCount / reqFraction - total));
  } else {
    // Under threshold: calculate consecutive classes that must be attended
    // Condition: (present + x) / (total + x) >= reqFraction
    // present + x >= reqFraction * total + reqFraction * x
    // x * (1 - reqFraction) >= reqFraction * total - present
    // x >= (reqFraction * total - present) / (1 - reqFraction)
    if (reqFraction < 1) {
      const needed = (reqFraction * total - presentCount) / (1 - reqFraction);
      mustAttend = Math.max(1, Math.ceil(needed));
    } else {
      // If 100% is required and already missed 1, impossible to reach 100%
      mustAttend = 999;
    }
  }

  let statusText = '';
  const isDanger = rawFraction < reqFraction;

  if (isDanger) {
    statusText = `Attend next ${mustAttend} class${mustAttend === 1 ? '' : 'es'} to reach ${requiredPct}%`;
  } else if (canSkip > 0) {
    statusText = `You can skip ${canSkip} more class${canSkip === 1 ? '' : 'es'}`;
  } else {
    statusText = `Right at ${requiredPct}% cutoff! Don't miss the next class.`;
  }

  return {
    totalConducted: total,
    presentCount,
    absentCount,
    percentage,
    canSkip,
    mustAttend,
    statusText,
    isDanger,
  };
}

/**
 * Aggregate persisted attendance records for a single course across both
 * slot-level records (e.g. `mon_1` from NowNextCard) and course-level records
 * (e.g. `course_<id>` from Bunk Radar). Cancelled classes are excluded from totalHeld.
 */
export function aggregateCourseAttendance(
  courseId: string,
  slots: Pick<ClassSlot, 'id' | 'courseId'>[],
  records: Pick<AttendanceRecord, 'slotId' | 'status'>[]
): { present: number; absent: number; totalHeld: number } {
  const courseSlotIds = new Set(slots.filter((s) => s.courseId === courseId).map((s) => s.id));
  const fallbackCourseSlotId = `course_${courseId}`;

  let present = 0;
  let absent = 0;
  for (const rec of records) {
    if (rec.slotId !== fallbackCourseSlotId && !courseSlotIds.has(rec.slotId)) continue;
    if (rec.status === 'present') present++;
    else if (rec.status === 'absent') absent++;
  }

  return {
    present,
    absent,
    totalHeld: present + absent,
  };
}
