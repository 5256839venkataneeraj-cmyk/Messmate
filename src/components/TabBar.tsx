import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, DollarSign, Plus, CheckSquare, Settings } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useModuleStore } from '../store/useModuleStore';
import { hapticLight } from '../lib/haptics';

export const TabBar: React.FC = () => {
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);
  const enabledModules = useModuleStore((state) => state.settings.enabledModules);

  // Check if any productivity modules are active
  const hasProductivity =
    enabledModules.tasks ||
    enabledModules.timetable ||
    enabledModules.assignments ||
    enabledModules.exams ||
    enabledModules.habits ||
    enabledModules.notes;

  const tabs = hasProductivity
    ? [
        { to: '/app/today', label: 'Today', icon: Sparkles },
        { to: '/app', label: 'Money', icon: DollarSign, end: true },
        { to: '#quick-add', label: 'Add', icon: Plus, isAction: true },
        { to: '/app/plan', label: 'Plan', icon: CheckSquare },
        { to: '/app/settings', label: 'Settings', icon: Settings },
      ]
    : [
        { to: '/app', label: 'Home', icon: DollarSign, end: true },
        { to: '/app/expenses', label: 'Expenses', icon: DollarSign },
        { to: '#quick-add', label: 'Add', icon: Plus, isAction: true },
        { to: '/app/insights', label: 'Insights', icon: Sparkles },
        { to: '/app/settings', label: 'Settings', icon: Settings },
      ];

  const handleAction = () => {
    hapticLight();
    openQuickAdd();
  };

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40 px-4 pb-3 pt-1 pointer-events-none"
    >
      <div className="flex items-center justify-around px-3 py-2 rounded-full bg-[var(--color-surface)]/90 backdrop-blur-2xl border border-[var(--color-border)] shadow-2xl pointer-events-auto">
        {tabs.map((tab) => {
          if (tab.isAction) {
            return (
              <div key="action-plus" className="flex items-center justify-center -mt-5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  whileHover={{ scale: 1.05 }}
                  onClick={handleAction}
                  aria-label="Quick Add"
                  className="w-13 h-13 rounded-full bg-gradient-to-tr from-[var(--color-primary)] to-[#FFA834] text-black flex items-center justify-center shadow-[0_0_24px_rgba(255,176,32,0.4)] border-4 border-[var(--color-bg)] transition-shadow hover:shadow-[0_0_32px_rgba(255,176,32,0.6)]"
                >
                  <Plus size={26} strokeWidth={2.6} />
                </motion.button>
              </div>
            );
          }

          const IconComponent = tab.icon;

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              onClick={() => hapticLight()}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-full transition-all relative ${
                  isActive
                    ? 'text-[var(--color-primary)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <motion.div
                    whileTap={{ scale: 0.9 }}
                    className="relative p-1 flex items-center justify-center"
                  >
                    <IconComponent size={20} strokeWidth={isActive ? 2.5 : 1.8} />
                    {isActive && (
                      <motion.div
                        layoutId="active-nav-glow"
                        className="absolute inset-0 rounded-full bg-[var(--color-primary)]/15 -z-10"
                        transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                      />
                    )}
                  </motion.div>
                  <span className="text-[10px] font-mono tracking-tight mt-0.5 line-clamp-1">
                    {tab.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
