import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  ArrowRight,
  Download,
  Zap,
  Shield,
  WifiOff,
  Smartphone,
  Utensils,
  Coffee,
  Car,
  Printer,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { HeroShader } from './HeroShader';
import { CustomCursor } from './CustomCursor';
import { Marquee } from './Marquee';
import { LandingNav } from './LandingNav';

gsap.registerPlugin(ScrollTrigger);

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const phoneMockupRef = useRef<HTMLDivElement>(null);

  // Standalone mode check: if app opened as PWA, skip landing and open app directly!
  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (isStandalone) {
      navigate('/app', { replace: true });
    }
  }, [navigate]);

  // Lenis Smooth Scroll Setup
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.2,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const updateLenis = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
      ScrollTrigger.getAll().forEach(t => t.kill());
    };
  }, []);

  // GSAP ScrollTrigger Scenes
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      // 1. Hero floating phone tilt on mouse/scroll
      if (phoneMockupRef.current) {
        gsap.to(phoneMockupRef.current, {
          y: -40,
          rotationZ: -2,
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // 2. The Problem scrubbed scene: receipts and cash flying away
      gsap.fromTo(
        '.problem-item',
        { y: 0, opacity: 1, scale: 1 },
        {
          y: -150,
          opacity: 0,
          scale: 0.8,
          stagger: 0.1,
          scrollTrigger: {
            trigger: '#problem',
            start: 'top 70%',
            end: 'bottom 30%',
            scrub: 1,
          },
        }
      );

      // 3. 3-Second Log scrubbed timer sequence
      const logTl = gsap.timeline({
        scrollTrigger: {
          trigger: '#speed',
          start: 'top center',
          end: 'bottom center',
          scrub: 1,
        },
      });
      logTl
        .fromTo('.log-step-1', { opacity: 0.3, scale: 0.95 }, { opacity: 1, scale: 1 })
        .fromTo('.log-timer', { innerText: 0 }, { innerText: 2.4, snap: { innerText: 0.1 } }, '<')
        .fromTo('.log-step-2', { opacity: 0, y: 15 }, { opacity: 1, y: 0 })
        .fromTo('.log-step-3', { opacity: 0, y: 15 }, { opacity: 1, y: 0 });

      // 4. Burn-rate gauge scrub from green to amber to red
      gsap.fromTo(
        '.gauge-scrub-arc',
        { strokeDashoffset: 350, stroke: '#3DDC97' },
        {
          strokeDashoffset: 80,
          stroke: '#FF5D5D',
          scrollTrigger: {
            trigger: '#gauge-scene',
            start: 'top 75%',
            end: 'bottom 45%',
            scrub: 1,
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="relative bg-[var(--color-bg)] text-[var(--color-text)] overflow-hidden">
      <CustomCursor />
      <LandingNav />

      {/* ============================================================
          SECTION 1: HERO
          ============================================================ */}
      <section
        ref={heroRef}
        className="relative min-h-screen flex flex-col items-center justify-center pt-28 pb-16 px-6 text-center"
      >
        <HeroShader />

        {/* Hero badge */}
        <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[rgba(255,176,32,0.12)] border border-[rgba(255,176,32,0.3)] text-xs font-semibold text-[var(--color-primary)] mb-6 shadow-glow">
          <Sparkles size={14} />
          <span>Hostel Expense Micro-Tracker</span>
        </div>

        {/* Big confident headline */}
        <h1 className="relative z-10 max-w-4xl text-4xl sm:text-6xl md:text-7xl font-extrabold font-display tracking-tight leading-[1.08] text-[var(--color-text)] mb-6">
          Your hostel money, <br className="hidden sm:inline" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--color-primary)] via-[#FFE194] to-[var(--color-primary)]">
            finally visible.
          </span>
        </h1>

        {/* Sub-line */}
        <p className="relative z-10 max-w-xl text-base sm:text-lg text-[var(--color-muted)] leading-relaxed mb-8">
          Log every night canteen Maggi, auto fare, and chai in under 3 seconds. Always know your safe daily spend and exact month-end burn pace.
        </p>

        {/* Two CTAs */}
        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-4 mb-16">
          <Link
            to="/app"
            className="w-full sm:w-auto px-8 py-4 rounded-full bg-[var(--color-primary)] text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-xl shadow-[rgba(255,176,32,0.3)] hover:scale-105 active:scale-95 transition-all"
          >
            <span>Open MessMate</span>
            <ArrowRight size={16} />
          </Link>

          <Link
            to="/app"
            className="w-full sm:w-auto px-6 py-4 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)] hover:bg-[var(--color-raised)] active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <Download size={16} className="text-[var(--color-primary)]" />
            <span>Install Web App (PWA)</span>
          </Link>
        </div>

        {/* Floating Phone Mockup */}
        <div
          ref={phoneMockupRef}
          className="relative z-10 w-full max-w-xs sm:max-w-sm rounded-[36px] p-3 bg-gradient-to-b from-[rgba(255,255,255,0.15)] to-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.12)] shadow-2xl backdrop-blur-2xl"
        >
          <div className="w-full rounded-[28px] bg-[var(--color-bg)] p-4 flex flex-col gap-3.5 border border-[var(--color-border-sm)]">
            {/* Mockup Top Bar */}
            <div className="flex justify-between items-center text-[10px] text-[var(--color-muted)] font-mono">
              <span>9:41</span>
              <span className="text-[var(--color-safe)]">● Offline Ready</span>
            </div>

            {/* Mockup Burn-Rate Gauge Preview */}
            <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[rgba(255,176,32,0.25)] flex items-center justify-between text-left">
              <div>
                <span className="text-[10px] uppercase text-[var(--color-muted)] block font-semibold">Remaining</span>
                <span className="text-2xl font-mono font-black text-[var(--color-text)]">₹2,840</span>
                <span className="text-[10px] text-[var(--color-safe)] block font-medium mt-0.5">Safe: ₹142 /day</span>
              </div>
              <div className="w-16 h-16 rounded-full border-4 border-[var(--color-safe)] border-t-[var(--color-raised)] flex items-center justify-center font-mono text-sm font-bold text-[var(--color-safe)]">
                71%
              </div>
            </div>

            {/* Mockup 1-Tap Chips */}
            <div className="flex gap-1.5 overflow-hidden">
              <span className="px-2.5 py-1 rounded-xl bg-[var(--color-raised)] text-[10px] text-[var(--color-text)] font-semibold border border-[var(--color-border)]">
                Night Canteen ₹60
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-[var(--color-raised)] text-[10px] text-[var(--color-text)] font-semibold border border-[var(--color-border)]">
                Auto ₹40
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-[var(--color-raised)] text-[10px] text-[var(--color-text)] font-semibold border border-[var(--color-border)]">
                Chai ₹15
              </span>
            </div>
          </div>
        </div>
      </section>



      {/* Marquee Strip */}
      <Marquee />

      {/* ============================================================
          SECTION 2: THE PROBLEM (Scrubbed vanishing money)
          ============================================================ */}
      <section id="problem" className="relative py-28 px-6 max-w-5xl mx-auto flex flex-col items-center text-center">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-danger)] mb-2">
          The Hostel Cash Void
        </span>
        <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-[var(--color-text)] mb-6">
          "Where did ₹3,400 vanish?"
        </h2>
        <p className="max-w-lg text-sm sm:text-base text-[var(--color-muted)] mb-12">
          Twenty rupees for tea. Forty for auto to the gate. Eighty for night canteen Maggi. None of them feel like real money—until your bank balance hits zero on the 18th.
        </p>

        {/* Scrubbed flying receipts */}
        <div className="w-full max-w-md grid grid-cols-2 gap-3 mb-10">
          <div className="problem-item p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center gap-3 text-left">
            <Coffee className="text-[var(--color-watch)] shrink-0" size={20} />
            <div>
              <span className="text-xs font-bold text-[var(--color-text)] block">Chai + Biscuits</span>
              <span className="text-[11px] font-mono text-[var(--color-muted)]">₹20 vanish</span>
            </div>
          </div>

          <div className="problem-item p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center gap-3 text-left">
            <Car className="text-[var(--color-info)] shrink-0" size={20} />
            <div>
              <span className="text-xs font-bold text-[var(--color-text)] block">Main Gate Auto</span>
              <span className="text-[11px] font-mono text-[var(--color-muted)]">₹40 vanish</span>
            </div>
          </div>

          <div className="problem-item p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center gap-3 text-left">
            <Utensils className="text-[var(--color-primary)] shrink-0" size={20} />
            <div>
              <span className="text-xs font-bold text-[var(--color-text)] block">Night Canteen Maggi</span>
              <span className="text-[11px] font-mono text-[var(--color-muted)]">₹60 vanish</span>
            </div>
          </div>

          <div className="problem-item p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center gap-3 text-left">
            <Printer className="text-[#B388FF] shrink-0" size={20} />
            <div>
              <span className="text-xs font-bold text-[var(--color-text)] block">Lab Manual Xerox</span>
              <span className="text-[11px] font-mono text-[var(--color-muted)]">₹35 vanish</span>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[rgba(255,93,93,0.1)] border border-[rgba(255,93,93,0.3)] text-xs font-semibold text-[var(--color-danger)]">
          MessMate gives you 1-tap micro-logging so no payment slips into the void.
        </div>
      </section>

      {/* ============================================================
          SECTION 3: LOG IN 3 SECONDS
          ============================================================ */}
      <section id="speed" className="relative py-28 px-6 bg-[var(--color-surface)]/40 border-y border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center gap-12">
          <div className="flex-1 flex flex-col gap-4 text-left">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)]">
              Speed Without Friction
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-[var(--color-text)] leading-tight">
              Log any payment <br />
              in <span className="text-[var(--color-primary)]">2.4 seconds</span> flat.
            </h2>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed">
              No categories dropdown. No complex form fields. No account login.
              Tap +, type amount on the custom numpad, tap category, done. Plus a 5-second Undo toast if you mistyped.
            </p>

            <div className="flex flex-col gap-3 mt-4">
              <div className="flex items-center gap-3 text-xs text-[var(--color-text)]">
                <span className="w-6 h-6 rounded-full bg-[rgba(255,176,32,0.2)] text-[var(--color-primary)] font-bold flex items-center justify-center shrink-0">1</span>
                <span>Custom on-screen numpad — never waits for mobile OS keyboard</span>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--color-text)]">
                <span className="w-6 h-6 rounded-full bg-[rgba(255,176,32,0.2)] text-[var(--color-primary)] font-bold flex items-center justify-center shrink-0">2</span>
                <span>Quick-chips: 1 tap logs your usual ₹60 canteen order instantly</span>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--color-text)]">
                <span className="w-6 h-6 rounded-full bg-[rgba(255,176,32,0.2)] text-[var(--color-primary)] font-bold flex items-center justify-center shrink-0">3</span>
                <span>Tactile haptic click confirms every tap</span>
              </div>
            </div>
          </div>

          {/* Interactive Scrubbed Phone Simulation */}
          <div className="w-full max-w-xs p-5 rounded-3xl bg-[var(--color-bg)] border border-[var(--color-border)] shadow-2xl flex flex-col gap-3">
            <div className="flex justify-between items-center text-xs font-mono text-[var(--color-muted)]">
              <span>Speed Benchmark</span>
              <span className="px-2 py-0.5 rounded-full bg-[rgba(255,176,32,0.2)] text-[var(--color-primary)] font-bold">
                <span className="log-timer">2.4</span>s
              </span>
            </div>

            <div className="log-step-1 p-3 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] text-left">
              <span className="text-[10px] text-[var(--color-muted)] block">1. Type Amount</span>
              <span className="text-2xl font-mono font-bold text-[var(--color-text)]">₹60</span>
            </div>

            <div className="log-step-2 p-3 rounded-2xl bg-[var(--color-surface)] border border-[rgba(255,176,32,0.4)] text-left">
              <span className="text-[10px] text-[var(--color-primary)] block">2. Tap Category</span>
              <span className="text-sm font-bold text-[var(--color-text)]">Night Canteen</span>
            </div>

            <div className="log-step-3 p-3 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-safe)] text-left flex justify-between items-center">
              <div>
                <span className="text-[10px] text-[var(--color-safe)] block">✓ Logged</span>
                <span className="text-xs font-bold text-[var(--color-text)]">Saved & Synced</span>
              </div>
              <span className="text-[10px] text-[var(--color-primary)] font-semibold flex items-center gap-1">
                <RotateCcw size={10} /> Undo
              </span>
            </div>
          </div>
        </div>
      </section>



      {/* ============================================================
          SECTION 4: BURN-RATE GAUGE
          ============================================================ */}
      <section id="gauge-scene" className="relative py-28 px-6 bg-[var(--color-surface)]/30 border-y border-[var(--color-border)] text-center">
        <div className="max-w-4xl mx-auto flex flex-col items-center">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] mb-2">
            Hostel Fintech Clarity
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-[var(--color-text)] mb-6">
            Never run dry before month-end.
          </h2>
          <p className="max-w-lg text-sm sm:text-base text-[var(--color-muted)] mb-10">
            Our burn-rate gauge calculates your exact safe-to-spend limit per day and predicts your exact run-out date before disaster strikes.
          </p>

          <div className="w-full max-w-sm p-6 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xl flex flex-col items-center">
            <div className="relative w-48 h-32 flex items-center justify-center">
              <svg viewBox="0 0 200 140" className="w-full h-full overflow-visible">
                <path
                  d="M 30 110 A 70 70 0 1 1 170 110"
                  fill="none"
                  stroke="var(--color-raised)"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  className="gauge-scrub-arc"
                  d="M 30 110 A 70 70 0 1 1 170 110"
                  fill="none"
                  stroke="#3DDC97"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray="350"
                  strokeDashoffset="120"
                />
              </svg>
              <div className="absolute top-12 flex flex-col items-center">
                <span className="text-[10px] uppercase text-[var(--color-muted)] font-semibold">Remaining</span>
                <span className="text-2xl font-mono font-extrabold text-[var(--color-text)]">₹2,840</span>
                <span className="text-[11px] font-semibold text-[var(--color-safe)]">On Track</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full pt-4 border-t border-[var(--color-border-sm)] text-left">
              <div className="p-2.5 rounded-xl bg-[var(--color-raised)]">
                <span className="text-[10px] text-[var(--color-muted)] block">Safe Daily</span>
                <span className="font-mono font-bold text-sm text-[var(--color-text)]">₹142 /day</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--color-raised)]">
                <span className="text-[10px] text-[var(--color-muted)] block">Cycle Days Left</span>
                <span className="font-mono font-bold text-sm text-[var(--color-text)]">20 days</span>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* ============================================================
          SECTION 5: INSIGHTS PEEK (Horizontal Card Strip)
          ============================================================ */}
      <section className="relative py-28 px-6 max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-info)] mb-2 block">
            Deep Campus Analytics
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-[var(--color-text)]">
            Know your personal spending hotspots.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col gap-3">
            <span className="text-xs font-bold uppercase text-[var(--color-primary)]">Hotspot Heatmap</span>
            <h3 className="text-lg font-bold text-[var(--color-text)]">Friday 11 PM = Canteen Peak</h3>
            <p className="text-xs text-[var(--color-muted)]">
              See a weekday × time-of-day heatmap showing exactly when your pocket money evaporates.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col gap-3">
            <span className="text-xs font-bold uppercase text-[var(--color-danger)]">Biggest Leak Alert</span>
            <h3 className="text-lg font-bold text-[var(--color-text)]">Auto Fares = 38% of spend</h3>
            <p className="text-xs text-[var(--color-muted)]">
              MessMate pinpoints your single biggest leak each week and gives you actionable tips.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col gap-3">
            <span className="text-xs font-bold uppercase text-[var(--color-safe)]">Budget Streak</span>
            <h3 className="text-lg font-bold text-[var(--color-text)]">8 Consecutive Safe Days</h3>
            <p className="text-xs text-[var(--color-muted)]">
              Gamified streak tracker rewards you for staying under your safe daily allowance.
            </p>
          </div>
        </div>
      </section>



      {/* ============================================================
          SECTION 5.5: ONE APP FOR YOUR WHOLE HOSTEL DAY (HOSTEL OS)
          ============================================================ */}
      <section className="relative py-28 px-6 bg-gradient-to-b from-transparent via-[var(--color-surface)]/40 to-transparent border-t border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto flex flex-col items-center text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] mb-2 flex items-center gap-1.5">
            <Sparkles size={14} /> The Complete Hostel Life OS
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-[var(--color-text)] mb-4">
            One app for your whole hostel day.
          </h2>
          <p className="max-w-xl text-sm sm:text-base text-[var(--color-muted)] mb-12">
            Beyond tracking chai and auto fares: manage classes, safe bunk margins, assignment deadlines, exam countdowns, and daily habits in one unified offline hub.
          </p>

          {/* Interactive Day Timeline Simulation */}
          <div className="w-full max-w-2xl text-left bg-[var(--color-surface)]/80 border border-[var(--color-border)] rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border-sm)] mb-6">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-muted)]">Unified Daily Radar</span>
                <h3 className="text-base font-bold text-[var(--color-text)]">Monday on Campus</h3>
              </div>
              <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-[rgba(255,176,32,0.15)] text-[var(--color-primary)] border border-[rgba(255,176,32,0.3)]">
                Balance Score: 88/100
              </span>
            </div>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--color-border)]">
              {/* Event 1 */}
              <div className="relative flex items-start gap-4">
                <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-[var(--color-secondary)] border-2 border-[var(--color-bg)]" />
                <div className="flex-1 p-3.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-[var(--color-secondary)] uppercase font-bold">09:00 AM • Lecture</span>
                    <h4 className="text-xs font-bold text-[var(--color-text)]">CS301: Database Management Systems</h4>
                    <span className="text-[10px] text-[var(--color-muted)]">Room LH-101 • Attendance: 82% (Safe to skip 2)</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-success bg-success/15 px-2 py-0.5 rounded">Present</span>
                </div>
              </div>

              {/* Event 2 */}
              <div className="relative flex items-start gap-4">
                <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-danger border-2 border-[var(--color-bg)]" />
                <div className="flex-1 p-3.5 rounded-2xl bg-[var(--color-raised)] border border-danger/25 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-danger uppercase font-bold">03:00 PM • Submission Deadline</span>
                    <h4 className="text-xs font-bold text-[var(--color-text)]">B+ Tree Indexing Implementation Lab</h4>
                    <span className="text-[10px] text-[var(--color-muted)]">Moodle Portal • Weight: 10% of grade</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-danger bg-danger/15 px-2 py-0.5 rounded">Critical</span>
                </div>
              </div>

              {/* Event 3 */}
              <div className="relative flex items-start gap-4">
                <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-success border-2 border-[var(--color-bg)]" />
                <div className="flex-1 p-3.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-success uppercase font-bold">06:30 PM • Habit</span>
                    <h4 className="text-xs font-bold text-[var(--color-text)]">Campus Run & Gym</h4>
                    <span className="text-[10px] text-[var(--color-muted)]">Streak: 12 consecutive days</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-success bg-success/15 px-2 py-0.5 rounded">✓ Done</span>
                </div>
              </div>

              {/* Event 4 */}
              <div className="relative flex items-start gap-4">
                <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-[var(--color-primary)] border-2 border-[var(--color-bg)]" />
                <div className="flex-1 p-3.5 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-[var(--color-primary)] uppercase font-bold">11:30 PM • Expense Logged</span>
                    <h4 className="text-xs font-bold text-[var(--color-text)]">Night Canteen (Maggi & Chai)</h4>
                    <span className="text-[10px] text-[var(--color-muted)]">₹60 spent • Daily Safe: ₹142 left</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-[var(--color-primary)] bg-[var(--color-primary)]/15 px-2 py-0.5 rounded">Logged 2.4s</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 6: LOCAL-FIRST + PWA
          ============================================================ */}
      <section className="relative py-24 px-6 bg-[var(--color-surface)]/50 border-t border-[var(--color-border)]">
        <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-safe)] mb-2">
            100% Offline-First & Private
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-[var(--color-text)] mb-4">
            Your data stays on your phone.
          </h2>
          <p className="max-w-md text-sm text-[var(--color-muted)] mb-10">
            Works instantly even in basement canteens with zero cellular network. No required accounts or cloud tracking.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
            <div className="p-4 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex flex-col items-center text-center gap-2">
              <WifiOff className="text-[var(--color-primary)]" size={24} />
              <span className="text-xs font-bold text-[var(--color-text)]">100% Offline</span>
              <span className="text-[10px] text-[var(--color-muted)]">IndexedDB storage</span>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex flex-col items-center text-center gap-2">
              <Zap className="text-[var(--color-safe)]" size={24} />
              <span className="text-xs font-bold text-[var(--color-text)]">Instant Speed</span>
              <span className="text-[10px] text-[var(--color-muted)]">Zero network lag</span>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex flex-col items-center text-center gap-2">
              <Shield className="text-[var(--color-info)]" size={24} />
              <span className="text-xs font-bold text-[var(--color-text)]">Private</span>
              <span className="text-[10px] text-[var(--color-muted)]">No data collection</span>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--color-raised)] border border-[var(--color-border-sm)] flex flex-col items-center text-center gap-2">
              <Smartphone className="text-[#FFC857]" size={24} />
              <span className="text-xs font-bold text-[var(--color-text)]">Installable PWA</span>
              <span className="text-[10px] text-[var(--color-muted)]">One tap home screen</span>
            </div>
          </div>
        </div>
      </section>



      {/* ============================================================
          SECTION 7: FINAL CTA & FOOTER
          ============================================================ */}
      <section className="relative py-28 px-6 text-center flex flex-col items-center">
        <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-[var(--color-text)] mb-6">
          Ready to master your hostel money?
        </h2>
        <p className="max-w-md text-sm text-[var(--color-muted)] mb-8">
          Free, open, local-first. Built for fast everyday expense tracking.
        </p>

        <Link
          to="/app"
          className="px-10 py-5 rounded-full bg-[var(--color-primary)] text-black font-extrabold text-base shadow-2xl shadow-[rgba(255,176,32,0.4)] hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
        >
          <span>Open MessMate Now</span>
          <ArrowRight size={18} />
        </Link>

        <footer className="mt-20 pt-8 border-t border-[var(--color-border-sm)] w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between text-xs text-[var(--color-muted)] gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />
            <span className="font-bold text-[var(--color-text)]">MessMate</span>
            <span>— Hostel Expense Micro-Tracker</span>
          </div>

          <div className="flex items-center gap-4">
            <Link to="/app" className="hover:text-[var(--color-primary)] transition-colors">
              App
            </Link>
            <Link to="/app/expenses" className="hover:text-[var(--color-primary)] transition-colors">
              Expenses
            </Link>
            <Link to="/app/insights" className="hover:text-[var(--color-primary)] transition-colors">
              Insights
            </Link>
            <Link to="/app/settings" className="hover:text-[var(--color-primary)] transition-colors">
              Settings
            </Link>
          </div>
        </footer>
      </section>
    </div>
  );
};
