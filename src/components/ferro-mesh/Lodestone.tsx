import React, { useRef, useState, useEffect, useCallback, useId } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { CustomEase } from 'gsap/CustomEase';
import { useGSAP } from '@gsap/react';
import { LodestoneConfig, MeshFlowConfig } from './config';
import { generateRosensweigSpikesPath, generateFloodSpikePath } from './helpers';
import { useMeshFlowAnchor } from './MeshFlowContext';

// Register public GSAP plugins
if (typeof window !== 'undefined') {
  gsap.registerPlugin(Draggable, CustomEase);
  try {
    CustomEase.create('fluidViscous', 'M0,0 C0.12,0.6 0.28,1 1,1');
    CustomEase.create('fluidSnap', 'M0,0 C0.25,1.2 0.45,0.95 1,1');
    CustomEase.create('fluidDrain', 'M0,0 C0.4,0 0.2,1 1,1');
  } catch {
    // CustomEase registered
  }
}

export interface LodestoneProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  orientation?: 'vertical' | 'horizontal';
  size?: 'sm' | 'md' | 'lg' | number;
  floodTarget?: React.RefObject<HTMLElement | null> | null;
  colors?: {
    drop?: string;
    blacklight?: string;
    magnet?: {
      north?: string;
      south?: string;
      body?: string;
    };
  };
  onThemeSwap?: (theme: 'dark' | 'light') => void;
  className?: string;
}

