import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { TabBar } from '../components/TabBar';
import { QuickAddSheet } from '../components/QuickAddSheet';
import { Toast } from '../components/Toast';
import { Onboarding } from './Onboarding';
import { useAppStore } from '../store/useAppStore';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import {
  WifiOff,
  Search,
  Moon,
  Sun,
  ArrowLeft,
  Compass,
} from 'lucide-react';

export const AppShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const loadInitialData = useAppStore((state) => state.loadInitialData);
  const isLoading = useAppStore((state) => state.isLoading);
  const onboarded = useAppStore((state) => state.onboarded);
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);
  const theme = useAppStore((state) => state.theme);
  const updateSettings = useAppStore((state) => state.updateSettings);

  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    loadInitialData();

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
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
      <div className="min-h-screen bg-[#0A0D14] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Determine ambient world glow based on active pathname
  const getAmbientGlow = () => {
    if (location.pathname.includes('/today')) {
      return 'from-[#569AFF]/10 via-[#FF8E72]/5 to-[#0A0D14]';
    }
    if (location.pathname.includes('/plan')) {
      return 'from-[#9D65FF]/10 via-[#1AD1B5]/5 to-[#0A0D14]';
    }
    if (location.pathname.includes('/settings')) {
      return 'from-[#FF5238]/10 via-[#FFA834]/5 to-[#0A0D14]';
    }
    // Money / home default
    return 'from-[#1AD1B5]/12 via-[#569AFF]/6 to-[#0A0D14]';
  };

  return (
    <div
      className={`min-h-screen bg-[#07090E] text-[var(--color-text)] flex justify-center selection:bg-[var(--color-primary)] selection:text-black relative overflow-x-hidden`}
    >
      {/* Ambient World Glow for Desktop Left & Right flanks */}
      <div
        className={`fixed inset-0 pointer-events-none transition-colors duration-700 bg-gradient-to-tr ${getAmbientGlow()} opacity-80`}
      />

      {/* Desktop subtle background grid & branding watermark */}
      <div className="hidden lg:flex fixed top-8 left-12 flex-col gap-1 select-none pointer-events-none z-10 opacity-30">
        <span className="font-extrabold text-2xl tracking-tighter uppercase font-display">
          MessMate
        </span>
        <span className="text-[11px] font-mono tracking-widest text-[var(--color-muted)]">
          HOSTEL LIFE OS · LOCAL-FIRST
        </span>
      </div>

      <div className="hidden lg:flex fixed bottom-8 left-12 flex-col gap-1 select-none pointer-events-none z-10 opacity-40 text-xs font-mono">
        <span>390px Core Architecture</span>
        <span>IndexedDB v2 Offline Engine</span>
      </div>

      {/* Centered Mobile-first Phone Frame (360px - 480px width) */}
      <div className="w-full max-w-[480px] min-h-screen relative flex flex-col z-20 bg-[var(--color-bg)] sm:shadow-[0_0_80px_rgba(0,0,0,0.85)] sm:border-x sm:border-[var(--color-border)]">
        {/* Onboarding modal if first run */}
        {!onboarded && <Onboarding onComplete={() => useAppStore.setState({ onboarded: true })} />}

        {/* Top Minimal Shell Bar */}
        <header className="sticky top-0 z-30 px-5 pt-3 pb-2 flex items-center justify-between bg-[var(--color-bg)]/80 backdrop-blur-xl border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              title="Return to Story"
              className="p-1.5 rounded-xl hover:bg-white/5 active:scale-95 transition-transform text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              <ArrowLeft size={18} />
            </Link>
            <span className="text-base font-extrabold font-display tracking-tight text-[var(--color-text)] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-primary)] shadow-[0_0_10px_var(--color-primary)]" />
              MessMate
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Offline status indicator */}
            {isOffline && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-red-500/20 text-red-400 border border-red-500/30 flex items-center gap-1">
                <WifiOff size={10} />
                Offline
              </span>
            )}

            {/* Quick Search trigger */}
            <button
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search"
              className="p-2 rounded-xl text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-white/5 active:scale-95 transition-all"
            >
              <Search size={18} />
            </button>

            {/* Theme switcher */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="p-2 rounded-xl text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-white/5 active:scale-95 transition-all"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {/* Main Content Area (Rendered child routes) */}
        <main className="flex-1 pb-24 overflow-y-auto" data-lenis-prevent>
          <Outlet />
        </main>

        {/* Bottom Magnetic Breathing Orb Nav */}
        <TabBar />

        {/* Global Quick Add Action Sheet */}
        <QuickAddSheet />

        {/* Global Undo / Alert Toast */}
        <Toast />

        {/* Global Search Modal */}
        <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      </div>
    </div>
  );
};

export default AppShell;
