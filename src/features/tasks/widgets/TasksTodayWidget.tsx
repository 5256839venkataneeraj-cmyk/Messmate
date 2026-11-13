import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckSquare, Plus, Check, ArrowRight } from 'lucide-react';
import { db } from '../../../db';
import type { TaskItem } from '../../../db/schema';
import { TaskAddModal } from '../components/TaskAddModal';

interface TasksTodayWidgetProps {
  onNavigateToTasks?: () => void;
}

export const TasksTodayWidget: React.FC<TasksTodayWidgetProps> = ({ onNavigateToTasks }) => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const loadTasks = async () => {
    try {
      const all = await db.tasks.toArray();
      const active = all
        .filter((t) => !t.deletedAt && t.status !== 'done')
        .sort((a, b) => {
          // Sort high priority first, then due date
          const pOrder = { high: 3, med: 2, low: 1, none: 0 };
          const pDiff = (pOrder[b.priority || 'none'] || 0) - (pOrder[a.priority || 'none'] || 0);
          if (pDiff !== 0) return pDiff;
          return (a.dueAt || Infinity) - (b.dueAt || Infinity);
        })
        .slice(0, 3);
      setTasks(active);
    } catch {
      // offline/table empty safe fallback
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const handleToggle = async (task: TaskItem) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }
    const newStatus = task.status === 'done' ? 'todo' : 'done';
    await db.tasks.update(task.id, {
      status: newStatus,
      completedAt: newStatus === 'done' ? Date.now() : undefined,
      updatedAt: Date.now(),
    });
    loadTasks();
  };

  const handleSave = async (data: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>) => {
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

  return (
    <div className="p-4 rounded-3xl bg-surface/70 border border-border backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-info/10 text-info">
            <CheckSquare className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text">Tasks Today</h4>
            <p className="text-[11px] text-text-muted">{tasks.length} pending</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="p-1.5 rounded-lg bg-raised-surface text-text-muted hover:text-text hover:bg-surface border border-border/60 transition-colors"
            aria-label="Add task"
          >
            <Plus className="w-4 h-4" />
          </button>
          {onNavigateToTasks && (
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="p-1.5 rounded-lg text-text-muted hover:text-text transition-colors"
              aria-label="View all tasks"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Task List Preview */}
      <div className="space-y-2">
        {tasks.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-xs text-text-muted">All clear! No tasks pending today.</p>
          </div>
        ) : (
          tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-2.5 p-2 rounded-xl bg-raised-surface/60 border border-border/40 hover:border-border transition-colors"
            >
              <button
                type="button"
                onClick={() => handleToggle(task)}
                className="w-5 h-5 rounded-full border border-border-focus hover:border-primary flex items-center justify-center shrink-0 transition-colors"
              >
                {task.status === 'done' && <Check className="w-3 h-3 text-primary stroke-[3]" />}
              </button>
              <span className="text-xs font-medium text-text truncate flex-1">{task.title}</span>
              {task.priority && task.priority !== 'none' && (
                <span
                  className={`text-[9px] font-mono px-1 rounded ${
                    task.priority === 'high'
                      ? 'text-danger bg-danger/10'
                      : task.priority === 'med'
                      ? 'text-warning bg-warning/10'
                      : 'text-info bg-info/10'
                  }`}
                >
                  !{task.priority}
                </span>
              )}
            </div>
          ))
        )}
      </div>

      <TaskAddModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
};
