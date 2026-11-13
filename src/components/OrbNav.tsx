import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, DollarSign, Plus, CheckSquare, Settings } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { triggerHaptic } from '../lib/haptics';

export const OrbNav: React.FC = () => {
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);

  const tabs = [
    { to: '/app/today', label: 'Today', icon: Sparkles },
    { to: '/app', label: 'Money', icon: DollarSign, end: true },
    { to: '#quick-add', label: 'Log', icon: Plus, isAction: true },
    { to: '/app/plan', label: 'Plan', icon: CheckSquare },
    { to: '/app/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Orb Navigation"
      className="fixed bottom-4 left-0 right-0 z-40 pointer-events-none flex justify-center px-4"
    >
      <div className="pointer-events-auto max-w-[440px] w-full px-3 py-2 rounded-full bg-[#12161B]/85 backdrop-blur-2xl border border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.6)] flex items-center justify-between">
        {tabs.map((tab) => {
          if (tab.isAction) {
            return (
              <div key="action-log" className="relative -mt-6">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(15);
                    openQuickAdd();
                  }}
                  aria-label="Quick Log"
                  className="pressable group relative w-14 h-14 rounded-full bg-[#FFB020] text-black flex items-center justify-center shadow-[0_0_28px_rgba(255,176,32,0.45)] border-4 border-[#07080B] animate-breathe"
                >
                  <Plus className="w-6 h-6 stroke-[3] transition-transform duration-200 group-hover:rotate-90" />
                </button>
              </div>
            );
          }

          const Icon = tab.icon;

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              onClick={() => triggerHaptic(8)}
              className={({ isActive }) =>
                `pressable relative flex flex-col items-center justify-center px-3.5 py-1.5 rounded-full transition-all duration-200 ${
                  isActive
                    ? 'text-[#FFB020]'
                    : 'text-[#8A93A0] hover:text-[#F4F1EA]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'scale-110' : ''}`} />
                  <span className="text-[10px] font-medium tracking-tight mt-0.5">{tab.label}</span>
                  {isActive && (
                    <motion.div
                      layoutId="orb-nav-glow"
                      className="absolute inset-0 rounded-full bg-white/5 border border-[#FFB020]/30 -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
