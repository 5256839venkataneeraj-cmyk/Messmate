import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowRight, Sparkles, ChevronDown } from 'lucide-react';
import { Preloader } from './Preloader';
import { SkyWaterShader } from './SkyWaterShader';
import { ProceduralFrameSequence } from './ProceduralFrameSequence';
import { CustomCursor } from './CustomCursor';
import { TextSplitter } from '../lib/textSplitter';

gsap.registerPlugin(ScrollTrigger);

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const storyPinRef = useRef<HTMLDivElement>(null);
  const circleWipeRef = useRef<HTMLDivElement>(null);

  const [preloaderDone, setPreloaderDone] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Direct standalone PWA redirection
  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (isStandalone) {
      navigate('/app', { replace: true });
    }
  }, [navigate]);

  // Track mouse coordinates for subtle 3D parallax
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const mx = (e.clientX / window.innerWidth - 0.5) * 2;
      const my = (e.clientY / window.innerHeight - 0.5) * 2;
      setMousePos({ x: mx, y: my });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Lenis Smooth Scroll Setup strictly on Landing Page
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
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
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  // GSAP Master Scroll Trigger Timeline
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !storyPinRef.current || !containerRef.current) return;

    const ctx = gsap.context(() => {
      // Pin the central frame while the 7 chapters unfold over 700vh scroll
      ScrollTrigger.create({
        trigger: storyPinRef.current,
        start: 'top top',
        end: '+=600%',
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        onUpdate: (self) => {
          setScrollProgress(self.progress);
        },
      });

      // Chapter text reveals scrubbed by scroll
      const chapters = [
        { id: '#ch-hero', enter: 0.0, exit: 0.16 },
        { id: '#ch-dawn', enter: 0.17, exit: 0.32 },
        { id: '#ch-noon', enter: 0.33, exit: 0.48 },
        { id: '#ch-dusk', enter: 0.49, exit: 0.64 },
        { id: '#ch-ember', enter: 0.65, exit: 0.80 },
        { id: '#ch-night', enter: 0.81, exit: 0.94 },
        { id: '#ch-cta', enter: 0.95, exit: 1.0 },
      ];

      chapters.forEach(({ id, enter, exit }) => {
        const el = document.querySelector(id);
        if (!el) return;

        gsap.timeline({
          scrollTrigger: {
            trigger: storyPinRef.current,
            start: () => `top+=${enter * 600}% top`,
            end: () => `top+=${exit * 600}% top`,
            scrub: true,
          },
        })
          .fromTo(el, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.25 })
          .to(el, { opacity: 0, y: -40, duration: 0.25 }, 0.75);
      });
    }, containerRef);

    return () => ctx.revert();
  }, [preloaderDone]);

  // Circle Wipe Transition into /app
  const handleOpenApp = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    if (circleWipeRef.current) {
      circleWipeRef.current.style.setProperty('--wipe-x', `${x}px`);
      circleWipeRef.current.style.setProperty('--wipe-y', `${y}px`);
      circleWipeRef.current.classList.remove('hidden');
      circleWipeRef.current.classList.add('circle-wipe-active');

      setTimeout(() => {
        navigate('/app');
      }, 550);
    } else {
      navigate('/app');
    }
  };

  return (
    <div ref={containerRef} className="relative min-h-[700vh] bg-[#07080B] text-[#F4F1EA] select-none">
      {/* Chapter 0 Preloader */}
      <Preloader onComplete={() => setPreloaderDone(true)} />

      {/* Custom Precision Magnetic Cursor (Desktop) */}
      <CustomCursor />

      {/* Living Sky & Water WebGL / 2D Fragment Shader */}
      <SkyWaterShader progress={scrollProgress} />

      {/* Film Grain Layer */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[2] opacity-[0.035] bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"
      />

      {/* Minimal Top Brand Bar */}
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 sm:px-10 py-6 pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FFB020] shadow-[0_0_12px_#FFB020] animate-pulse" />
          <span className="font-extrabold tracking-[-0.05em] uppercase text-sm sm:text-base text-[#F4F1EA]">
            MESSMATE
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenApp}
          className="pointer-events-auto pressable flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-md text-xs font-semibold text-[#F4F1EA] tracking-wide transition-all"
        >
          <span>Launch OS</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#FFB020]" />
        </button>
      </header>

      {/* MASTER PINNED SCROLL STAGE */}
      <div ref={storyPinRef} className="relative w-full h-screen overflow-hidden z-10 flex items-center">
        <div className="w-full max-w-7xl mx-auto h-full px-6 sm:px-12 grid grid-cols-1 lg:grid-cols-12 items-center">
          
          {/* LEFT COLUMN: CHAPTER EDITORIAL NARRATIVE (7 cols desktop) */}
          <div className="lg:col-span-7 relative h-[65vh] flex flex-col justify-center pointer-events-none">
            
            {/* 1. HERO CHAPTER (0.00 - 0.16) */}
            <div
              id="ch-hero"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress <= 0.16 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <div className="mb-4 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 w-fit backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-[#FFB020]" />
                <span className="text-[11px] font-mono font-medium tracking-widest text-[#8A93A0] uppercase">
                  HOSTEL LIFE OS
                </span>
              </div>

              <h1 className="font-black tracking-[-0.05em] leading-[0.88] text-[#F4F1EA] mb-6 text-[clamp(44px,8vw,110px)]">
                <TextSplitter text="Your money ebbs." by="lines" />
                <br />
                <span className="text-[#FFB020]">
                  <TextSplitter text="Your day flows." by="lines" />
                </span>
              </h1>

              <p className="text-[16px] sm:text-[18px] font-light text-[#8A93A0] max-w-md leading-relaxed mb-8">
                Log payments in under 3 seconds. See your attendance and lecture timeline at a glance. Never run dry before month end.
              </p>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleOpenApp}
                  className="pressable px-6 py-3.5 rounded-full bg-[#FFB020] text-black font-extrabold text-sm tracking-tight shadow-[0_0_30px_rgba(255,176,32,0.4)] flex items-center gap-2 hover:scale-105"
                >
                  <span>Open Messmate</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
                <div className="flex items-center gap-1.5 text-xs text-[#8A93A0] font-mono">
                  <ChevronDown className="w-4 h-4 animate-bounce text-[#FFB020]" />
                  <span>Scroll to spend the day</span>
                </div>
              </div>
            </div>

            {/* 2. DAWN CHAPTER: DAYLINE & NOW LINE (0.17 - 0.32) */}
            <div
              id="ch-dawn"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress > 0.16 && scrollProgress <= 0.32 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <span className="text-xs font-mono font-bold tracking-widest text-[#38BDF8] uppercase mb-3">
                07:00 AM • MORNING HORIZON
              </span>
              <h2 className="font-black tracking-[-0.05em] leading-[0.9] text-[#F4F1EA] mb-4 text-[clamp(40px,7vw,92px)]">
                Your whole day, <br />
                <span className="text-[#38BDF8]">one glowing line.</span>
              </h2>
              <p className="text-[16px] font-light text-[#8A93A0] max-w-md leading-relaxed">
                Lectures, labs, meals, and assignment dropoffs lined up along a live chronological pulse. The laser NOW marker glides with real time.
              </p>
            </div>

            {/* 3. NOON CHAPTER: QUICK LOG (0.33 - 0.48) */}
            <div
              id="ch-noon"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress > 0.32 && scrollProgress <= 0.48 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <span className="text-xs font-mono font-bold tracking-widest text-[#FFB020] uppercase mb-3">
                01:30 PM • LUNCH CANTEEN
              </span>
              <h2 className="font-black tracking-[-0.05em] leading-[0.9] text-[#F4F1EA] mb-4 text-[clamp(40px,7vw,92px)]">
                3 seconds. <br />
                <span className="text-[#FFB020]">3 taps. Done.</span>
              </h2>
              <p className="text-[16px] font-light text-[#8A93A0] max-w-md leading-relaxed">
                Tap chai, auto or mess printouts on floating surface chips. Coins sink into your tide, ripples expand, and 5-second undo protects accidental taps.
              </p>
            </div>

            {/* 4. DUSK CHAPTER: OCEAN TIDE & PACE (0.49 - 0.64) */}
            <div
              id="ch-dusk"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress > 0.48 && scrollProgress <= 0.64 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <span className="text-xs font-mono font-bold tracking-widest text-[#34D399] uppercase mb-3">
                06:45 PM • TWILIGHT TIDE
              </span>
              <h2 className="font-black tracking-[-0.05em] leading-[0.9] text-[#F4F1EA] mb-4 text-[clamp(38px,6.5vw,88px)]">
                At this pace you'll <br />
                <span className="text-[#34D399]">run dry on the 24th.</span>
              </h2>
              <p className="text-[16px] font-light text-[#8A93A0] max-w-md leading-relaxed">
                Your monthly allowance is a living water reservoir. The dashed safety waterline exposes when you're burning too fast before pocket money arrives.
              </p>
            </div>

            {/* 5. EXAM EMBER CHAPTER (0.65 - 0.80) */}
            <div
              id="ch-ember"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress > 0.64 && scrollProgress <= 0.80 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <span className="text-xs font-mono font-bold tracking-widest text-[#FF4D36] uppercase mb-3">
                10:30 PM • STUDY SMOLDER
              </span>
              <h2 className="font-black tracking-[-0.05em] leading-[0.9] text-[#F4F1EA] mb-4 text-[clamp(40px,7vw,92px)]">
                Exams smolder. <br />
                <span className="text-[#FF4D36]">Never surprise.</span>
              </h2>
              <p className="text-[16px] font-light text-[#8A93A0] max-w-md leading-relaxed">
                Huge ember rings count down days, hours and minutes to final exams, hall tickets, seat assignments and syllabus readiness meters.
              </p>
            </div>

            {/* 6. NIGHT CONSTELLATIONS (0.81 - 0.94) */}
            <div
              id="ch-night"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress > 0.80 && scrollProgress <= 0.94 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <span className="text-xs font-mono font-bold tracking-widest text-[#818CF8] uppercase mb-3">
                01:00 AM • MIDNIGHT CANTEEN
              </span>
              <h2 className="font-black tracking-[-0.05em] leading-[0.9] text-[#F4F1EA] mb-4 text-[clamp(40px,7vw,92px)]">
                See where your <br />
                <span className="text-[#818CF8]">month went.</span>
              </h2>
              <p className="text-[16px] font-light text-[#8A93A0] max-w-md leading-relaxed">
                Spend constellations illuminate night canteen hotspots. Watch the Friday 11 PM cluster pulse and understand your lifestyle without spreadsheets.
              </p>
            </div>

            {/* 7. FINAL CALL TO ACTION (0.95 - 1.0) */}
            <div
              id="ch-cta"
              className={`absolute inset-0 flex flex-col justify-center ${
                scrollProgress > 0.94 ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 pointer-events-auto`}
            >
              <span className="text-xs font-mono font-bold tracking-widest text-[#FFB020] uppercase mb-3">
                READY FOR CAMPUS
              </span>
              <h2 className="font-black tracking-[-0.05em] leading-[0.88] text-[#F4F1EA] mb-6 text-[clamp(44px,8vw,100px)]">
                Calm. Instant. <br />
                <span className="text-[#FFB020]">Your hostel OS.</span>
              </h2>
              <p className="text-[16px] font-light text-[#8A93A0] max-w-md leading-relaxed mb-8">
                Works 100% offline. Zero ads. Your personal data stays on your phone in IndexedDB.
              </p>

              <div>
                <button
                  type="button"
                  onClick={handleOpenApp}
                  className="pressable px-8 py-4 rounded-full bg-[#FFB020] text-black font-extrabold text-base tracking-tight shadow-[0_0_40px_rgba(255,176,32,0.5)] flex items-center gap-3 hover:scale-105 active:scale-95 transition-transform"
                >
                  <span>Open Messmate Now</span>
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: THE SCRUBBED PROCEDURAL PHONE FRAME (5 cols desktop) */}
          <div className="lg:col-span-5 h-[70vh] sm:h-[75vh] flex items-center justify-center relative">
            {/* Soft Ambient Radial Backlight behind Phone */}
            <div
              aria-hidden="true"
              className="absolute w-[360px] h-[520px] rounded-full filter blur-[80px] pointer-events-none transition-colors duration-700 opacity-40"
              style={{
                backgroundColor:
                  scrollProgress < 0.25
                    ? '#38BDF8'
                    : scrollProgress < 0.45
                    ? '#FFB020'
                    : scrollProgress < 0.65
                    ? '#0E7490'
                    : scrollProgress < 0.85
                    ? '#FF4D36'
                    : '#818CF8',
              }}
            />

            {/* Procedural Canvas Frame */}
            <ProceduralFrameSequence
              progress={scrollProgress}
              mousePos={mousePos}
              className="relative z-10 w-full h-full max-w-[460px] max-h-[660px]"
            />
          </div>

        </div>

        {/* Master Scroll Progress Tracker Bar (at bottom) */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-[11px] font-mono text-[#8A93A0]">
          <span>DAWN</span>
          <div className="w-28 h-1 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#FFB020] transition-all duration-75"
              style={{ width: `${Math.round(scrollProgress * 100)}%` }}
            />
          </div>
          <span>NIGHT</span>
        </div>
      </div>

      {/* Circle Wipe Overlay on Navigation to /app */}
      <div
        ref={circleWipeRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[99999] hidden bg-[#07080B]"
        style={{
          clipPath: 'circle(0% at var(--wipe-x, 50%) var(--wipe-y, 50%))',
          transition: 'clip-path 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
    </div>
  );
};