export const Lodestone: React.FC<LodestoneProps> = ({
  checked: controlledChecked,
  defaultChecked,
  onCheckedChange,
  orientation = 'vertical',
  size = 'md',
  floodTarget = null,
  colors,
  onThemeSwap,
  className = '',
}) => {
  const isControlled = controlledChecked !== undefined;
  const uniqueId = useId().replace(/:/g, '');

  // Persistent theme determination
  const [isChecked, setIsChecked] = useState<boolean>(() => {
    if (controlledChecked !== undefined) return controlledChecked;
    if (defaultChecked !== undefined) return defaultChecked;
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved) return saved === 'dark';
      const rootTheme = document.documentElement.getAttribute('data-theme');
      if (rootTheme) return rootTheme === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const [isDragging, setIsDragging] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // MeshFlow anchor integration
  const { setAnchor, clearAnchor } = useMeshFlowAnchor();

  // Component DOM refs
  const rootRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<HTMLDivElement | null>(null);
  const magnetRef = useRef<HTMLDivElement | null>(null);
  const dropSvgRef = useRef<SVGSVGElement | null>(null);
  const dropPathRef = useRef<SVGPathElement | null>(null);
  const specularPathRef = useRef<SVGPathElement | null>(null);
  const sat1Ref = useRef<SVGCircleElement | null>(null);
  const sat2Ref = useRef<SVGCircleElement | null>(null);
  const blacklightGlowRef = useRef<HTMLDivElement | null>(null);
  const floodSvgRef = useRef<SVGSVGElement | null>(null);
  const floodPathRef = useRef<SVGPathElement | null>(null);
  const fieldLinesRef = useRef<SVGSVGElement | null>(null);

  // Animation state tracking (stored in ref for smooth 60fps ticker loops)
  const animState = useRef({
    progress: isChecked ? 1.0 : 0.0,
    dropPos: isChecked ? 1.0 : 0.0,
    dropVelocity: 0,
    spikeHeight: isChecked ? LodestoneConfig.spikes.settledHeight : 0,
    blacklightIntensity: isChecked ? 0.65 : 0.0,
    floodRadius: 0,
    floodOpacity: 0,
    time: 0,
    isAnimating: false,
    prefersReducedMotion: false,
  });

  // Size calculations
  const dims = typeof size === 'number'
    ? {
        width: size,
        length: size * 2.7,
        dropRadius: size * 0.28,
        magnetWidth: size * 0.58,
        magnetLength: size * 0.95,
      }
    : LodestoneConfig.sizes[size] || LodestoneConfig.sizes.md;

  const isVert = orientation === 'vertical';
  const channelW = isVert ? dims.width : dims.length;
  const channelH = isVert ? dims.length : dims.width;
  const travelDist = (isVert ? channelH : channelW) - dims.dropRadius * 2 - 16;

  // Reduced motion detection
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    animState.current.prefersReducedMotion = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      animState.current.prefersReducedMotion = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Update drop graphics, blacklight, and MeshFlow anchor
  const updateVisuals = useCallback(() => {
    const state = animState.current;
    state.time += 0.016;

    const baseRadius = dims.dropRadius;
    const currentPx = state.dropPos * travelDist;

    // Center coordinates inside SVG
    const cx = isVert ? dims.width / 2 : dims.dropRadius + 8 + currentPx;
    const cy = isVert ? dims.dropRadius + 8 + currentPx : dims.width / 2;

    // Dynamic volume-preserving squash and stretch based on velocity
    const velocityScale = Math.min(LodestoneConfig.fluid.maxStretch, Math.abs(state.dropVelocity) * 2.8);
    const stretchFactor = 1 + velocityScale;
    const squishFactor = 1 / Math.sqrt(stretchFactor);
    const scaleX = isVert ? squishFactor : stretchFactor;
    const scaleY = isVert ? stretchFactor : squishFactor;

    // 1. Procedural Rosensweig Spikes Path with volume-preserving stretch
    if (dropPathRef.current) {
      const biasAngle = isVert ? 0 : Math.PI * 0.5; // Bias toward magnet
      const biasStrength = isDragging ? 0.45 : 0.15;
      const pathData = generateRosensweigSpikesPath(
        cx,
        cy,
        baseRadius,
        state.spikeHeight,
        LodestoneConfig.spikes.count,
        state.time * LodestoneConfig.spikes.breatheSpeed,
        biasAngle,
        biasStrength
      );
      dropPathRef.current.setAttribute('d', pathData);
      dropPathRef.current.setAttribute(
        'transform',
        `matrix(${scaleX} 0 0 ${scaleY} ${cx * (1 - scaleX)} ${cy * (1 - scaleY)})`
      );
    }

    // 2. Specular highlight positioning
    if (specularPathRef.current) {
      const specX = cx - baseRadius * 0.35;
      const specY = cy - baseRadius * 0.45;
      const specR = baseRadius * 0.55;
      specularPathRef.current.setAttribute(
        'd',
        `M ${specX} ${specY} A ${specR} ${specR * 0.6} 0 0 1 ${specX + specR * 1.1} ${specY + specR * 0.4}`
      );
      specularPathRef.current.setAttribute(
        'transform',
        `matrix(${scaleX} 0 0 ${scaleY} ${cx * (1 - scaleX)} ${cy * (1 - scaleY)})`
      );
    }

    // 3. Satellite droplets trailing behind the main drop
    if (sat1Ref.current && sat2Ref.current) {
      const lag1 = LodestoneConfig.fluid.satelliteLags[0] * travelDist;
      const lag2 = LodestoneConfig.fluid.satelliteLags[1] * travelDist;

      const sat1Pos = Math.max(0, currentPx - lag1 * (state.dropVelocity >= 0 ? 1 : -1));
      const sat2Pos = Math.max(0, currentPx - lag2 * (state.dropVelocity >= 0 ? 1 : -1));

      if (isVert) {
        sat1Ref.current.setAttribute('cx', String(cx));
        sat1Ref.current.setAttribute('cy', String(dims.dropRadius + 8 + sat1Pos));
        sat2Ref.current.setAttribute('cx', String(cx));
        sat2Ref.current.setAttribute('cy', String(dims.dropRadius + 8 + sat2Pos));
      } else {
        sat1Ref.current.setAttribute('cx', String(dims.dropRadius + 8 + sat1Pos));
        sat1Ref.current.setAttribute('cy', String(cy));
        sat2Ref.current.setAttribute('cx', String(dims.dropRadius + 8 + sat2Pos));
        sat2Ref.current.setAttribute('cy', String(cy));
      }

      const satOpacity = Math.min(1, Math.abs(state.dropVelocity) * 3 + (isDragging ? 0.4 : 0));
      sat1Ref.current.style.opacity = String(satOpacity);
      sat2Ref.current.style.opacity = String(satOpacity * 0.7);
    }

    // 4. Blacklight UV Glow Layer
    if (blacklightGlowRef.current) {
      blacklightGlowRef.current.style.opacity = String(state.blacklightIntensity);
      if (isVert) {
        blacklightGlowRef.current.style.top = `${cy}px`;
        blacklightGlowRef.current.style.left = `${cx}px`;
        blacklightGlowRef.current.style.height = `${Math.max(40, currentPx * 1.2)}px`;
        blacklightGlowRef.current.style.width = `${dims.width * 1.6}px`;
      } else {
        blacklightGlowRef.current.style.left = `${cx}px`;
        blacklightGlowRef.current.style.top = `${cy}px`;
        blacklightGlowRef.current.style.width = `${Math.max(40, currentPx * 1.2)}px`;
        blacklightGlowRef.current.style.height = `${dims.width * 1.6}px`;
      }
    }

    // 5. Fullscreen Flood Spiked Overlay
    if (floodPathRef.current && state.floodRadius > 0) {
      if (channelRef.current) {
        const rect = channelRef.current.getBoundingClientRect();
        const dropScreenX = rect.left + cx;
        const dropScreenY = rect.top + cy;
        const floodPath = generateFloodSpikePath(
          dropScreenX,
          dropScreenY,
          state.floodRadius,
          state.time
        );
        floodPathRef.current.setAttribute('d', floodPath);
      }
    }

    if (floodSvgRef.current) {
      floodSvgRef.current.style.opacity = String(state.floodOpacity);
    }

    // 6. MeshFlow Singularity Coupling
    if (channelRef.current && (isDragging || state.isAnimating)) {
      const rect = channelRef.current.getBoundingClientRect();
      const dropScreenX = rect.left + cx;
      const dropScreenY = rect.top + cy;

      const anchorStrength = 0.35 + state.progress * 0.65;
      const anchorSigma = MeshFlowConfig.gaussian.defaultSigma * (1 + state.progress * 0.28);

      setAnchor({
        x: dropScreenX,
        y: dropScreenY,
        strength: anchorStrength,
        sigma: anchorSigma,
        active: true,
      });
    }
  }, [travelDist, dims, isVert, isDragging, setAnchor]);

  // Keep latest callbacks in ref to avoid rebuilding GSAP timelines
  const callbacksRef = useRef({ onCheckedChange, onThemeSwap, updateVisuals });
  callbacksRef.current = { onCheckedChange, onThemeSwap, updateVisuals };

  // Update theme tokens and announce
  const applyTheme = useCallback((theme: 'dark' | 'light') => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    const newChecked = theme === 'dark';
    setIsChecked((prev) => (prev !== newChecked ? newChecked : prev));
    callbacksRef.current.onCheckedChange?.(newChecked);
    callbacksRef.current.onThemeSwap?.(theme);
    setAnnouncement(theme === 'dark' ? 'Dark mode enabled' : 'Light mode enabled');
  }, []);

  // Execute forward commit animation
  const playCommitAnimation = useCallback(() => {
    const state = animState.current;
    state.isAnimating = true;

    if (state.prefersReducedMotion) {
      gsap.to(state, {
        progress: 1.0,
        dropPos: 1.0,
        spikeHeight: LodestoneConfig.spikes.settledHeight,
        blacklightIntensity: 0.65,
        duration: LodestoneConfig.timing.reducedMotionDuration,
        ease: 'power2.out',
        onUpdate: () => callbacksRef.current.updateVisuals(),
        onComplete: () => {
          applyTheme('dark');
          state.isAnimating = false;
          clearAnchor();
        },
      });
      return;
    }

    const targetEl = floodTarget?.current;
    const maxViewportDist = targetEl
      ? Math.hypot(targetEl.clientWidth, targetEl.clientHeight) + 120
      : Math.hypot(window.innerWidth, window.innerHeight) + 120;

    const tl = gsap.timeline({
      onUpdate: () => callbacksRef.current.updateVisuals(),
      onComplete: () => {
        state.isAnimating = false;
        gsap.to(state, {
          duration: MeshFlowConfig.motion.anchorHandoverDuration,
          onComplete: () => clearAnchor(),
        });
      },
    });

    tl.to(state, {
      spikeHeight: 0,
      blacklightIntensity: 0.2,
      duration: LodestoneConfig.timing.anticipationDuration,
      ease: LodestoneConfig.eases.anticipation,
    });

    tl.to(state, {
      progress: 1.0,
      dropPos: 1.0,
      spikeHeight: LodestoneConfig.spikes.eruptHeight,
      blacklightIntensity: 1.0,
      duration: LodestoneConfig.timing.eruptionDuration,
      ease: LodestoneConfig.eases.eruption,
      onStart: () => {
        if (magnetRef.current) {
          gsap.to(magnetRef.current, {
            [isVert ? 'y' : 'x']: travelDist,
            duration: 0.35,
            ease: 'back.out(1.5)',
          });
        }
      },
    });

    tl.to(state, {
      floodRadius: maxViewportDist,
      floodOpacity: 1.0,
      duration: LodestoneConfig.timing.floodDuration,
      ease: LodestoneConfig.eases.flood,
    });

    tl.add(() => {
      applyTheme('dark');
    });

    tl.to(state, {
      floodOpacity: 0.0,
      spikeHeight: LodestoneConfig.spikes.settledHeight,
      blacklightIntensity: 0.65,
      duration: LodestoneConfig.timing.floodFadeDuration,
      ease: 'power2.out',
      onComplete: () => {
        state.floodRadius = 0;
      },
    });
  }, [applyTheme, clearAnchor, isVert, travelDist]);

  // Execute reverse animation
  const playReverseAnimation = useCallback(() => {
    const state = animState.current;
    state.isAnimating = true;

    if (state.prefersReducedMotion) {
      gsap.to(state, {
        progress: 0.0,
        dropPos: 0.0,
        spikeHeight: 0,
        blacklightIntensity: 0.0,
        duration: LodestoneConfig.timing.reducedMotionDuration,
        ease: 'power2.out',
        onUpdate: () => callbacksRef.current.updateVisuals(),
        onComplete: () => {
          applyTheme('light');
          state.isAnimating = false;
          clearAnchor();
        },
      });
      return;
    }

    const targetEl = floodTarget?.current;
    const maxViewportDist = targetEl
      ? Math.hypot(targetEl.clientWidth, targetEl.clientHeight) + 120
      : Math.hypot(window.innerWidth, window.innerHeight) + 120;

    // Fluid drain: cover viewport momentarily with dark overlay while swapping theme to light,
    // then recede flood boundary toward the channel to reveal light background underneath
    state.floodRadius = maxViewportDist;
    state.floodOpacity = 1.0;
    applyTheme('light');

    const tl = gsap.timeline({
      onUpdate: () => callbacksRef.current.updateVisuals(),
      onComplete: () => {
        state.isAnimating = false;
        state.floodRadius = 0;
        state.floodOpacity = 0;
        clearAnchor();
      },
    });

    // 1. Spikes collapse and flood recedes inward with fluidDrain ease
    tl.to(state, {
      floodRadius: 0,
      spikeHeight: 0,
      blacklightIntensity: 0.15,
      duration: LodestoneConfig.timing.reverseDuration,
      ease: 'fluidDrain',
      onStart: () => {
        if (magnetRef.current) {
          gsap.to(magnetRef.current, {
            [isVert ? 'y' : 'x']: 0,
            duration: LodestoneConfig.timing.reverseDuration,
            ease: 'power3.inOut',
          });
        }
      },
    });

    // 2. Drop returns to rest well
    tl.to(
      state,
      {
        progress: 0.0,
        dropPos: 0.0,
        blacklightIntensity: 0.0,
        duration: LodestoneConfig.timing.reverseDuration * 0.9,
        ease: LodestoneConfig.eases.reverse,
      },
      '<0.08'
    );
  }, [applyTheme, clearAnchor, isVert]);

  // Toggle dispatcher
  const triggerToggle = useCallback((targetChecked?: boolean) => {
    const next = targetChecked !== undefined ? targetChecked : !isChecked;
    if (next) {
      playCommitAnimation();
    } else {
      playReverseAnimation();
    }
  }, [isChecked, playCommitAnimation, playReverseAnimation]);

  // Controlled sync
  useEffect(() => {
    if (isControlled && controlledChecked !== isChecked) {
      triggerToggle(controlledChecked);
    }
  }, [controlledChecked, isControlled]);

  // Setup GSAP Draggable and Ticker
  useGSAP(() => {
    const magnet = magnetRef.current;
    if (!magnet) return;

    const initialPos = isChecked ? travelDist : 0;
    gsap.set(magnet, { [isVert ? 'y' : 'x']: initialPos });
    animState.current.dropPos = isChecked ? 1.0 : 0.0;
    animState.current.progress = isChecked ? 1.0 : 0.0;
    animState.current.spikeHeight = isChecked ? LodestoneConfig.spikes.settledHeight : 0;
    animState.current.blacklightIntensity = isChecked ? 0.65 : 0;
    updateVisuals();

    const [dragInstance] = Draggable.create(magnet, {
      type: isVert ? 'y' : 'x',
      bounds: {
        [isVert ? 'minY' : 'minX']: 0,
        [isVert ? 'maxY' : 'maxX']: travelDist,
      },
      inertia: false,
      onPress() {
        gsap.killTweensOf(animState.current);
        animState.current.isAnimating = false;
        setIsDragging(true);
      },
      onDrag() {
        const currentCoord = isVert ? this.y : this.x;
        const normProgress = Math.max(0, Math.min(1, currentCoord / travelDist));
        const prevPos = animState.current.dropPos;

        animState.current.progress = normProgress;
        animState.current.dropPos += (normProgress - animState.current.dropPos) * LodestoneConfig.fluid.springDamping;
        animState.current.dropVelocity = animState.current.dropPos - prevPos;

        animState.current.spikeHeight = LodestoneConfig.spikes.protoHeight * Math.min(1, normProgress * 1.5);
        animState.current.blacklightIntensity = normProgress * 0.75;

        callbacksRef.current.updateVisuals();
      },
      onDragEnd() {
        setIsDragging(false);
        const currentCoord = isVert ? this.y : this.x;
        const normProgress = currentCoord / travelDist;

        if (normProgress >= LodestoneConfig.timing.commitThreshold) {
          playCommitAnimation();
        } else {
          playReverseAnimation();
        }
      },
    });

    const resizeObserver = new ResizeObserver(() => {
      dragInstance.applyBounds({
        [isVert ? 'minY' : 'minX']: 0,
        [isVert ? 'maxY' : 'maxX']: travelDist,
      });
      callbacksRef.current.updateVisuals();
    });
    if (channelRef.current) {
      resizeObserver.observe(channelRef.current);
    }

    const tickerCallback = () => {
      if (!animState.current.isAnimating && !isDragging) {
        callbacksRef.current.updateVisuals();
      }
    };
    gsap.ticker.add(tickerCallback);

    return () => {
      resizeObserver.disconnect();
      dragInstance.kill();
      gsap.ticker.remove(tickerCallback);
    };
  }, [travelDist, isVert]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      triggerToggle();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!isChecked) triggerToggle(true);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (isChecked) triggerToggle(false);
    }
  };

  const handleChannelClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.lodestone-magnet')) return;
    triggerToggle();
  };

  return (
    <>
      <div
        ref={rootRef}
        role="switch"
        aria-checked={isChecked}
        aria-label="Dark mode switch (Lodestone ferrofluid)"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className={`lodestone-root ${className}`}
        style={{
          width: isVert ? dims.width + dims.magnetWidth + 14 : dims.length,
          height: isVert ? dims.length : dims.width + dims.magnetLength + 14,
        }}
      >
        <div
          ref={channelRef}
          onClick={handleChannelClick}
          className="lodestone-channel"
          style={{
            width: channelW,
            height: channelH,
            position: 'relative',
          }}
        >
          {/* Subtle graduation ticks */}
          <svg className="lodestone-ticks" width="100%" height="100%">
            {Array.from({ length: 9 }).map((_, i) => {
              const frac = (i + 1) / 10;
              return isVert ? (
                <line
                  key={i}
                  x1={dims.width * 0.15}
                  y1={channelH * frac}
                  x2={dims.width * 0.35}
                  y2={channelH * frac}
                  stroke="currentColor"
                  strokeWidth="1"
                />
              ) : (
                <line
                  key={i}
                  x1={channelW * frac}
                  y1={dims.width * 0.15}
                  x2={channelW * frac}
                  y2={dims.width * 0.35}
                  stroke="currentColor"
                  strokeWidth="1"
                />
              );
            })}
          </svg>

          {/* Blacklight UV Light Layer */}
          <div className="lodestone-blacklight">
            <div
              ref={blacklightGlowRef}
              className="lodestone-blacklight-glow"
            />
          </div>

          {/* Ferrofluid SVG Layer with Goo Filter */}
          <svg
            ref={dropSvgRef}
            className="w-full h-full absolute inset-0 overflow-visible pointer-events-none"
            style={{ filter: `url(#lodestone-goo-${uniqueId})` }}
          >
            <defs>
              <filter id={`lodestone-goo-${uniqueId}`}>
                <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
                <feColorMatrix
                  in="blur"
                  mode="matrix"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
                  result="goo"
                />
                <feComposite in="SourceGraphic" in2="goo" operator="atop" />
              </filter>
            </defs>

            {/* Trailing satellite droplets */}
            <circle
              ref={sat1Ref}
              r={LodestoneConfig.fluid.satelliteRadii[0]}
              fill={colors?.drop || LodestoneConfig.colors.dropBase}
              style={{ transition: 'opacity 0.1s' }}
            />
            <circle
              ref={sat2Ref}
              r={LodestoneConfig.fluid.satelliteRadii[1]}
              fill={colors?.drop || LodestoneConfig.colors.dropBase}
              style={{ transition: 'opacity 0.1s' }}
            />

            {/* Main Ferrofluid Drop with Procedural Rosensweig Spikes */}
            <path
              ref={dropPathRef}
              fill={colors?.drop || LodestoneConfig.colors.dropBase}
              stroke="var(--lodestone-drop-rim)"
              strokeWidth="0.75"
            />

            {/* Glossy curved specular highlight arc */}
            <path
              ref={specularPathRef}
              fill="none"
              stroke={LodestoneConfig.colors.dropSpecular}
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.8"
            />
          </svg>
        </div>

        {/* Draggable Horseshoe/Bar Magnet beside Channel */}
        <div
          ref={magnetRef}
          className={`lodestone-magnet ${isDragging ? 'is-dragging' : ''}`}
          style={{
            width: dims.magnetWidth,
            height: isVert ? dims.magnetLength : dims.magnetWidth,
            [isVert ? 'left' : 'top']: isVert ? channelW + 8 : channelH + 8,
            [isVert ? 'top' : 'left']: 0,
          }}
        >
          <div
            className="lodestone-magnet-body"
            style={{
              flexDirection: isVert ? 'column' : 'row',
            }}
          >
            {/* North Pole (Red) */}
            <div
              className="lodestone-pole-n"
              style={{
                width: isVert ? '100%' : '35%',
                height: isVert ? '35%' : '100%',
                background: colors?.magnet?.north,
              }}
            >
              N
            </div>
            {/* Brushed Steel Magnet Core */}
            <div
              style={{
                flex: 1,
                background: colors?.magnet?.body,
              }}
            />
            {/* South Pole (Blue) */}
            <div
              className="lodestone-pole-s"
              style={{
                width: isVert ? '100%' : '35%',
                height: isVert ? '35%' : '100%',
                background: colors?.magnet?.south,
              }}
            >
              S
            </div>
          </div>
        </div>

        {/* Magnetic Flux Field Lines */}
        <svg
          ref={fieldLinesRef}
          className="lodestone-field-lines"
          style={{
            width: isVert ? dims.magnetWidth + 24 : dims.magnetLength + 24,
            height: isVert ? dims.magnetLength + 24 : dims.magnetWidth + 24,
            [isVert ? 'left' : 'top']: isVert ? channelW - 4 : channelH - 4,
            [isVert ? 'top' : 'left']: -12,
          }}
        >
          <path
            d={
              isVert
                ? `M ${dims.magnetWidth + 4} 12 C 0 12, 0 ${dims.magnetLength + 12}, ${dims.magnetWidth + 4} ${dims.magnetLength + 12}`
                : `M 12 ${dims.magnetWidth + 4} C 12 0, ${dims.magnetLength + 12} 0, ${dims.magnetLength + 12} ${dims.magnetWidth + 4}`
            }
            fill="none"
            stroke="var(--lodestone-blacklight-cyan)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        </svg>

        {/* Screen Reader Announcement */}
        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>
      </div>

      {/* Fullscreen Spiked Flood Overlay */}
      <svg
        ref={floodSvgRef}
        className="lodestone-flood-overlay"
        aria-hidden="true"
        style={{ opacity: 0 }}
      >
        <path
          ref={floodPathRef}
          fill="var(--lodestone-flood-bg)"
        />
      </svg>
    </>
  );
};
