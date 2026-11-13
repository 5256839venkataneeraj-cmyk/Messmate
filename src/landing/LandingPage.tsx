import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowRight, Sparkles, Clock, CheckCircle2, Flame, AlertCircle } from 'lucide-react';
import { HeroShader } from './HeroShader';
import { CustomCursor } from './CustomCursor';
import { SplitText } from './textSplitter';

gsap.registerPlugin(ScrollTrigger);

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [masterProgress, setMasterProgress] = useState(0);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [preloaderPercent, setPreloaderPercent] = useState(0);
  const [isWiping, setIsWiping] = useState(false);
  const [activeChip, setActiveChip] = useState<'idle' | 'tap' | 'drop' | 'done'>('idle');

  const containerRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const preloaderRef = useRef<HTMLDivElement>(null);

  // Skip landing if opened in standalone mode
  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (isStandalone) {
      navigate('/app', { replace: true });
    }
  }, [navigate]);

  // Preloader: Water fill 0 to 100%, then splits upward
  useEffect(() => {
    let p = 0;
    const interval = setInterval(() => {
      p += 3;
      if (p >= 100) {
        p = 100;
        setPreloaderPercent(100);
        clearInterval(interval);
        setTimeout(() => {
          if (preloaderRef.current) {
            gsap.to(preloaderRef.current, {
              yPercent: -100,
              opacity: 0,
              duration: 0.8,
              ease: 'power3.inOut',
              onComplete: () => setPreloaderDone(true),
            });
          } else {
            setPreloaderDone(true);
          }
        }, 300);
      } else {
        setPreloaderPercent(p);
      }
    }, 24);
    return () => clearInterval(interval);
  }, []);

  // Lenis Smooth Scroll Setup with GSAP Ticker
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.2,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const updateTicker = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateTicker);
      lenis.destroy();
      ScrollTrigger.getAll().forEach(t => t.kill());
    };
  }, []);

  // Master Scroll Progress & Procedural Canvas Tide / Coin Ripple
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(Math.max(scrollY / docHeight, 0), 1) : 0;
      setMasterProgress(progress);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    // Canvas Frame Sequence: render coin ripple and tide
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let time = 0;

    const renderCanvas = () => {
      animId = requestAnimationFrame(renderCanvas);
      time += 0.03;
      const w = (canvas.width = canvas.parentElement?.clientWidth || window.innerWidth);
      const h = (canvas.height = canvas.parentElement?.clientHeight || window.innerHeight);

      ctx.clearRect(0, 0, w, h);

      // Water Tide level corresponds to masterProgress
      // Starts medium (0.4h), rises or drains depending on chapter
      const tideY = h * (0.55 + Math.sin(time) * 0.02 + (1 - masterProgress) * 0.2);

      // Draw fluid tide wave
      ctx.beginPath();
      ctx.moveTo(0, tideY);
      for (let x = 0; x <= w; x += 20) {
        const y = tideY + Math.sin(x * 0.01 + time) * 12 + Math.cos(x * 0.02 - time * 0.8) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      // Tide color shifts with chapter
      const grad = ctx.createLinearGradient(0, tideY, 0, h);
      if (masterProgress < 0.3) {
        grad.addColorStop(0, 'rgba(255, 142, 114, 0.15)');
        grad.addColorStop(1, 'rgba(10, 13, 20, 0.7)');
      } else if (masterProgress < 0.6) {
        grad.addColorStop(0, 'rgba(26, 209, 181, 0.22)');
        grad.addColorStop(1, 'rgba(7, 12, 24, 0.85)');
      } else if (masterProgress < 0.8) {
        grad.addColorStop(0, 'rgba(255, 82, 56, 0.22)');
        grad.addColorStop(1, 'rgba(14, 9, 9, 0.85)');
      } else {
        grad.addColorStop(0, 'rgba(157, 101, 255, 0.25)');
        grad.addColorStop(1, 'rgba(5, 7, 11, 0.95)');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      // Coin drop ripples if in Noon chapter
      if (masterProgress >= 0.25 && masterProgress <= 0.45) {
        const rippleR = ((time * 30) % 120) + 10;
        ctx.strokeStyle = `rgba(255, 179, 25, ${Math.max(0, 1 - rippleR / 120)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, tideY + 40, rippleR * 1.6, rippleR * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    renderCanvas();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      cancelAnimationFrame(animId);
    };
  }, [masterProgress]);

  // GSAP ScrollTrigger Chapters Pinning & Scrubbing
  useEffect(() => {
    if (!preloaderDone) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      // Hero phone reveal
      if (phoneRef.current) {
        gsap.fromTo(
          phoneRef.current,
          { y: 200, opacity: 0, rotateX: 18, rotateZ: -4 },
          {
            y: 0,
            opacity: 1,
            rotateX: 0,
            rotateZ: 0,
            duration: 1.4,
            ease: 'expo.out',
            scrollTrigger: {
              trigger: '#hero-section',
              start: 'top 80%',
              end: 'bottom top',
              scrub: 1,
            },
          }
        );
      }

      // DAWN Chapter (Pinned): NOW line travels down
      ScrollTrigger.create({
        trigger: '#dawn-chapter',
        start: 'top top',
        end: '+=120%',
        pin: true,
        scrub: 1,
        onUpdate: self => {
          gsap.to('#dawn-now-line', {
            top: `${self.progress * 85}%`,
            duration: 0.1,
            overwrite: 'auto',
          });
        },
      });

      // NOON Chapter (Pinned): 3-tap Quick Log coin drop
      ScrollTrigger.create({
        trigger: '#noon-chapter',
        start: 'top top',
        end: '+=120%',
        pin: true,
        scrub: 1,
        onUpdate: self => {
          if (self.progress < 0.3) {
            setActiveChip('idle');
          } else if (self.progress < 0.6) {
            setActiveChip('tap');
          } else if (self.progress < 0.85) {
            setActiveChip('drop');
          } else {
            setActiveChip('done');
          }
        },
      });

      // DUSK Chapter (Pinned horizontal strip)
      const duskStrip = document.getElementById('dusk-strip');
      if (duskStrip) {
        gsap.to(duskStrip, {
          x: () => -(duskStrip.scrollWidth - window.innerWidth + 80),
          ease: 'none',
          scrollTrigger: {
            trigger: '#dusk-chapter',
            start: 'top top',
            end: () => `+=${duskStrip.scrollWidth}`,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });
      }

      // NIGHT Chapter: Star constellation lines
      ScrollTrigger.create({
        trigger: '#night-chapter',
        start: 'top 70%',
        end: 'bottom 40%',
        scrub: 1,
        onUpdate: self => {
          gsap.to('.constellation-line', {
            strokeDashoffset: (1 - self.progress) * 400,
            opacity: self.progress,
            duration: 0.2,
          });
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, [preloaderDone]);

  // Circle Wipe navigation to /app
  const handleLaunchApp = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setIsWiping(true);
    setTimeout(() => {
      navigate('/app');
    }, 600);
  };

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen bg-[#0A0D14] text-[#F4F1EA] font-sans selection:bg-[#FFB020] selection:text-black overflow-x-hidden"
    >
      <CustomCursor />

      {/* Circle Wipe Overlay */}
      <div
        className={`fixed inset-0 z-[99999] bg-[#0B0D10] pointer-events-none transition-all duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isWiping ? 'clip-wipe-active' : 'clip-wipe-inactive'
        }`}
        style={{
          clipPath: isWiping ? 'circle(150% at 50% 50%)' : 'circle(0% at 50% 50%)',
        }}
      />

      {/* Full-Screen Shader & Procedural Canvas Background */}
      <HeroShader progress={masterProgress} />
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-[1] opacity-75"
      />

      {/* 0. PRELOADER */}
      {!preloaderDone && (
        <div
          ref={preloaderRef}
          className="fixed inset-0 z-[100000] bg-[#0A0D14] flex flex-col items-center justify-center p-6"
        >
          <div className="relative text-center w-full max-w-5xl">
            {/* Outline Text */}
            <h1
              className="font-extrabold tracking-[-0.05em] uppercase text-transparent select-none"
              style={{
                fontSize: 'clamp(52px, 16vw, 180px)',
                WebkitTextStroke: '1px rgba(255, 255, 255, 0.25)',
                lineHeight: 0.9,
              }}
            >
              Messmate
            </h1>
            {/* Water Fill Layer */}
            <div
              className="absolute inset-0 overflow-hidden text-center transition-all duration-75"
              style={{
                height: `${preloaderPercent}%`,
                bottom: 0,
                top: 'auto',
              }}
            >
              <h1
                className="font-extrabold tracking-[-0.05em] uppercase text-[#FF8E72] select-none"
                style={{
                  fontSize: 'clamp(52px, 16vw, 180px)',
                  lineHeight: 0.9,
                  filter: 'drop-shadow(0 0 24px rgba(255,142,114,0.6))',
                }}
              >
                Messmate
              </h1>
            </div>
          </div>
          <div className="mt-8 flex items-center gap-4 text-xs tracking-widest uppercase text-white/50 font-mono">
            <span>Draining Hostel Chaos</span>
            <span className="text-[#FF8E72] font-bold">{preloaderPercent}%</span>
          </div>
        </div>
      )}

      {/* TOP FLOATING NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 px-6 py-6 flex items-center justify-between mix-blend-difference pointer-events-auto">
        <a
          href="/"
          className="font-extrabold tracking-[-0.05em] text-xl uppercase hover:opacity-80 transition-opacity"
        >
          Messmate
        </a>
        <div className="flex items-center gap-6">
          <span className="text-xs font-mono text-white/60 hidden sm:inline-block">
            DAY PROGRESS {Math.round(masterProgress * 100)}%
          </span>
          <button
            onClick={handleLaunchApp}
            className="px-5 py-2.5 rounded-full bg-white text-black text-xs font-bold uppercase tracking-wider hover:scale-105 active:scale-95 transition-transform"
          >
            Launch App
          </button>
        </div>
      </nav>

      {/* 1. HERO SECTION (Dawn Sky) */}
      <section
        id="hero-section"
        className="relative z-10 min-h-screen flex flex-col justify-between pt-32 pb-16 px-6 sm:px-12 max-w-7xl mx-auto"
      >
        <div className="max-w-4xl">
          <p className="text-xs font-mono tracking-widest uppercase text-[#FF8E72] mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#FF8E72] animate-pulse" />
            06:00 AM · Dawn Over Campus
          </p>
          <h1
            className="font-extrabold tracking-[-0.05em] leading-[0.9] text-white"
            style={{ fontSize: 'clamp(48px, 13vw, 180px)' }}
          >
            <SplitText>Your money ebbs.</SplitText>
            <br />
            <span className="text-white/40">
              <SplitText>Your day flows.</SplitText>
            </span>
          </h1>
          <p className="mt-8 text-base sm:text-lg text-white/60 font-light max-w-xl leading-relaxed">
            Hostel life isn't a spreadsheet. Messmate is a living tide that tracks your cash burn and
            aligns your classes, tasks, and deadlines in one breath.
          </p>
        </div>

        {/* Floating Phone Model Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mt-12">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/10">
              <div className="text-xs font-mono text-white/50">SAFE TO SPEND TODAY</div>
              <div className="text-3xl font-extrabold text-white mt-1 tabular-nums">₹222.00</div>
              <div className="text-xs text-[#3DDC97] mt-0.5">● On Track · 18 days left</div>
            </div>
            <button
              onClick={handleLaunchApp}
              className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full bg-[#FF8E72] text-[#0A0D14] font-bold text-sm tracking-wide uppercase hover:bg-[#ffa088] active:scale-[0.98] transition-all shadow-[0_0_32px_rgba(255,142,114,0.4)]"
            >
              Open Messmate
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={phoneRef}
            className="lg:col-span-7 flex justify-center lg:justify-end"
            style={{ perspective: 1200 }}
          >
            <div className="w-[320px] sm:w-[380px] rounded-[44px] p-3 bg-gradient-to-b from-white/20 to-white/5 border border-white/20 shadow-2xl backdrop-blur-xl">
              <div className="rounded-[36px] bg-[#0D111A] overflow-hidden border border-white/10 p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between text-xs text-white/40 font-mono">
                  <span>MESSMATE OS</span>
                  <span>9:41 AM</span>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-[#569AFF]">NOW HAPPENING</div>
                  <div className="text-base font-bold text-white mt-1">CS301 Data Structures</div>
                  <div className="text-xs text-white/50">Hall 304 · Prof. Sharma</div>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-[#3DDC97]">DAY BALANCE</div>
                  <div className="text-2xl font-black text-white tabular-nums">78 / 100</div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                    <div className="w-3/4 h-full bg-[#3DDC97]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 text-center text-xs font-mono text-white/40 tracking-widest uppercase animate-bounce">
          ↓ Scroll to spend the day
        </div>
      </section>

      {/* 2. DAWN CHAPTER (Pinned Dayline) */}
      <section
        id="dawn-chapter"
        className="relative z-10 min-h-screen flex items-center justify-center px-6 sm:px-12"
      >
        <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs font-mono uppercase text-[#569AFF] tracking-widest">
              08:00 AM — Dawn
            </p>
            <h2
              className="font-extrabold tracking-[-0.05em] leading-[0.95] text-white mt-3"
              style={{ fontSize: 'clamp(40px, 8vw, 84px)' }}
            >
              Your whole day, one line.
            </h2>
            <p className="mt-6 text-white/60 font-light text-base leading-relaxed">
              No fragmented calendars. Your lectures, submission cutoffs, and mess meals align on a
              single glowing timeline that tracks real-time progress.
            </p>
          </div>

          <div className="relative p-6 rounded-3xl bg-white/[0.02] border border-white/10 backdrop-blur-xl">
            {/* Glowing NOW Line */}
            <div
              id="dawn-now-line"
              className="absolute left-0 right-0 h-0.5 bg-[#FFA834] shadow-[0_0_16px_#FFA834] z-20 flex items-center justify-end pr-4"
              style={{ top: '25%' }}
            >
              <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-[#FFA834] text-black">
                NOW
              </span>
            </div>

            <div className="space-y-6 relative z-10">
              <div className="flex items-start gap-4">
                <span className="font-mono text-xs text-white/40 pt-1">08:00</span>
                <div className="flex-1 pb-4 border-b border-white/5">
                  <div className="text-sm font-semibold text-white">Breakfast Mess</div>
                  <div className="text-xs text-white/40">Idli Sambar · Filter Coffee</div>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <span className="font-mono text-xs text-[#569AFF] pt-1">10:00</span>
                <div className="flex-1 pb-4 border-b border-white/5">
                  <div className="text-sm font-semibold text-white">CS302 OS Lab</div>
                  <div className="text-xs text-white/40">Lab 2 · Attendance 82%</div>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <span className="font-mono text-xs text-[#FF5D5D] pt-1">02:00</span>
                <div className="flex-1 pb-4 border-b border-white/5">
                  <div className="text-sm font-semibold text-white">DBMS Record Submission</div>
                  <div className="text-xs text-[#FF5D5D]">Due in 4 hours</div>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <span className="font-mono text-xs text-white/40 pt-1">08:30</span>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-white">Dinner Mess</div>
                  <div className="text-xs text-white/40">Paneer Butter Masala · Roti</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. NOON CHAPTER (Pinned 3-Tap Quick Log) */}
      <section
        id="noon-chapter"
        className="relative z-10 min-h-screen flex items-center justify-center px-6 sm:px-12"
      >
        <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="order-2 md:order-1 flex justify-center">
            <div className="w-full max-w-sm p-6 rounded-3xl bg-[#111622] border border-white/10 shadow-2xl relative overflow-hidden">
              <div className="flex items-center justify-between text-xs font-mono text-white/50 mb-6">
                <span>1-TAP QUICK LOG</span>
                <span className="text-[#FFB319]">
                  {activeChip === 'done' ? '✓ LOGGED' : 'WAITING TAP'}
                </span>
              </div>

              {/* Quick Chip */}
              <div
                className={`p-4 rounded-2xl border transition-all duration-300 cursor-pointer ${
                  activeChip !== 'idle'
                    ? 'border-[#FFB319] bg-[#FFB319]/10 scale-95'
                    : 'border-white/10 bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">Night Canteen Maggi</div>
                    <div className="text-xs text-white/50">Late night hunger</div>
                  </div>
                  <div className="text-xl font-mono font-bold text-[#FFB319]">₹60</div>
                </div>
              </div>

              {/* Coin drop animation */}
              <div className="h-28 flex flex-col items-center justify-center relative">
                {activeChip === 'drop' && (
                  <div className="w-8 h-8 rounded-full bg-[#FFB319] text-black font-black text-xs flex items-center justify-center animate-bounce shadow-[0_0_16px_#FFB319]">
                    ₹
                  </div>
                )}
                {activeChip === 'done' && (
                  <div className="text-xs font-mono text-[#3DDC97] animate-pulse">
                    Recorded in 2.3 seconds · Undo available
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs font-mono">
                <span className="text-white/60">Balance Remaining</span>
                <span className="text-white font-bold tabular-nums">
                  {activeChip === 'done' ? '₹3,940' : '₹4,000'}
                </span>
              </div>
            </div>
          </div>

          <div className="order-1 md:order-2">
            <p className="text-xs font-mono uppercase text-[#FFB319] tracking-widest">
              01:00 PM — High Noon
            </p>
            <h2
              className="font-extrabold tracking-[-0.05em] leading-[0.95] text-white mt-3"
              style={{ fontSize: 'clamp(40px, 8vw, 84px)' }}
            >
              3 seconds.
              <br />
              3 taps.
            </h2>
            <p className="mt-6 text-white/60 font-light text-base leading-relaxed">
              Never open a banking app just to remember a ₹20 chai. Tap your preset chips or use the
              haptic numpad. Zero lag, zero network required.
            </p>
          </div>
        </div>
      </section>

      {/* 4. DUSK CHAPTER (Tide Draining & Horizontal Plan Strip) */}
      <section id="dusk-chapter" className="relative z-10 min-h-screen flex flex-col justify-center">
        <div className="px-6 sm:px-12 max-w-7xl mx-auto w-full mb-10">
          <p className="text-xs font-mono uppercase text-[#1AD1B5] tracking-widest">
            06:30 PM — Dusk
          </p>
          <h2
            className="font-extrabold tracking-[-0.05em] leading-[0.95] text-white mt-3"
            style={{ fontSize: 'clamp(36px, 7vw, 76px)' }}
          >
            At this pace you’ll run dry on the 24th.
          </h2>
          <p className="mt-4 text-white/60 font-light text-base max-w-xl">
            Our tide algorithm projects your cash burn against the days left in the month, warning
            you before disaster strikes.
          </p>
        </div>

        {/* Horizontal Scroll Strip */}
        <div className="w-full overflow-hidden">
          <div id="dusk-strip" className="flex gap-6 pl-6 sm:pl-12 w-max">
            {/* Card 1: Timetable */}
            <div className="w-[340px] p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl">
              <div className="text-xs font-mono text-[#569AFF] uppercase">Bunk Safe Check</div>
              <div className="text-xl font-bold text-white mt-2">CS301 Attendance: 84%</div>
              <p className="text-xs text-white/50 mt-1">
                You can safely skip 2 more classes before falling below 75%.
              </p>
              <div className="mt-4 w-12 h-12 rounded-full border-4 border-[#569AFF] border-t-transparent flex items-center justify-center font-bold text-xs text-white">
                84%
              </div>
            </div>

            {/* Card 2: Habit Rings */}
            <div className="w-[340px] p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl">
              <div className="text-xs font-mono text-[#1AD1B5] uppercase">Habit Streaks</div>
              <div className="text-xl font-bold text-white mt-2">Gym & 2L Water</div>
              <p className="text-xs text-white/50 mt-1">
                12-day flame streak active. Don't break the chain.
              </p>
              <div className="mt-4 flex items-center gap-2">
                <Flame className="w-6 h-6 text-[#FF5238] fill-[#FF5238]" />
                <span className="text-2xl font-black text-white font-mono">12 Days</span>
              </div>
            </div>

            {/* Card 3: Deadlines */}
            <div className="w-[340px] p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl">
              <div className="text-xs font-mono text-[#FF5D5D] uppercase">Deadline Radar</div>
              <div className="text-xl font-bold text-white mt-2">Operating Systems Mini-Project</div>
              <p className="text-xs text-white/50 mt-1">
                Due tomorrow at 11:59 PM. Critical zone.
              </p>
              <div className="mt-4 text-xs font-mono text-[#FF5D5D] font-bold">
                ⚠️ 18h remaining
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. EXAM EMBER CHAPTER */}
      <section
        id="ember-chapter"
        className="relative z-10 min-h-screen flex items-center justify-center px-6 sm:px-12"
      >
        <div className="max-w-4xl text-center">
          <p className="text-xs font-mono uppercase text-[#FF5238] tracking-widest flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#FF5238] animate-ping" />
            Mid-Semester Exam Alert
          </p>
          <h2
            className="font-extrabold tracking-[-0.05em] leading-[0.9] text-white mt-4"
            style={{ fontSize: 'clamp(44px, 10vw, 120px)' }}
          >
            12 : 06 : 41
          </h2>
          <p className="text-xs font-mono text-white/50 tracking-widest mt-2 uppercase">
            DAYS : HOURS : MINUTES UNTIL DATA STRUCTURES
          </p>
          <div className="mt-8 flex items-center justify-center gap-4">
            <div className="px-5 py-2.5 rounded-full bg-[#FF5238]/20 border border-[#FF5238]/40 text-[#FF5238] text-xs font-bold uppercase font-mono">
              Exam Hall 102 · Seat B-24
            </div>
          </div>
        </div>
      </section>

      {/* 6. NIGHT CHAPTER (Constellations) */}
      <section
        id="night-chapter"
        className="relative z-10 min-h-screen flex flex-col justify-center px-6 sm:px-12 max-w-6xl mx-auto"
      >
        <div className="text-center mb-12">
          <p className="text-xs font-mono uppercase text-[#9D65FF] tracking-widest">
            11:00 PM — Constellations
          </p>
          <h2
            className="font-extrabold tracking-[-0.05em] leading-[0.9] text-white mt-3"
            style={{ fontSize: 'clamp(36px, 8vw, 84px)' }}
          >
            See where your month went.
          </h2>
          <p className="mt-4 text-white/60 font-light text-base max-w-lg mx-auto">
            Friday night canteens, auto fares to the railway station, and printer receipts form your
            personal campus spending galaxy.
          </p>
        </div>

        {/* SVG Constellation Graphic */}
        <div className="relative w-full h-80 rounded-3xl bg-black/40 border border-white/10 backdrop-blur-md overflow-hidden flex items-center justify-center">
          <svg className="absolute inset-0 w-full h-full">
            <line
              x1="20%"
              y1="40%"
              x2="50%"
              y2="50%"
              stroke="rgba(157, 101, 255, 0.4)"
              strokeWidth="2"
              strokeDasharray="400"
              className="constellation-line"
            />
            <line
              x1="50%"
              y1="50%"
              x2="80%"
              y2="30%"
              stroke="rgba(157, 101, 255, 0.4)"
              strokeWidth="2"
              strokeDasharray="400"
              className="constellation-line"
            />
            <line
              x1="50%"
              y1="50%"
              x2="65%"
              y2="75%"
              stroke="rgba(157, 101, 255, 0.4)"
              strokeWidth="2"
              strokeDasharray="400"
              className="constellation-line"
            />
          </svg>

          {/* Nodes */}
          <div className="absolute left-[20%] top-[40%] -translate-x-1/2 -translate-y-1/2 p-3 rounded-2xl bg-white/[0.05] border border-white/20 text-center">
            <div className="text-xs font-bold text-white">Auto Fares</div>
            <div className="text-[10px] font-mono text-white/40">₹640</div>
          </div>

          <div className="absolute left-[50%] top-[50%] -translate-x-1/2 -translate-y-1/2 p-4 rounded-3xl bg-[#9D65FF]/20 border border-[#9D65FF] text-center shadow-[0_0_24px_rgba(157,101,255,0.5)] animate-pulse">
            <div className="text-sm font-extrabold text-white">Friday 11 PM Canteen</div>
            <div className="text-xs font-mono text-[#9D65FF] font-bold">₹1,420 Peak</div>
          </div>

          <div className="absolute left-[80%] top-[30%] -translate-x-1/2 -translate-y-1/2 p-3 rounded-2xl bg-white/[0.05] border border-white/20 text-center">
            <div className="text-xs font-bold text-white">Tea & Snacks</div>
            <div className="text-[10px] font-mono text-white/40">₹480</div>
          </div>
        </div>
      </section>

      {/* 7. CTA CHAPTER (Water Flood & Launch App) */}
      <section className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <h2
          className="font-extrabold tracking-[-0.05em] leading-[0.88] text-white uppercase"
          style={{ fontSize: 'clamp(52px, 14vw, 160px)' }}
        >
          Master your
          <br />
          hostel life.
        </h2>
        <p className="mt-8 text-white/60 font-light text-base sm:text-xl max-w-lg">
          Zero accounts required. 100% offline-first. Your data stays in your phone's IndexedDB.
        </p>

        <div className="mt-12 flex flex-col sm:flex-row items-center gap-4">
          <button
            onClick={handleLaunchApp}
            className="px-10 py-5 rounded-full bg-white text-black font-extrabold text-sm uppercase tracking-widest hover:scale-105 active:scale-95 transition-transform shadow-[0_0_48px_rgba(255,255,255,0.4)]"
          >
            Open Messmate Now
          </button>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
