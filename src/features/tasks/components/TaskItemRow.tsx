import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Calendar, Repeat, Trash2, Tag, AlertCircle } from 'lucide-react';
import type { TaskItem } from '../../../db/schema';
import { format } from 'date-fns';
import { triggerHaptic } from '../../../lib/haptics';

interface TaskItemRowProps {
  task: TaskItem;
  onToggle: (task: TaskItem) => void;
  onDelete: (id: string) => void;
  onEdit?: (task: TaskItem) => void;
}

export const TaskItemRow: React.FC<TaskItemRowProps> = ({
  task,
  onToggle,
  onDelete,
  onEdit,
}) => {
  const isDone = task.status === 'done';
  const isOverdue = !isDone && task.dueAt && task.dueAt < Date.now();

  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic(12);
    onToggle(task);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -30 }}
      whileTap={{ scale: 0.98 }}
      className={`group relative flex items-start gap-3.5 py-4 border-b border-white/5 transition-opacity ${
        isDone ? 'opacity-40' : 'opacity-100'
      }`}
      onClick={() => onEdit?.(task)}
    >
      {/* Self-drawing circular checkbox */}
      <button
        type="button"
        onClick={handleCheckboxClick}
        aria-label={isDone ? 'Mark incomplete' : 'Mark completed'}
        className={`mt-0.5 relative flex items-center justify-center w-5 h-5 rounded-full border transition-all shrink-0 ${
          isDone
            ? 'bg-[#34D399] border-[#34D399] text-black'
            : 'border-white/30 hover:border-[#FFB020]'
        }`}
      >
        <AnimatePresence>
          {isDone && (
            <motion.div
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            >
              <Check className="w-3 h-3 stroke-[3]" />
            </motion.div>
          )}
        </AnimatePresence>
      </button>

      {/* Task Content */}
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-semibold tracking-tight transition-all ${
            isDone ? 'line-through text-[#8A93A0]' : 'text-[#F4F1EA]'
          }`}
        >
          {task.title}
        </p>

        {task.notes && (
          <p className="text-xs text-[#8A93A0] font-light mt-0.5 line-clamp-1">
            {task.notes}
          </p>
        )}

        {/* Metadata info */}
        <div className="flex items-center gap-3 mt-1.5 text-[11px] font-mono text-[#8A93A0]">
          {task.dueAt && (
            <span className={`flex items-center gap-1 ${isOverdue ? 'text-[#FF4D36] font-bold' : ''}`}>
              <Calendar className="w-3 h-3" />
              {format(new Date(task.dueAt), 'MMM d, h:mm a')}
            </span>
          )}
          {task.priority && task.priority !== 'none' && (
            <span
              className={`uppercase tracking-wider font-bold ${
                task.priority === 'high' ? 'text-[#FF4D36]' : 'text-[#FFC857]'
              }`}
            >
              • {task.priority}
            </span>
          )}
        </div>
      </div>

      {/* Delete Action button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerHaptic(10);
          onDelete(task.id);
        }}
        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-[#8A93A0] hover:text-[#FF4D36] transition-opacity"
        aria-label="Delete task"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </motion.div>
  );
};
