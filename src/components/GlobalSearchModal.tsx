import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  X,
  CheckSquare,
  DollarSign,
  GraduationCap,
  FileText,
  Flame,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { db } from '../db';
import type { TaskItem, Course, Assignment, Exam, Habit, Note, Expense } from '../db/schema';
import { format } from 'date-fns';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (route: string) => void;
}

interface SearchResultItem {
  id: string;
  type: 'task' | 'money' | 'timetable' | 'assignment' | 'exam' | 'habit' | 'note';
  title: string;
  subtitle?: string;
  route: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Global search execution
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const q = query.toLowerCase();

    const searchAll = async () => {
      const items: SearchResultItem[] = [];

      try {
        // 1. Tasks
        const tasks = await db.tasks.toArray();
        tasks
          .filter(
            (t) =>
              !t.deletedAt &&
              (t.title.toLowerCase().includes(q) ||
                t.notes?.toLowerCase().includes(q) ||
                t.tags?.some((tag) => tag.toLowerCase().includes(q)))
          )
          .slice(0, 4)
          .forEach((t) => {
            items.push({
              id: t.id,
              type: 'task',
              title: t.title,
              subtitle: t.dueAt ? `Due ${format(new Date(t.dueAt), 'MMM d')}` : 'Task',
              route: '/plan',
            });
          });

        // 2. Courses
        const courses = await db.courses.toArray();
        courses
          .filter(
            (c) =>
              c.name.toLowerCase().includes(q) ||
              c.code?.toLowerCase().includes(q) ||
              c.faculty?.toLowerCase().includes(q)
          )
          .slice(0, 3)
          .forEach((c) => {
            items.push({
              id: c.id,
              type: 'timetable',
              title: `${c.code || 'COURSE'}: ${c.name}`,
              subtitle: c.faculty || 'Course',
              route: '/plan',
            });
          });

        // 3. Deadlines / Assignments
        const assignments = await db.assignments.toArray();
        assignments
          .filter(
            (a) =>
              a.title.toLowerCase().includes(q) ||
              a.submissionNote?.toLowerCase().includes(q)
          )
          .slice(0, 3)
          .forEach((a) => {
            items.push({
              id: a.id,
              type: 'assignment',
              title: a.title,
              subtitle: `Due ${format(new Date(a.dueAt), 'MMM d')}`,
              route: '/plan',
            });
          });

        // 4. Notes
        const notes = await db.notes.toArray();
        notes
          .filter(
            (n) =>
              !n.deletedAt &&
              (n.title?.toLowerCase().includes(q) ||
                n.body.toLowerCase().includes(q) ||
                n.tags?.some((tag) => tag.toLowerCase().includes(q)))
          )
          .slice(0, 3)
          .forEach((n) => {
            items.push({
              id: n.id,
              type: 'note',
              title: n.title || n.body.substring(0, 30),
              subtitle: format(new Date(n.createdAt), 'MMM d'),
              route: '/plan',
            });
          });

        // 5. Habits
        const habits = await db.habits.toArray();
        habits
          .filter((h) => !h.archived && h.name.toLowerCase().includes(q))
          .slice(0, 3)
          .forEach((h) => {
            items.push({
              id: h.id,
              type: 'habit',
              title: h.name,
              subtitle: 'Habit',
              route: '/plan',
            });
          });

        // 6. Expenses
        const expenses = await db.expenses.toArray();
        expenses
          .filter(
            (e) =>
              !e.deletedAt &&
              e.note?.toLowerCase().includes(q)
          )
          .slice(0, 3)
          .forEach((e) => {
            items.push({
              id: e.id,
              type: 'money',
              title: e.note || 'Expense',
              subtitle: `₹${(e.amountPaise / 100).toFixed(0)} • ${format(new Date(e.createdAt), 'MMM d')}`,
              route: '/app',
            });
          });

        setResults(items);
      } catch {
        // offline fallback
      }
    };

    const timeout = setTimeout(searchAll, 120);
    return () => clearTimeout(timeout);
  }, [query]);

  const typeIcon = {
    task: <CheckSquare className="w-4 h-4 text-info" />,
    money: <DollarSign className="w-4 h-4 text-primary" />,
    timetable: <GraduationCap className="w-4 h-4 text-secondary" />,
    assignment: <Clock className="w-4 h-4 text-danger" />,
    exam: <GraduationCap className="w-4 h-4 text-warning" />,
    habit: <Flame className="w-4 h-4 text-success" />,
    note: <FileText className="w-4 h-4 text-text-muted" />,
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-background/80 backdrop-blur-md">
          <div className="fixed inset-0" onClick={onClose} />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            className="relative z-10 w-full max-w-lg bg-surface border border-border rounded-3xl shadow-2xl overflow-hidden"
          >
            {/* Input Header */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
              <Search className="w-4 h-4 text-text-muted shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Search tasks, timetable, deadlines, notes, expenses..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-text placeholder-text-muted/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-full text-text-muted hover:text-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-80 overflow-y-auto p-2">
              {query.trim() && results.length === 0 ? (
                <div className="py-8 text-center text-xs text-text-muted">
                  No matches found for "{query}"
                </div>
              ) : (
                results.map((item) => (
                  <div
                    key={`${item.type}_${item.id}`}
                    onClick={() => {
                      onNavigate?.(item.route);
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-raised-surface cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-xl bg-surface border border-border/60 shrink-0">
                        {typeIcon[item.type]}
                      </div>
                      <div className="min-w-0">
                        <h5 className="text-xs font-semibold text-text truncate group-hover:text-primary transition-colors">
                          {item.title}
                        </h5>
                        {item.subtitle && (
                          <p className="text-[10px] text-text-muted mt-0.5">{item.subtitle}</p>
                        )}
                      </div>
                    </div>

                    <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                ))
              )}

              {!query.trim() && (
                <div className="py-6 text-center text-xs text-text-muted">
                  Type anything to search across your whole hostel OS
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
