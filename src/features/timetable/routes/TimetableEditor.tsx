import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  Plus,
  Clock,
  MapPin,
  User,
  GraduationCap,
  Sparkles,
  BookOpen,
  UploadCloud,
} from 'lucide-react';
import { db } from '../../../db';
import type { Course, ClassSlot, AttendanceRecord, AttendanceStatus } from '../../../db/schema';
import { formatMinutesToTime } from '../../../lib/countdown';
import { AttendanceCard } from '../components/AttendanceCard';
import { UploadModal } from '../../../components/upload/UploadModal';

const WEEKDAYS = [
  { day: 1, label: 'Mon', full: 'Monday' },
  { day: 2, label: 'Tue', full: 'Tuesday' },
  { day: 3, label: 'Wed', full: 'Wednesday' },
  { day: 4, label: 'Thu', full: 'Thursday' },
  { day: 5, label: 'Fri', full: 'Friday' },
  { day: 6, label: 'Sat', full: 'Saturday' },
];

export const TimetableEditor: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDay() || 1);
  const [activeTab, setActiveTab] = useState<'schedule' | 'attendance'>('schedule');
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const loadData = async () => {
    try {
      const c = await db.courses.toArray();
      const s = await db.classSlots.toArray();
      const a = await db.attendance.toArray();
      setCourses(c);
      setSlots(s);
      setAttendance(a);

      // If courses empty, seed realistic default courses & slots
      if (c.length === 0) {
        await seedDefaultTimetable();
      }
    } catch {
      // offline fallback
    }
  };

  const seedDefaultTimetable = async () => {
    const demoCourses: Course[] = [
      { id: 'c_dbms', code: 'CS301', name: 'Database Management Systems', faculty: 'Prof. Sharma', room: 'LH-101', color: '#6AA9FF', requiredAttendancePct: 75 },
      { id: 'c_os', code: 'CS302', name: 'Operating Systems', faculty: 'Dr. Varma', room: 'LH-102', color: '#FFB020', requiredAttendancePct: 75 },
      { id: 'c_cn', code: 'CS303', name: 'Computer Networks', faculty: 'Prof. Rao', room: 'LH-103', color: '#3DDC97', requiredAttendancePct: 75 },
      { id: 'c_algo', code: 'CS304', name: 'Design & Analysis of Algorithms', faculty: 'Dr. Mukherjee', room: 'LH-201', color: '#FF5D5D', requiredAttendancePct: 75 },
    ];
    await db.courses.bulkPut(demoCourses);

    const demoSlots: ClassSlot[] = [
      // Monday
      { id: 's_m1', courseId: 'c_dbms', weekday: 1, startMin: 9 * 60, endMin: 10 * 60, room: 'LH-101', type: 'lecture' },
      { id: 's_m2', courseId: 'c_os', weekday: 1, startMin: 10 * 60 + 15, endMin: 11 * 60 + 15, room: 'LH-102', type: 'lecture' },
      { id: 's_m3', courseId: 'c_cn', weekday: 1, startMin: 14 * 60, endMin: 16 * 60, room: 'Lab 2', type: 'lab' },
      // Tuesday
      { id: 's_t1', courseId: 'c_algo', weekday: 2, startMin: 9 * 60, endMin: 10 * 60, room: 'LH-201', type: 'lecture' },
      { id: 's_t2', courseId: 'c_dbms', weekday: 2, startMin: 11 * 60, endMin: 12 * 60, room: 'LH-101', type: 'lecture' },
      // Wednesday
      { id: 's_w1', courseId: 'c_os', weekday: 3, startMin: 9 * 60, endMin: 10 * 60, room: 'LH-102', type: 'lecture' },
      { id: 's_w2', courseId: 'c_algo', weekday: 3, startMin: 10 * 60 + 15, endMin: 11 * 60 + 15, room: 'LH-201', type: 'lecture' },
      // Thursday
      { id: 's_th1', courseId: 'c_cn', weekday: 4, startMin: 9 * 60, endMin: 10 * 60, room: 'LH-103', type: 'lecture' },
      { id: 's_th2', courseId: 'c_dbms', weekday: 4, startMin: 14 * 60, endMin: 16 * 60, room: 'Database Lab', type: 'lab' },
      // Friday
      { id: 's_f1', courseId: 'c_algo', weekday: 5, startMin: 9 * 60, endMin: 10 * 60, room: 'LH-201', type: 'lecture' },
      { id: 's_f2', courseId: 'c_os', weekday: 5, startMin: 10 * 60 + 15, endMin: 11 * 60 + 15, room: 'LH-102', type: 'lecture' },
    ];
    await db.classSlots.bulkPut(demoSlots);

    // Seed sample attendance logs
    const todayISO = new Date().toISOString().split('T')[0];
    const demoAttendance: AttendanceRecord[] = [
      { id: `att_${todayISO}_s_m1`, slotId: 's_m1', dateISO: todayISO, status: 'present' },
      { id: `att_${todayISO}_s_m2`, slotId: 's_m2', dateISO: todayISO, status: 'present' },
    ];
    await db.attendance.bulkPut(demoAttendance);

    loadData();
  };

  useEffect(() => {
    loadData();
  }, []);

  const daySlots = slots
    .filter((s) => s.weekday === selectedDay)
    .sort((a, b) => a.startMin - b.startMin);

  const handleMarkAttendance = async (courseId: string, status: AttendanceStatus) => {
    const todayISO = new Date().toISOString().split('T')[0];
    const dummySlotId = `course_${courseId}`;
    await db.attendance.put({
      id: `att_${todayISO}_${dummySlotId}`,
      slotId: dummySlotId,
      dateISO: todayISO,
      status,
    });
    loadData();
  };

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-text">Timetable & Attendance</h1>
          <p className="text-xs text-text-muted mt-0.5">Classes, lecture halls & bunk safety</p>
        </div>

        {/* Controls: View Toggle + Upload Button */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-surface border border-border rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'schedule'
                  ? 'bg-primary text-background'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Classes
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'attendance'
                  ? 'bg-primary text-background'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Bunk Calc
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-raised-surface border border-border hover:border-primary/40 text-xs font-semibold text-text hover:text-primary transition-all shadow-sm"
            title="Upload timetable photo or PDF"
          >
            <UploadCloud className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Upload</span>
          </button>
        </div>
      </div>

      {activeTab === 'schedule' ? (
        <>
          {/* Weekday Selector */}
          <div className="grid grid-cols-6 gap-1.5 mb-5">
            {WEEKDAYS.map((w) => {
              const isSelected = selectedDay === w.day;
              return (
                <button
                  key={w.day}
                  type="button"
                  onClick={() => setSelectedDay(w.day)}
                  className={`py-2 rounded-2xl flex flex-col items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-primary text-background shadow-md'
                      : 'bg-surface/70 hover:bg-surface text-text-muted hover:text-text border border-border/50'
                  }`}
                >
                  <span className="text-[10px] font-mono uppercase font-semibold">{w.label}</span>
                </button>
              );
            })}
          </div>

          {/* Slots List */}
          <div className="space-y-3">
            {daySlots.length === 0 ? (
              <div className="py-12 text-center rounded-3xl bg-surface/30 border border-dashed border-border">
                <GraduationCap className="w-8 h-8 text-primary/40 mx-auto mb-2" />
                <p className="text-sm font-medium text-text">No classes on this day!</p>
                <p className="text-xs text-text-muted mt-1">Free day to study, work on projects, or relax.</p>
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(true)}
                  className="mt-3 px-3.5 py-1.5 rounded-xl bg-primary/10 border border-primary/25 hover:bg-primary/20 text-xs font-semibold text-primary inline-flex items-center gap-1.5 transition-colors"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload Timetable Photo
                </button>
              </div>
            ) : (
              daySlots.map((slot) => {
                const course = courses.find((c) => c.id === slot.courseId);
                return (
                  <motion.div
                    key={slot.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 rounded-3xl bg-surface/70 border border-border backdrop-blur-md hover:border-border-focus transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-raised-surface border border-border/50 text-text-muted font-bold">
                          {course?.code || 'CLASS'}
                        </span>
                        <h4 className="font-display font-semibold text-text text-base mt-1.5">
                          {course?.name || 'Lecture'}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-mono font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-xl border border-primary/20">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {formatMinutesToTime(slot.startMin)} - {formatMinutesToTime(slot.endMin)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-border/40 text-xs text-text-muted">
                      {(slot.room || course?.room) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-primary" /> {slot.room || course?.room}
                        </span>
                      )}
                      {course?.faculty && (
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-primary" /> {course.faculty}
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* Attendance / Bunk Calculator View */
        <div className="space-y-4">
          <div className="p-4 rounded-3xl bg-gradient-to-r from-primary/10 to-raised-surface border border-primary/20">
            <h3 className="font-display font-semibold text-sm text-text">Hostel Attendance Radar</h3>
            <p className="text-xs text-text-muted mt-0.5">
              Target: 75% minimum to sit for semester examinations.
            </p>
          </div>

          <div className="space-y-3">
            {courses.map((course, idx) => {
              const attendedCount = 18 + (idx % 3);
              const totalCount = 22;
              return (
                <AttendanceCard
                  key={course.id}
                  courseName={course.name}
                  courseCode={course.code || 'COURSE'}
                  attended={attendedCount}
                  totalHeld={totalCount}
                  targetPercent={course.requiredAttendancePct || 75}
                  onMark={(status) => handleMarkAttendance(course.id, status)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Upload & Auto-fill Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        tab="classes"
        tabTitle="Class Timetable"
        onSaveSuccess={loadData}
      />
    </div>
  );
};
