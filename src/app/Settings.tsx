import React, { useState } from 'react';
import {
  DollarSign,
  Calendar,
  Moon,
  Sun,
  Smartphone,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  Database,
  Cloud,
  Check,
  ChevronRight,
  Shield,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useModuleStore } from '../store/useModuleStore';
import { exportExpensesCSV, downloadFile, exportJSON } from '../lib/export';
import { clearAllData, getCategories, upsertCategory } from '../db';
import { seedDemoData } from '../db/seed';

export const Settings: React.FC = () => {
  const budgetPaise = useAppStore(state => state.budgetPaise);
  const cycleStartDay = useAppStore(state => state.cycleStartDay);
  const theme = useAppStore(state => state.theme);
  const haptics = useAppStore(state => state.haptics);
  const reducedMotion = useAppStore(state => state.reducedMotion);
  const syncEnabled = useAppStore(state => state.syncEnabled);
  const updateSettings = useAppStore(state => state.updateSettings);
  const showToast = useAppStore(state => state.showToast);
  const expenses = useAppStore(state => state.expenses);
  const categories = useAppStore(state => state.categories);
  const refreshAll = useAppStore(state => state.refreshAll);
  const moduleSettings = useModuleStore(state => state.settings);
  const toggleModule = useModuleStore(state => state.toggleModule);
  const enableAllModules = useModuleStore(state => state.enableAllModules);
  const disableAllProductivityModules = useModuleStore(state => state.disableAllProductivityModules);

  const [budgetRupees, setBudgetRupees] = useState((budgetPaise / 100).toString());
  const [cycleDay, setCycleDay] = useState(cycleStartDay.toString());
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSyncInfoOpen, setIsSyncInfoOpen] = useState(false);

  // Save budget
  const handleSaveBudget = async () => {
    const num = parseFloat(budgetRupees);
    if (!isNaN(num) && num > 0) {
      await updateSettings({ budgetPaise: Math.round(num * 100) });
      showToast(`Monthly budget set to ₹${num}`);
    }
  };

  // Save cycle start day
  const handleSaveCycleDay = async () => {
    const day = parseInt(cycleDay, 10);
    if (!isNaN(day) && day >= 1 && day <= 28) {
      await updateSettings({ cycleStartDay: day });
      showToast(`Cycle starts on day ${day} of every month`);
    } else {
      showToast('Cycle start day must be between 1 and 28');
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    const csv = exportExpensesCSV(expenses, categories);
    const dateStr = new Date().toISOString().split('T')[0];
    downloadFile(csv, `messmate-expenses-${dateStr}.csv`, 'text/csv');
    showToast('Exported expenses to CSV');
  };

  // JSON Backup
  const handleExportJSON = () => {
    const data = {
      version: 1,
      exportedAt: Date.now(),
      budgetPaise,
      cycleStartDay,
      expenses,
      categories,
    };
    const dateStr = new Date().toISOString().split('T')[0];
    exportJSON(data, `messmate-backup-${dateStr}.json`);
    showToast('Backup downloaded');
  };

  // JSON Restore
  const handleRestoreJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.expenses && Array.isArray(json.expenses)) {
          const { db } = await import('../db');
          await db.expenses.bulkPut(json.expenses);
          if (json.budgetPaise) await updateSettings({ budgetPaise: json.budgetPaise });
          if (json.cycleStartDay) await updateSettings({ cycleStartDay: json.cycleStartDay });
          await refreshAll();
          showToast(`Restored ${json.expenses.length} expenses from backup`);
        }
      } catch (err) {
        showToast('Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  // Load Demo Data
  const handleLoadDemo = async () => {
    await seedDemoData();
    await refreshAll();
    showToast('Loaded 30 days of hostel expenses & mess menu!');
  };

  // Reset Everything
  const handleResetEverything = async () => {
    await clearAllData();
    await refreshAll();
    setIsResetConfirmOpen(false);
    showToast('All local data cleared');
  };

  return (
    <div className="flex flex-col gap-6 pb-28">
      {/* Page Title */}
      <div className="pt-2">
        <h1 className="text-2xl font-extrabold font-display text-[var(--color-text)] tracking-tight">
          Settings & Preferences
        </h1>
        <p className="text-xs text-[var(--color-muted)]">
          Monthly budget, cycle timings, theme, and backups
        </p>
      </div>

      {/* 1. Monthly Budget & Cycle */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-4">
        <h2 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
          <DollarSign size={16} className="text-[var(--color-primary)]" />
          <span>Budget & Allowance Cycle</span>
        </h2>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-[var(--color-muted)]">
            Monthly Pocket Money / Budget (₹)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-2.5 text-[var(--color-muted)] font-mono text-sm">₹</span>
              <input
                type="number"
                value={budgetRupees}
                onChange={e => setBudgetRupees(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-sm font-mono font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveBudget}
              className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-black text-xs font-bold"
            >
              Update
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-[var(--color-muted)]">
            Cycle Start Day (1-28, when pocket money arrives)
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={28}
              value={cycleDay}
              onChange={e => setCycleDay(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-sm font-mono font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
            <button
              type="button"
              onClick={handleSaveCycleDay}
              className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-black text-xs font-bold"
            >
              Set Day
            </button>
          </div>
        </div>
      </div>

      {/* 2. Theme & Motion & Haptics */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-4">
        <h2 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
          <Smartphone size={16} className="text-[var(--color-primary)]" />
          <span>Interface & Feel</span>
        </h2>

        {/* Theme Select */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-[var(--color-text)] block">Appearance</span>
            <span className="text-[11px] text-[var(--color-muted)]">Midnight dark or clean daylight</span>
          </div>
          <div className="flex rounded-xl bg-[var(--color-raised)] p-1 border border-[var(--color-border)]">
            {(['dark', 'light', 'system'] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => updateSettings({ theme: t })}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                  theme === t
                    ? 'bg-[var(--color-primary)] text-black'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Haptic Toggle */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border-sm)]">
          <div>
            <span className="text-xs font-semibold text-[var(--color-text)] block">
              Haptic Feedback (Vibration)
            </span>
            <span className="text-[11px] text-[var(--color-muted)]">
              Subtle tick on button presses and logging
            </span>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ haptics: !haptics })}
            className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
              haptics ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-raised)]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                haptics ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Reduced Motion Override */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border-sm)]">
          <div>
            <span className="text-xs font-semibold text-[var(--color-text)] block">
              Reduced Motion
            </span>
            <span className="text-[11px] text-[var(--color-muted)]">
              Minimise animations for maximum battery/speed
            </span>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ reducedMotion: !reducedMotion })}
            className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
              reducedMotion ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-raised)]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                reducedMotion ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 3. Data & Backups (Local-First Offline) */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-4">
        <h2 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
          <Database size={16} className="text-[var(--color-primary)]" />
          <span>Local Storage & Backup</span>
        </h2>
        <p className="text-xs text-[var(--color-muted)]">
          MessMate is 100% offline-first. Your transactions never leave your phone unless you choose to sync.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[var(--color-raised)] text-xs font-semibold text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-primary)] active:scale-95 transition-all"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[var(--color-raised)] text-xs font-semibold text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-primary)] active:scale-95 transition-all"
          >
            <Download size={14} />
            <span>Backup JSON</span>
          </button>
        </div>

        <label className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[var(--color-raised)] text-xs font-semibold text-[var(--color-muted)] border border-dashed border-[var(--color-border)] hover:text-[var(--color-text)] cursor-pointer active:scale-95 transition-all">
          <Upload size={14} />
          <span>Restore from Backup</span>
          <input type="file" accept=".json" onChange={handleRestoreJSON} className="hidden" />
        </label>
      </div>

      {/* 4. Optional Cloud Sync (Supabase) */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud size={16} className="text-[var(--color-info)]" />
            <h2 className="text-sm font-bold text-[var(--color-text)]">Cloud Sync (Supabase)</h2>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ syncEnabled: !syncEnabled })}
            className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
              syncEnabled ? 'bg-[var(--color-safe)]' : 'bg-[var(--color-raised)]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                syncEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <p className="text-xs text-[var(--color-muted)]">
          {syncEnabled
            ? 'Cloud sync is active (last-write-wins). Background sync pushes changes when online.'
            : 'Optional cloud sync is currently OFF. The app works 100% offline with IndexedDB.'}
        </p>

        <button
          type="button"
          onClick={() => setIsSyncInfoOpen(!isSyncInfoOpen)}
          className="text-xs text-[var(--color-info)] hover:underline flex items-center gap-1 text-left"
        >
          <span>View Supabase setup & SQL schema</span>
          <ChevronRight size={14} />
        </button>

        {isSyncInfoOpen && (
          <div className="p-3 rounded-2xl bg-[var(--color-raised)] text-xs text-[var(--color-muted)] font-mono leading-relaxed overflow-x-auto border border-[var(--color-border-sm)]">
            <p className="text-[var(--color-text)] font-sans font-semibold mb-1">
              Supabase Row-Level Security (RLS) Schema:
            </p>
            <pre className="text-[11px]">
{`-- Run in Supabase SQL editor:
create table expenses (
  id uuid primary key,
  user_id uuid references auth.users not null,
  amount_paise bigint not null,
  category_id text not null,
  note text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);
alter table expenses enable row level security;
create policy "Users own expenses"
  on expenses for all using (auth.uid() = user_id);`}
            </pre>
          </div>
        )}
      </div>

      {/* 5. Hostel Life OS Modules */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[var(--color-text)]">Hostel Life OS Modules</h2>
            <p className="text-xs text-[var(--color-muted)]">Customize your campus toolbelt</p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={enableAllModules}
              className="px-2.5 py-1 rounded-lg bg-[rgba(255,176,32,0.15)] text-[11px] font-semibold text-[var(--color-primary)]"
            >
              All On
            </button>
            <button
              type="button"
              onClick={disableAllProductivityModules}
              className="px-2.5 py-1 rounded-lg bg-[var(--color-raised)] text-[11px] font-semibold text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              Only Money
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {[
            { id: 'tasks', label: 'Tasks & To-Dos', desc: 'Chrono NLP quick add, checklists & recurrence' },
            { id: 'timetable', label: 'Class Timetable & Bunks', desc: 'Live now/next, room finder, 75% bunk safety' },
            { id: 'assignments', label: 'Deadlines & Submissions', desc: 'Urgency radar zones & lab submission tracker' },
            { id: 'exams', label: 'Exam Countdowns', desc: 'Hero circular ring, venue cards & syllabus checklist' },
            { id: 'habits', label: 'Habit Streaks', desc: '1-tap checks, water/gym streaks & consistency' },
            { id: 'notes', label: 'Notes & Quick Capture', desc: 'Fast room thoughts & tag triage' },
          ].map((mod) => {
            const isEnabled = moduleSettings.enabledModules[mod.id as keyof typeof moduleSettings.enabledModules];
            return (
              <div
                key={mod.id}
                onClick={() => toggleModule(mod.id as any)}
                className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                  isEnabled
                    ? 'bg-[var(--color-raised)] border-[var(--color-primary)]/40 shadow-sm'
                    : 'bg-[var(--color-surface)]/60 border-[var(--color-border)] opacity-60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-[var(--color-text)] block truncate">
                    {mod.label}
                  </span>
                  <span className="text-[10px] text-[var(--color-muted)] block line-clamp-1">
                    {mod.desc}
                  </span>
                </div>
                <div
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    isEnabled
                      ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-black'
                      : 'border-[var(--color-border-sm)]'
                  }`}
                >
                  {isEnabled && <Check size={13} strokeWidth={3} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Demo Data & Reset */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-3">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Demo & Reset</h2>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleLoadDemo}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[rgba(255,176,32,0.15)] text-xs font-semibold text-[var(--color-primary)] hover:bg-[rgba(255,176,32,0.25)] active:scale-95 transition-all"
          >
            <RefreshCw size={14} />
            <span>Load Demo Data (30d)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsResetConfirmOpen(true)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[rgba(255,93,93,0.1)] text-xs font-semibold text-[var(--color-danger)] hover:bg-[rgba(255,93,93,0.2)] active:scale-95 transition-all"
          >
            <Trash2 size={14} />
            <span>Reset All</span>
          </button>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm p-5 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-danger)] shadow-2xl flex flex-col gap-3">
            <h3 className="text-base font-bold text-[var(--color-danger)] flex items-center gap-2">
              <Trash2 size={18} />
              <span>Reset Everything?</span>
            </h3>
            <p className="text-xs text-[var(--color-muted)]">
              This will permanently delete all your logged expenses, custom categories, and mess schedules from this device.
            </p>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--color-raised)] text-[var(--color-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetEverything}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--color-danger)] text-white"
              >
                Yes, Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
