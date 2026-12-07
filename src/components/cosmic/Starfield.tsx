import React, { useEffect, useRef } from 'react';

/**
 * ============================================================
 * STARFIELD TWEAKABLE CONFIGURATION
 * Edit these values to adjust star counts, drift speed, and timings
 * ============================================================
 */
export const STARFIELD_CONFIG = {
  // Star count caps (capped for optimal 60fps & battery performance)
  DESKTOP_STAR_COUNT: 160,
  MOBILE_STAR_COUNT: 70,

  // Drift speed multiplier (lower = calmer, higher = faster drift)
  BASE_DRIFT_SPEED: 0.18,

  // Shooting star interval in milliseconds (6 to 10 seconds)
  SHOOTING_STAR_MIN_DELAY_MS: 6000,
  SHOOTING_STAR_MAX_DELAY_MS: 10000,

  // Star colors (pure starlight, slight blue starlight, gold tint)
  STAR_COLORS: ['#ffffff', '#e2e8ff', '#99b6ff', '#ffe8b3'],

  // Shooting star colors
  SHOOTING_STAR_COLOR: '#e0f2fe',
  SHOOTING_STAR_TAIL: '#818cf8',
};

interface Star {
  x: number;
  y: number;
  size: number;
  layer: number; // 0 = far, 1 = mid, 2 = near
  color: string;
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  twinkleDepth: number;
  vx: number;
  vy: number;
}

interface ShootingStar {
  x: number;
  y: number;
  dx: number;
  dy: number;
  length: number;
  opacity: number;
  maxLife: number;
  life: number;
  speed: number;
}

interface StarfieldProps {
  enabled?: boolean;
}

