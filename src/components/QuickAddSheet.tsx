import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronDown,
  ChevronUp,
  FileText,
  DollarSign,
  CheckSquare,
  Sparkles,
  Calendar,
  Check,
} from 'lucide-react';
import { LiquidGlassTabs } from './LiquidGlassTabs';
import { useAppStore } from '../store/useAppStore';
import { Numpad } from './Numpad';
import { CategoryIcon } from './CategoryIcon';
import { parseInputToPaise } from '../lib/money';
import { parseNaturalLanguageTask } from '../features/tasks/lib/taskParser';
import { parseNaturalLanguageExpense } from '../lib/ai/features';
import { db, getAiEnabled, getAiFeatureEnabled } from '../db';
import { format } from 'date-fns';

type QuickMode = 'expense' | 'task' | 'note';

export const QuickAddSheet: React.FC = () => {
  const isOpen = useAppStore((state) => state.isQuickAddOpen);
  const closeSheet = useAppStore((state) => state.closeQuickAdd);
  const categories = useAppStore((state) => state.categories);
  const logQuickExpense = useAppStore((state) => state.logQuickExpense);

  const [mode, setMode] = useState<QuickMode>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [note, setNote] = useState('');

  // Task / Note states
  const [taskInput, setTaskInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  // Phase 5.1: Natural-language AI expense quick-add
  const [nlFeatureOn, setNlFeatureOn] = useState(false);
  const [nlExpenseInput, setNlExpenseInput] = useState('');
  const [nlParsing, setNlParsing] = useState(false);
  const [nlHint, setNlHint] = useState<string | null>(null);
  const [suggestedCatId, setSuggestedCatId] = useState<string | null>(null);

  // Live task parse
  const parsedTask = useMemo(() => {
    if (!taskInput.trim()) return null;
    return parseNaturalLanguageTask(taskInput);
  }, [taskInput]);

  useEffect(() => {
    if (isOpen) {
      setMode('expense');
      setAmountInput('');
      setNote('');
      setShowMore(false);
      setTaskInput('');
      setNoteInput('');
      setNlExpenseInput('');
      setNlParsing(false);
      setNlHint(null);
      setSuggestedCatId(null);

      Promise.all([getAiEnabled(), getAiFeatureEnabled('nlExpense')])
        .then(([master, feature]) => setNlFeatureOn(master && feature))
        .catch(() => setNlFeatureOn(false));
    }
  }, [isOpen]);

  const handleNlExpenseParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlExpenseInput.trim() || nlParsing) return;

    setNlParsing(true);
    setNlHint(null);
    try {
      const parsed = await parseNaturalLanguageExpense(nlExpenseInput, categories);
      if (parsed.amountPaise > 0) {
        const rupees = parsed.amountPaise / 100;
        setAmountInput(Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2));
      }
      setNote(parsed.note);
      setSuggestedCatId(parsed.categoryId);
      setShowMore(true);

      if (parsed.warning) {
        setNlHint(parsed.warning);
      } else if (parsed.source === 'cache') {
        setNlHint('Matched from cache');
      } else if (parsed.source === 'ai') {
        setNlHint('Parsed with Gemini AI');
      } else {
        setNlHint('Parsed offline');
      }
    } catch (err) {
      setNlHint(err instanceof Error ? err.message : 'Could not parse expense');
    } finally {
      setNlParsing(false);
    }
  };

  const handleCategoryTap = async (catId: string) => {
    const cat = categories.find((c) => c.id === catId);
    let paiseToLog: number | null = null;

    if (amountInput.trim() !== '') {
      paiseToLog = parseInputToPaise(amountInput);
    } else if (cat?.presetAmountPaise && cat.presetAmountPaise > 0) {
      paiseToLog = cat.presetAmountPaise;
    } else {
      paiseToLog = 5000;
    }

    if (paiseToLog && paiseToLog > 0) {
      await logQuickExpense(catId, paiseToLog, note.trim() || undefined);
      closeSheet();
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;

    const id = `task_${Date.now()}`;
    await db.tasks.add({
      id,
      title: parsedTask?.cleanTitle || taskInput.trim(),
      priority: parsedTask?.priority || 'none',
      status: 'todo',
      dueAt: parsedTask?.dueAt,
      hasTime: parsedTask?.hasTime || false,
      tags: parsedTask?.tags || [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sortOrder: Date.now(),
    });

    closeSheet();
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;

    const tags: string[] = [];
    const tagMatches = noteInput.match(/#([\w-]+)/g);
    if (tagMatches) {
      tagMatches.forEach((t) => tags.push(t.substring(1).toLowerCase()));
    }

    const firstLine = noteInput.trim().split('\n')[0];
    const title = firstLine.length > 40 ? firstLine.substring(0, 40) + '...' : firstLine;

    const id = `note_${Date.now()}`;
    await db.notes.add({
      id,
      title,
      body: noteInput.trim(),
      kind: 'note',
      tags,
      pinned: false,
      inbox: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    closeSheet();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeSheet}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Bottom Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
            className="relative z-10 w-full max-w-lg rounded-t-3xl bg-[var(--color-surface)] border-t border-[var(--color-border)] shadow-2xl p-5 pb-safe max-h-[92vh] overflow-y-auto flex flex-col gap-4"
          >
            {/* Header: Mode Liquid Glass Segmented Control + Close */}
            <div className="flex items-center justify-between pb-1">
              <LiquidGlassTabs
                tabs={[
                  { id: 'expense', label: 'Expense', icon: DollarSign },
                  { id: 'task', label: 'Task', icon: CheckSquare },
                  { id: 'note', label: 'Note', icon: FileText },
                ]}
                activeTab={mode}
                onChange={(id) => setMode(id as QuickMode)}
                ariaLabel="Quick log category"
              />

              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close sheet"
                className="p-1.5 rounded-full bg-[var(--color-raised)] text-[var(--color-muted)] hover:text-[var(--color-text)] active:scale-95 transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* EXPENSE MODE */}
            {mode === 'expense' && (
              <>
                {nlFeatureOn && (
                  <form onSubmit={handleNlExpenseParse} className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Sparkles
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-primary)] pointer-events-none"
                        />
                        <input
                          type="text"
                          value={nlExpenseInput}
                          onChange={(e) => setNlExpenseInput(e.target.value)}
                          placeholder="Smart add: e.g. chai and maggi 80"
                          className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] focus:border-[var(--color-primary)] text-xs text-[var(--color-text)] outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!nlExpenseInput.trim() || nlParsing}
                        className="px-3 py-2 rounded-xl bg-[rgba(255,176,32,0.18)] border border-[rgba(255,176,32,0.35)] text-[var(--color-primary)] text-xs font-bold disabled:opacity-50 hover:bg-[rgba(255,176,32,0.28)] transition-colors shrink-0"
                      >
                        {nlParsing ? 'Parsing...' : 'AI Parse'}
                      </button>
                    </div>

                    {(nlHint || suggestedCatId) && (
                      <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                        <span className="text-[var(--color-muted)] truncate">
                          {nlHint}
                        </span>
                        {suggestedCatId && amountInput && (
                          <button
                            type="button"
                            onClick={() => handleCategoryTap(suggestedCatId)}
                            className="px-2.5 py-1 rounded-lg bg-[var(--color-primary)] text-black font-bold text-[11px] shrink-0 active:scale-95 transition-transform"
                          >
                            Save ₹{amountInput} · {categories.find((c) => c.id === suggestedCatId)?.name || 'Category'}
                          </button>
                        )}
                      </div>
                    )}
                  </form>
                )}

                {/* Big Amount Display */}
                <div className="flex items-center justify-center py-2 px-4 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)]">
                  <span className="text-2xl font-bold font-mono text-[var(--color-muted)] mr-1">₹</span>
                  <span className="text-4xl font-extrabold font-mono text-[var(--color-text)] tabular-nums tracking-tight min-h-[44px] flex items-center">
                    {amountInput || '0'}
                  </span>
                </div>

                {/* Custom Numpad */}
                <Numpad value={amountInput} onChange={setAmountInput} />

                {/* Category Grid: tap category = immediate save! */}
                <div className="flex flex-col gap-2 pt-2 border-t border-[var(--color-border-sm)]">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                      Tap Category to Save
                    </span>
                    <span className="text-[11px] text-[var(--color-primary)] font-medium">1-Tap Finish</span>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto p-1">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryTap(cat.id)}
                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border)] hover:border-[var(--color-primary)] active:scale-95 transition-all group"
                      >
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center mb-1 transition-transform group-hover:scale-110"
                          style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} size={18} />
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--color-text)] text-center line-clamp-1">
                          {cat.name}
                        </span>
                        {cat.presetAmountPaise && (
                          <span className="text-[10px] font-mono text-[var(--color-muted)] tabular-nums">
                            ₹{cat.presetAmountPaise / 100}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional "More" Drawer for Note and Time */}
                <div className="flex flex-col border-t border-[var(--color-border-sm)] pt-2">
                  <button
                    type="button"
                    onClick={() => setShowMore(!showMore)}
                    className="flex items-center justify-between py-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
                  >
                    <span>Add Note & Custom Time (Optional)</span>
                    {showMore ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>

                  {showMore && (
                    <div className="flex flex-col gap-2 pt-2">
                      <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)]">
                        <FileText size={16} className="text-[var(--color-muted)] shrink-0" />
                        <input
                          type="text"
                          placeholder="Note (e.g. Maggi, Printout lab 3)"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          className="w-full bg-transparent text-xs text-[var(--color-text)] outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TASK MODE */}
            {mode === 'task' && (
              <form onSubmit={handleCreateTask} className="space-y-4 pt-1">
                <div>
                  <label className="text-xs text-[var(--color-muted)] block mb-1">
                    Natural Language Task Add
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="e.g. submit DBMS record fri 5pm !high #college"
                    value={taskInput}
                    onChange={(e) => setTaskInput(e.target.value)}
                    className="w-full bg-[var(--color-raised)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl px-4 py-3 text-xs text-[var(--color-text)] outline-none"
                  />
                </div>

                {/* Live parsed preview chips */}
                {parsedTask && (parsedTask.dueAt || parsedTask.priority !== 'none' || parsedTask.tags.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border-sm)]">
                    <span className="text-[11px] text-[var(--color-muted)] font-medium flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[var(--color-primary)]" /> Parsed:
                    </span>
                    {parsedTask.dueAt && (
                      <span className="text-[10px] font-mono text-[var(--color-primary)] bg-[var(--color-primary)]/15 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(parsedTask.dueAt), parsedTask.hasTime ? 'EEE, MMM d, h:mm a' : 'EEE, MMM d')}
                      </span>
                    )}
                    {parsedTask.priority !== 'none' && (
                      <span className="text-[10px] font-mono font-bold text-danger bg-danger/15 px-2 py-0.5 rounded-md">
                        !{parsedTask.priority}
                      </span>
                    )}
                    {parsedTask.tags.map((t) => (
                      <span key={t} className="text-[10px] text-[var(--color-muted)] bg-[var(--color-surface)] px-1.5 py-0.5 rounded-md border border-[var(--color-border)]">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!taskInput.trim()}
                  className="w-full py-3 rounded-xl bg-[var(--color-primary)] text-black font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Save Task
                </button>
              </form>
            )}

            {/* NOTE MODE */}
            {mode === 'note' && (
              <form onSubmit={handleCreateNote} className="space-y-4 pt-1">
                <div>
                  <label className="text-xs text-[var(--color-muted)] block mb-1">
                    Quick Capture Note (with #tags)
                  </label>
                  <textarea
                    rows={4}
                    autoFocus
                    placeholder="Catch room ideas, lecture notes, quick reminders..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="w-full bg-[var(--color-raised)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl p-3 text-xs text-[var(--color-text)] outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!noteInput.trim()}
                  className="w-full py-3 rounded-xl bg-[var(--color-primary)] text-black font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Capture Note
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
