import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BurnRateGauge } from '../components/BurnRateGauge';
import { QuickChips } from '../components/QuickChips';
import { TodayLog } from '../components/TodayLog';
import { useAppStore } from '../store/useAppStore';

export const Home: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);

  // Check for deep link / shortcut: /app?action=quickadd
  useEffect(() => {
    if (searchParams.get('action') === 'quickadd') {
      openQuickAdd();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, openQuickAdd]);

  return (
    <div className="pb-24 pt-2 max-w-6xl mx-auto">
      {/* Desktop 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Burn-Rate Gauge & Quick Chips */}
        <div className="lg:col-span-6 space-y-6">
          <section>
            <BurnRateGauge />
          </section>

          <section>
            <QuickChips />
          </section>
        </div>

        {/* Right Column: Today's Expenses & Transaction History */}
        <div className="lg:col-span-6 space-y-6">
          <section>
            <TodayLog />
          </section>
        </div>
      </div>
    </div>
  );
};
