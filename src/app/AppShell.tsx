import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, NavLink, Link } from 'react-router-dom';
import { TabBar } from '../components/TabBar';
import { QuickAddSheet } from '../components/QuickAddSheet';
import { Toast } from '../components/Toast';
import { Onboarding } from './Onboarding';
import { useAppStore } from '../store/useAppStore';
import { useModuleStore } from '../store/useModuleStore';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { LiquidGlassTabs } from '../components/LiquidGlassTabs';
import { subscribeSyncStatus, type SyncStatus } from '../lib/sync/firestoreSync';
import {
  WifiOff,
  Cloud,
  Sparkles,
  CheckSquare,
  DollarSign,
  Receipt,
  PieChart,
  Settings as SettingsIcon,
  Plus,
  Search,
  Moon,
  Sun,
  Globe,
} from 'lucide-react';

export const AppShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const loadInitialData = useAppStore((state) => state.loadInitialData);
  const isLoading = useAppStore((state) => state.isLoading);
  const onboarded = useAppStore((state) => state.onboarded);
  const syncEnabled = useAppStore((state) => state.syncEnabled);
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);
  const theme = useAppStore((state) => state.theme);
  const updateSettings = useAppStore((state) => state.updateSettings);

  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);

  useEffect(() => {
    const unsubSync = subscribeSyncStatus(setSyncStatus);
    loadInitialData();

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubSync();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadInitialData]);

  // Handle deep link /add
  useEffect(() => {
    if (location.pathname === '/add') {
      openQuickAdd();
      navigate('/app', { replace: true });
    }
  }, [location.pathname, openQuickAdd, navigate]);

  // Global keyboard shortcuts (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    updateSettings({ theme: nextTheme });
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const navLinks = [
    { to: '/app/today', label: 'Today', icon: Sparkles },
    { to: '/app/plan', label: 'Plan & Study', icon: CheckSquare },
    { to: '/app', label: 'Finances', icon: DollarSign, end: true },
    { to: '/app/expenses', label: 'Expenses', icon: Receipt },
    { to: '/app/insights', label: 'Insights', icon: PieChart },
    { to: '/app/settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex flex-col">
      {/* Onboarding modal if first run */}
      {!onboarded && <Onboarding onComplete={() => useAppStore.setState({ onboarded: true })} />}

      {/* ============================================================
          DESKTOP WEBSITE HEADER (hidden on mobile, visible on desktop)
          ============================================================ */}
      <header className="hidden md:block sticky top-0 z-40 bg-[var(--color-surface)]/90 backdrop-blur-xl border-b border-[var(--color-border)]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 group">
              <span className="w-3.5 h-3.5 rounded-full bg-[var(--color-primary)] shadow-[0_0_12px_var(--color-primary)] transition-transform group-hover:scale-125" />
              <span className="text-xl font-black font-display tracking-tight text-[var(--color-text)]">
                MessMate
              </span>
            </Link>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[rgba(255,176,32,0.15)] text-[var(--color-primary)] border border-[rgba(255,176,32,0.3)]">
              Hostel OS
            </span>
          </div>

          {/* Navigation Links — Liquid Glass Tab Switcher ("Cloud Thing") */}
          <LiquidGlassTabs
            tabs={[
              { id: '/app/today', label: 'Today', icon: Sparkles },
              { id: '/app/plan', label: 'Plan & Study', icon: CheckSquare },
              { id: '/app', label: 'Finances', icon: DollarSign },
              { id: '/app/expenses', label: 'Expenses', icon: Receipt },
              { id: '/app/insights', label: 'Insights', icon: PieChart },
              { id: '/app/settings', label: 'Settings', icon: SettingsIcon },
            ]}
            activeTab={
              location.pathname === '/app'
                ? '/app'
                : location.pathname.startsWith('/app/today')
                ? '/app/today'
                : location.pathname.startsWith('/app/plan')
                ? '/app/plan'
                : location.pathname.startsWith('/app/expenses')
                ? '/app/expenses'
                : location.pathname.startsWith('/app/insights')
                ? '/app/insights'
                : location.pathname.startsWith('/app/settings')
                ? '/app/settings'
                : '/app/today'
            }
            onChange={(tabId) => navigate(tabId)}
            ariaLabel="Main site navigation"
            accent="var(--color-primary, #FFB020)"
          />

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            {/* Search shortcut button */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-primary)] transition-all"
              title="Global Search (⌘K)"
            >
              <Search size={14} className="text-[var(--color-primary)]" />
              <span className="font-mono text-[11px]">Search</span>
              <kbd className="text-[9px] font-mono px-1 py-0.5 rounded bg-[var(--color-surface)] border border-[var(--color-border)]">
                ⌘K
              </kbd>
            </button>

            {/* Quick Log Action */}
            <button
              type="button"
              onClick={openQuickAdd}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--color-primary)] text-black font-bold text-xs shadow-md shadow-[rgba(255,176,32,0.25)] hover:scale-105 active:scale-95 transition-all"
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>Quick Log</span>
            </button>

            {/* Landing Page link */}
            <Link
              to="/"
              className="p-2 rounded-xl text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-raised)] transition-colors"
              title="View Marketing Website"
            >
              <Globe size={16} />
            </Link>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-raised)] transition-colors"
              title="Toggle Light/Dark Theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* ============================================================
          MOBILE APP HEADER (visible on mobile only)
          ============================================================ */}
      <header className="md:hidden py-3 px-4 flex items-center justify-between border-b border-[var(--color-border-sm)] bg-[var(--color-surface)]/80 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Link to="/" className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[var(--color-primary)] shadow-[0_0_10px_var(--color-primary)]" />
            <h1 className="text-lg font-black font-display tracking-tight text-[var(--color-text)]">
              MessMate
            </h1>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)]"
            aria-label="Search"
          >
            <Search size={18} />
          </button>

          {isOffline && (
            <span className="flex items-center gap-1 text-[11px] font-mono font-medium text-[var(--color-watch)] bg-[rgba(255,200,87,0.1)] px-2 py-0.5 rounded-full border border-[rgba(255,200,87,0.2)]">
              <WifiOff size={11} />
              Offline
            </span>
          )}
          {syncEnabled && !isOffline && (
            <span className="flex items-center gap-1 text-[11px] font-mono font-medium text-[var(--color-safe)] bg-[rgba(61,220,151,0.1)] px-2 py-0.5 rounded-full border border-[rgba(61,220,151,0.2)]">
              <Cloud size={11} />
              {syncStatus?.state === 'syncing'
                ? 'Syncing'
                : syncStatus?.pendingCount
                ? `${syncStatus.pendingCount} queued`
                : 'Synced'}
            </span>
          )}
        </div>
      </header>

      {/* ============================================================
          MAIN CONTENT CONTAINER (Responsive: wide on desktop, centered mobile)
          ============================================================ */}
      <div className="w-full max-w-6xl mx-auto flex-1 px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <main className="flex-1">
          <Outlet />
        </main>
      </div>

      {/* Global Quick Add Sheet & Toast */}
      <QuickAddSheet />
      <Toast />

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={(route) => navigate(route)}
      />

      {/* Bottom Tab Bar (mobile only: md:hidden) */}
      <div className="md:hidden">
        <TabBar />
      </div>
    </div>
  );
};
