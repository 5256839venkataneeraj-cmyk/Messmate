import React, { useEffect, useState } from 'react';

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  angle: number;
  speed: number;
  shape: 'star' | 'circle';
}

interface StarBurstProps {
  active: boolean;
  onComplete?: () => void;
}

const BURST_COLORS = ['#8b5cf6', '#22d3ee', '#fbbf24', '#ffffff', '#c084fc', '#67e8f9'];

export const StarBurst: React.FC<StarBurstProps> = ({ active, onComplete }) => {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (!active) {
      setParticles([]);
      return;
    }

    // Generate 28 burst particles radiating from center
    const newParticles: Particle[] = Array.from({ length: 28 }, (_, i) => ({
      id: i,
      x: 0,
      y: 0,
      color: BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)],
      size: 3 + Math.random() * 5,
      angle: (i / 28) * (Math.PI * 2) + (Math.random() - 0.5) * 0.2,
      speed: 70 + Math.random() * 110,
      shape: Math.random() > 0.4 ? 'star' : 'circle',
    }));

    setParticles(newParticles);

    const timer = setTimeout(() => {
      setParticles([]);
      onComplete?.();
    }, 1100);

    return () => clearTimeout(timer);
  }, [active, onComplete]);

  if (!active || particles.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center overflow-hidden">
      <div className="relative">
        {particles.map((p) => {
          const targetX = Math.cos(p.angle) * p.speed;
          const targetY = Math.sin(p.angle) * p.speed;

          return (
            <div
              key={p.id}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{
                animation: `starBurstFly 1s cubic-bezier(0.16, 1, 0.3, 1) forwards`,
                transform: `translate(${targetX}px, ${targetY}px)`,
                opacity: 0,
              }}
            >
              {p.shape === 'star' ? (
                <span
                  style={{
                    color: p.color,
                    fontSize: `${p.size * 2.2}px`,
                    textShadow: `0 0 10px ${p.color}`,
                  }}
                >
                  ✦
                </span>
              ) : (
                <div
                  style={{
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    backgroundColor: p.color,
                    borderRadius: '50%',
                    boxShadow: `0 0 12px ${p.color}`,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes starBurstFly {
          0% {
            transform: translate(0, 0) scale(0.4);
            opacity: 1;
          }
          60% {
            opacity: 0.9;
          }
          100% {
            transform: translate(var(--tx, 0), var(--ty, 0)) scale(1.1);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
};
