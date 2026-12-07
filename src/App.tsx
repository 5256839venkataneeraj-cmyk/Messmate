import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { AppShell } from './app/AppShell';
import { Home } from './app/Home';
import { Expenses } from './app/Expenses';
import { Insights } from './app/Insights';
import { Settings } from './app/Settings';
import { TodayDashboard } from './app/TodayDashboard';
import { PlanHub } from './app/PlanHub';

// Code-split: Landing page is loaded lazily so it never enters the app bundle
const LandingPage = lazy(() =>
  import('./landing/LandingPage').then((module) => ({ default: module.LandingPage }))
);

const DemoPage = lazy(() =>
  import('./components/ferro-mesh/DemoPage').then((module) => ({ default: module.DemoPage }))
);

export const App: React.FC = () => {
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      // Confirm bundle boot to Capgo within appReadyTimeout so valid OTA updates don't roll back
      void CapacitorUpdater.notifyAppReady().catch(() => {});
    }
  }, []);

  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0B0D10] flex items-center justify-center">
            <div className="w-8 h-8 border-3 border-[#FFB020] border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <Routes>
          {/* Landing Page Route */}
          <Route path="/" element={<LandingPage />} />

          {/* Ferro-Mesh Interactive Showcase Demo Route */}
          <Route path="/ferro" element={<DemoPage />} />
          <Route path="/demo/ferro" element={<DemoPage />} />

          {/* Direct deep-link for PWA shortcut */}
          <Route path="/add" element={<AppShell />}>
            <Route index element={<Home />} />
          </Route>

          {/* Top level shortcuts */}
          <Route path="/today" element={<Navigate to="/app/today" replace />} />
          <Route path="/plan" element={<Navigate to="/app/plan" replace />} />

          {/* Main App Routes inside AppShell */}
          <Route path="/app" element={<AppShell />}>
            <Route index element={<Home />} />
            <Route path="today" element={<TodayDashboard />} />
            <Route path="plan" element={<PlanHub />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="insights" element={<Insights />} />
            <Route path="settings" element={<Settings />} />
            {/* Redirect old mess route to home */}
            <Route path="mess" element={<Navigate to="/app" replace />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
