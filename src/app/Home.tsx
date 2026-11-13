import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BurnRateGauge } from '../components/BurnRateGauge';
import { QuickChips } from '../components/QuickChips';
import { TodayLog } from '../components/TodayLog';
import { useAppStore } from '../store/useAppStore';

export const Home: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const openQuickAdd = useAppStore(state => state.openQuickAdd);

  // Check for deep link / shortcut: /app?action=quickadd
  useEffect(() => {
    if (searchParams.get('action') === 'quickadd') {
      openQuickAdd();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, openQuickAdd]);

  return (
    <div className="flex flex-col gap-6 pb-24 pt-2">
      {/* Burn-Rate Hero Gauge */}
      <section>
        <BurnRateGauge />
      </section>

      {/* 1-Tap Quick Chips */}
      <section>
        <QuickChips />
      </section>

      {/* Today's Log */}
      <section>
        <TodayLog />
      </section>
    </div>
  );
};
