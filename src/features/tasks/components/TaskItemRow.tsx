import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Calendar, Repeat, Trash2, Tag, AlertCircle, Paperclip } from 'lucide-react';
import type { TaskItem, FileAttachment } from '../../../db/schema';
import { format } from 'date-fns';

interface TaskItemRowProps {
  task: TaskItem;
  onToggle: (task: TaskItem) => void;
  onDelete: (id: string) => void;
  onEdit?: (task: TaskItem) => void;
  onViewAttachment?: (att: FileAttachment) => void;
}

export const TaskItemRow: React.FC<TaskItemRowProps> = ({
  task,
  onToggle,
  onDelete,
  onEdit,
  onViewAttachment,
}) => {
  const [swiping, setSwiping] = useState(false);
  const isDone = task.status === 'done';
  const isOverdue = !isDone && task.dueAt && task.dueAt < Date.now();

  const priorityColor = {
    high: 'text-danger bg-danger/10 border-danger/20',
    med: 'text-warning bg-warning/10 border-warning/20',
    low: 'text-info bg-info/10 border-info/20',
    none: 'text-text-muted bg-surface/50 border-border',
  }[task.priority || 'none'];

  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }
    onToggle(task);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      whileTap={{ scale: 0.98 }}
      className={`group relative flex items-start gap-3 p-3.5 rounded-2xl border transition-all duration-200 ${
        isDone
          ? 'bg-surface/30 border-border/40 opacity-60'
          : isOverdue
          ? 'bg-danger/5 border-danger/25 hover:border-danger/40'
          : 'bg-surface/60 hover:bg-surface/90 border-border hover:border-border-focus'
      } backdrop-blur-md`}
      onClick={() => onEdit?.(task)}
    >
      {/* Complete Checkbox */}
      <button
        type="button"
        onClick={handleCheckboxClick}
        aria-label={isDone ? 'Mark incomplete' : 'Mark completed'}
        className={`mt-0.5 relative flex items-center justify-center w-6 h-6 rounded-full border-2 transition-all duration-200 shrink-0 ${
          isDone
            ? 'bg-primary border-primary text-background'
            : 'border-border-focus hover:border-primary hover:bg-primary/10'
        }`}
      >
        <AnimatePresence>
          {isDone && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </motion.div>
          )}
        </AnimatePresence>
      </button>

      {/* Task Content */}
      <div className="flex-1 min-w-0 pr-1">
        <div className="flex items-center gap-2">
          <p
            className={`text-sm font-medium transition-all ${
              isDone
                ? 'line-through text-text-muted'
                : 'text-text'
            }`}
          >
            {task.title}
          </p>
        </div>

        {/* Notes / Subtasks preview */}
        {task.notes && (
          <p className="text-xs text-text-muted mt-0.5 line-clamp-1">{task.notes}</p>
        )}

        {/* Metadata Chips */}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {/* Priority */}
          {task.priority && task.priority !== 'none' && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md border ${priorityColor}`}
            >
              {task.priority.toUpperCase()}
            </span>
          )}

          {/* Due date */}
          {task.dueAt && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md ${
                isOverdue
                  ? 'text-danger bg-danger/10 border border-danger/20 font-semibold'
                  : 'text-text-muted bg-raised-surface/80 border border-border/60'
              }`}
            >
              <Calendar className="w-3 h-3" />
              {format(new Date(task.dueAt), task.hasTime ? 'MMM d, h:mm a' : 'MMM d')}
            </span>
          )}

          {/* Recurring */}
          {task.repeat && task.repeat !== 'none' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded-md">
              <Repeat className="w-3 h-3" />
              {task.repeat}
            </span>
          )}

          {/* Tags */}
          {task.tags && task.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-0.5 text-[10px] text-text-muted bg-surface border border-border px-1.5 py-0.5 rounded-md"
            >
              #{tag}
            </span>
          ))}

          {/* Attachment Pill */}
          {task.attachment && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onViewAttachment?.(task.attachment!);
              }}
              className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors"
              title={`View ${task.attachment.name}`}
            >
              <Paperclip className="w-3 h-3" />
              <span className="truncate max-w-[120px]">{task.attachment.name}</span>
            </button>
          )}
        </div>
      </div>

      {/* Delete button (hover on desktop or always visible subtle) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(task.id);
        }}
        aria-label="Delete task"
        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-opacity"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </motion.div>
  );
};
