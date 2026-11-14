import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckSquare,
  Plus,
  Inbox,
  Calendar,
  AlertCircle,
  CheckCircle2,
  ListFilter,
  Search,
  UploadCloud,
  Paperclip,
} from 'lucide-react';
import { db } from '../../../db';
import type { TaskItem, FileAttachment } from '../../../db/schema';
import { TaskItemRow } from '../components/TaskItemRow';
import { TaskAddModal } from '../components/TaskAddModal';
import { getNextOccurrence } from '../lib/recurrence';
import { UploadModal } from '../../../components/upload/UploadModal';
import { AttachmentViewerModal } from '../../../components/upload/AttachmentViewerModal';

type TaskTab = 'today' | 'upcoming' | 'inbox' | 'overdue' | 'completed';

export const TasksView: React.FC = () => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [activeTab, setActiveTab] = useState<TaskTab>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [viewAttachment, setViewAttachment] = useState<FileAttachment | null>(null);
  const [undoToast, setUndoToast] = useState<{ message: string; task: TaskItem } | null>(null);

  const loadTasks = async () => {
    try {
      const all = await db.tasks.toArray();
      setTasks(all.filter((t) => !t.deletedAt));
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  // Filter tasks into categories
  const now = Date.now();
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const endOfToday = new Date().setHours(23, 59, 59, 999);

  const counts = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let upcoming = 0;
    let inbox = 0;
    let completed = 0;

    tasks.forEach((t) => {
      if (t.status === 'done') {
        completed++;
      } else {
        if (t.dueAt && t.dueAt < now) {
          overdue++;
        }
        if (t.dueAt && t.dueAt >= startOfToday && t.dueAt <= endOfToday) {
          today++;
        } else if (t.dueAt && t.dueAt > endOfToday) {
          upcoming++;
        }
        if (!t.dueAt) {
          inbox++;
        }
      }
    });

    return { overdue, today, upcoming, inbox, completed };
  }, [tasks, now, startOfToday, endOfToday]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = t.title.toLowerCase().includes(q);
        const matchesTags = t.tags?.some((tag) => tag.toLowerCase().includes(q));
        if (!matchesTitle && !matchesTags) return false;
      }

      // Tab filter
      if (activeTab === 'completed') {
        return t.status === 'done';
      }

      if (t.status === 'done') return false;

      if (activeTab === 'overdue') {
        return t.dueAt && t.dueAt < now;
      }
      if (activeTab === 'today') {
        // Overdue or due today
        return !t.dueAt || (t.dueAt && t.dueAt <= endOfToday);
      }
      if (activeTab === 'upcoming') {
        return t.dueAt && t.dueAt > endOfToday;
      }
      if (activeTab === 'inbox') {
        return !t.dueAt;
      }

      return true;
    });
  }, [tasks, activeTab, searchQuery, now, endOfToday]);

  const handleToggle = async (task: TaskItem) => {
    const isNowDone = task.status !== 'done';
    const newStatus = isNowDone ? 'done' : 'todo';

    await db.tasks.update(task.id, {
      status: newStatus,
      completedAt: isNowDone ? Date.now() : undefined,
      updatedAt: Date.now(),
    });

    // Check if task is recurring and just completed: spawn next occurrence!
    if (isNowDone && task.repeat && task.repeat !== 'none' && task.dueAt) {
      const nextDue = getNextOccurrence(task.dueAt, task.repeat, new Date());
      const nextTask: TaskItem = {
        ...task,
        id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        status: 'todo',
        dueAt: nextDue,
        completedAt: undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await db.tasks.add(nextTask);
    }

    setUndoToast({
      message: isNowDone ? 'Task completed' : 'Task marked to do',
      task,
    });

    setTimeout(() => {
      setUndoToast((prev) => (prev?.task.id === task.id ? null : prev));
    }, 4500);

    loadTasks();
  };

  const handleDelete = async (id: string) => {
    await db.tasks.update(id, { deletedAt: Date.now() });
    loadTasks();
  };

  const handleUndo = async () => {
    if (!undoToast) return;
    const { task } = undoToast;
    await db.tasks.update(task.id, {
      status: task.status,
      completedAt: task.completedAt,
      updatedAt: Date.now(),
    });
    setUndoToast(null);
    loadTasks();
  };

  const handleSaveNew = async (
    data: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>
  ) => {
    const id = `task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    await db.tasks.add({
      ...data,
      id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sortOrder: Date.now(),
    });
    loadTasks();
  };

  const tabItems: { id: TaskTab; label: string; icon: React.FC<any>; count: number }[] = [
    { id: 'today', label: 'Today', icon: CheckSquare, count: counts.today },
    { id: 'upcoming', label: 'Upcoming', icon: Calendar, count: counts.upcoming },
    { id: 'inbox', label: 'Inbox', icon: Inbox, count: counts.inbox },
    { id: 'overdue', label: 'Overdue', icon: AlertCircle, count: counts.overdue },
    { id: 'completed', label: 'Done', icon: CheckCircle2, count: counts.completed },
  ];

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-text">Tasks & To-Dos</h1>
          <p className="text-xs text-text-muted mt-0.5">Stay on top of hostel tasks and college work</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-raised-surface border border-border hover:border-primary/40 text-xs font-semibold text-text hover:text-primary transition-all shadow-sm"
            title="Upload to-do list photo or document"
          >
            <UploadCloud className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">Upload</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-background font-semibold text-xs hover:bg-primary-hover shadow-lg shadow-primary/20 transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            New Task
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative mb-4">
        <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Filter tasks or #tag..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-surface/80 border border-border focus:border-primary rounded-2xl pl-10 pr-4 py-2 text-xs text-text placeholder-text-muted/60 focus:outline-none transition-colors"
        />
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none mb-4">
        {tabItems.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-primary text-background shadow-sm'
                  : 'bg-surface/60 text-text-muted hover:text-text hover:bg-surface border border-border/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? 'bg-background/25 text-background font-bold'
                      : tab.id === 'overdue'
                      ? 'bg-danger/20 text-danger font-semibold'
                      : 'bg-raised-surface text-text-muted'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tasks List */}
      <div className="space-y-2.5">
        <AnimatePresence mode="popLayout">
          {filteredTasks.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-12 text-center rounded-3xl bg-surface/30 border border-dashed border-border"
            >
              <CheckCircle2 className="w-8 h-8 text-primary/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-text">No tasks found</p>
              <p className="text-xs text-text-muted mt-1">
                {activeTab === 'completed'
                  ? 'Completed tasks will show here.'
                  : 'Tap "New Task" above, use natural language, or upload a photo!'}
              </p>
              {activeTab !== 'completed' && (
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(true)}
                  className="mt-3 px-3.5 py-1.5 rounded-xl bg-primary/10 border border-primary/25 hover:bg-primary/20 text-xs font-semibold text-primary inline-flex items-center gap-1.5 transition-colors"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload Task List Photo
                </button>
              )}
            </motion.div>
          ) : (
            filteredTasks.map((task) => (
              <TaskItemRow
                key={task.id}
                task={task}
                onToggle={handleToggle}
                onDelete={handleDelete}
                onViewAttachment={setViewAttachment}
              />
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Undo Toast */}
      <AnimatePresence>
        {undoToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-raised-surface border border-border shadow-2xl text-xs font-medium text-text"
          >
            <span>{undoToast.message}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="text-primary hover:underline font-semibold"
            >
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <TaskAddModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveNew}
      />

      {/* Upload & Auto-fill Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        tab="tasks"
        tabTitle="Tasks"
        onSaveSuccess={loadTasks}
      />

      {/* Attachment Viewer */}
      <AttachmentViewerModal
        attachment={viewAttachment}
        onClose={() => setViewAttachment(null)}
      />
    </div>
  );
};
