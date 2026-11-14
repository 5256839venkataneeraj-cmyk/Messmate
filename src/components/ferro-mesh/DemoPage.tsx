import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Lodestone } from './Lodestone';
import { MeshFlow } from './MeshFlow';
import { MeshFlowProvider, useMeshFlowAnchor } from './MeshFlowContext';
import {
  Sparkles,
  Compass,
  Layers,
  Cpu,
  Eye,
  Sliders,
  Maximize2,
  CheckCircle2,
  ArrowRight,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import './ferro-mesh.css';

export const DemoPageContent: React.FC = () => {
  const { isCoupled } = useMeshFlowAnchor();
  const [currentTheme, setCurrentTheme] = useState<'dark' | 'light'>('dark');
  const [orientation, setOrientation] = useState<'vertical' | 'horizontal'>('vertical');
  const [lodestoneSize, setLodestoneSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [isInteractiveGrid, setIsInteractiveGrid] = useState(true);

  // Sync theme status
  useEffect(() => {
    const update = () => {
      const t = (document.documentElement.getAttribute('data-theme') || 'dark') as 'dark' | 'light';
      setCurrentTheme((prev) => (prev !== t ? t : prev));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative min-h-screen text-[var(--color-text)] font-sans antialiased overflow-x-hidden selection:bg-purple-500/30">
      {/* Ambient Dot-Grid Singularity Canvas (Mesh Flow) */}
      <MeshFlow
        interactive={isInteractiveGrid}
        restAlpha={0.05}
        activeAlpha={0.52}
      />

      {/* Main Content Layout */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Navigation Bar */}
        <header className="flex items-center justify-between py-4 border-b border-[var(--color-border)] mb-10">
          <div className="flex items-center gap-3">
            <Link
              to="/app"
              className="flex items-center gap-2 group text-sm font-mono text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
            >
              <ArrowRight className="rotate-180" size={16} />
              <span>Back to App</span>
            </Link>
            <span className="text-[var(--color-border)]">•</span>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_10px_#a855f7]" />
              <h1 className="text-base font-bold font-mono tracking-tight">
                FERRO-MESH LABS
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-[var(--color-muted)] bg-[var(--color-surface)] px-2.5 py-1 rounded-full border border-[var(--color-border)]">
              <Zap size={13} className="text-purple-400" />
              <span>GSAP Ticker 60 FPS</span>
            </span>

            {/* Lodestone Quick Toggle in Header */}
            <div className="flex items-center gap-2">
              <Lodestone
                size="sm"
                orientation="horizontal"
                onThemeSwap={(t) => setCurrentTheme(t)}
              />
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-400 text-xs font-mono mb-4">
            <Sparkles size={14} />
            <span>High-End Reactive Component Pair</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black font-display tracking-tight mb-4">
            Lodestone <span className="text-purple-400 font-normal">×</span> Mesh Flow
          </h2>
          <p className="text-sm sm:text-base text-[var(--color-muted)] leading-relaxed max-w-2xl mx-auto">
            A tactile ferrofluid dark-mode switch with procedural Rosensweig spikes paired with
            an ambient rubber-sheet singularity background that curves under pointer and magnetic mass.
          </p>
        </div>

        {/* Central Stage: The Lodestone Switch with Live Singularity Coupling */}
        <div className="relative p-8 sm:p-12 rounded-3xl bg-[var(--color-surface)]/80 backdrop-blur-xl border border-[var(--color-border)] shadow-2xl mb-12 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-md">
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 uppercase tracking-wider mb-2">
              <Compass size={16} />
              <span>Interactive Switch Stage</span>
            </div>
            <h3 className="text-2xl font-bold font-display tracking-tight mb-3">
              Drag the Magnet or Click the Channel
            </h3>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed mb-6">
              Watch the black ferrofluid droplet stretch and shed satellite droplets with viscous lag.
              UV violet blacklight pours into its wake. As you cross the commit threshold (85%),
              the drop erupts into sharp procedural spikes and floods the entire viewport with dark fluid.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'vertical' ? 'horizontal' : 'vertical'))}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--color-raised)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-mono font-medium transition-all"
              >
                Orientation: <span className="text-purple-400">{orientation}</span>
              </button>
              <button
                type="button"
                onClick={() => setLodestoneSize((s) => (s === 'sm' ? 'md' : s === 'md' ? 'lg' : 'sm'))}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--color-raised)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-mono font-medium transition-all"
              >
                Scale: <span className="text-purple-400">{lodestoneSize}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsInteractiveGrid((g) => !g)}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--color-raised)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-mono font-medium transition-all"
              >
                Pointer Grid: <span className={isInteractiveGrid ? 'text-emerald-400' : 'text-amber-400'}>{isInteractiveGrid ? 'ON' : 'PAUSED'}</span>
              </button>
            </div>
          </div>

          {/* Dedicated Stage Container for Lodestone Switch */}
          <div className="p-8 sm:p-12 rounded-2xl bg-[var(--color-bg)]/80 border border-[var(--color-border)] shadow-inner flex items-center justify-center min-w-[240px] min-h-[220px]">
            <Lodestone
              size={lodestoneSize}
              orientation={orientation}
              onThemeSwap={(t) => setCurrentTheme(t)}
            />
          </div>
        </div>

        {/* Real-time Telemetry & Physics Coupling Readout */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-12">
          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <span className="text-[11px] font-mono text-[var(--color-muted)] uppercase block mb-1">
              Active Theme
            </span>
            <div className="flex items-center gap-2">
              {currentTheme === 'dark' ? (
                <Moon size={16} className="text-purple-400" />
              ) : (
                <Sun size={16} className="text-amber-400" />
              )}
              <span className="text-lg font-bold font-mono uppercase">{currentTheme}</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <span className="text-[11px] font-mono text-[var(--color-muted)] uppercase block mb-1">
              Coupled Singularity
            </span>
            <span className="text-sm font-bold font-mono text-purple-400">
              {isCoupled ? 'Ferrofluid (Magnetic Lock)' : 'Cursor Well (Rest / Dwell)'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <span className="text-[11px] font-mono text-[var(--color-muted)] uppercase block mb-1">
              Singularity State
            </span>
            <span className="text-sm font-bold font-mono text-emerald-400">
              {isCoupled ? 'Coupled Pull (0.35 → 1.0)' : 'Ambient Field (k=0.78)'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <span className="text-[11px] font-mono text-[var(--color-muted)] uppercase block mb-1">
              Keyboard Navigation
            </span>
            <span className="text-sm font-mono text-[var(--color-text)]">
              [Space] / [Enter] / [Arrows]
            </span>
          </div>
        </div>

        {/* Technical Architecture Deep Dive Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {/* Card 1: Lodestone Ferrofluid & Spikes */}
          <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 mb-2">
              <Layers size={16} />
              <span>Anatomy of Lodestone</span>
            </div>
            <h4 className="text-lg font-bold font-display mb-2">
              Rosensweig Instability & Liquid Pinch
            </h4>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed mb-4">
              When a magnetic field reaches critical intensity, ferrofluid transitions into
              self-assembling conical spikes. In Lodestone, this is computed procedurally with 32 radial cubic
              Beziers modulated by seeded harmonic noise, trailing satellite droplets merged via an SVG goo filter,
              and a draggable neodymium magnet.
            </p>
            <ul className="space-y-1.5 text-xs font-mono text-[var(--color-muted)]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>Draggable constrained by GSAP Draggable</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>Scrubbable 0→1 master timeline with custom viscous eases</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>Full-screen expanding spiked flood with no theme pop</span>
              </li>
            </ul>
          </div>

          {/* Card 2: The One Gaussian Mesh Flow */}
          <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 mb-2">
              <Cpu size={16} />
              <span>The One Gaussian Rule</span>
            </div>
            <h4 className="text-lg font-bold font-display mb-2">
              Rubber-Sheet Singularity Mechanics
            </h4>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed mb-4">
              A single falloff function <code className="text-purple-400 font-mono">g(r) = exp(-r² / 2σ²)</code> drives
              every aspect of Mesh Flow: dot displacement (<code className="text-purple-400 font-mono">p = p₀ + (a - p₀)·k·g</code>),
              line thickness, alpha batching, and subdivision curves. With <code className="text-purple-400 font-mono">k ≤ 0.90</code>,
              dots bunch at the singularity without colliding.
            </p>
            <ul className="space-y-1.5 text-xs font-mono text-[var(--color-muted)]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>Float32Array grid with 4σ culling & offscreen rest cache</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>Quantized 6-band batched stroke/fill for 60 FPS performance</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>Zero shader / WebGL dependency: pure Canvas 2D</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Shared Integration Code Reference */}
        <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400">
              <Sliders size={16} />
              <span>Integration Quick Reference</span>
            </div>
            <span className="text-[11px] font-mono text-[var(--color-muted)]">TypeScript / React 18+</span>
          </div>

          <pre className="p-4 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[12px] font-mono overflow-x-auto text-[var(--color-muted)] leading-relaxed">
{`// 1. Mount MeshFlow as an ambient background
<MeshFlow
  spacing={32}
  sigma={160}
  strength={0.78}
  restAlpha={0.05}
  activeAlpha={0.48}
/>

// 2. Mount Lodestone anywhere in your UI
<Lodestone
  orientation="vertical"
  size="md"
  onThemeSwap={(theme) => console.log('Theme swapped to', theme)}
/>

// 3. When dragged, Lodestone automatically captures the Mesh Flow
// singularity and locks the rubber sheet well to the ferrofluid drop!`}
          </pre>
        </div>
      </div>
    </div>
  );
};

export const DemoPage: React.FC = () => {
  return (
    <MeshFlowProvider>
      <DemoPageContent />
    </MeshFlowProvider>
  );
};

export default DemoPage;
