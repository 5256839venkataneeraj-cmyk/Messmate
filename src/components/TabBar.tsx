import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, DollarSign, Plus, CheckSquare, Settings } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useModuleStore } from '../store/useModuleStore';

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

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-surface)]/95 backdrop-blur-xl border-t border-[var(--color-border)] pb-safe"
    >
      <div className="max-w-md mx-auto flex items-center justify-around px-2 py-1.5 h-16 relative">
        {tabs.map((tab) => {
          if (tab.isAction) {
            return (
              <div key="action-plus" className="flex items-center justify-center -mt-6">
                <button
                  type="button"
                  onClick={openQuickAdd}
                  aria-label="Quick Add"
                  className="w-14 h-14 rounded-full bg-[var(--color-primary)] text-black flex items-center justify-center shadow-lg shadow-[rgba(255,176,32,0.35)] active:scale-95 transition-transform border-4 border-[var(--color-bg)]"
                >
                  <Plus size={28} strokeWidth={2.5} />
                </button>
              </div>
            );
          }

          const IconComponent = tab.icon;

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all relative ${
                  isActive
                    ? 'text-[var(--color-primary)] font-semibold'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="relative">
                    <IconComponent size={20} strokeWidth={isActive ? 2.5 : 2} />
                    {isActive && (
                      <motion.div
                        layoutId="tab-active-indicator"
                        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--color-primary)]"
                        transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] tracking-tight mt-1 line-clamp-1">{tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
