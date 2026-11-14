import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  GraduationCap,
  Calendar,
  Clock,
  MapPin,
  CheckSquare,
  Square,
  AlertCircle,
  Plus,
  BookOpen,
  UploadCloud,
  Paperclip,
} from 'lucide-react';
import { db } from '../../../db';
import type { Exam, Course, SyllabusTopic, FileAttachment } from '../../../db/schema';
import { format } from 'date-fns';
import { UploadModal } from '../../../components/upload/UploadModal';
import { AttachmentViewerModal } from '../../../components/upload/AttachmentViewerModal';

export const ExamsView: React.FC = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [viewAttachment, setViewAttachment] = useState<FileAttachment | null>(null);

  const loadData = async () => {
    try {
      const eList = await db.exams.toArray();
      const cList = await db.courses.toArray();
      setCourses(cList);
      setExams(eList.sort((a, b) => a.dateTime - b.dateTime));

      if (eList.length === 0) {
        await seedDefaultExams();
      } else {
        setSelectedExamId(eList[0].id);
      }
    } catch {
      // offline fallback
    }
  };

  const seedDefaultExams = async () => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const demo: Exam[] = [
      {
        id: 'exam_1',
        courseId: 'c_dbms',
        title: 'DBMS Mid-Semester Exam',
        type: 'midsem',
        dateTime: now + 5 * oneDay + 4 * 60 * 60 * 1000,
        durationMin: 120,
        venue: 'Examination Hall 3',
        seat: 'Row D, Desk 14',
        syllabus: [
          { id: 'ch_1', topic: 'Relational Algebra & Normalization', done: true },
          { id: 'ch_2', topic: 'SQL & Complex Joins', done: true },
          { id: 'ch_3', topic: 'Indexing & B+ Trees', done: false },
          { id: 'ch_4', topic: 'Transactions, ACID & Concurrency Control', done: false },
          { id: 'ch_5', topic: 'Crash Recovery (WAL, ARIES)', done: false },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: 'exam_2',
        courseId: 'c_os',
        title: 'Operating Systems Endsem',
        type: 'endsem',
        dateTime: now + 12 * oneDay,
        durationMin: 180,
        venue: 'Auditorium Complex',
        seat: 'Block B - 208',
        syllabus: [
          { id: 'os_1', topic: 'Process Scheduling & Threads', done: true },
          { id: 'os_2', topic: 'Semaphores & Deadlock Avoidance', done: true },
          { id: 'os_3', topic: 'Virtual Memory & Page Replacement', done: false },
          { id: 'os_4', topic: 'File System & Disk I/O', done: false },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];
    await db.exams.bulkPut(demo);
    loadData();
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleChecklist = async (exam: Exam, topicId: string) => {
    if (!exam.syllabus) return;

    const updatedSyllabus = exam.syllabus.map((item) =>
      item.id === topicId ? { ...item, done: !item.done } : item
    );

    await db.exams.update(exam.id, {
      syllabus: updatedSyllabus,
      updatedAt: Date.now(),
    });

    loadData();
  };

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const selectedCourse = courses.find((c) => c.id === selectedExam?.courseId);

  const daysLeft = selectedExam
    ? Math.max(0, Math.ceil((selectedExam.dateTime - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const syllabusProgress = selectedExam && selectedExam.syllabus.length > 0
    ? Math.round(
        (selectedExam.syllabus.filter((s) => s.done).length / selectedExam.syllabus.length) * 100
      )
    : 0;

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl text-text">Exam Countdowns</h1>
          <p className="text-xs text-text-muted mt-0.5">Syllabus readiness & venue details</p>
        </div>

        <button
          type="button"
          onClick={() => setIsUploadOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-surface border border-border hover:border-warning/50 text-xs font-semibold text-text hover:text-warning transition-colors shadow-sm"
        >
          <UploadCloud className="w-4 h-4 text-warning" />
          Upload Schedule
        </button>
      </div>

      {exams.length === 0 && (
        <div className="py-12 text-center rounded-3xl bg-surface/30 border border-dashed border-border mb-6">
          <BookOpen className="w-8 h-8 text-warning/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-text">No exams scheduled</p>
          <p className="text-xs text-text-muted mt-1">Upload your datesheet, hall ticket, or syllabus to start countdowns.</p>
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="mt-3 px-3.5 py-1.5 rounded-xl bg-warning/10 border border-warning/25 hover:bg-warning/20 text-xs font-semibold text-warning inline-flex items-center gap-1.5 transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Upload Exam Schedule
          </button>
        </div>
      )}

      {selectedExam && (
        <>
          {/* Hero Countdown Ring Card */}
          <div className="relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-surface to-raised-surface border border-warning/30 shadow-xl shadow-warning/5 backdrop-blur-md mb-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              {/* Circular Days Ring */}
              <div className="relative flex items-center justify-center w-28 h-28 shrink-0">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-surface stroke-current"
                    strokeWidth="3"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-warning stroke-current"
                    strokeWidth="3"
                    strokeDasharray={`${Math.max(10, syllabusProgress)}, 100`}
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="font-mono text-2xl font-black text-text block leading-none">
                    {daysLeft}
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted mt-0.5 block">
                    Days left
                  </span>
                </div>
              </div>

              {/* Details */}
              <div className="flex-1 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-warning/15 border border-warning/30 text-warning text-[10px] font-mono font-bold uppercase mb-2">
                  <GraduationCap className="w-3.5 h-3.5" />
                  {selectedExam.type.toUpperCase()} EXAM
                </div>
                <h3 className="font-display font-bold text-xl text-text">
                  {selectedCourse ? `${selectedCourse.code || ''} • ` : ''}
                  {selectedExam.title}
                </h3>
                <p className="text-xs text-text-muted mt-1 flex items-center justify-center sm:justify-start gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  {format(new Date(selectedExam.dateTime), 'EEEE, MMMM d, yyyy • h:mm a')}
                </p>

                {/* Venue & Seat info card */}
                <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-border/50 text-xs">
                  <div className="p-2 rounded-xl bg-surface/80 border border-border/60">
                    <span className="text-[10px] text-text-muted block flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-warning" /> Venue
                    </span>
                    <strong className="text-text font-medium text-xs mt-0.5 block truncate">
                      {selectedExam.venue || 'TBA'}
                    </strong>
                  </div>
                  <div className="p-2 rounded-xl bg-surface/80 border border-border/60">
                    <span className="text-[10px] text-text-muted block">Seat Number</span>
                    <strong className="text-text font-medium text-xs mt-0.5 block truncate">
                      {selectedExam.seat || 'Check at hall'}
                    </strong>
                  </div>
                </div>

                {selectedExam.attachment && (
                  <div className="mt-3 pt-2 border-t border-border/40">
                    <button
                      type="button"
                      onClick={() => setViewAttachment(selectedExam.attachment!)}
                      className="inline-flex items-center gap-1.5 text-xs font-mono text-warning hover:text-warning/80 bg-warning/10 hover:bg-warning/20 px-3 py-1.5 rounded-xl border border-warning/20 transition-colors"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      View Uploaded Document ({selectedExam.attachment.name})
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Syllabus Readiness Checklist */}
          <div className="p-5 rounded-3xl bg-surface/70 border border-border backdrop-blur-md mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="font-display font-semibold text-text text-base">Syllabus Readiness</h4>
                <p className="text-xs text-text-muted">
                  {syllabusProgress}% completed
                </p>
              </div>

              <div className="w-24 h-2 rounded-full bg-raised-surface border border-border/60 overflow-hidden">
                <motion.div
                  className="h-full bg-warning rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${syllabusProgress}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              {selectedExam.syllabus?.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(selectedExam, item.id)}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-raised-surface/50 border border-border/40 hover:border-border cursor-pointer transition-colors"
                >
                  <button
                    type="button"
                    className="text-primary shrink-0"
                    aria-label={item.done ? 'Mark unrevised' : 'Mark revised'}
                  >
                    {item.done ? (
                      <CheckSquare className="w-4 h-4 text-warning" />
                    ) : (
                      <Square className="w-4 h-4 text-text-muted" />
                    )}
                  </button>
                  <span
                    className={`text-xs ${
                      item.done ? 'line-through text-text-muted' : 'text-text font-medium'
                    }`}
                  >
                    {item.topic}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Other Exams List */}
      <div className="space-y-2">
        <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-text-muted px-1">
          All Upcoming Exams
        </h4>
        {exams.map((exam) => {
          const isSelected = exam.id === selectedExamId;
          const course = courses.find((c) => c.id === exam.courseId);
          return (
            <div
              key={exam.id}
              onClick={() => setSelectedExamId(exam.id)}
              className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                isSelected
                  ? 'bg-primary/10 border-primary text-text shadow-sm'
                  : 'bg-surface/60 border-border hover:bg-surface text-text'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5">
                  {course && (
                    <span className="text-[9px] font-mono px-1 rounded bg-raised-surface border border-border font-bold">
                      {course.code || 'COURSE'}
                    </span>
                  )}
                  <h5 className="text-xs font-semibold">{exam.title}</h5>
                </div>
                <p className="text-[11px] text-text-muted mt-0.5">
                  {format(new Date(exam.dateTime), 'MMM d, yyyy')}
                </p>
                {exam.attachment && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewAttachment(exam.attachment!);
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-warning hover:underline mt-1"
                  >
                    <Paperclip className="w-2.5 h-2.5" /> Attachment
                  </button>
                )}
              </div>

              <span className="text-xs font-mono font-bold text-warning">
                {Math.max(0, Math.ceil((exam.dateTime - Date.now()) / (1000 * 60 * 60 * 24)))}d left
              </span>
            </div>
          );
        })}
      </div>

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        tab="exams"
        tabTitle="Exam Schedule"
        onSaveSuccess={loadData}
      />

      <AttachmentViewerModal
        attachment={viewAttachment}
        onClose={() => setViewAttachment(null)}
      />
    </div>
  );
};
