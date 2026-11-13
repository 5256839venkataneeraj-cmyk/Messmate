import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useId,
} from 'react';
import './LiquidGlassTabs.css';

export interface LiquidTabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string; size?: number }>;
  color?: string;
  badge?: string | number;
}

export interface LiquidGlassTabsProps {
  tabs: LiquidTabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
  ariaLabel?: string;
  accent?: string;
  style?: React.CSSProperties;
}

interface TabRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Global singleton flag to ensure SVG filter is mounted once
let svgFilterMounted = false;

export const LiquidGlassTabs: React.FC<LiquidGlassTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className = '',
  ariaLabel = 'Tab navigation',
  accent,
  style,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [tabRects, setTabRects] = useState<Record<string, TabRect>>({});
  const [trackSize, setTrackSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [hasSvgSupport, setHasSvgSupport] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Motion physics spring state
  const springRef = useRef({
    x: 0,
    vx: 0,
    targetX: 0,

    w: 0,
    vw: 0,
    targetW: 0,

    scaleX: 1,
    vScaleX: 0,
    scaleY: 1,
    vScaleY: 0,

    transformOrigin: '50% 50%',
    isSquashing: false,
    squashTimer: 0,
  });

  // Current visual lens position
  const [lensPos, setLensPos] = useState({
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    scaleX: 1,
    scaleY: 1,
    transformOrigin: '50% 50%',
  });

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    initialLensX: number;
    lastPointerX: number;
    lastTime: number;
    velocityHistory: number[];
  }>({
    active: false,
    startX: 0,
    initialLensX: 0,
    lastPointerX: 0,
    lastTime: 0,
    velocityHistory: [],
  });

  const rAFRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const uniqueId = useId().replace(/:/g, '');

  // 1. Feature detect Chromium SVG backdrop-filter
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isChromium =
      /Chrome/.test(navigator.userAgent) &&
      /Google Inc/.test(navigator.vendor) &&
      !/Edg/.test(navigator.userAgent);
    const supportsBackdrop = window.CSS?.supports?.('backdrop-filter', 'blur(1px)');
    setHasSvgSupport(Boolean(isChromium && supportsBackdrop));
  }, []);

  // 2. Measure tab offsets and sizes
  const measureTabs = useCallback(() => {
    if (!trackRef.current) return;
    const trackRect = trackRef.current.getBoundingClientRect();
    const newRects: Record<string, TabRect> = {};

    tabs.forEach((tab) => {
      const el = tabRefs.current[tab.id];
      if (el) {
        const r = el.getBoundingClientRect();
        newRects[tab.id] = {
          x: r.left - trackRect.left,
          y: r.top - trackRect.top,
          w: r.width,
          h: r.height,
        };
      }
    });

    setTabRects(newRects);
    setTrackSize({ w: trackRect.width, h: trackRect.height });

    const activeRect = newRects[activeTab];
    if (activeRect && springRef.current.w === 0) {
      // First initialization: snap lens directly to active tab
      springRef.current.x = activeRect.x;
      springRef.current.targetX = activeRect.x;
      springRef.current.w = activeRect.w;
      springRef.current.targetW = activeRect.w;
      setLensPos({
        x: activeRect.x,
        y: activeRect.y,
        w: activeRect.w,
        h: activeRect.h,
        scaleX: 1,
        scaleY: 1,
        transformOrigin: '50% 50%',
      });
    }
  }, [tabs, activeTab]);

  useEffect(() => {
    measureTabs();
    const ro = new ResizeObserver(() => measureTabs());
    if (trackRef.current) ro.observe(trackRef.current);
    if (document.fonts) document.fonts.ready.then(measureTabs);

    window.addEventListener('resize', measureTabs);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureTabs);
    };
  }, [measureTabs]);

  // 3. React to activeTab changes
  useEffect(() => {
    const rect = tabRects[activeTab];
    if (!rect) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      springRef.current.x = rect.x;
      springRef.current.targetX = rect.x;
      springRef.current.w = rect.w;
      springRef.current.targetW = rect.w;
      springRef.current.scaleX = 1;
      springRef.current.scaleY = 1;
      setLensPos({
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: rect.h,
        scaleX: 1,
        scaleY: 1,
        transformOrigin: '50% 50%',
      });
      return;
    }

    // Retarget spring while preserving velocity
    springRef.current.targetX = rect.x;
    springRef.current.targetW = rect.w;
    springRef.current.isSquashing = false;
    setIsMoving(true);

    startAnimationLoop();
  }, [activeTab, tabRects]);

  // 4. Spring physics rAF loop
  const startAnimationLoop = useCallback(() => {
    if (rAFRef.current) return;
    lastTimeRef.current = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.032);
      lastTimeRef.current = now;

      const sp = springRef.current;
      const k = 300; // stiffness
      const c = 22;  // damping

      // --- Position X Spring ---
      const ax = -k * (sp.x - sp.targetX) - c * sp.vx;
      sp.vx += ax * dt;
      sp.x += sp.vx * dt;

      // --- Width Spring ---
      const aw = -k * (sp.w - sp.targetW) - c * sp.vw;
      sp.vw += aw * dt;
      sp.w += sp.vw * dt;

      // --- Velocity Squeeze & Stretch ---
      const absVx = Math.abs(sp.vx);
      let targetScaleX = 1.0;
      let targetScaleY = 1.0;

      if (!dragRef.current.active) {
        if (absVx > 40) {
          // Stretch horizontally with velocity up to ~1.25, compress vertically down to ~0.86
          const stretch = Math.min(0.25, absVx / 1800);
          targetScaleX = 1.0 + stretch;
          targetScaleY = 1.0 - stretch * 0.56;

          // Origin set to trailing edge
          sp.transformOrigin = sp.vx > 0 ? '0% 50%' : '100% 50%';
        } else if (Math.abs(sp.x - sp.targetX) < 3 && !sp.isSquashing) {
          // Impact squash upon arrival
          sp.isSquashing = true;
          sp.squashTimer = 0;
        }

        if (sp.isSquashing) {
          sp.squashTimer += dt;
          if (sp.squashTimer < 0.12) {
            // Momentary squash (scaleX 0.94, scaleY 1.08)
            targetScaleX = 0.94;
            targetScaleY = 1.08;
          } else {
            // Rebound back to 1.0
            targetScaleX = 1.0;
            targetScaleY = 1.0;
          }
        }
      }

      // Smoothly animate scaleX and scaleY towards targets
      const kScale = 450;
      const cScale = 26;
      const aScaleX = -kScale * (sp.scaleX - targetScaleX) - cScale * sp.vScaleX;
      sp.vScaleX += aScaleX * dt;
      sp.scaleX += sp.vScaleX * dt;

      const aScaleY = -kScale * (sp.scaleY - targetScaleY) - cScale * sp.vScaleY;
      sp.vScaleY += aScaleY * dt;
      sp.scaleY += sp.vScaleY * dt;

      // Update element style
      const activeY = tabRects[activeTab]?.y ?? 0;
      const activeH = tabRects[activeTab]?.h ?? 0;

      setLensPos({
        x: sp.x,
        y: activeY,
        w: Math.max(10, sp.w),
        h: activeH,
        scaleX: Math.max(0.7, Math.min(1.35, sp.scaleX)),
        scaleY: Math.max(0.7, Math.min(1.35, sp.scaleY)),
        transformOrigin: sp.transformOrigin,
      });

      // Refraction displacement intensity modulation
      if (lensRef.current) {
        const dynamicRefraction = Math.round(14 + Math.min(12, absVx / 120));
        lensRef.current.style.setProperty('--refraction', `${dynamicRefraction}px`);
      }

      // Check settling condition
      const isSettled =
        Math.abs(sp.x - sp.targetX) < 0.25 &&
        Math.abs(sp.vx) < 1.0 &&
        Math.abs(sp.w - sp.targetW) < 0.25 &&
        Math.abs(sp.vw) < 1.0 &&
        Math.abs(sp.scaleX - 1.0) < 0.01 &&
        Math.abs(sp.scaleY - 1.0) < 0.01 &&
        !dragRef.current.active;

      if (isSettled) {
        sp.x = sp.targetX;
        sp.vx = 0;
        sp.w = sp.targetW;
        sp.vw = 0;
        sp.scaleX = 1;
        sp.vScaleX = 0;
        sp.scaleY = 1;
        sp.vScaleY = 0;
        sp.isSquashing = false;

        setLensPos((prev) => ({
          ...prev,
          x: sp.targetX,
          w: sp.targetW,
          scaleX: 1,
          scaleY: 1,
          transformOrigin: '50% 50%',
        }));

        setIsMoving(false);
        rAFRef.current = null;
      } else {
        rAFRef.current = requestAnimationFrame(loop);
      }
    };

    rAFRef.current = requestAnimationFrame(loop);
  }, [activeTab, tabRects]);

  useEffect(() => {
    return () => {
      if (rAFRef.current) cancelAnimationFrame(rAFRef.current);
    };
  }, []);

  // 5. Pointer Drag Support
  const handlePointerDown = (e: React.PointerEvent) => {
    // Only left click / touch
    if (e.button !== 0) return;
    const lensEl = lensRef.current;
    if (!lensEl) return;

    try {
      lensEl.setPointerCapture(e.pointerId);
    } catch (_) {}

    dragRef.current = {
      active: true,
      startX: e.clientX,
      initialLensX: springRef.current.x,
      lastPointerX: e.clientX,
      lastTime: performance.now(),
      velocityHistory: [],
    };

    setIsDragging(true);
    setIsMoving(true);
    startAnimationLoop();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;

    const now = performance.now();
    const dt = Math.max(1, now - dragRef.current.lastTime) / 1000;
    const deltaX = e.clientX - dragRef.current.startX;
    const instantaneousVx = (e.clientX - dragRef.current.lastPointerX) / dt;

    dragRef.current.velocityHistory.push(instantaneousVx);
    if (dragRef.current.velocityHistory.length > 5) {
      dragRef.current.velocityHistory.shift();
    }

    dragRef.current.lastPointerX = e.clientX;
    dragRef.current.lastTime = now;

    // Constrain lens within track
    const minX = 0;
    const maxX = Math.max(0, trackSize.w - springRef.current.w);
    const newX = Math.max(minX, Math.min(maxX, dragRef.current.initialLensX + deltaX));

    springRef.current.x = newX;
    springRef.current.targetX = newX;
    springRef.current.vx = instantaneousVx * 0.4;

    // Dynamically find closest tab to adjust width while dragging
    const lensCenter = newX + springRef.current.w / 2;
    let closestTab = tabs[0];
    let minDistance = Infinity;

    tabs.forEach((tab) => {
      const r = tabRects[tab.id];
      if (r) {
        const center = r.x + r.w / 2;
        const dist = Math.abs(lensCenter - center);
        if (dist < minDistance) {
          minDistance = dist;
          closestTab = tab;
        }
      }
    });

    const targetRect = tabRects[closestTab.id];
    if (targetRect) {
      springRef.current.targetW = targetRect.w;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);

    try {
      lensRef.current?.releasePointerCapture(e.pointerId);
    } catch (_) {}

    // Compute average release velocity
    const vHistory = dragRef.current.velocityHistory;
    const avgVx = vHistory.length > 0 ? vHistory.reduce((a, b) => a + b, 0) / vHistory.length : 0;
    springRef.current.vx = avgVx * 0.6;

    // Find tab closest to lens center
    const lensCenter = springRef.current.x + springRef.current.w / 2;
    let closestTab = tabs[0];
    let minDistance = Infinity;

    tabs.forEach((tab) => {
      const r = tabRects[tab.id];
      if (r) {
        const center = r.x + r.w / 2;
        const dist = Math.abs(lensCenter - center);
        if (dist < minDistance) {
          minDistance = dist;
          closestTab = tab;
        }
      }
    });

    // Spring to closest tab
    onChange(closestTab.id);
  };

  // 6. Keyboard navigation (ArrowLeft, ArrowRight, Home, End)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const currentIndex = tabs.findIndex((t) => t.id === activeTab);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== currentIndex) {
      const targetId = tabs[nextIndex].id;
      onChange(targetId);
      tabRefs.current[targetId]?.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`liquid-glass-container ${hasSvgSupport ? 'has-svg-lens' : ''} ${className}`}
      style={{
        ...(accent ? ({ '--liquid-accent': accent } as React.CSSProperties) : {}),
        ...style,
      }}
    >
      {/* 1. Global SVG Filter Definition (defined once in DOM for Chromium feDisplacementMap) */}
      <svg
        className="liquid-glass-svg-defs"
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <filter
            id="liquid-glass-filter"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
            colorInterpolationFilters="sRGB"
          >
            {/* Edge turbulence map */}
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.04 0.04"
              numOctaves="2"
              result="noise"
            />
            {/* Refraction displacement */}
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="15"
              xChannelSelector="R"
              yChannelSelector="G"
              result="displaced"
            />
          </filter>
        </defs>
      </svg>

      {/* 2. Track & Tabs */}
      <div
        ref={trackRef}
        className="liquid-glass-track"
        onKeyDown={handleKeyDown}
        role="tablist"
        aria-label={ariaLabel}
      >
        {/* Visible Refraction Background (fine tick marks & micro gradient) */}
        <div className="liquid-glass-refraction-bg" aria-hidden="true" />

        {/* Base Tabs (Uncovered State) */}
        <div className="liquid-glass-tabs-base">
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${uniqueId}-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`tabpanel-${uniqueId}-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onChange(tab.id)}
                className="liquid-glass-tab-btn"
              >
                {Icon && <Icon className="tab-icon" />}
                <span>{tab.label}</span>
                {tab.badge !== undefined && <span className="tab-badge">{tab.badge}</span>}
              </button>
            );
          })}
        </div>

        {/* 3. The Liquid Glass Lens Element */}
        <div
          ref={lensRef}
          className={`liquid-glass-lens ${isMoving ? 'is-moving' : ''} ${
            isDragging ? 'is-dragging' : ''
          }`}
          style={{
            transform: `translate3d(${lensPos.x}px, ${lensPos.y}px, 0) scale(${lensPos.scaleX}, ${lensPos.scaleY})`,
            width: `${lensPos.w}px`,
            height: `${lensPos.h}px`,
            transformOrigin: lensPos.transformOrigin,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Chromatic Dispersion Edges */}
          <div className="lens-chromatic-red" aria-hidden="true" />
          <div className="lens-chromatic-blue" aria-hidden="true" />

          {/* Orbiting Rainbow Glints & Specular Dots */}
          <div className="lens-glints" aria-hidden="true">
            <div className="glint-ring" />
            <div className="specular-dot dot-top" />
            <div className="specular-dot dot-bottom" />
          </div>

          {/* 4. Label Darkening / Pixel-Aligned Counter-Translated Layer */}
          <div
            className="lens-labels-clipper"
            aria-hidden="true"
            style={{
              width: `${lensPos.w}px`,
              height: `${lensPos.h}px`,
            }}
          >
            <div
              className="lens-labels-duplicate"
              style={{
                width: `${trackSize.w}px`,
                height: `${trackSize.h}px`,
                transform: `translate3d(${-lensPos.x}px, ${-lensPos.y}px, 0)`,
              }}
            >
              {tabs.map((tab) => {
                const rect = tabRects[tab.id];
                const Icon = tab.icon;

                return (
                  <div
                    key={`covered-${tab.id}`}
                    style={{
                      position: 'absolute',
                      left: `${rect?.x ?? 0}px`,
                      top: `${rect?.y ?? 0}px`,
                      width: `${rect?.w ?? 0}px`,
                      height: `${rect?.h ?? 0}px`,
                    }}
                    className="lens-covered-tab"
                  >
                    {Icon && <Icon className="tab-icon-covered" />}
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span className="tab-badge-covered">{tab.badge}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