export const Starfield: React.FC<StarfieldProps> = ({ enabled = true }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Check for user accessibility preferences
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Parallax mouse offsets
    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;

    const isMobile = window.innerWidth < 768;
    const starCount = isMobile
      ? STARFIELD_CONFIG.MOBILE_STAR_COUNT
      : STARFIELD_CONFIG.DESKTOP_STAR_COUNT;

    // Initialize stars across 3 parallax layers (far, mid, near)
    const stars: Star[] = [];
    for (let i = 0; i < starCount; i++) {
      // Layer distribution: 55% far, 30% mid, 15% near
      const rand = Math.random();
      const layer = rand < 0.55 ? 0 : rand < 0.85 ? 1 : 2;

      let size = 0.8;
      let baseAlpha = 0.4;
      let speedMult = 0.5;

      if (layer === 0) {
        // Far stars: small, dim, slow
        size = 0.7 + Math.random() * 0.7;
        baseAlpha = 0.25 + Math.random() * 0.35;
        speedMult = 0.35;
      } else if (layer === 1) {
        // Mid stars: medium size and drift
        size = 1.3 + Math.random() * 0.8;
        baseAlpha = 0.45 + Math.random() * 0.4;
        speedMult = 0.7;
      } else {
        // Near stars: larger, brighter, noticeable parallax
        size = 2.0 + Math.random() * 1.2;
        baseAlpha = 0.75 + Math.random() * 0.25;
        speedMult = 1.1;
      }

      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size,
        layer,
        color:
          STARFIELD_CONFIG.STAR_COLORS[
            Math.floor(Math.random() * STARFIELD_CONFIG.STAR_COLORS.length)
          ],
        baseAlpha,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.02 + Math.random() * 0.035,
        twinkleDepth: 0.2 + Math.random() * 0.4,
        vx: (Math.random() - 0.5) * 0.1 * speedMult * STARFIELD_CONFIG.BASE_DRIFT_SPEED,
        vy: (0.1 + Math.random() * 0.2) * speedMult * STARFIELD_CONFIG.BASE_DRIFT_SPEED,
      });
    }

    // Shooting star state
    let activeShootingStar: ShootingStar | null = null;
    let nextShootingStarTime =
      Date.now() +
      STARFIELD_CONFIG.SHOOTING_STAR_MIN_DELAY_MS +
      Math.random() *
        (STARFIELD_CONFIG.SHOOTING_STAR_MAX_DELAY_MS -
          STARFIELD_CONFIG.SHOOTING_STAR_MIN_DELAY_MS);

    const spawnShootingStar = () => {
      // Pick starting point near top or top-right
      const startX = Math.random() * (width * 0.8);
      const startY = Math.random() * (height * 0.4);
      // Angle: 25 to 55 degrees downward right
      const angle = (Math.PI / 180) * (30 + Math.random() * 25);
      const speed = 12 + Math.random() * 8;

      activeShootingStar = {
        x: startX,
        y: startY,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        length: 120 + Math.random() * 80,
        opacity: 0.9,
        life: 0,
        maxLife: 35 + Math.random() * 20,
        speed,
      };

      nextShootingStarTime =
        Date.now() +
        STARFIELD_CONFIG.SHOOTING_STAR_MIN_DELAY_MS +
        Math.random() *
          (STARFIELD_CONFIG.SHOOTING_STAR_MAX_DELAY_MS -
            STARFIELD_CONFIG.SHOOTING_STAR_MIN_DELAY_MS);
    };

    // Parallax mouse listeners (desktop)
    const handleMouseMove = (e: MouseEvent) => {
      targetMouseX = (e.clientX / width - 0.5) * 40; // max 40px shift
      targetMouseY = (e.clientY / height - 0.5) * 40;
    };

    // Device orientation / scroll shift for mobile
    const handleScroll = () => {
      const scrollFraction = window.scrollY / (document.body.scrollHeight || 1);
      targetMouseY = (scrollFraction - 0.5) * 50;
    };

    // Handle viewport resize with proper devicePixelRatio
    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); // Cap at 2 to conserve GPU
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.scale(dpr, dpr);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    if (!prefersReducedMotion) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('scroll', handleScroll, { passive: true });
    }

    // Tab visibility handling: pause requestAnimationFrame when user switches tabs
    let isTabVisible = !document.hidden;
    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && !prefersReducedMotion) {
        lastFrameTime = performance.now();
        render();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Floating Nebula Blobs (rendered as soft blurred gradients)
    let nebulaAngle = 0;

    let lastFrameTime = performance.now();

    const render = () => {
      if (!isTabVisible) return;

      const now = performance.now();
      lastFrameTime = now;

      // Smooth ease for parallax
      currentMouseX += (targetMouseX - currentMouseX) * 0.05;
      currentMouseY += (targetMouseY - currentMouseY) * 0.05;

      ctx.clearRect(0, 0, width, height);

      // 1. Draw Subtle Floating Nebula Glow Blobs
      nebulaAngle += 0.003;
      const nebula1X = width * 0.3 + Math.sin(nebulaAngle) * 50;
      const nebula1Y = height * 0.25 + Math.cos(nebulaAngle) * 35;
      const grad1 = ctx.createRadialGradient(
        nebula1X,
        nebula1Y,
        10,
        nebula1X,
        nebula1Y,
        Math.min(width, height) * 0.55
      );
      grad1.addColorStop(0, 'rgba(139, 92, 246, 0.07)'); // Violet glow
      grad1.addColorStop(0.6, 'rgba(34, 211, 238, 0.03)'); // Cyan glow
      grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, width, height);

      const nebula2X = width * 0.75 + Math.cos(nebulaAngle * 0.8) * 60;
      const nebula2Y = height * 0.65 + Math.sin(nebulaAngle * 0.8) * 45;
      const grad2 = ctx.createRadialGradient(
        nebula2X,
        nebula2Y,
        10,
        nebula2X,
        nebula2Y,
        Math.min(width, height) * 0.5
      );
      grad2.addColorStop(0, 'rgba(217, 70, 239, 0.05)'); // Magenta glow
      grad2.addColorStop(0.6, 'rgba(59, 130, 246, 0.025)');
      grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);

      // 2. Draw Stars across 3 Parallax Layers
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];

        if (!prefersReducedMotion) {
          // Drift motion
          star.x += star.vx;
          star.y += star.vy;

          // Wrap around edges
          if (star.x < 0) star.x = width;
          if (star.x > width) star.x = 0;
          if (star.y < 0) star.y = height;
          if (star.y > height) star.y = 0;

          // Twinkle effect
          star.twinklePhase += star.twinkleSpeed;
        }

        const twinkleFactor = Math.sin(star.twinklePhase) * star.twinkleDepth;
        const currentAlpha = Math.max(0.08, Math.min(1, star.baseAlpha + twinkleFactor));

        // Parallax multiplier based on layer: far = 0.2, mid = 0.5, near = 1.0
        const layerShift = star.layer === 0 ? 0.2 : star.layer === 1 ? 0.5 : 1.0;
        const drawX = star.x + currentMouseX * layerShift;
        const drawY = star.y + currentMouseY * layerShift;

        // Draw star dot
        ctx.fillStyle = star.color;
        ctx.globalAlpha = currentAlpha;
        ctx.beginPath();
        ctx.arc(drawX, drawY, star.size, 0, Math.PI * 2);
        ctx.fill();

        // Near stars get faint star glow corona
        if (star.layer === 2) {
          ctx.globalAlpha = currentAlpha * 0.35;
          ctx.beginPath();
          ctx.arc(drawX, drawY, star.size * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Shooting Star Animation (every 6-10 seconds)
      if (!prefersReducedMotion) {
        if (!activeShootingStar && Date.now() > nextShootingStarTime) {
          spawnShootingStar();
        }

        if (activeShootingStar) {
          activeShootingStar.x += activeShootingStar.dx;
          activeShootingStar.y += activeShootingStar.dy;
          activeShootingStar.life++;

          // Fade out towards end of life
          const lifeProgress = activeShootingStar.life / activeShootingStar.maxLife;
          const currentOpacity = (1 - lifeProgress) * activeShootingStar.opacity;

          if (currentOpacity > 0.02 && activeShootingStar.life < activeShootingStar.maxLife) {
            const tailX = activeShootingStar.x - (activeShootingStar.dx / activeShootingStar.speed) * activeShootingStar.length;
            const tailY = activeShootingStar.y - (activeShootingStar.dy / activeShootingStar.speed) * activeShootingStar.length;

            const shootGrad = ctx.createLinearGradient(
              tailX,
              tailY,
              activeShootingStar.x,
              activeShootingStar.y
            );
            shootGrad.addColorStop(0, 'rgba(129, 140, 248, 0)');
            shootGrad.addColorStop(0.7, `rgba(165, 180, 252, ${currentOpacity * 0.5})`);
            shootGrad.addColorStop(1, `rgba(255, 255, 255, ${currentOpacity})`);

            ctx.strokeStyle = shootGrad;
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(activeShootingStar.x, activeShootingStar.y);
            ctx.stroke();

            // Bright head spark
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = currentOpacity;
            ctx.beginPath();
            ctx.arc(activeShootingStar.x, activeShootingStar.y, 1.8, 0, Math.PI * 2);
            ctx.fill();
          } else {
            activeShootingStar = null;
          }
        }
      }

      ctx.globalAlpha = 1.0;

      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled]);

  return (
    <div
      className="fixed inset-0 pointer-events-none -z-10 overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse at 50% 0%, var(--cosmic-bg-end, #1a0b2e) 0%, var(--cosmic-bg-mid, #0b1030) 45%, var(--cosmic-bg-start, #05060f) 100%)',
      }}
      aria-hidden="true"
    >
      {enabled && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block"
          style={{ willChange: 'transform' }}
        />
      )}
    </div>
  );
};
