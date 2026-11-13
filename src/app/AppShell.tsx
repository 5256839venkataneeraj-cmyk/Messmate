import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { TabBar } from '../components/TabBar';
import { QuickAddSheet } from '../components/QuickAddSheet';
import { Toast } from '../components/Toast';
import { Onboarding } from './Onboarding';
import { useAppStore } from '../store/useAppStore';
import { WifiOff, Cloud } from 'lucide-react';

export const AppShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const loadInitialData = useAppStore(state => state.loadInitialData);
  const isLoading = useAppStore(state => state.isLoading);
  const onboarded = useAppStore(state => state.onboarded);
  const syncEnabled = useAppStore(state => state.syncEnabled);
  const openQuickAdd = useAppStore(state => state.openQuickAdd);

  const [isOffline, setIsOffline] = useState(!navigator.onLine);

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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex justify-center">
      {/* Onboarding modal if first run */}
      {!onboarded && <Onboarding onComplete={() => useAppStore.setState({ onboarded: true })} />}

      {/* Main App Container: responsive centered mobile container */}
      <div className="w-full max-w-lg min-h-screen flex flex-col px-4 pt-safe relative">
        {/* Minimal App Header */}
        <header className="py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[var(--color-primary)] shadow-[0_0_10px_var(--color-primary)]" />
            <h1 className="text-lg font-black font-display tracking-tight text-[var(--color-text)]">
              MessMate
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {isOffline && (
              <span className="flex items-center gap-1 text-[11px] font-mono font-medium text-[var(--color-watch)] bg-[rgba(255,200,87,0.1)] px-2 py-0.5 rounded-full border border-[rgba(255,200,87,0.2)]">
                <WifiOff size={11} />
                Offline Mode
              </span>
            )}
            {syncEnabled && !isOffline && (
              <span className="flex items-center gap-1 text-[11px] font-mono font-medium text-[var(--color-safe)] bg-[rgba(61,220,151,0.1)] px-2 py-0.5 rounded-full border border-[rgba(61,220,151,0.2)]">
                <Cloud size={11} />
                Synced
              </span>
            )}
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="flex-1">
          <Outlet />
        </main>

        {/* Global Bottom Sheet & Toast */}
        <QuickAddSheet />
        <Toast />

        {/* Bottom Tab Bar */}
        <TabBar />
      </div>
    </div>
  );
};
