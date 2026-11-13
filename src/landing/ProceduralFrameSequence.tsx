import React, { useEffect, useRef } from 'react';

interface ProceduralFrameSequenceProps {
  progress: number; // 0.0 to 1.0 master scroll progress
  className?: string;
  mousePos?: { x: number; y: number };
}

export const ProceduralFrameSequence: React.FC<ProceduralFrameSequenceProps> = ({
  progress,
  className = '',
  mousePos = { x: 0, y: 0 },
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const stateRef = useRef({ progress, mousePos });
  stateRef.current = { progress, mousePos };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isVisible = true;

    const resize = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };

    resize();
    window.addEventListener('resize', resize);

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.1 }
    );
    observer.observe(canvas);

    // Procedural Draw function
    const draw = (p: number, mx: number, my: number) => {
      const width = canvas.width;
      const height = canvas.height;
      if (width === 0 || height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.clearRect(0, 0, width, height);

      // Phone dimensions centered in canvas
      const isMobile = width / dpr < 600;
      const phoneW = isMobile ? Math.min(width * 0.88, 380 * dpr) : Math.min(width * 0.42, 400 * dpr);
      const phoneH = phoneW * 2.05;

      // Mouse Parallax & Scroll Tilt
      const tiltX = (my * 6 + (p - 0.5) * 4) * (Math.PI / 180);
      const tiltY = (mx * 8) * (Math.PI / 180);

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(tiltY * 0.25);

      // Phone Body
      const cornerR = 44 * dpr;
      const x = -phoneW / 2;
      const y = -phoneH / 2;

      // Outer phone shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = 40 * dpr;
      ctx.shadowOffsetY = 24 * dpr;

      // Outer bezel path
      ctx.beginPath();
      ctx.roundRect(x, y, phoneW, phoneH, cornerR);
      ctx.fillStyle = '#12161B';
      ctx.fill();

      // Reset shadow for inner screen
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Outer metallic edge highlight
      ctx.lineWidth = 2 * dpr;
      const edgeGrad = ctx.createLinearGradient(x, y, x + phoneW, y + phoneH);
      edgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
      edgeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
      edgeGrad.addColorStop(1, 'rgba(255, 176, 32, 0.2)');
      ctx.strokeStyle = edgeGrad;
      ctx.stroke();

      // Screen Clip (inner bezel)
      const screenMargin = 10 * dpr;
      const sX = x + screenMargin;
      const sY = y + screenMargin;
      const sW = phoneW - screenMargin * 2;
      const sH = phoneH - screenMargin * 2;
      const sR = cornerR - 8 * dpr;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sX, sY, sW, sH, sR);
      ctx.clip();

      // Screen Background per chapter
      let screenBg = '#0B0D10';
      if (p < 0.25) {
        screenBg = '#0A121D';
      } else if (p < 0.45) {
        screenBg = '#091A2A';
      } else if (p < 0.65) {
        screenBg = '#040D14';
      } else if (p < 0.85) {
        screenBg = '#140705';
      } else {
        screenBg = '#030508';
      }
      ctx.fillStyle = screenBg;
      ctx.fillRect(sX, sY, sW, sH);

      // -------------------------------------------------------------
      // CHAPTER 0 / 1 / 2: DAWN — DAYLINE & NOW LINE (0.00 -> 0.24)
      // -------------------------------------------------------------
      if (p < 0.26) {
        // App Header
        ctx.fillStyle = '#8A93A0';
        ctx.font = `300 ${11 * dpr}px Inter, sans-serif`;
        ctx.fillText('TODAY • WEDNESDAY', sX + 24 * dpr, sY + 64 * dpr);

        ctx.fillStyle = '#F4F1EA';
        ctx.font = `800 ${22 * dpr}px Inter, sans-serif`;
        ctx.fillText('Your Dayline', sX + 24 * dpr, sY + 92 * dpr);

        // Dayline Items rising in one by one as progress scrubs
        const items = [
          { time: '08:30', title: 'Algorithms & Data Struct', room: 'Hall 3B', col: '#38BDF8', at: 0.05 },
          { time: '11:15', title: 'Operating Systems Lab', room: 'Lab 2', col: '#FFB020', at: 0.10 },
          { time: '13:00', title: 'Lunch at Canteen', room: 'Main Mess', col: '#34D399', at: 0.15 },
          { time: '16:00', title: 'Database Mini Project', room: 'Library', col: '#A78BFA', at: 0.20 },
        ];

        let startY = sY + 128 * dpr;
        const rowGap = 52 * dpr;

        items.forEach((item, idx) => {
          const itemProgress = Math.max(0, Math.min(1, (p - item.at) / 0.06));
          const rowY = startY + idx * rowGap;

          ctx.save();
          ctx.globalAlpha = itemProgress;
          ctx.translate(sX + (1 - itemProgress) * 20 * dpr, rowY);

          // Time numeral on left
          ctx.fillStyle = '#8A93A0';
          ctx.font = `500 ${12 * dpr}px 'JetBrains Mono', monospace`;
          ctx.fillText(item.time, 24 * dpr, 0);

          // Color vertical accent bar
          ctx.fillStyle = item.col;
          ctx.fillRect(72 * dpr, -12 * dpr, 3 * dpr, 26 * dpr);

          // Event Title & Room
          ctx.fillStyle = '#F4F1EA';
          ctx.font = `600 ${13 * dpr}px Inter, sans-serif`;
          ctx.fillText(item.title, 84 * dpr, -2 * dpr);

          ctx.fillStyle = '#5A6475';
          ctx.font = `400 ${10 * dpr}px Inter, sans-serif`;
          ctx.fillText(item.room, 84 * dpr, 12 * dpr);

          ctx.restore();
        });

        // Glowing NOW Laser Line traveling down
        const nowY = startY + Math.min(1, Math.max(0, (p - 0.04) / 0.18)) * (rowGap * 3.2);
        ctx.save();
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 12 * dpr;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2 * dpr;

        ctx.beginPath();
        ctx.moveTo(sX + 16 * dpr, nowY);
        ctx.lineTo(sX + sW - 16 * dpr, nowY);
        ctx.stroke();

        // Pulsing NOW chip
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(sX + 24 * dpr, nowY, 4 * dpr, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `700 ${9 * dpr}px 'JetBrains Mono', monospace`;
        ctx.fillText('NOW 09:42', sX + 34 * dpr, nowY - 4 * dpr);
        ctx.restore();
      }

      // -------------------------------------------------------------
      // CHAPTER 3: NOON — QUICK LOG, COIN DROP & RIPPLE (0.24 -> 0.44)
      // -------------------------------------------------------------
      else if (p < 0.46) {
        const subP = (p - 0.24) / 0.22; // 0 to 1

        // Title
        ctx.fillStyle = '#8A93A0';
        ctx.font = `300 ${11 * dpr}px Inter, sans-serif`;
        ctx.fillText('QUICK LOG • 3 SECONDS', sX + 24 * dpr, sY + 64 * dpr);

        // Balance Big Number
        const startBalance = 8420;
        const currentBalance = Math.round(startBalance - Math.min(1, Math.max(0, (subP - 0.5) / 0.3)) * 40);
        ctx.fillStyle = '#F4F1EA';
        ctx.font = `800 ${32 * dpr}px 'JetBrains Mono', monospace`;
        ctx.fillText(`₹ ${currentBalance.toLocaleString()}`, sX + 24 * dpr, sY + 104 * dpr);

        // Water level at bottom
        const tideY = sY + sH * 0.65;
        ctx.fillStyle = 'rgba(14, 116, 144, 0.4)';
        ctx.fillRect(sX, tideY, sW, sH - tideY);

        // Quick log chips
        const chips = [
          { name: 'Chai', price: '₹15', x: 24, w: 70 },
          { name: 'Auto', price: '₹40', x: 104, w: 70, active: subP > 0.2 },
          { name: 'Print', price: '₹20', x: 184, w: 70 },
        ];

        chips.forEach((c) => {
          const cX = sX + c.x * dpr;
          const cY = sY + 130 * dpr;
          const cW = c.w * dpr;
          const cH = 38 * dpr;

          ctx.beginPath();
          ctx.roundRect(cX, cY, cW, cH, 12 * dpr);
          ctx.fillStyle = c.active ? '#FFB020' : 'rgba(255, 255, 255, 0.08)';
          ctx.fill();

          ctx.fillStyle = c.active ? '#000000' : '#F4F1EA';
          ctx.font = `700 ${11 * dpr}px Inter, sans-serif`;
          ctx.fillText(c.name, cX + 12 * dpr, cY + 22 * dpr);
          ctx.font = `500 ${10 * dpr}px 'JetBrains Mono', monospace`;
          ctx.fillText(c.price, cX + cW - 28 * dpr, cY + 22 * dpr);
        });

        // Dropping Coin Animation
        if (subP > 0.25 && subP < 0.85) {
          const coinP = Math.min(1, Math.max(0, (subP - 0.25) / 0.4));
          const coinX = sX + 140 * dpr;
          const startCoinY = sY + 168 * dpr;
          const targetCoinY = tideY + 10 * dpr;
          // Gravity ease
          const coinY = startCoinY + (targetCoinY - startCoinY) * (coinP * coinP);

          if (coinY <= targetCoinY) {
            ctx.save();
            ctx.shadowColor = '#FFB020';
            ctx.shadowBlur = 16 * dpr;
            ctx.fillStyle = '#FFB020';
            ctx.beginPath();
            ctx.arc(coinX, coinY, 14 * dpr, 0, Math.PI * 2);
            ctx.fill();

            // Inner coin details
            ctx.strokeStyle = '#D97706';
            ctx.lineWidth = 1.5 * dpr;
            ctx.beginPath();
            ctx.arc(coinX, coinY, 10 * dpr, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#78350F';
            ctx.font = `800 ${12 * dpr}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText('₹', coinX, coinY + 4 * dpr);
            ctx.textAlign = 'left';
            ctx.restore();
          }

          // Water ripple on coin impact
          if (coinP > 0.7) {
            const ripProgress = (coinP - 0.7) / 0.3;
            const ripR = ripProgress * 42 * dpr;
            ctx.save();
            ctx.strokeStyle = `rgba(45, 212, 191, ${1 - ripProgress})`;
            ctx.lineWidth = 2 * dpr;
            ctx.beginPath();
            ctx.ellipse(coinX, targetCoinY, ripR, ripR * 0.35, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // 5s Undo Toast appearing
        if (subP > 0.65) {
          const toastY = sY + sH - 56 * dpr;
          ctx.beginPath();
          ctx.roundRect(sX + 20 * dpr, toastY, sW - 40 * dpr, 38 * dpr, 12 * dpr);
          ctx.fillStyle = 'rgba(26, 31, 38, 0.95)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.stroke();

          ctx.fillStyle = '#34D399';
          ctx.font = `700 ${11 * dpr}px Inter, sans-serif`;
          ctx.fillText('✓ Logged ₹40 (Auto)', sX + 32 * dpr, toastY + 23 * dpr);

          ctx.fillStyle = '#FFB020';
          ctx.font = `600 ${10 * dpr}px Inter, sans-serif`;
          ctx.fillText('Undo (5s)', sX + sW - 84 * dpr, toastY + 23 * dpr);
        }
      }

      // -------------------------------------------------------------
      // CHAPTER 4: DUSK — OCEAN TIDE & PACE LINE (0.44 -> 0.66)
      // -------------------------------------------------------------
      else if (p < 0.68) {
        const subP = (p - 0.44) / 0.22;

        ctx.fillStyle = '#8A93A0';
        ctx.font = `300 ${11 * dpr}px Inter, sans-serif`;
        ctx.fillText('MONTHLY BUDGET TIDE', sX + 24 * dpr, sY + 64 * dpr);

        ctx.fillStyle = '#F4F1EA';
        ctx.font = `800 ${28 * dpr}px 'JetBrains Mono', monospace`;
        ctx.fillText('Safe Burn', sX + 24 * dpr, sY + 98 * dpr);

        // Water tide drains downwards as you scroll
        const initialWaterY = sY + sH * 0.40;
        const targetWaterY = sY + sH * 0.78;
        const currentWaterY = initialWaterY + (targetWaterY - initialWaterY) * subP;

        // Draw animated wave water
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sX, currentWaterY);
        for (let wx = 0; wx <= sW; wx += 20 * dpr) {
          const wave = Math.sin((wx + p * 300) * 0.02) * 6 * dpr;
          ctx.lineTo(sX + wx, currentWaterY + wave);
        }
        ctx.lineTo(sX + sW, sY + sH);
        ctx.lineTo(sX, sY + sH);
        ctx.closePath();

        const tideGrad = ctx.createLinearGradient(0, currentWaterY, 0, sY + sH);
        tideGrad.addColorStop(0, 'rgba(14, 116, 144, 0.7)');
        tideGrad.addColorStop(1, 'rgba(4, 13, 20, 0.95)');
        ctx.fillStyle = tideGrad;
        ctx.fill();
        ctx.restore();

        // Dashed Pace Target Line
        const paceY = sY + sH * 0.62;
        ctx.save();
        ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.moveTo(sX + 20 * dpr, paceY);
        ctx.lineTo(sX + sW - 20 * dpr, paceY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#34D399';
        ctx.font = `600 ${10 * dpr}px 'JetBrains Mono', monospace`;
        ctx.fillText('PACE LINE: 24TH OF MONTH', sX + 24 * dpr, paceY - 8 * dpr);

        // Floating Buoys
        const buoyX = sX + sW * 0.45;
        const buoyY = currentWaterY + Math.sin(p * 20) * 4 * dpr;
        ctx.fillStyle = '#FFB020';
        ctx.beginPath();
        ctx.arc(buoyX, buoyY, 10 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // -------------------------------------------------------------
      // CHAPTER 5: EXAM EMBER — COUNTDOWN & READINESS (0.66 -> 0.84)
      // -------------------------------------------------------------
      else if (p < 0.86) {
        ctx.fillStyle = '#FF4D36';
        ctx.font = `700 ${10 * dpr}px 'JetBrains Mono', monospace`;
        ctx.fillText('• UPCOMING EXAM ALERT', sX + 24 * dpr, sY + 64 * dpr);

        ctx.fillStyle = '#F4F1EA';
        ctx.font = `800 ${22 * dpr}px Inter, sans-serif`;
        ctx.fillText('DBMS Finals', sX + 24 * dpr, sY + 92 * dpr);

        // Huge Ember Countdown Ring
        const ringCenterX = sX + sW / 2;
        const ringCenterY = sY + 180 * dpr;
        const ringR = 54 * dpr;

        ctx.lineWidth = 8 * dpr;
        ctx.strokeStyle = 'rgba(255, 77, 54, 0.15)';
        ctx.beginPath();
        ctx.arc(ringCenterX, ringCenterY, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Progress Readiness Arc
        ctx.save();
        ctx.shadowColor = '#FF4D36';
        ctx.shadowBlur = 18 * dpr;
        ctx.strokeStyle = '#FF4D36';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ringCenterX, ringCenterY, ringR, -Math.PI / 2, Math.PI * 0.7);
        ctx.stroke();
        ctx.restore();

        // Inside ring: countdown
        ctx.fillStyle = '#F4F1EA';
        ctx.font = `800 ${20 * dpr}px 'JetBrains Mono', monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('12 : 06 : 41', ringCenterX, ringCenterY + 6 * dpr);
        ctx.font = `500 ${10 * dpr}px Inter, sans-serif`;
        ctx.fillStyle = '#8A93A0';
        ctx.fillText('DAYS : HRS : MINS', ringCenterX, ringCenterY + 22 * dpr);
        ctx.textAlign = 'left';

        // Syllabus checklist
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.beginPath();
        ctx.roundRect(sX + 20 * dpr, sY + 260 * dpr, sW - 40 * dpr, 46 * dpr, 14 * dpr);
        ctx.fill();

        ctx.fillStyle = '#34D399';
        ctx.font = `700 ${11 * dpr}px Inter, sans-serif`;
        ctx.fillText('✓ Normalization & B-Trees', sX + 34 * dpr, sY + 284 * dpr);
        ctx.fillStyle = '#8A93A0';
        ctx.font = `400 ${10 * dpr}px Inter, sans-serif`;
        ctx.fillText('8/10 Modules Ready', sX + 34 * dpr, sY + 298 * dpr);
      }

      // -------------------------------------------------------------
      // CHAPTER 6 & 7: NIGHT CONSTELLATIONS & CTA (0.84 -> 1.0)
      // -------------------------------------------------------------
      else {
        ctx.fillStyle = '#818CF8';
        ctx.font = `700 ${10 * dpr}px 'JetBrains Mono', monospace`;
        ctx.fillText('• SPEND CONSTELLATIONS', sX + 24 * dpr, sY + 64 * dpr);

        ctx.fillStyle = '#F4F1EA';
        ctx.font = `800 ${20 * dpr}px Inter, sans-serif`;
        ctx.fillText('Where it went', sX + 24 * dpr, sY + 92 * dpr);

        // Constellation nodes
        const nodes = [
          { label: 'Canteen', amt: '₹1,450', x: sX + 70 * dpr, y: sY + 150 * dpr, primary: true },
          { label: 'Tea Stall', amt: '₹420', x: sX + 200 * dpr, y: sY + 180 * dpr },
          { label: 'Auto', amt: '₹840', x: sX + 110 * dpr, y: sY + 240 * dpr },
          { label: 'Printouts', amt: '₹190', x: sX + 220 * dpr, y: sY + 280 * dpr },
        ];

        // Draw connecting vector lines
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.moveTo(nodes[0].x, nodes[0].y);
        ctx.lineTo(nodes[1].x, nodes[1].y);
        ctx.lineTo(nodes[3].x, nodes[3].y);
        ctx.lineTo(nodes[2].x, nodes[2].y);
        ctx.lineTo(nodes[0].x, nodes[0].y);
        ctx.stroke();

        // Draw nodes
        nodes.forEach((n) => {
          ctx.save();
          if (n.primary) {
            // Pulsing "Friday 11 PM" cluster
            ctx.shadowColor = '#6366F1';
            ctx.shadowBlur = 18 * dpr;
            ctx.fillStyle = '#6366F1';
            ctx.beginPath();
            ctx.arc(n.x, n.y, 8 * dpr, 0, Math.PI * 2);
            ctx.fill();

            // Expanding ring
            ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
            ctx.lineWidth = 2 * dpr;
            ctx.beginPath();
            ctx.arc(n.x, n.y, 14 * dpr, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#818CF8';
            ctx.beginPath();
            ctx.arc(n.x, n.y, 5 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = '#F4F1EA';
          ctx.font = `600 ${10 * dpr}px Inter, sans-serif`;
          ctx.fillText(n.label, n.x + 12 * dpr, n.y + 2 * dpr);

          ctx.fillStyle = '#8A93A0';
          ctx.font = `500 ${9 * dpr}px 'JetBrains Mono', monospace`;
          ctx.fillText(n.amt, n.x + 12 * dpr, n.y + 14 * dpr);
          ctx.restore();
        });
      }

      // Speaker Pill / Dynamic Island
      const islandW = 76 * dpr;
      const islandH = 18 * dpr;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.roundRect(-islandW / 2, sY + 8 * dpr, islandW, islandH, islandH / 2);
      ctx.fill();

      // Camera lens dot
      ctx.fillStyle = '#1A1F26';
      ctx.beginPath();
      ctx.arc(islandW / 2 - 12 * dpr, sY + 8 * dpr + islandH / 2, 3.5 * dpr, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore(); // end screen clip
      ctx.restore(); // end phone transform
    };

    // Continuous render loop synced with scroll progress
    const loop = () => {
      if (isVisible) {
        draw(stateRef.current.progress, stateRef.current.mousePos.x, stateRef.current.mousePos.y);
      }
      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', resize);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full block ${className}`}
      style={{ touchAction: 'none' }}
    />
  );
};
