import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { OrbNav } from '../components/OrbNav';
import { QuickAddSheet } from '../components/QuickAddSheet';
import { Toast } from '../components/Toast';
import { Onboarding } from './Onboarding';
import { useAppStore } from '../store/useAppStore';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import {
  WifiOff,
  Cloud,
  Search,
  Moon,
  Sun,
  Globe,
} from 'lucide-react';
import { triggerHaptic } from '../lib/haptics';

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
    triggerHaptic(10);
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    updateSettings({ theme: nextTheme });
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#07080B] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#FFB020] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#050608] text-[var(--color-text)] flex justify-center relative overflow-x-hidden selection:bg-[#FFB020] selection:text-black">
      {/* Desktop Ambient Living Glow behind the app column */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none hidden md:block overflow-hidden"
      >
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[700px] rounded-full bg-[radial-gradient(circle_at_center,rgba(255,176,32,0.06)_0%,rgba(14,116,144,0.04)_50%,transparent_75%)] filter blur-[100px]" />
      </div>

      {/* Onboarding modal if first run */}
      {!onboarded && <Onboarding onComplete={() => useAppStore.setState({ onboarded: true })} />}

      {/* Center 480px App Column (Mobile First, Scaled on Desktop) */}
      <div className="w-full max-w-[480px] min-h-screen bg-[var(--color-bg)] flex flex-col relative z-10 md:border-x md:border-white/5 md:shadow-[0_0_100px_rgba(0,0,0,0.85)]">
        
        {/* Minimal Editorial Top Header */}
        <header className="sticky top-0 z-30 px-5 py-3.5 flex items-center justify-between bg-[var(--color-bg)]/80 backdrop-blur-xl border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <Link to="/" className="flex items-center gap-2 group">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFB020] shadow-[0_0_10px_#FFB020] transition-transform duration-200 group-hover:scale-125" />
              <span className="font-extrabold tracking-[-0.05em] uppercase text-sm text-[var(--color-text)]">
                MessMate
              </span>
            </Link>
            {isOffline && (
              <span className="flex items-center gap-1 text-[10px] font-mono text-[#FFC857] px-2 py-0.5 rounded-full bg-[#FFC857]/10 border border-[#FFC857]/20">
                <WifiOff className="w-3 h-3" />
                Off
              </span>
            )}
            {syncEnabled && !isOffline && (
              <span className="flex items-center gap-1 text-[10px] font-mono text-[#34D399] px-2 py-0.5 rounded-full bg-[#34D399]/10">
                <Cloud className="w-3 h-3" />
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* Search */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setIsSearchOpen(true);
              }}
              className="pressable p-2 rounded-full text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-white/5"
              aria-label="Search OS"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* View Landing Story */}
            <Link
              to="/"
              className="pressable p-2 rounded-full text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-white/5"
              title="View Landing Story"
            >
              <Globe className="w-4 h-4" />
            </Link>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="pressable p-2 rounded-full text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-white/5"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Dynamic Route Content */}
        <main className="flex-1 pb-24 px-5 pt-3">
          <Outlet />
        </main>

        {/* Floating Breathing Orb Navigation */}
        <OrbNav />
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
    </div>
  );
};
