import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { db } from '../../../db';
import type { Exam, Course, SyllabusTopic, FileAttachment } from '../../../db/schema';
import { format } from 'date-fns';
import { UploadModal } from '../../../components/upload/UploadModal';
import { AttachmentViewerModal } from '../../../components/upload/AttachmentViewerModal';

function sanitizeExam(raw: any): Exam {
  let dt = Number(raw?.dateTime);
  if (isNaN(dt) || dt <= 0) {
    if (typeof raw?.dateTime === 'string') {
      const parsed = new Date(raw.dateTime).getTime();
      dt = !isNaN(parsed) ? parsed : Date.now() + 7 * 86400000;
    } else {
      dt = Date.now() + 7 * 86400000;
    }
  }

  const rawSyllabus = Array.isArray(raw?.syllabus) ? raw.syllabus : [];
  const syllabus: SyllabusTopic[] = rawSyllabus.map((s: any, idx: number) => {
    if (typeof s === 'string') {
      return { id: `syl_${idx}_${Date.now()}`, topic: s, done: false };
    }
    return {
      id: s?.id || `syl_${idx}_${Date.now()}`,
      topic: s?.topic || 'Chapter Topic',
      done: Boolean(s?.done),
    };
  });

  return {
    id: raw?.id || `exam_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    courseId: raw?.courseId || '',
    title: raw?.title || 'Exam',
    type: (raw?.type || 'midsem') as any,
    dateTime: dt,
    durationMin: Number(raw?.durationMin) || 120,
    venue: raw?.venue || 'TBA',
    seat: raw?.seat || undefined,
    syllabus,
    score: raw?.score || undefined,
    attachment: raw?.attachment || undefined,
    createdAt: Number(raw?.createdAt) || Date.now(),
    updatedAt: Number(raw?.updatedAt) || Date.now(),
  };
}

function formatSafeDate(timestamp: number | string | undefined, pattern: string, fallback = 'TBA'): string {
  if (!timestamp) return fallback;
  const d = new Date(typeof timestamp === 'string' ? timestamp : Number(timestamp));
  if (isNaN(d.getTime())) return fallback;
  try {
    return format(d, pattern);
  } catch {
    return fallback;
  }
}

export const ExamsView: React.FC = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewAttachment, setViewAttachment] = useState<FileAttachment | null>(null);
  const [newTopicText, setNewTopicText] = useState('');

  // Add Exam form state
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newExamType, setNewExamType] = useState<'midsem' | 'endsem' | 'quiz' | 'viva' | 'lab'>('midsem');
  const [newExamDate, setNewExamDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().split('T')[0];
  });
  const [newExamTime, setNewExamTime] = useState('10:00');
  const [newExamVenue, setNewExamVenue] = useState('');
  const [newExamSeat, setNewExamSeat] = useState('');
  const [newExamSyllabusText, setNewExamSyllabusText] = useState('');

  const loadData = async () => {
    try {
      const eList = await db.exams.toArray();
      const cList = await db.courses.toArray();
      setCourses(cList);

      const sanitized = (eList || []).map(sanitizeExam);
      sanitized.sort((a, b) => a.dateTime - b.dateTime);
      setExams(sanitized);

      if (sanitized.length === 0) {
        await seedDefaultExams();
      } else {
        setSelectedExamId((prev) =>
          prev && sanitized.some((e) => e.id === prev) ? prev : sanitized[0].id
        );
      }
    } catch (err) {
      console.error('[ExamsView] Failed to load exams:', err);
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

  const handleAddTopic = async () => {
    if (!selectedExam || !newTopicText.trim()) return;
    const currentSyllabus = selectedExam.syllabus || [];
    const newTopic: SyllabusTopic = {
      id: `syl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      topic: newTopicText.trim(),
      done: false,
    };
    const updated = [...currentSyllabus, newTopic];

    await db.exams.update(selectedExam.id, {
      syllabus: updated,
      updatedAt: Date.now(),
    });
    setNewTopicText('');
    loadData();
  };

  const handleDeleteExam = async (examId: string, title: string) => {
    if (window.confirm(`Delete "${title}"? This cannot be undone.`)) {
      await db.exams.delete(examId);
      if (selectedExamId === examId) {
        setSelectedExamId(null);
      }
      loadData();
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamTitle.trim()) return;

    let targetCourseId = '';
    const codeUpper = newCourseCode.trim().toUpperCase();
    if (codeUpper) {
      let matched = courses.find((c) => c.code?.toUpperCase() === codeUpper);
      if (!matched) {
        targetCourseId = `c_${Date.now()}`;
        await db.courses.add({
          id: targetCourseId,
          name: newCourseCode.trim(),
          code: codeUpper,
          color: '#FFB020',
          credits: 3,
          requiredAttendancePct: 75,
        });
      } else {
        targetCourseId = matched.id;
      }
    } else if (courses.length > 0) {
      targetCourseId = courses[0].id;
    }

    const dateTimeVal = new Date(`${newExamDate}T${newExamTime || '10:00'}:00`).getTime();
    const finalDateTime = !isNaN(dateTimeVal) ? dateTimeVal : Date.now() + 7 * 86400000;

    const topics: SyllabusTopic[] = newExamSyllabusText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t, idx) => ({
        id: `syl_${Date.now()}_${idx}`,
        topic: t,
        done: false,
      }));

    const newExamRecord: Exam = {
      id: `exam_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      courseId: targetCourseId,
      title: newExamTitle.trim(),
      type: newExamType,
      dateTime: finalDateTime,
      durationMin: 120,
      venue: newExamVenue.trim() || 'TBA',
      seat: newExamSeat.trim() || undefined,
      syllabus: topics,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await db.exams.add(newExamRecord);
    setIsAddOpen(false);
    setNewExamTitle('');
    setNewCourseCode('');
    setNewExamVenue('');
    setNewExamSeat('');
    setNewExamSyllabusText('');
    setSelectedExamId(newExamRecord.id);
    loadData();
  };

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const selectedCourse = courses.find((c) => c.id === selectedExam?.courseId);

  const daysLeft = selectedExam && !isNaN(Number(selectedExam.dateTime))
    ? Math.max(0, Math.ceil((Number(selectedExam.dateTime) - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const syllabusList = selectedExam?.syllabus || [];
  const syllabusProgress = syllabusList.length > 0
    ? Math.round(
        (syllabusList.filter((s) => s.done).length / syllabusList.length) * 100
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-primary text-black text-xs font-semibold hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Exam
          </button>
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-surface border border-border hover:border-warning/50 text-xs font-semibold text-text hover:text-warning transition-colors shadow-sm"
          >
            <UploadCloud className="w-4 h-4 text-warning" />
            Upload Schedule
          </button>
        </div>
      </div>

      {exams.length === 0 && (
        <div className="py-12 text-center rounded-3xl bg-surface/30 border border-dashed border-border mb-6">
          <BookOpen className="w-8 h-8 text-warning/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-text">No exams scheduled</p>
          <p className="text-xs text-text-muted mt-1">Upload your datesheet or add an exam manually to start countdowns.</p>
          <div className="flex items-center justify-center gap-2 mt-4">
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-primary text-black text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Exam Manually
            </button>
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-warning/10 border border-warning/25 hover:bg-warning/20 text-xs font-semibold text-warning inline-flex items-center gap-1.5 transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Upload Datesheet / PDF
            </button>
          </div>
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
                    strokeDasharray={`${Math.max(10, Math.min(100, isNaN(syllabusProgress) ? 10 : syllabusProgress))}, 100`}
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
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-warning/15 border border-warning/30 text-warning text-[10px] font-mono font-bold uppercase">
                    <GraduationCap className="w-3.5 h-3.5" />
                    {(selectedExam.type || 'midsem').toUpperCase()} EXAM
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteExam(selectedExam.id, selectedExam.title)}
                    className="p-1 rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                    title="Delete Exam"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <h3 className="font-display font-bold text-xl text-text">
                  {selectedCourse ? `${selectedCourse.code || ''} • ` : ''}
                  {selectedExam.title}
                </h3>
                <p className="text-xs text-text-muted mt-1 flex items-center justify-center sm:justify-start gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  {formatSafeDate(selectedExam.dateTime, 'EEEE, MMMM d, yyyy • h:mm a')}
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
                  {syllabusProgress}% completed ({syllabusList.filter((s) => s.done).length}/{syllabusList.length} topics)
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

            <div className="space-y-2 mb-3">
              {syllabusList.map((item) => (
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

            {/* Quick Add Topic Input */}
            <div className="flex items-center gap-2 pt-2 border-t border-border/40">
              <input
                type="text"
                placeholder="Add syllabus topic (e.g. Unit 3: Graph Algorithms)..."
                value={newTopicText}
                onChange={(e) => setNewTopicText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTopic();
                  }
                }}
                className="flex-1 bg-surface border border-border rounded-xl px-3 py-1.5 text-xs text-text focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleAddTopic}
                disabled={!newTopicText.trim()}
                className="px-3 py-1.5 rounded-xl bg-surface border border-border hover:border-primary text-xs font-semibold text-text hover:text-primary transition-colors disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        </>
      )}

      {/* Other Exams List */}
      {exams.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-text-muted px-1">
            All Upcoming Exams ({exams.length})
          </h4>
          {exams.map((exam) => {
            const isSelected = exam.id === selectedExamId;
            const course = courses.find((c) => c.id === exam.courseId);
            const dLeft = !isNaN(Number(exam.dateTime))
              ? Math.max(0, Math.ceil((Number(exam.dateTime) - Date.now()) / (1000 * 60 * 60 * 24)))
              : 0;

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
                    {formatSafeDate(exam.dateTime, 'MMM d, yyyy')}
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

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-warning">
                    {dLeft}d left
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteExam(exam.id, exam.title);
                    }}
                    className="p-1 rounded-md text-text-muted hover:text-danger transition-colors"
                    title="Delete Exam"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Add Exam Modal */}
      <AnimatePresence>
        {isAddOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-surface border border-border rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-bold text-lg text-text">Add Exam</h3>
                  <p className="text-xs text-text-muted">Enter exam date, venue and syllabus</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="p-1.5 rounded-xl bg-raised-surface text-text-muted hover:text-text"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateExam} className="space-y-3.5">
                <div>
                  <label className="text-[11px] font-mono text-text-muted block mb-1">Exam Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Distributed Systems Endsem"
                    value={newExamTitle}
                    onChange={(e) => setNewExamTitle(e.target.value)}
                    className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text font-medium focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono text-text-muted block mb-1">Course Code</label>
                    <input
                      type="text"
                      placeholder="e.g. CS401"
                      value={newCourseCode}
                      onChange={(e) => setNewCourseCode(e.target.value)}
                      className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text font-mono focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-text-muted block mb-1">Type</label>
                    <select
                      value={newExamType}
                      onChange={(e) => setNewExamType(e.target.value as any)}
                      className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                    >
                      <option value="midsem">Mid-Semester</option>
                      <option value="endsem">End-Semester</option>
                      <option value="quiz">Quiz / Unit Test</option>
                      <option value="lab">Lab Practical</option>
                      <option value="viva">Viva / Oral</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono text-text-muted block mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={newExamDate}
                      onChange={(e) => setNewExamDate(e.target.value)}
                      className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-text-muted block mb-1">Time</label>
                    <input
                      type="time"
                      value={newExamTime}
                      onChange={(e) => setNewExamTime(e.target.value)}
                      className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono text-text-muted block mb-1">Venue / Hall</label>
                    <input
                      type="text"
                      placeholder="e.g. Auditorium Hall 2"
                      value={newExamVenue}
                      onChange={(e) => setNewExamVenue(e.target.value)}
                      className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-text-muted block mb-1">Seat Number</label>
                    <input
                      type="text"
                      placeholder="e.g. Row B Desk 12"
                      value={newExamSeat}
                      onChange={(e) => setNewExamSeat(e.target.value)}
                      className="w-full bg-raised-surface border border-border rounded-xl px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-mono text-text-muted block mb-1">
                    Syllabus Topics (one per line)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Chapter 1: RPC & RMI&#10;Chapter 2: Mutual Exclusion&#10;Chapter 3: Paxos & Raft Consensus"
                    value={newExamSyllabusText}
                    onChange={(e) => setNewExamSyllabusText(e.target.value)}
                    className="w-full bg-raised-surface border border-border rounded-xl p-3 text-xs text-text focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-text-muted hover:text-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-primary text-black text-xs font-semibold hover:bg-primary/90 transition-colors shadow-sm"
                  >
                    Save Exam
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
