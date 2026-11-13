import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export const LandingNav: React.FC = () => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = totalHeight > 0 ? (currentScrollY / totalHeight) * 100 : 0;
      setScrollProgress(progress);

      if (currentScrollY > 100 && currentScrollY > lastScrollY) {
        setIsVisible(false);
      } else {
        setIsVisible(true);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  return (
    <>
      {/* Scroll Progress Bar in accent saffron */}
      <div
        className="fixed top-0 left-0 h-1 bg-[var(--color-primary)] z-[100] transition-all duration-75 ease-out shadow-[0_0_8px_var(--color-primary)]"
        style={{ width: `${scrollProgress}%` }}
      />

      {/* Sticky Header Nav */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 px-6 py-4 transition-transform duration-300 ${
          isVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between p-2.5 px-5 rounded-full bg-[var(--color-surface)]/80 backdrop-blur-xl border border-[var(--color-border)] shadow-xl">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[var(--color-primary)] shadow-[0_0_12px_var(--color-primary)]" />
            <span className="text-base font-black font-display tracking-tight text-[var(--color-text)]">
              MessMate
            </span>
          </div>

          {/* Links & CTA */}
          <div className="flex items-center gap-4">
            <a
              href="#problem"
              className="text-xs font-semibold text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors hidden sm:block"
            >
              The Problem
            </a>
            <a
              href="#speed"
              className="text-xs font-semibold text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors hidden sm:block"
            >
              3-Second Log
            </a>
            <a
              href="#gauge-scene"
              className="text-xs font-semibold text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors hidden sm:block"
            >
              Burn Rate
            </a>

            <Link
              to="/app"
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-primary)] text-black text-xs font-bold hover:shadow-[0_0_20px_rgba(255,176,32,0.4)] active:scale-95 transition-all"
            >
              <span>Launch App</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>
    </>
  );
};
