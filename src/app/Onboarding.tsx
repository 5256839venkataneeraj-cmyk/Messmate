import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, Zap, Download, ChevronRight, Check } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { seedDefaultsIfEmpty } from '../db/seed';

interface OnboardingProps {
  onComplete: () => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const updateSettings = useAppStore(state => state.updateSettings);

  const [step, setStep] = useState(1);
  const [budget, setBudget] = useState('4000');
  const [cycleDay, setCycleDay] = useState('1');

  // Install PWA prompt
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleFinish = async () => {
    const num = parseFloat(budget) || 4000;
    const cDay = parseInt(cycleDay, 10) || 1;

    await seedDefaultsIfEmpty();
    await updateSettings({
      budgetPaise: Math.round(num * 100),
      cycleStartDay: cDay,
      onboarded: true,
    });
    onComplete();
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg)]">
      {/* Background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-[100px] bg-[rgba(255,176,32,0.15)] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md p-6 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-2xl flex flex-col gap-6">
        {/* Step indicator & Skip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {[1, 2].map(s => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  step === s
                    ? 'w-6 bg-[var(--color-primary)]'
                    : step > s
                    ? 'w-2 bg-[var(--color-safe)]'
                    : 'w-2 bg-[var(--color-raised)]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleFinish}
            className="text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            Skip
          </button>
        </div>

        {/* Step 1: Budget & Cycle Day */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-[rgba(255,176,32,0.15)] text-[var(--color-primary)] flex items-center justify-center mb-1">
              <DollarSign size={24} />
            </div>

            <div>
              <h2 className="text-xl font-bold font-display text-[var(--color-text)]">
                Your Monthly Pocket Money
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-1">
                MessMate tracks your daily safe burn rate so you never run out before month-end.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-[var(--color-text)]">
                Monthly Budget (₹)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-3 text-[var(--color-muted)] font-mono text-base">₹</span>
                <input
                  type="number"
                  value={budget}
                  onChange={e => setBudget(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border)] text-lg font-mono font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-[var(--color-text)]">
                Pocket Money Arrives On
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={cycleDay}
                  onChange={e => setCycleDay(e.target.value)}
                  className="w-24 px-3 py-2 rounded-xl bg-[var(--color-raised)] border border-[var(--color-border)] text-sm font-mono font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] text-center"
                />
                <span className="text-xs text-[var(--color-muted)]">day of the month</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="mt-2 py-3 rounded-2xl bg-[var(--color-primary)] text-black font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-lg shadow-[rgba(255,176,32,0.2)]"
            >
              <span>Next: Quick Setup</span>
              <ChevronRight size={16} />
            </button>
          </motion.div>
        )}

        {/* Step 2: Presets & Install PWA */}
        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-[rgba(106,169,255,0.15)] text-[var(--color-info)] flex items-center justify-center mb-1">
              <Zap size={24} />
            </div>

            <div>
              <h2 className="text-xl font-bold font-display text-[var(--color-text)]">
                Ready to Track Expenses
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-1">
                Install MessMate as a standalone PWA on your home screen for instant 3-second logging and 100% offline access.
              </p>
            </div>

            {deferredPrompt && !isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="p-3.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-primary)] text-xs font-semibold text-[var(--color-primary)] flex items-center justify-center gap-2 hover:bg-[rgba(255,176,32,0.15)] active:scale-95 transition-all"
              >
                <Download size={16} />
                <span>Add MessMate to Home Screen</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleFinish}
              className="mt-2 py-3.5 rounded-2xl bg-[var(--color-primary)] text-black font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-lg shadow-[rgba(255,176,32,0.25)]"
            >
              <span>Launch MessMate</span>
              <Check size={16} />
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
};
