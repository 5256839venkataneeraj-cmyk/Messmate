import React, { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, TrendingDown, ArrowDownRight, Calendar, AlertTriangle } from 'lucide-react';
import { QuickChips } from '../components/QuickChips';
import { TodayLog } from '../components/TodayLog';
import { useAppStore } from '../store/useAppStore';
import { formatINR } from '../lib/money';

export const Home: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const openQuickAdd = useAppStore((state) => state.openQuickAdd);
  const burnRate = useAppStore((state) => state.burnRate);
  const budgetPaise = useAppStore((state) => state.budgetPaise);
  const expenses = useAppStore((state) => state.expenses);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Check for deep link / shortcut: /app?action=quickadd
  useEffect(() => {
    if (searchParams.get('action') === 'quickadd') {
      openQuickAdd();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, openQuickAdd]);

  // Procedural living edge-to-edge liquid tide in the background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let time = 0;

    const renderTide = () => {
      animId = requestAnimationFrame(renderTide);
      time += 0.025;
      const w = (canvas.width = canvas.parentElement?.clientWidth || 480);
      const h = (canvas.height = canvas.parentElement?.clientHeight || 600);

      ctx.clearRect(0, 0, w, h);

      // Fraction of budget remaining (e.g. 70% left = tide at 70% height)
      const fractionRemaining = burnRate ? Math.max(0, Math.min(1, burnRate.remainingPaise / (budgetPaise || 400000))) : 0.75;
      const waterLevelY = h * (0.85 - fractionRemaining * 0.45);

      // Fluid wave gradient
      ctx.beginPath();
      ctx.moveTo(0, waterLevelY);
      for (let x = 0; x <= w; x += 15) {
        const y = waterLevelY + Math.sin(x * 0.015 + time) * 8 + Math.cos(x * 0.03 - time * 0.8) * 5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, waterLevelY, 0, h);
      grad.addColorStop(0, 'rgba(26, 209, 181, 0.18)');
      grad.addColorStop(0.5, 'rgba(16, 80, 100, 0.25)');
      grad.addColorStop(1, 'rgba(7, 12, 24, 0.95)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Tide crest highlight line
      ctx.strokeStyle = 'rgba(26, 209, 181, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 15) {
        const y = waterLevelY + Math.sin(x * 0.015 + time) * 8 + Math.cos(x * 0.03 - time * 0.8) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    renderTide();

    return () => cancelAnimationFrame(animId);
  }, [burnRate, budgetPaise]);

  const remainingPaise = burnRate?.remainingPaise ?? budgetPaise;
  const safeDailyPaise = burnRate?.safeDailyPaise ?? 20000;
  const daysLeft = burnRate?.daysLeft ?? 20;

  return (
    <div className="relative min-h-screen px-5 pt-6 pb-24 text-[var(--color-text)] overflow-hidden">
      {/* Edge-to-edge liquid tide canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-[540px] pointer-events-none -z-10 opacity-90"
      />

      {/* Header Label */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-mono tracking-widest uppercase text-[#1AD1B5] flex items-center gap-1.5 font-bold">
          <span className="w-2 h-2 rounded-full bg-[#1AD1B5] animate-pulse" />
          BUDGET TIDE · {daysLeft} DAYS LEFT
        </span>
        <span className="text-[10px] font-mono text-[var(--color-muted)]">
          {burnRate?.onTrack ? 'Spending on Track' : 'High Burn Rate'}
        </span>
      </div>

      {/* Numbers Float over Water: 64px Bold Headline */}
      <div className="my-6">
        <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--color-muted)]">
          REMAINING THIS CYCLE
        </div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-extrabold tracking-[-0.04em] text-white tabular-nums drop-shadow-[0_4px_24px_rgba(26,209,181,0.3)]"
          style={{ fontSize: 'clamp(44px, 12vw, 64px)', lineHeight: 1 }}
        >
          {formatINR(remainingPaise)}
        </motion.div>
        <div className="mt-2 flex items-center gap-4 text-xs font-mono text-white/70">
          <span>
            Safe Daily: <strong className="text-white font-extrabold">{formatINR(safeDailyPaise)}</strong>/day
          </span>
          <span>·</span>
          <span>
            Pace:{' '}
            <strong className={burnRate?.zone === 'danger' ? 'text-[#FF5D5D]' : 'text-[#3DDC97]'}>
              {burnRate?.zone === 'danger' ? 'High Burn' : 'Safe Orbit'}
            </strong>
          </span>
        </div>
      </div>

      {/* Quick Log Chips floating like buoys on the water */}
      <div className="my-8">
        <QuickChips />
      </div>

      {/* Minimal Transaction Stream */}
      <div className="mt-10 border-t border-white/[0.08] pt-6">
        <TodayLog />
      </div>
    </div>
  );
};

export default Home;
