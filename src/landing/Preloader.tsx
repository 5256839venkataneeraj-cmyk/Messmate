import React, { useEffect, useState } from 'react';

interface PreloaderProps {
  onComplete: () => void;
}

export const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const [percent, setPercent] = useState(0);
  const [isSplitting, setIsSplitting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    // If reduced motion is requested, complete instantly
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onComplete();
      setIsDone(true);
      return;
    }

    const startTime = performance.now();
    const duration = 1400; // 1.4s smooth water fill

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeInOutCubic
      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      setPercent(Math.round(eased * 100));

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        // Water is 100% filled! Trigger the upward/downward curtain split
        setTimeout(() => {
          setIsSplitting(true);
          setTimeout(() => {
            setIsDone(true);
            onComplete();
          }, 600); // 600ms split duration
        }, 150);
      }
    };

    const animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [onComplete]);

  if (isDone) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none flex flex-col justify-between overflow-hidden"
    >
      {/* Top Curtain */}
      <div
        className={`w-full h-1/2 bg-[#07080B] flex items-end justify-center overflow-hidden transition-transform duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isSplitting ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="relative text-center pb-2 px-4 select-none">
          {/* Outlined text behind */}
          <div
            className="font-black tracking-[-0.05em] uppercase text-transparent leading-[0.85]"
            style={{
              fontSize: 'clamp(44px, 15vw, 190px)',
              WebkitTextStroke: '1px rgba(255, 255, 255, 0.25)',
            }}
          >
            MESSMATE
          </div>
          {/* Water Filled Text clipped by percentage */}
          <div
            className="absolute inset-0 font-black tracking-[-0.05em] uppercase text-[#FFB020] leading-[0.85] overflow-hidden transition-all duration-75"
            style={{
              fontSize: 'clamp(44px, 15vw, 190px)',
              clipPath: `inset(${Math.max(0, 100 - percent * 2)}% 0 0 0)`,
              textShadow: '0 0 35px rgba(255, 176, 32, 0.6)',
            }}
          >
            MESSMATE
          </div>
        </div>
      </div>

      {/* Bottom Curtain */}
      <div
        className={`w-full h-1/2 bg-[#07080B] flex flex-col items-center justify-start overflow-hidden transition-transform duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isSplitting ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="relative text-center pt-2 px-4 select-none">
          {/* Outlined text behind bottom half */}
          <div
            className="font-black tracking-[-0.05em] uppercase text-transparent leading-[0.85]"
            style={{
              fontSize: 'clamp(44px, 15vw, 190px)',
              WebkitTextStroke: '1px rgba(255, 255, 255, 0.25)',
              transform: 'translateY(-50%)',
            }}
          >
            MESSMATE
          </div>
          {/* Water Filled Text bottom half */}
          <div
            className="absolute inset-0 font-black tracking-[-0.05em] uppercase text-[#38BDF8] leading-[0.85] overflow-hidden transition-all duration-75"
            style={{
              fontSize: 'clamp(44px, 15vw, 190px)',
              transform: 'translateY(-50%)',
              clipPath: `inset(${Math.max(0, 100 - percent * 2)}% 0 0 0)`,
              textShadow: '0 0 35px rgba(56, 189, 248, 0.6)',
            }}
          >
            MESSMATE
          </div>
        </div>

        {/* Live Loading Water Fill Percentage */}
        <div className="mt-8 flex items-center gap-3">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FFB020] animate-ping" />
          <span className="text-xs font-mono tracking-widest text-[#8A93A0] uppercase">
            Filling the dayline — <strong className="text-[#F4F1EA] tabular-nums font-semibold">{percent}%</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
