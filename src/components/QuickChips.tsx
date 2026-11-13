import React, { useState } from 'react';
import { Plus, Edit2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CategoryIcon } from './CategoryIcon';
import { formatINR } from '../lib/money';
import { upsertCategory } from '../db';

export const QuickChips: React.FC = () => {
  const categories = useAppStore(state => state.categories);
  const logQuickExpense = useAppStore(state => state.logQuickExpense);
  const refreshAll = useAppStore(state => state.refreshAll);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');

  // Top presets with a presetAmount
  const presetCategories = categories.filter(c => (c.presetAmountPaise || 0) > 0);

  const handleChipTap = async (catId: string, amountPaise: number) => {
    await logQuickExpense(catId, amountPaise);
  };

  const handleSaveEdit = async () => {
    if (!editingCatId) return;
    const cat = categories.find(c => c.id === editingCatId);
    if (!cat) return;
    const num = parseFloat(editAmount);
    if (!isNaN(num) && num > 0) {
      await upsertCategory({
        ...cat,
        presetAmountPaise: Math.round(num * 100),
      });
      await refreshAll();
    }
    setEditingCatId(null);
  };

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
          1-Tap Quick Log
        </span>
        <span className="text-[11px] text-[var(--color-muted-sm)]">Tap to log · Long-press to edit</span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {presetCategories.map(cat => {
          const paise = cat.presetAmountPaise || 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleChipTap(cat.id, paise)}
              onContextMenu={e => {
                e.preventDefault();
                setEditingCatId(cat.id);
                setEditAmount((paise / 100).toString());
              }}
              className="group flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-sm hover:border-[rgba(255,176,32,0.4)] hover:bg-[var(--color-raised)] active:scale-95 transition-all text-left"
            >
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
              >
                <CategoryIcon name={cat.icon} size={15} />
              </div>

              <div className="flex flex-col">
                <span className="text-xs font-medium text-[var(--color-text)] whitespace-nowrap">
                  {cat.name}
                </span>
                <span className="font-mono text-xs font-bold text-[var(--color-primary)] whitespace-nowrap tabular-nums">
                  {formatINR(paise)}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Modal for editing preset amount */}
      {editingCatId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xs p-5 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-2xl flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Edit Preset for {categories.find(c => c.id === editingCatId)?.name}
            </h3>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-[var(--color-muted)] font-mono text-sm">₹</span>
              <input
                type="number"
                value={editAmount}
                onChange={e => setEditAmount(e.target.value)}
                autoFocus
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-[var(--color-text)] font-mono font-bold text-lg outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingCatId(null)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--color-raised)] text-[var(--color-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--color-primary)] text-black"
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
