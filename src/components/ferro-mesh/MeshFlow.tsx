import React, { useEffect, useRef, useMemo } from 'react';
import gsap from 'gsap';
import { MeshFlowConfig } from './config';
import { calculateGaussian, parseCssColor } from './helpers';
import { useMeshFlowAnchor, MeshFlowAnchor } from './MeshFlowContext';

export interface MeshFlowProps {
  spacing?: number;
  sigma?: number;
  strength?: number; // k, max 0.90
  restAlpha?: number;
  activeAlpha?: number;
  dotRadius?: number;
  lineWidth?: number;
  interactive?: boolean;
  anchor?: MeshFlowAnchor | null;
  className?: string;
}

export const MeshFlow: React.FC<MeshFlowProps> = ({
  spacing = MeshFlowConfig.grid.defaultSpacing,
  sigma: propSigma = MeshFlowConfig.gaussian.defaultSigma,
  strength: propK = MeshFlowConfig.gaussian.defaultK,
  restAlpha = MeshFlowConfig.appearance.restAlpha,
  activeAlpha = MeshFlowConfig.appearance.activeAlpha,
  dotRadius = MeshFlowConfig.appearance.restDotRadius,
  lineWidth = MeshFlowConfig.appearance.restLineWidth,
  interactive = true,
  anchor: explicitAnchor = null,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { getAnchor } = useMeshFlowAnchor();

  // Clamped strength factor (rule: k <= 0.90)
  const k = useMemo(() => Math.min(0.9, Math.max(0, propK)), [propK]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Check prefers-reduced-motion
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    // Offscreen canvas for caching rest grid
    const offscreenCanvas = document.createElement('canvas');
    const offCtx = offscreenCanvas.getContext('2d');

    // Dimensions and grid state
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let totalDots = 0;

    // Typed arrays for grid positions
    let restX = new Float32Array(0);
    let restY = new Float32Array(0);
    let currX = new Float32Array(0);
    let currY = new Float32Array(0);
    let pointG = new Float32Array(0);

    // Theming colors (read only on theme change)
    let dotColor = parseCssColor(MeshFlowConfig.theming.dark.dot);
    let lineColor = parseCssColor(MeshFlowConfig.theming.dark.line);
    let accentColor = parseCssColor(MeshFlowConfig.theming.dark.accent);

    const updateThemeColors = () => {
      const computed = getComputedStyle(document.documentElement);
      const d = computed.getPropertyValue('--mesh-dot');
      const l = computed.getPropertyValue('--mesh-line');
      const a = computed.getPropertyValue('--mesh-accent');

      if (d) dotColor = parseCssColor(d);
      if (l) lineColor = parseCssColor(l);
      if (a) accentColor = parseCssColor(a);

      renderRestGridOffscreen();
      isDirty = true;
    };

    const themeObserver = new MutationObserver(() => {
      updateThemeColors();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });

    // Singularity proxy object animated with GSAP
    const singularity = {
      x: -1000,
      y: -1000,
      targetX: -1000,
      targetY: -1000,
      s: 0,         // Current strength [0, 1]
      targetS: 0,   // Target strength
      sigma: propSigma,
    };

    let dwellTimer = 0;
    let isSettled = false;
    let isDirty = true;
    let isVisible = true;
    let prevDirtyRect = { x: 0, y: 0, w: 0, h: 0 };

    // GSAP quickTo setters for low-latency weighted physics lag
    const quickX = gsap.quickTo(singularity, 'x', {
      duration: MeshFlowConfig.motion.lagDamping * 2.5,
      ease: 'power2.out',
    });
    const quickY = gsap.quickTo(singularity, 'y', {
      duration: MeshFlowConfig.motion.lagDamping * 2.5,
      ease: 'power2.out',
    });
    const quickS = gsap.quickTo(singularity, 's', {
      duration: 0.35,
      ease: 'power1.out',
    });

    // Rebuild grid topology on resize
    const buildGrid = (w: number, h: number) => {
      width = w;
      height = h;
      dpr = Math.min(window.devicePixelRatio || 1, MeshFlowConfig.grid.maxDPR);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      offscreenCanvas.width = canvas.width;
      offscreenCanvas.height = canvas.height;

      const margin = MeshFlowConfig.grid.marginCells * spacing;
      cols = Math.ceil((width + margin * 2) / spacing) + 1;
      rows = Math.ceil((height + margin * 2) / spacing) + 1;
      totalDots = cols * rows;

      restX = new Float32Array(totalDots);
      restY = new Float32Array(totalDots);
      currX = new Float32Array(totalDots);
      currY = new Float32Array(totalDots);
      pointG = new Float32Array(totalDots);

      for (let r = 0; r < rows; r++) {
        const y = -margin + r * spacing;
        for (let c = 0; c < cols; c++) {
          const x = -margin + c * spacing;
          const idx = r * cols + c;
          restX[idx] = x;
          restY[idx] = y;
          currX[idx] = x;
          currY[idx] = y;
          pointG[idx] = 0;
        }
      }

      renderRestGridOffscreen();
      isDirty = true;
      isSettled = false;
    };

    // Pre-renders the quiet resting grid into the offscreen buffer
    const renderRestGridOffscreen = () => {
      if (!offCtx || totalDots === 0) return;

      offCtx.save();
      offCtx.scale(dpr, dpr);
      offCtx.clearRect(0, 0, width, height);

      // Lines
      offCtx.beginPath();
      offCtx.strokeStyle = `rgba(${lineColor[0]}, ${lineColor[1]}, ${lineColor[2]}, ${restAlpha})`;
      offCtx.lineWidth = lineWidth;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const x0 = restX[idx];
          const y0 = restY[idx];

          if (c + 1 < cols) {
            const rightIdx = idx + 1;
            offCtx.moveTo(x0, y0);
            offCtx.lineTo(restX[rightIdx], restY[rightIdx]);
          }
          if (r + 1 < rows) {
            const downIdx = idx + cols;
            offCtx.moveTo(x0, y0);
            offCtx.lineTo(restX[downIdx], restY[downIdx]);
          }
        }
      }
      offCtx.stroke();

      // Dots
      offCtx.beginPath();
      offCtx.fillStyle = `rgba(${dotColor[0]}, ${dotColor[1]}, ${dotColor[2]}, ${restAlpha * 1.5})`;
      for (let i = 0; i < totalDots; i++) {
        const x = restX[i];
        const y = restY[i];
        offCtx.moveTo(x + dotRadius, y);
        offCtx.arc(x, y, dotRadius, 0, Math.PI * 2);
      }
      offCtx.fill();

      offCtx.restore();
    };

    // ResizeObserver to track layout changes
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect;
        if (w > 0 && h > 0) {
          buildGrid(w, h);
        }
      }
    });
    resizeObserver.observe(canvas);

    // Initial sizing
    buildGrid(window.innerWidth, window.innerHeight);
    updateThemeColors();

    // Pointer listeners on window (canvas has pointer-events: none)
    const handlePointerMove = (e: PointerEvent | MouseEvent) => {
      const liveAnchor = explicitAnchor || getAnchor();
      if (!interactive || (liveAnchor && liveAnchor.active !== false)) return;
      singularity.targetX = e.clientX;
      singularity.targetY = e.clientY;
      singularity.targetS = 1.0;
      dwellTimer = 0;
      isSettled = false;
      isDirty = true;
    };

    const handlePointerLeave = () => {
      const liveAnchor = explicitAnchor || getAnchor();
      if (liveAnchor && liveAnchor.active !== false) return;
      singularity.targetS = 0.0;
      isDirty = true;
    };

    const handleTouchMove = (e: TouchEvent) => {
      const liveAnchor = explicitAnchor || getAnchor();
      if (!interactive || (liveAnchor && liveAnchor.active !== false) || e.touches.length === 0) return;
      const t = e.touches[0];
      singularity.targetX = t.clientX;
      singularity.targetY = t.clientY;
      singularity.targetS = 1.0;
      dwellTimer = 0;
      isSettled = false;
      isDirty = true;
    };

    const handleTouchEnd = () => {
      const liveAnchor = explicitAnchor || getAnchor();
      if (liveAnchor && liveAnchor.active !== false) return;
      singularity.targetS = 0.0;
      isDirty = true;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Handle visibility changes to freeze render ticker when tab hidden
    const handleVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible) isDirty = true;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // IntersectionObserver to pause when canvas is scrolled out
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting && !document.hidden;
      if (isVisible) isDirty = true;
    });
    intersectionObserver.observe(canvas);

    // Main render loop using gsap.ticker
    const render = (_time: number, deltaTime: number) => {
      if (!isVisible || totalDots === 0) return;

      const dt = Math.min(deltaTime / 1000, 0.1);

      // Handle coupling with Lodestone liveAnchor
      const liveAnchor = explicitAnchor || getAnchor();
      if (liveAnchor && liveAnchor.active !== false) {
        singularity.targetX = liveAnchor.x;
        singularity.targetY = liveAnchor.y;
        singularity.targetS = liveAnchor.strength;
        if (liveAnchor.sigma) singularity.sigma = liveAnchor.sigma;
        isSettled = false;
        isDirty = true;
      } else if (!liveAnchor && singularity.targetS > 0) {
        // Pointer dwell bonus
        dwellTimer += dt;
        if (dwellTimer > MeshFlowConfig.motion.dwellTime) {
          singularity.targetS = Math.min(1.0, 1.0 + MeshFlowConfig.motion.dwellBonus);
        }
      }

      // Smooth lag interpolation
      quickX(singularity.targetX);
      quickY(singularity.targetY);
      quickS(singularity.targetS);

      const ax = singularity.x;
      const ay = singularity.y;
      const s = singularity.s;
      const sigma = singularity.sigma;

      // Check if settled at rest (s near 0 and no motion)
      if (Math.abs(s) < 0.003 && Math.abs(singularity.targetS) < 0.003) {
        if (!isSettled) {
          // Blit clean resting canvas once and stop dirty loop
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(offscreenCanvas, 0, 0);
          isSettled = true;
          isDirty = false;
        }
        return;
      }

      isSettled = false;

      const twoSigmaSq = 2 * sigma * sigma;
      const cutoffRadius = MeshFlowConfig.gaussian.cutoffSigmaMultiplier * sigma;
      const cutoffRadiusSq = cutoffRadius * cutoffRadius;

      // Dirty rectangle bounds
      const minX = Math.max(0, ax - cutoffRadius);
      const minY = Math.max(0, ay - cutoffRadius);
      const maxX = Math.min(width, ax + cutoffRadius);
      const maxY = Math.min(height, ay + cutoffRadius);

      const curDirtyRect = {
        x: Math.floor(minX),
        y: Math.floor(minY),
        w: Math.ceil(maxX - minX),
        h: Math.ceil(maxY - minY),
      };

      // Union with previous dirty rect to prevent trail artifacts
      const unionMinX = Math.min(curDirtyRect.x, prevDirtyRect.x);
      const unionMinY = Math.min(curDirtyRect.y, prevDirtyRect.y);
      const unionMaxX = Math.max(curDirtyRect.x + curDirtyRect.w, prevDirtyRect.x + prevDirtyRect.w);
      const unionMaxY = Math.max(curDirtyRect.y + curDirtyRect.h, prevDirtyRect.y + prevDirtyRect.h);

      const clearX = Math.max(0, unionMinX - 4);
      const clearY = Math.max(0, unionMinY - 4);
      const clearW = Math.min(width - clearX, unionMaxX - unionMinX + 8);
      const clearH = Math.min(height - clearY, unionMaxY - unionMinY + 8);

      prevDirtyRect = curDirtyRect;

      // 1. Calculate displacement only for dots within cutoff radius
      for (let i = 0; i < totalDots; i++) {
        const p0x = restX[i];
        const p0y = restY[i];

        const dx = p0x - ax;
        const dy = p0y - ay;
        const rSq = dx * dx + dy * dy;

        if (rSq > cutoffRadiusSq || prefersReducedMotion) {
          currX[i] = p0x;
          currY[i] = p0y;
          // In reduced motion, slight brightening only
          pointG[i] = prefersReducedMotion && rSq <= cutoffRadiusSq ? Math.exp(-rSq / twoSigmaSq) * 0.15 : 0;
          continue;
        }

        const g = s * Math.exp(-rSq / twoSigmaSq);
        pointG[i] = g;

        // Core displacement formula: p = p0 + (a - p0) * k * g
        // With k <= 0.90, dots are pulled inward but never cross the center
        currX[i] = p0x + (ax - p0x) * k * g;
        currY[i] = p0y + (ay - p0y) * k * g;
      }

      // 2. Prepare canvas rendering with dirty rect clipping
      ctx.save();
      ctx.scale(dpr, dpr);

      // Restore background rest grid inside clear area from offscreen canvas
      ctx.clearRect(clearX, clearY, clearW, clearH);
      ctx.drawImage(
        offscreenCanvas,
        clearX * dpr,
        clearY * dpr,
        clearW * dpr,
        clearH * dpr,
        clearX,
        clearY,
        clearW,
        clearH
      );

      // Set clipping path to the union dirty area to avoid drawing untouched outer regions
      ctx.beginPath();
      ctx.rect(clearX, clearY, clearW, clearH);
      ctx.clip();

      // 3. Batched Line Drawing by Alpha Quantization (~6 bands)
      const numBands = MeshFlowConfig.appearance.alphaBands;
      const linePaths: Path2D[] = Array.from({ length: numBands }, () => new Path2D());
      const subThreshold = MeshFlowConfig.appearance.subdivisionThreshold;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const g0 = pointG[idx];

          // Right neighbor line
          if (c + 1 < cols) {
            const rIdx = idx + 1;
            const g1 = pointG[rIdx];
            const maxG = Math.max(g0, g1);

            if (maxG > 0.002) {
              const bandIdx = Math.min(numBands - 1, Math.floor(maxG * numBands));
              const p = linePaths[bandIdx];

              if (maxG > subThreshold && !prefersReducedMotion) {
                // Curved polyline subdivision (2 intermediate points evaluated along rest segment)
                const p0x = restX[idx];
                const p0y = restY[idx];
                const p1x = restX[rIdx];
                const p1y = restY[rIdx];

                p.moveTo(currX[idx], currY[idx]);

                // Sample t = 0.33
                const m1RestX = p0x + (p1x - p0x) * 0.33;
                const m1RestY = p0y + (p1y - p0y) * 0.33;
                const m1RSq = (m1RestX - ax) ** 2 + (m1RestY - ay) ** 2;
                const m1G = s * Math.exp(-m1RSq / twoSigmaSq);
                const m1X = m1RestX + (ax - m1RestX) * k * m1G;
                const m1Y = m1RestY + (ay - m1RestY) * k * m1G;
                p.lineTo(m1X, m1Y);

                // Sample t = 0.67
                const m2RestX = p0x + (p1x - p0x) * 0.67;
                const m2RestY = p0y + (p1y - p0y) * 0.67;
                const m2RSq = (m2RestX - ax) ** 2 + (m2RestY - ay) ** 2;
                const m2G = s * Math.exp(-m2RSq / twoSigmaSq);
                const m2X = m2RestX + (ax - m2RestX) * k * m2G;
                const m2Y = m2RestY + (ay - m2RestY) * k * m2G;
                p.lineTo(m2X, m2Y);

                p.lineTo(currX[rIdx], currY[rIdx]);
              } else {
                p.moveTo(currX[idx], currY[idx]);
                p.lineTo(currX[rIdx], currY[rIdx]);
              }
            }
          }

          // Down neighbor line
          if (r + 1 < rows) {
            const dIdx = idx + cols;
            const g1 = pointG[dIdx];
            const maxG = Math.max(g0, g1);

            if (maxG > 0.002) {
              const bandIdx = Math.min(numBands - 1, Math.floor(maxG * numBands));
              const p = linePaths[bandIdx];

              if (maxG > subThreshold && !prefersReducedMotion) {
                const p0x = restX[idx];
                const p0y = restY[idx];
                const p1x = restX[dIdx];
                const p1y = restY[dIdx];

                p.moveTo(currX[idx], currY[idx]);

                const m1RestX = p0x + (p1x - p0x) * 0.33;
                const m1RestY = p0y + (p1y - p0y) * 0.33;
                const m1RSq = (m1RestX - ax) ** 2 + (m1RestY - ay) ** 2;
                const m1G = s * Math.exp(-m1RSq / twoSigmaSq);
                const m1X = m1RestX + (ax - m1RestX) * k * m1G;
                const m1Y = m1RestY + (ay - m1RestY) * k * m1G;
                p.lineTo(m1X, m1Y);

                const m2RestX = p0x + (p1x - p0x) * 0.67;
                const m2RestY = p0y + (p1y - p0y) * 0.67;
                const m2RSq = (m2RestX - ax) ** 2 + (m2RestY - ay) ** 2;
                const m2G = s * Math.exp(-m2RSq / twoSigmaSq);
                const m2X = m2RestX + (ax - m2RestX) * k * m2G;
                const m2Y = m2RestY + (ay - m2RestY) * k * m2G;
                p.lineTo(m2X, m2Y);

                p.lineTo(currX[dIdx], currY[dIdx]);
              } else {
                p.moveTo(currX[idx], currY[idx]);
                p.lineTo(currX[dIdx], currY[dIdx]);
              }
            }
          }
        }
      }

      // Stroke each batched line band
      for (let b = 0; b < numBands; b++) {
        const bandAlpha = restAlpha + (activeAlpha - restAlpha) * ((b + 1) / numBands);
        const w = lineWidth + (MeshFlowConfig.appearance.activeLineWidth - lineWidth) * ((b + 1) / numBands);

        // Blend with subtle singularity accent color for higher bands
        const blend = b / (numBands - 1);
        const red = Math.round(lineColor[0] * (1 - blend) + accentColor[0] * blend);
        const green = Math.round(lineColor[1] * (1 - blend) + accentColor[1] * blend);
        const blue = Math.round(lineColor[2] * (1 - blend) + accentColor[2] * blend);

        ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${bandAlpha})`;
        ctx.lineWidth = w;
        ctx.stroke(linePaths[b]);
      }

      // 4. Batched Dot Drawing by Alpha Quantization (~6 bands)
      const dotPaths: Path2D[] = Array.from({ length: numBands }, () => new Path2D());

      for (let i = 0; i < totalDots; i++) {
        const g = pointG[i];
        if (g > 0.002) {
          const bandIdx = Math.min(numBands - 1, Math.floor(g * numBands));
          const r = dotRadius + (MeshFlowConfig.appearance.activeDotRadius - dotRadius) * (g / 1.0);
          const p = dotPaths[bandIdx];
          p.moveTo(currX[i] + r, currY[i]);
          p.arc(currX[i], currY[i], r, 0, Math.PI * 2);
        }
      }

      // Fill each batched dot band
      for (let b = 0; b < numBands; b++) {
        const bandAlpha = (restAlpha * 1.5) + (activeAlpha * 1.2 - restAlpha * 1.5) * ((b + 1) / numBands);
        const blend = b / (numBands - 1);
        const red = Math.round(dotColor[0] * (1 - blend) + accentColor[0] * blend);
        const green = Math.round(dotColor[1] * (1 - blend) + accentColor[1] * blend);
        const blue = Math.round(dotColor[2] * (1 - blend) + accentColor[2] * blend);

        ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${Math.min(1.0, bandAlpha)})`;
        ctx.fill(dotPaths[b]);
      }

      ctx.restore();
    };

    gsap.ticker.add(render);

    return () => {
      gsap.ticker.remove(render);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('visibilitychange', handleVisibility);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [spacing, propSigma, k, restAlpha, activeAlpha, dotRadius, lineWidth, interactive, explicitAnchor, getAnchor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`mesh-flow-canvas ${className}`}
    />
  );
};
