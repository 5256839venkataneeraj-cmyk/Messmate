import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UploadCloud,
  Check,
  Calendar,
  Sparkles,
  Paperclip,
} from 'lucide-react';
import { db } from '../../../db';
import type { Assignment, Course, FileAttachment } from '../../../db/schema';
import { format, formatDistanceToNow } from 'date-fns';
import { UploadModal } from '../../../components/upload/UploadModal';
import { AttachmentViewerModal } from '../../../components/upload/AttachmentViewerModal';

export const AssignmentsView: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'submitted'>('pending');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [viewAttachment, setViewAttachment] = useState<FileAttachment | null>(null);

  const loadData = async () => {
    try {
      const aList = await db.assignments.toArray();
      const cList = await db.courses.toArray();
      setAssignments(aList);
      setCourses(cList);

      // Seed sample assignments if empty
      if (aList.length === 0) {
        await seedDefaultAssignments();
      }
    } catch {
      // offline fallback
    }
  };

  const seedDefaultAssignments = async () => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const demo: Assignment[] = [
      {
        id: 'assign_1',
        courseId: 'c_dbms',
        title: 'B+ Tree Indexing Implementation',
        dueAt: now + 18 * 60 * 60 * 1000, // in 18 hours (critical zone)
        weightPct: 10,
        status: 'todo',
        submissionNote: 'Submit zip file on college moodle portal before 11:59 PM',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: 'assign_2',
        courseId: 'c_os',
        title: 'Dining Philosophers Concurrency Lab',
        dueAt: now + 2.5 * oneDay, // in 2.5 days (approaching zone)
        weightPct: 15,
        status: 'todo',
        submissionNote: 'Include test run output screenshots and README',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: 'assign_3',
        courseId: 'c_cn',
        title: 'Wireshark Packet Analysis Report',
        dueAt: now + 6 * oneDay, // in 6 days (safe zone)
        weightPct: 5,
        status: 'todo',
        submissionNote: 'Hardcopy printout with lab record signatures',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];
    await db.assignments.bulkPut(demo);
    loadData();
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleStatus = async (item: Assignment) => {
    const nextStatus = item.status === 'submitted' ? 'todo' : 'submitted';
    await db.assignments.update(item.id, {
      status: nextStatus,
      updatedAt: Date.now(),
    });
    loadData();
  };

  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  const threeDays = 3 * oneDay;

  const pending = assignments.filter((a) => a.status !== 'submitted');
  const submitted = assignments.filter((a) => a.status === 'submitted');

  const critical = pending.filter((a) => a.dueAt - now < oneDay);
  const approaching = pending.filter((a) => a.dueAt - now >= oneDay && a.dueAt - now < threeDays);
  const safe = pending.filter((a) => a.dueAt - now >= threeDays);

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-text">Deadlines & Submissions</h1>
          <p className="text-xs text-text-muted mt-0.5">Track lab records, assignments & submissions</p>
        </div>

        {/* Controls: Tab switcher + Upload Button */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-surface border border-border rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveTab('pending')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'pending'
                  ? 'bg-primary text-background'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Pending ({pending.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('submitted')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'submitted'
                  ? 'bg-primary text-background'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Submitted ({submitted.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-raised-surface border border-border hover:border-primary/40 text-xs font-semibold text-text hover:text-primary transition-all shadow-sm"
            title="Upload assignment document or screenshot"
          >
            <UploadCloud className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Upload</span>
          </button>
        </div>
      </div>

      {activeTab === 'pending' ? (
        <div className="space-y-6">
          {/* Critical Zone (< 24 hrs) */}
          {critical.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2.5">
                <span className="w-2 h-2 rounded-full bg-danger animate-pulse" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-danger">
                  Critical • Under 24 Hours ({critical.length})
                </h3>
              </div>
              <div className="space-y-2">
                {critical.map((item) => (
                  <AssignmentCard
                    key={item.id}
                    item={item}
                    course={courses.find((c) => c.id === item.courseId)}
                    zone="critical"
                    onToggle={handleToggleStatus}
                    onViewAttachment={setViewAttachment}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Approaching Zone (1-3 days) */}
          {approaching.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2.5">
                <span className="w-2 h-2 rounded-full bg-warning" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-warning">
                  Approaching • 1 to 3 Days ({approaching.length})
                </h3>
              </div>
              <div className="space-y-2">
                {approaching.map((item) => (
                  <AssignmentCard
                    key={item.id}
                    item={item}
                    course={courses.find((c) => c.id === item.courseId)}
                    zone="approaching"
                    onToggle={handleToggleStatus}
                    onViewAttachment={setViewAttachment}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Safe Zone (> 3 days) */}
          {safe.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2.5">
                <span className="w-2 h-2 rounded-full bg-success" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-success">
                  Safe Zone • Upcoming ({safe.length})
                </h3>
              </div>
              <div className="space-y-2">
                {safe.map((item) => (
                  <AssignmentCard
                    key={item.id}
                    item={item}
                    course={courses.find((c) => c.id === item.courseId)}
                    zone="safe"
                    onToggle={handleToggleStatus}
                    onViewAttachment={setViewAttachment}
                  />
                ))}
              </div>
            </div>
          )}

          {pending.length === 0 && (
            <div className="py-12 text-center rounded-3xl bg-surface/30 border border-dashed border-border">
              <CheckCircle2 className="w-8 h-8 text-success/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-text">All caught up!</p>
              <p className="text-xs text-text-muted mt-1">No pending assignments or lab reports.</p>
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="mt-3 px-3.5 py-1.5 rounded-xl bg-primary/10 border border-primary/25 hover:bg-primary/20 text-xs font-semibold text-primary inline-flex items-center gap-1.5 transition-colors"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                Upload Coursework Document
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {submitted.map((item) => (
            <AssignmentCard
              key={item.id}
              item={item}
              course={courses.find((c) => c.id === item.courseId)}
              zone="submitted"
              onToggle={handleToggleStatus}
              onViewAttachment={setViewAttachment}
            />
          ))}
        </div>
      )}

      {/* Upload & Auto-fill Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        tab="deadlines"
        tabTitle="Course Deadlines"
        onSaveSuccess={loadData}
      />

      {/* Attachment Viewer */}
      <AttachmentViewerModal
        attachment={viewAttachment}
        onClose={() => setViewAttachment(null)}
      />
    </div>
  );
};

interface AssignmentCardProps {
  item: Assignment;
  course?: Course;
  zone: 'critical' | 'approaching' | 'safe' | 'submitted';
  onToggle: (item: Assignment) => void;
  onViewAttachment?: (att: FileAttachment) => void;
}

const AssignmentCard: React.FC<AssignmentCardProps> = ({
  item,
  course,
  zone,
  onToggle,
  onViewAttachment,
}) => {
  const isSubmitted = zone === 'submitted';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`p-4 rounded-3xl border transition-all ${
        isSubmitted
          ? 'bg-surface/40 border-border/40 opacity-70'
          : zone === 'critical'
          ? 'bg-danger/5 border-danger/30 hover:border-danger/50'
          : zone === 'approaching'
          ? 'bg-warning/5 border-warning/30 hover:border-warning/50'
          : 'bg-surface/70 border-border hover:border-border-focus'
      } backdrop-blur-md`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {course && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-raised-surface border border-border/50 text-text-muted font-bold">
                {course.code}
              </span>
            )}
            {item.weightPct && (
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                {item.weightPct}% grade
              </span>
            )}
          </div>

          <h4 className={`font-display font-semibold text-base mt-1.5 ${isSubmitted ? 'line-through text-text-muted' : 'text-text'}`}>
            {item.title}
          </h4>

          {item.submissionNote && (
            <p className="text-xs text-text-muted mt-1 line-clamp-2">{item.submissionNote}</p>
          )}

          <div className="flex items-center gap-2 mt-3 pt-2 border-t border-border/40 text-xs text-text-muted flex-wrap">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              {format(new Date(item.dueAt), 'EEE, MMM d, h:mm a')}
            </span>
            <span>•</span>
            <span className="font-mono text-primary font-semibold">
              {formatDistanceToNow(new Date(item.dueAt), { addSuffix: true })}
            </span>
            {item.attachment && onViewAttachment && (
              <>
                <span>•</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewAttachment(item.attachment!);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-accent-coral hover:text-accent-coral/80 bg-accent-coral/10 hover:bg-accent-coral/20 px-2 py-0.5 rounded-md border border-accent-coral/20 transition-colors"
                >
                  <Paperclip className="w-3 h-3" />
                  Attachment
                </button>
              </>
            )}
          </div>
        </div>

        {/* Submit toggle button */}
        <button
          type="button"
          onClick={() => onToggle(item)}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors shrink-0 ${
            isSubmitted
              ? 'bg-surface text-text-muted hover:text-text border border-border'
              : 'bg-primary text-background hover:bg-primary-hover shadow-sm'
          }`}
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          {isSubmitted ? 'Undo' : 'Mark Done'}
        </button>
      </div>
    </motion.div>
  );
};
