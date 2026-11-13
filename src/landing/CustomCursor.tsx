import React, { useEffect, useRef } from 'react';

export const CustomCursor: React.FC = () => {
  const cursorDotRef = useRef<HTMLDivElement>(null);
  const cursorRingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Disable on touch devices
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let animId: number = 0;
    const mouse = { x: -100, y: -100 };
    const ringPos = { x: -100, y: -100 };
    let isHovered = false;
    let isVisible = false;

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;

      if (!isVisible) {
        isVisible = true;
        if (cursorDotRef.current) cursorDotRef.current.style.opacity = '1';
        if (cursorRingRef.current) cursorRingRef.current.style.opacity = '1';
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.closest('button') ||
          target.closest('a') ||
          target.getAttribute('role') === 'button' ||
          target.classList.contains('pressable') ||
          target.classList.contains('cursor-pointer'))
      ) {
        if (!isHovered) {
          isHovered = true;
          if (cursorRingRef.current) {
            cursorRingRef.current.style.width = '48px';
            cursorRingRef.current.style.height = '48px';
            cursorRingRef.current.style.backgroundColor = 'rgba(255, 176, 32, 0.12)';
            cursorRingRef.current.style.borderColor = '#FFB020';
          }
        }
      } else {
        if (isHovered) {
          isHovered = false;
          if (cursorRingRef.current) {
            cursorRingRef.current.style.width = '24px';
            cursorRingRef.current.style.height = '24px';
            cursorRingRef.current.style.backgroundColor = 'transparent';
            cursorRingRef.current.style.borderColor = 'rgba(255, 176, 32, 0.6)';
          }
        }
      }
    };

    const handleMouseLeave = () => {
      if (cursorDotRef.current) cursorDotRef.current.style.opacity = '0';
      if (cursorRingRef.current) cursorRingRef.current.style.opacity = '0';
      isVisible = false;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    // Smooth lerp loop for the magnetic outer ring
    const render = () => {
      const ease = 0.2;
      ringPos.x += (mouse.x - ringPos.x) * ease;
      ringPos.y += (mouse.y - ringPos.y) * ease;

      if (cursorDotRef.current) {
        cursorDotRef.current.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
      }
      if (cursorRingRef.current) {
        cursorRingRef.current.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-[99999] overflow-hidden">
      {/* Precision Core Dot */}
      <div
        ref={cursorDotRef}
        style={{ opacity: 0 }}
        className="fixed top-0 left-0 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#FFB020] transition-opacity duration-200"
      />
      {/* Magnetic Outer Orb */}
      <div
        ref={cursorRingRef}
        style={{ opacity: 0, width: '24px', height: '24px' }}
        className="fixed top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[rgba(255,176,32,0.6)] transition-[width,height,background-color,border-color] duration-150 ease-out"
      />
    </div>
  );
};
