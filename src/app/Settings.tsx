import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useModuleStore } from '../store/useModuleStore';
import { exportExpensesCSV, downloadFile, exportJSON } from '../lib/export';
import {
  clearAllData,
  getCategories,
  upsertCategory,
  getAiEnabled,
  setAiEnabled,
  getAiFeatureEnabled,
  setAiFeatureEnabled,
  getAiDailyCap,
  setAiDailyCap,
  getAiUsageToday,
  type AiUsageStatus,
  type AiFeatureKey,
} from '../db';
import {
  flushSyncQueue,
  linkOrSignInWithGoogle,
  pullFromCloud,
  signOutFromSync,
  subscribeSyncStatus,
  type SyncStatus,
} from '../lib/sync/firestoreSync';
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
  const loadInitialData = useAppStore(state => state.loadInitialData);
  const moduleSettings = useModuleStore(state => state.settings);
  const toggleModule = useModuleStore(state => state.toggleModule);
  const enableAllModules = useModuleStore(state => state.enableAllModules);
  const disableAllProductivityModules = useModuleStore(state => state.disableAllProductivityModules);

  const [budgetRupees, setBudgetRupees] = useState((budgetPaise / 100).toString());
  const [cycleDay, setCycleDay] = useState(cycleStartDay.toString());
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [isSyncBusy, setIsSyncBusy] = useState(false);
  const [aiMasterEnabled, setAiMasterEnabled] = useState(true);
  const [nlExpenseEnabled, setNlExpenseEnabled] = useState(true);
  const [moneyCoachEnabled, setMoneyCoachEnabled] = useState(true);
  const [bunkAdvisorEnabled, setBunkAdvisorEnabled] = useState(true);
  const [aiCapInput, setAiCapInput] = useState('20');
  const [aiUsage, setAiUsage] = useState<AiUsageStatus | null>(null);

  useEffect(() => {
    const unsubSync = subscribeSyncStatus(setSyncStatus);
    const loadAiConfig = async () => {
      const [enabled, nlEnabled, coachEnabled, bunkEnabled, cap, usage] = await Promise.all([
        getAiEnabled(),
        getAiFeatureEnabled('nlExpense'),
        getAiFeatureEnabled('moneyCoach'),
        getAiFeatureEnabled('bunkAdvisor'),
        getAiDailyCap(),
        getAiUsageToday(),
      ]);
      setAiMasterEnabled(enabled);
      setNlExpenseEnabled(nlEnabled);
      setMoneyCoachEnabled(coachEnabled);
      setBunkAdvisorEnabled(bunkEnabled);
      setAiCapInput(String(cap));
      setAiUsage(usage);
    };
    loadAiConfig();
    return () => unsubSync();
  }, []);

  const handleToggleCloudSync = async () => {
    setIsSyncBusy(true);
    try {
      await updateSettings({ syncEnabled: !syncEnabled });
      showToast(!syncEnabled ? 'Firebase Cloud Sync enabled' : 'Cloud Sync turned off');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to enable Cloud Sync');
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleLinkGoogle = async () => {
    setIsSyncBusy(true);
    try {
      const { user, switchedAccount } = await linkOrSignInWithGoogle();
      if (!syncEnabled) {
        await updateSettings({ syncEnabled: true });
      }
      if (switchedAccount) {
        showToast(`Signed into ${user.email || 'Google'} — tap "Restore from cloud" to pull data`);
      } else {
        showToast(`Linked Google account: ${user.email || 'Connected'}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncBusy(true);
    try {
      await flushSyncQueue();
      await pullFromCloud({ forceFullRestore: false });
      await loadInitialData();
      showToast('Cloud sync complete');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleRestoreFromCloud = async () => {
    setIsSyncBusy(true);
    try {
      const summary = await pullFromCloud({ forceFullRestore: true });
      await loadInitialData();
      setIsRestoreConfirmOpen(false);
      showToast(`Restored ${summary.restoredCount} items from cloud`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Restore from cloud failed');
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleSignOutCloud = async () => {
    setIsSyncBusy(true);
    try {
      await signOutFromSync();
      if (syncEnabled) {
        await updateSettings({ syncEnabled: false });
      }
      showToast('Signed out (all local data kept on device)');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-out failed');
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleToggleAiMaster = async () => {
    const next = !aiMasterEnabled;
    setAiMasterEnabled(next);
    await setAiEnabled(next);
    showToast(next ? 'Gemini AI features enabled' : 'All AI features turned off');
  };

  const handleToggleAiFeature = async (feature: AiFeatureKey, current: boolean, setter: (v: boolean) => void, label: string) => {
    const next = !current;
    setter(next);
    await setAiFeatureEnabled(feature, next);
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`);
  };

  const handleSaveAiCap = async () => {
    const num = parseInt(aiCapInput, 10);
    if (!isNaN(num) && num >= 1 && num <= 200) {
      await setAiDailyCap(num);
      const usage = await getAiUsageToday();
      setAiUsage(usage);
      setAiCapInput(String(usage.cap));
      showToast(`Daily AI limit set to ${usage.cap} calls/day`);
    } else {
      showToast('Daily AI cap must be between 1 and 200');
    }
  };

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

        {/* Lodestone Ferrofluid Switch & Mesh Flow Showcase */}
        <div className="pt-2 border-t border-[var(--color-border-sm)] flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
              <span>Ferrofluid Switch (Lodestone)</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-400 font-bold">LABS</span>
            </span>
            <span className="text-[11px] text-[var(--color-muted)]">
              Tactile GSAP magnetic switch & singularity mesh
            </span>
          </div>
          <Link
            to="/ferro"
            className="px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 text-xs font-semibold flex items-center gap-1 transition-all"
          >
            <span>Open Labs</span>
            <ChevronRight size={14} />
          </Link>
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

      {/* 4. Optional Cloud Sync (Firebase Anonymous Auth + Google Link) */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud size={16} className="text-[var(--color-info)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--color-text)]">Cloud Sync (Firebase)</h2>
              <p className="text-[11px] text-[var(--color-muted)]">
                Off by default · Zero-login works locally
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSyncBusy}
            onClick={handleToggleCloudSync}
            aria-label="Toggle Firebase Cloud Sync"
            className={`w-11 h-6 rounded-full transition-colors relative p-0.5 disabled:opacity-60 ${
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

        {/* Sync Status Row */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)]">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-[var(--color-text)] block">Sync status</span>
            <span className="text-[11px] text-[var(--color-muted)] block truncate">
              {!syncStatus?.configured
                ? 'Add VITE_FIREBASE_* keys to .env to enable cloud sync'
                : syncStatus.state === 'off'
                ? 'Off (100% local IndexedDB)'
                : syncStatus.state === 'syncing'
                ? 'Syncing delta changes...'
                : syncStatus.state === 'offline'
                ? `Offline · ${syncStatus.pendingCount} change(s) queued`
                : syncStatus.state === 'error'
                ? syncStatus.lastError || 'Sync error — retry queued'
                : syncStatus.pendingCount > 0
                ? `${syncStatus.pendingCount} delta(s) pending`
                : syncStatus.lastSyncedAt
                ? `Synced · ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'Synced (last-write-wins)'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${
                syncStatus?.state === 'idle' && syncEnabled
                  ? 'bg-[rgba(61,220,151,0.15)] text-[var(--color-safe)]'
                  : syncStatus?.state === 'syncing'
                  ? 'bg-[rgba(106,169,255,0.15)] text-[var(--color-info)]'
                  : syncStatus?.state === 'offline'
                  ? 'bg-[rgba(255,200,87,0.15)] text-[var(--color-watch)]'
                  : syncStatus?.state === 'error'
                  ? 'bg-[rgba(255,93,93,0.15)] text-[var(--color-danger)]'
                  : 'bg-[var(--color-surface)] text-[var(--color-muted)]'
              }`}
            >
              {syncStatus?.state || 'off'}
            </span>
            {syncEnabled && (
              <button
                type="button"
                disabled={isSyncBusy}
                onClick={handleSyncNow}
                className="px-2.5 py-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)] disabled:opacity-50"
              >
                Sync Now
              </button>
            )}
          </div>
        </div>

        {/* Auth & Google Link Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-[var(--color-text)] block">
              {syncStatus?.uid
                ? syncStatus.isAnonymous
                  ? 'Anonymous Cloud Session'
                  : `Google: ${syncStatus.email || syncStatus.displayName || 'Linked'}`
                : 'No Cloud Account'}
            </span>
            <span className="text-[10px] font-mono text-[var(--color-muted)] block truncate">
              {syncStatus?.uid
                ? `UID: ${syncStatus.uid.slice(0, 12)}... · Attachment blobs stay local`
                : 'Enable sync for Anonymous Auth, or link Google for cross-device restore'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(!syncStatus?.uid || syncStatus.isAnonymous) && (
              <button
                type="button"
                disabled={isSyncBusy || !syncStatus?.configured}
                onClick={handleLinkGoogle}
                className="px-3 py-1.5 rounded-xl bg-[rgba(106,169,255,0.15)] border border-[rgba(106,169,255,0.35)] text-[var(--color-info)] text-xs font-semibold hover:bg-[rgba(106,169,255,0.25)] disabled:opacity-50 transition-all"
              >
                {syncStatus?.uid ? 'Link Google Account' : 'Sign in with Google'}
              </button>
            )}
            {syncStatus?.uid && (
              <button
                type="button"
                disabled={isSyncBusy}
                onClick={handleSignOutCloud}
                className="px-2.5 py-1.5 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-muted)] hover:text-[var(--color-text)] disabled:opacity-50"
              >
                Sign out
              </button>
            )}
          </div>
        </div>

        {/* Restore from Cloud Flow */}
        <button
          type="button"
          disabled={isSyncBusy || !syncStatus?.configured}
          onClick={() => setIsRestoreConfirmOpen(true)}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[var(--color-raised)] text-xs font-semibold text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-info)] disabled:opacity-50 active:scale-95 transition-all"
        >
          <Download size={14} className="text-[var(--color-info)]" />
          <span>Restore from cloud</span>
        </button>
      </div>

      {/* 4.5 Gemini AI & Free-Tier Guard */}
      <div className="glass-card p-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--color-primary)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--color-text)]">Gemini AI (Free Tier)</h2>
              <p className="text-[11px] text-[var(--color-muted)]">
                On-demand Firebase AI Logic with local caching &amp; daily cap
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleAiMaster}
            aria-label="Toggle all AI features"
            className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
              aiMasterEnabled ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-raised)]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                aiMasterEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between px-3 py-2.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)]">
          <span className="text-xs text-[var(--color-muted)]">AI calls left today</span>
          <span className="font-mono text-xs font-bold text-[var(--color-primary)] tabular-nums">
            {aiUsage ? `${aiUsage.remaining} / ${aiUsage.cap}` : '20 / 20'}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-[var(--color-muted)]">
            Daily AI Call Cap (1–200)
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={200}
              value={aiCapInput}
              onChange={(e) => setAiCapInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-sm font-mono font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
            <button
              type="button"
              onClick={handleSaveAiCap}
              className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-black text-xs font-bold"
            >
              Save Cap
            </button>
          </div>
        </div>

        {/* Individual AI Feature Toggles */}
        <div className={`pt-2 border-t border-[var(--color-border-sm)] flex flex-col gap-2.5 ${!aiMasterEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          {[
            {
              key: 'nlExpense' as AiFeatureKey,
              label: 'Natural-Language Expense Quick-Add',
              desc: 'Smart expense parsing inside Quick Add Sheet (with offline regex fallback)',
              enabled: nlExpenseEnabled,
              setter: setNlExpenseEnabled,
            },
            {
              key: 'moneyCoach' as AiFeatureKey,
              label: 'Weekly Money Coach (Insights)',
              desc: 'On-demand 7-day spending diagnosis and savings tips',
              enabled: moneyCoachEnabled,
              setter: setMoneyCoachEnabled,
            },
            {
              key: 'bunkAdvisor' as AiFeatureKey,
              label: 'Bunk Advisor (Today Dashboard)',
              desc: 'On-demand class attendance & deadline safety advice',
              enabled: bunkAdvisorEnabled,
              setter: setBunkAdvisorEnabled,
            },
          ].map((feat) => (
            <div key={feat.key} className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[var(--color-text)] block">
                  {feat.label}
                </span>
                <span className="text-[11px] text-[var(--color-muted)]">
                  {feat.desc}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleToggleAiFeature(feat.key, feat.enabled, feat.setter, feat.label)}
                aria-label={`Toggle ${feat.label}`}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 shrink-0 ${
                  feat.enabled ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-raised)]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    feat.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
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

      {/* Restore from Cloud Confirmation Modal */}
      {isRestoreConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm p-5 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-info)] shadow-2xl flex flex-col gap-3">
            <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
              <Cloud size={18} className="text-[var(--color-info)]" />
              <span>Restore from cloud?</span>
            </h3>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              This pulls all synced tables from Firestore (<code className="font-mono">users/{'{uid}'}/...</code>) and merges them using last-write-wins (<code className="font-mono">updatedAt</code>). Newer local records and local attachment files stay preserved.
            </p>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                disabled={isSyncBusy}
                onClick={() => setIsRestoreConfirmOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--color-raised)] text-[var(--color-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSyncBusy}
                onClick={handleRestoreFromCloud}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[var(--color-info)] text-black disabled:opacity-60"
              >
                {isSyncBusy ? 'Restoring...' : 'Restore Now'}
              </button>
            </div>
          </div>
        </div>
      )}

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
