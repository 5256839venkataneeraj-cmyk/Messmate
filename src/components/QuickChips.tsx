import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Check, Edit2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CategoryIcon } from './CategoryIcon';
import { formatINR } from '../lib/money';
import { upsertCategory } from '../db';
import { hapticLight, hapticSuccess } from '../lib/haptics';

export const QuickChips: React.FC = () => {
  const categories = useAppStore((state) => state.categories);
  const logQuickExpense = useAppStore((state) => state.logQuickExpense);
  const refreshAll = useAppStore((state) => state.refreshAll);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);

  const presetCategories = categories.filter((c) => (c.presetAmountPaise || 0) > 0);

  const handleChipTap = async (catId: string, amountPaise: number) => {
    hapticSuccess();
    setJustLoggedId(catId);
    await logQuickExpense(catId, amountPaise);
    setTimeout(() => setJustLoggedId(null), 1200);
  };

  const handleSaveEdit = async () => {
    if (!editingCatId) return;
    const cat = categories.find((c) => c.id === editingCatId);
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
    <div className="w-full flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--color-primary)] font-bold">
          1-TAP QUICK BUOYS
        </span>
        <span className="text-[10px] font-mono text-[var(--color-muted)]">
          Tap = Log · Long-press = Edit
        </span>
      </div>

      {/* Floating buoy chips row */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 no-scrollbar -mx-5 px-5">
        {presetCategories.map((cat, idx) => {
          const paise = cat.presetAmountPaise || 0;
          const isJustLogged = justLoggedId === cat.id;

          return (
            <motion.button
              key={cat.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              animate={{
                y: [0, -3, 0],
              }}
              transition={{
                y: {
                  repeat: Infinity,
                  duration: 2.4 + (idx % 3) * 0.4,
                  ease: 'easeInOut',
                },
              }}
              onClick={() => handleChipTap(cat.id, paise)}
              onContextMenu={(e) => {
                e.preventDefault();
                setEditingCatId(cat.id);
                setEditAmount((paise / 100).toString());
              }}
              className={`flex-shrink-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border transition-all duration-200 ${
                isJustLogged
                  ? 'bg-[#3DDC97]/20 border-[#3DDC97] text-white shadow-[0_0_16px_rgba(61,220,151,0.4)]'
                  : 'bg-white/[0.04] border-white/[0.08] text-[var(--color-text)] hover:border-[var(--color-primary)]/50 hover:bg-white/[0.08] shadow-lg backdrop-blur-md'
              }`}
            >
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${cat.color}25`, color: cat.color }}
              >
                {isJustLogged ? <Check size={14} /> : <CategoryIcon name={cat.icon} size={14} />}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold leading-tight line-clamp-1">{cat.name}</span>
                <span className="text-[11px] font-mono text-[var(--color-primary)] font-extrabold tabular-nums">
                  {formatINR(paise)}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Modal for editing chip preset */}
      {editingCatId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-xs p-5 rounded-3xl bg-[var(--color-surface)] border border-white/10 shadow-2xl">
            <h4 className="text-sm font-bold mb-3">Edit Preset Amount</h4>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-sm font-mono text-[var(--color-muted)]">₹</span>
              <input
                type="number"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-base font-mono font-bold focus:outline-none focus:border-[var(--color-primary)]"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCatId(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-mono text-[var(--color-muted)] hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-4 py-1.5 rounded-xl text-xs font-mono font-bold bg-[var(--color-primary)] text-black"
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
