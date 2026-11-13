import React, { useState } from 'react';
import { Trash2, Edit3, Coffee } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CategoryIcon } from './CategoryIcon';
import { formatINR } from '../lib/money';
import type { Expense } from '../db/schema';
import { addExpense } from '../db';

export const TodayLog: React.FC = () => {
  const expenses = useAppStore(state => state.expenses);
  const categories = useAppStore(state => state.categories);
  const deleteExpenseWithUndo = useAppStore(state => state.deleteExpenseWithUndo);
  const refreshAll = useAppStore(state => state.refreshAll);

  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');

  // Filter today's expenses
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayExpenses = expenses.filter(e => e.createdAt >= todayStart.getTime());

  const catMap = new Map(categories.map(c => [c.id, c]));

  const handleStartEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setEditAmount((exp.amountPaise / 100).toString());
    setEditNote(exp.note || '');
  };

  const handleSaveEdit = async () => {
    if (!editingExpense) return;
    const num = parseFloat(editAmount);
    if (!isNaN(num) && num > 0) {
      await addExpense({
        ...editingExpense,
        amountPaise: Math.round(num * 100),
        note: editNote.trim() || undefined,
        updatedAt: Date.now(),
      });
      await refreshAll();
    }
    setEditingExpense(null);
  };

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
          Today's Log ({todayExpenses.length})
        </h3>
        <span className="text-[11px] text-[var(--color-muted-sm)]">Tap to edit · Delete with undo</span>
      </div>

      {todayExpenses.length === 0 ? (
        <div className="p-8 rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col items-center justify-center text-center gap-2">
          <div className="w-10 h-10 rounded-2xl bg-[var(--color-raised)] flex items-center justify-center text-[var(--color-muted)]">
            <Coffee size={20} />
          </div>
          <p className="text-sm font-medium text-[var(--color-text)]">All quiet today</p>
          <p className="text-xs text-[var(--color-muted)] max-w-xs">
            No expenses logged yet. Tap a quick chip above or press + to log in 3 seconds.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {todayExpenses.map(exp => {
            const cat = catMap.get(exp.categoryId);
            const timeStr = new Date(exp.createdAt).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={exp.id}
                className="group flex items-center justify-between p-3.5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[rgba(255,176,32,0.3)] shadow-sm transition-all"
              >
                <button
                  type="button"
                  onClick={() => handleStartEdit(exp)}
                  className="flex items-center gap-3 text-left flex-1 min-w-0"
                >
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${cat?.color || '#FFB020'}20`,
                      color: cat?.color || '#FFB020',
                    }}
                  >
                    <CategoryIcon name={cat?.icon || 'HelpCircle'} size={20} />
                  </div>

                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-semibold text-[var(--color-text)] truncate">
                      {cat?.name || 'Expense'}
                    </span>
                    <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                      <span className="font-mono">{timeStr}</span>
                      {exp.note && (
                        <>
                          <span>•</span>
                          <span className="truncate italic max-w-[140px]">{exp.note}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
                    {formatINR(exp.amountPaise)}
                  </span>

                  <button
                    type="button"
                    onClick={() => deleteExpenseWithUndo(exp.id)}
                    aria-label={`Delete ${cat?.name || 'expense'}`}
                    className="p-2 rounded-xl text-[var(--color-muted)] hover:text-[var(--color-danger)] hover:bg-[rgba(255,93,93,0.15)] active:scale-90 transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit modal */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm p-5 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-2xl flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">Edit Expense</h3>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--color-muted)]">Amount (₹)</label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-[var(--color-muted)] font-mono text-sm">₹</span>
                <input
                  type="number"
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-[var(--color-text)] font-mono font-bold text-lg outline-none focus:border-[var(--color-primary)]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--color-muted)]">Note (optional)</label>
              <input
                type="text"
                placeholder="e.g. Maggi + cold coffee"
                value={editNote}
                onChange={e => setEditNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-[var(--color-text)] text-sm outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[var(--color-raised)] text-[var(--color-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[var(--color-primary)] text-black"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
