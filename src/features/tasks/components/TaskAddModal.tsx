import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, Clock, Tag, Repeat, Sparkles, Check } from 'lucide-react';
import { parseNaturalLanguageTask } from '../lib/taskParser';
import type { TaskItem, TaskPriority } from '../../../db/schema';
import { format } from 'date-fns';

interface TaskAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>) => void;
}

export const TaskAddModal: React.FC<TaskAddModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [notes, setNotes] = useState('');
  const [repeatType, setRepeatType] = useState<string>('none');

  // Live NLP parse
  const parsed = useMemo(() => {
    if (!inputVal.trim()) return null;
    return parseNaturalLanguageTask(inputVal);
  }, [inputVal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;

    const taskData: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'> = {
      title: parsed?.cleanTitle || inputVal.trim(),
      notes: notes.trim() || undefined,
      priority: parsed?.priority || 'none',
      status: 'todo',
      dueAt: parsed?.dueAt,
      hasTime: parsed?.hasTime || false,
      tags: parsed?.tags || [],
      repeat: repeatType !== 'none' ? repeatType : undefined,
    };

    onSave(taskData);
    setInputVal('');
    setNotes('');
    setRepeatType('none');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-background/80 backdrop-blur-sm">
          {/* Backdrop click to dismiss */}
          <div className="fixed inset-0" onClick={onClose} />

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative z-10 w-full max-w-lg bg-surface border border-border rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border/50">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-primary/10 text-primary">
                  <Sparkles className="w-4 h-4" />
                </span>
                <h3 className="font-display font-semibold text-text text-base">New Task</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-surface text-text-muted hover:text-text transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Natural language input */}
              <div>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. submit DBMS lab fri 5pm !high #college"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  className="w-full bg-raised-surface border border-border focus:border-primary rounded-xl px-4 py-3 text-sm text-text placeholder-text-muted/60 focus:outline-none transition-colors"
                />
              </div>

              {/* Live Parse Chips Preview */}
              {parsed && (parsed.dueAt || parsed.priority !== 'none' || parsed.tags.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-raised-surface/50 border border-border/60">
                  <span className="text-[11px] text-text-muted font-medium mr-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-primary" /> Parsed:
                  </span>

                  {parsed.dueAt && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-primary bg-primary/15 px-2 py-0.5 rounded-md border border-primary/30">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(parsed.dueAt), parsed.hasTime ? 'EEE, MMM d, h:mm a' : 'EEE, MMM d')}
                    </span>
                  )}

                  {parsed.priority !== 'none' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-danger bg-danger/15 px-2 py-0.5 rounded-md border border-danger/30">
                      !{parsed.priority}
                    </span>
                  )}

                  {parsed.tags.map(t => (
                    <span key={t} className="inline-flex items-center gap-1 text-[11px] text-text-muted bg-surface px-1.5 py-0.5 rounded-md border border-border">
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              {/* Notes */}
              <div>
                <textarea
                  placeholder="Notes or details (optional)..."
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-raised-surface border border-border focus:border-primary rounded-xl px-4 py-2.5 text-xs text-text placeholder-text-muted/60 focus:outline-none resize-none transition-colors"
                />
              </div>

              {/* Recurrence Selector */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-text-muted flex items-center gap-1.5">
                  <Repeat className="w-3.5 h-3.5 text-primary" /> Repeat
                </span>
                <select
                  value={repeatType}
                  onChange={(e) => setRepeatType(e.target.value as any)}
                  className="bg-raised-surface border border-border text-xs text-text rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                >
                  <option value="none">Does not repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays (Mon-Fri)</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/50">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!inputVal.trim()}
                  className="flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-xl bg-primary text-background hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Add Task
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
