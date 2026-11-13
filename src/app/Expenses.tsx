import React, { useState, useMemo } from 'react';
import { Search, Filter, Trash2, ArrowUpDown, Calendar, Tag } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatINR } from '../lib/money';
import type { Expense } from '../db/schema';
import { addExpense } from '../db';

export const Expenses: React.FC = () => {
  const expenses = useAppStore(state => state.expenses);
  const categories = useAppStore(state => state.categories);
  const deleteExpenseWithUndo = useAppStore(state => state.deleteExpenseWithUndo);
  const refreshAll = useAppStore(state => state.refreshAll);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Edit modal state
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editCatId, setEditCatId] = useState('');

  const catMap = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);

  // Available months from expenses
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach(e => {
      const d = new Date(e.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      set.add(key);
    });
    return Array.from(set).sort().reverse();
  }, [expenses]);

  // Filtered and sorted expenses
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter(e => {
        // Category filter
        if (selectedCatId !== 'all' && e.categoryId !== selectedCatId) return false;

        // Month filter
        if (selectedMonth !== 'all') {
          const d = new Date(e.createdAt);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          if (key !== selectedMonth) return false;
        }

        // Search query (matches note or category name)
        if (searchQuery.trim() !== '') {
          const q = searchQuery.toLowerCase();
          const catName = catMap.get(e.categoryId)?.name?.toLowerCase() || '';
          const noteText = e.note?.toLowerCase() || '';
          if (!catName.includes(q) && !noteText.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
  }, [expenses, selectedCatId, selectedMonth, searchQuery, sortOrder, catMap]);

  // Group expenses by Date header
  const groupedExpenses = useMemo(() => {
    const groups: { [dateStr: string]: Expense[] } = {};
    filteredExpenses.forEach(exp => {
      const dateStr = new Date(exp.createdAt).toLocaleDateString('en-IN', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(exp);
    });
    return groups;
  }, [filteredExpenses]);

  // Total amount of current filtered set
  const totalFilteredPaise = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amountPaise, 0),
    [filteredExpenses]
  );

  const handleStartEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setEditAmount((exp.amountPaise / 100).toString());
    setEditNote(exp.note || '');
    setEditCatId(exp.categoryId);
  };

  const handleSaveEdit = async () => {
    if (!editingExpense) return;
    const num = parseFloat(editAmount);
    if (!isNaN(num) && num > 0) {
      await addExpense({
        ...editingExpense,
        amountPaise: Math.round(num * 100),
        note: editNote.trim() || undefined,
        categoryId: editCatId || editingExpense.categoryId,
        updatedAt: Date.now(),
      });
      await refreshAll();
    }
    setEditingExpense(null);
  };

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Header & Total Summary */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-2xl font-extrabold font-display text-[var(--color-text)] tracking-tight">
            All Expenses
          </h1>
          <p className="text-xs text-[var(--color-muted)]">
            {filteredExpenses.length} records · Total {formatINR(totalFilteredPaise)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSortOrder(s => (s === 'desc' ? 'asc' : 'desc'))}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
        >
          <ArrowUpDown size={13} />
          <span>{sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-3 text-[var(--color-muted)]" />
        <input
          type="text"
          placeholder="Search by category or note (e.g. Maggi, Xerox)..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] text-sm text-[var(--color-text)] placeholder-[var(--color-muted-sm)] outline-none focus:border-[var(--color-primary)] transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-2.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)]"
          >
            Clear
          </button>
        )}
      </div>

      {/* Filter Chips: Category & Month */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        <select
          value={selectedCatId}
          onChange={e => setSelectedCatId(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        >
          <option value="all">All Categories</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={selectedMonth}
          onChange={e => setSelectedMonth(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        >
          <option value="all">All Months</option>
          {availableMonths.map(m => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Grouped Expenses List */}
      {filteredExpenses.length === 0 ? (
        <div className="p-12 rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col items-center justify-center text-center gap-2">
          <Tag size={24} className="text-[var(--color-muted)]" />
          <p className="text-sm font-semibold text-[var(--color-text)]">No expenses found</p>
          <p className="text-xs text-[var(--color-muted)] max-w-xs">
            Try adjusting your search terms or filters.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {Object.entries(groupedExpenses).map(([dateLabel, items]) => {
            const dayTotal = items.reduce((sum, e) => sum + e.amountPaise, 0);

            return (
              <div key={dateLabel} className="flex flex-col gap-2">
                {/* Sticky Date Header */}
                <div className="sticky top-14 z-20 flex items-center justify-between py-1.5 px-3 rounded-xl bg-[var(--color-raised)]/90 backdrop-blur-md border border-[var(--color-border-sm)] shadow-sm">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-muted)]">
                    <Calendar size={13} className="text-[var(--color-primary)]" />
                    <span>{dateLabel}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--color-text)] tabular-nums">
                    {formatINR(dayTotal)}
                  </span>
                </div>

                {/* Items in Day */}
                <div className="flex flex-col gap-2">
                  {items.map(exp => {
                    const cat = catMap.get(exp.categoryId);
                    const timeStr = new Date(exp.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[rgba(255,176,32,0.3)] shadow-sm transition-all"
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
                                  <span className="truncate italic max-w-[160px]">{exp.note}</span>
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
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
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
              <label className="text-xs text-[var(--color-muted)]">Category</label>
              <select
                value={editCatId}
                onChange={e => setEditCatId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-sm text-[var(--color-text)] outline-none"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--color-muted)]">Note</label>
              <input
                type="text"
                placeholder="Optional note"
                value={editNote}
                onChange={e => setEditNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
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
