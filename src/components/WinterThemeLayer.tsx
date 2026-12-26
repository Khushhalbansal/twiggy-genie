'use client';

import { useEffect, useRef, useState } from 'react';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  wobble: number;
  wobbleSpeed: number;
  opacity: number;
  layer: 0 | 1 | 2;
}

interface SprayParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

/**
 * Full-viewport non-blocking canvas for the "FROST & FEAST" winter theme:
 * - 3-layer parallax falling snow with mouse-reactive drift
 * - Accumulating snow bank along the bottom edge
 * - Yellow ATV snow-blower cleaner car constantly plowing & spraying snow clear
 */
export function WinterThemeLayer() {
  const [enabled, setEnabled] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const sync = () => {
      try {
        const isFrost = document.documentElement.dataset.theme === 'frost';
        setEnabled(isFrost);
      } catch {
        setEnabled(false);
      }
    };

    try {
      const saved = localStorage.getItem('twiggy_theme');
      if (saved === 'frost') {
        document.documentElement.dataset.theme = 'frost';
      }
    } catch {
      // ignore storage errors
    }

    sync();
    window.addEventListener('twiggy:theme-changed', sync);
    return () => window.removeEventListener('twiggy:theme-changed', sync);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const COL_W = 6;
    const MAX_SNOW_H = 38;
    let snowHeights: Float32Array;
    let flakes: Snowflake[] = [];
    const spray: SprayParticle[] = [];

    const pointer = { x: -999, y: -999 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const makeFlake = (randomY = false): Snowflake => {
      const layer = Math.random() < 0.45 ? 0 : Math.random() < 0.8 ? 1 : 2;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10 - Math.random() * 40,
        r: layer === 0 ? 1.4 + Math.random() * 1.1 : layer === 1 ? 2.2 + Math.random() * 1.6 : 3.2 + Math.random() * 2.1,
        vy: layer === 0 ? 0.55 + Math.random() * 0.45 : layer === 1 ? 0.95 + Math.random() * 0.65 : 1.45 + Math.random() * 0.85,
        vx: (Math.random() - 0.5) * 0.45,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.01 + Math.random() * 0.025,
        opacity: layer === 0 ? 0.55 : layer === 1 ? 0.78 : 0.95,
        layer,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(width / COL_W) + 1;
      snowHeights = new Float32Array(cols);
      // Pre-seed a gentle winter blanket so the cleaner car has snow to clear immediately
      for (let i = 0; i < cols; i++) {
        snowHeights[i] = 10 + Math.sin(i * 0.16) * 4 + Math.random() * 6;
      }

      const targetCount = reduceMotion ? 45 : Math.min(130, Math.max(60, Math.floor((width * height) / 11000)));
      flakes = Array.from({ length: targetCount }, () => makeFlake(true));
    };

    resize();
    window.addEventListener('resize', resize);

    // Yellow ATV snow-blower cleaner state
    const plow = {
      x: 80,
      dir: 1 as 1 | -1,
      speed: 1.85,
      wheelAngle: 0,
      augerAngle: 0,
      beaconPhase: 0,
    };

    const drawSnowBank = () => {
      const cols = snowHeights.length;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < cols; i++) {
        const px = i * COL_W;
        const py = height - snowHeights[i];
        if (i === 0) {
          ctx.lineTo(px, py);
        } else {
          const prevX = (i - 1) * COL_W;
          const prevY = height - snowHeights[i - 1];
          const midX = (prevX + px) * 0.5;
          const midY = (prevY + py) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        }
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, height - MAX_SNOW_H, 0, height);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.55, 'rgba(232, 244, 255, 0.96)');
      grad.addColorStop(1, 'rgba(199, 226, 248, 0.98)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(148, 197, 238, 0.7)';
      ctx.stroke();
      ctx.restore();
    };

    const drawWheel = (cx: number, cy: number, radius: number, angle: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Chunky off-road tire
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1f2937';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tire treads
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radius - 1.5), Math.sin(a) * (radius - 1.5));
        ctx.lineTo(Math.cos(a) * (radius + 1.8), Math.sin(a) * (radius + 1.8));
        ctx.stroke();
      }

      // Silver rim spokes
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawSnowBlowerATV = (t: number) => {
      const bounce = reduceMotion ? 0 : Math.sin(t * 0.018) * 1.1;
      const baseY = height - 4 + bounce;

      ctx.save();
      ctx.translate(plow.x, baseY);
      if (plow.dir === -1) {
        ctx.scale(-1, 1);
      }

      // Soft ground contact shadow
      ctx.fillStyle = 'rgba(20, 72, 155, 0.22)';
      ctx.beginPath();
      ctx.ellipse(2, -1, 46, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear black cargo box
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-42, -32, 18, 13, 3);
      ctx.fill();
      ctx.stroke();

      // Seat cushion
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(-24, -30, 19, 8, 3);
      ctx.fill();

      // Yellow ATV chassis / body
      ctx.fillStyle = '#FDB813';
      ctx.strokeStyle = '#14489B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-36, -14);
      ctx.lineTo(-32, -24);
      ctx.lineTo(-6, -24);
      ctx.lineTo(12, -28);
      ctx.lineTo(24, -22);
      ctx.lineTo(24, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Yellow fender arches
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(-22, -11, 12, Math.PI, 0);
      ctx.arc(12, -11, 12, Math.PI, 0);
      ctx.fill();

      // Handlebar & headlight
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(4, -24);
      ctx.lineTo(0, -37);
      ctx.lineTo(-5, -37);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(21, -21, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Headlight beam
      const beamGrad = ctx.createLinearGradient(24, -21, 86, -18);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(24, -24);
      ctx.lineTo(86, -34);
      ctx.lineTo(86, -4);
      ctx.lineTo(24, -18);
      ctx.closePath();
      ctx.fill();

      // Yellow roll-cage support bars
      ctx.strokeStyle = '#FDB813';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, -24);
      ctx.lineTo(-22, -52);
      ctx.moveTo(-12, -24);
      ctx.lineTo(-8, -52);
      ctx.moveTo(14, -26);
      ctx.lineTo(12, -52);
      ctx.stroke();

      ctx.strokeStyle = '#14489B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-30, -24);
      ctx.lineTo(-22, -52);
      ctx.moveTo(-12, -24);
      ctx.lineTo(-8, -52);
      ctx.moveTo(14, -26);
      ctx.lineTo(12, -52);
      ctx.stroke();

      // Dark matte roof canopy
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-28, -50);
      ctx.quadraticCurveTo(-5, -59, 20, -49);
      ctx.lineTo(17, -46);
      ctx.quadraticCurveTo(-5, -53, -25, -47);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flashing red beacon light on canopy roof
      const glow = 0.55 + Math.sin(plow.beaconPhase) * 0.45;
      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${glow * 0.48})`;
      ctx.beginPath();
      ctx.arc(-16, -60, 11 + glow * 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-19, -63, 6, 8, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Curved yellow snow discharge chute
      ctx.fillStyle = '#FDB813';
      ctx.strokeStyle = '#14489B';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(27, -20);
      ctx.quadraticCurveTo(28, -42, 34, -46);
      ctx.lineTo(24, -49);
      ctx.quadraticCurveTo(21, -40, 20, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front yellow snow-blower scoop housing
      ctx.fillStyle = '#FDB813';
      ctx.strokeStyle = '#14489B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.lineTo(22, -22);
      ctx.lineTo(44, -22);
      ctx.quadraticCurveTo(50, -12, 44, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner dark auger chamber
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(26, -18, 17, 13, 3);
      ctx.fill();

      // Spinning auger corkscrew blades
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const phase = plow.augerAngle + i * 1.1;
        const bx = 29 + i * 3.8;
        const by = -11.5 + Math.sin(phase) * 4.5;
        ctx.beginPath();
        ctx.moveTo(bx - 1.5, by - 3);
        ctx.lineTo(bx + 1.5, by + 3);
        ctx.stroke();
      }
      ctx.restore();

      // Off-road wheels
      drawWheel(-22, -11, 10.5, plow.wheelAngle);
      drawWheel(12, -11, 10.5, plow.wheelAngle);

      ctx.restore();
    };

    const tick = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      const wind = Math.sin(t * 0.00055) * 0.35;

      // Update & draw falling snowflakes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reduceMotion) {
          f.wobble += f.wobbleSpeed;
          let pushX = 0;
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 9000 && distSq > 1) {
            pushX = (dx / Math.sqrt(distSq)) * 1.15;
          }
          f.x += f.vx + Math.sin(f.wobble) * 0.55 + wind + pushX;
          f.y += f.vy;

          if (f.x < -12) f.x = width + 10;
          if (f.x > width + 12) f.x = -10;

          const col = Math.max(0, Math.min(snowHeights.length - 1, Math.floor(f.x / COL_W)));
          const groundY = height - snowHeights[col];
          if (f.y >= groundY) {
            // Smoothly pile snow where flakes land
            const add = f.r * 0.24;
            snowHeights[col] = Math.min(MAX_SNOW_H, snowHeights[col] + add);
            if (col > 0) snowHeights[col - 1] = Math.min(MAX_SNOW_H, snowHeights[col - 1] + add * 0.45);
            if (col < snowHeights.length - 1) {
              snowHeights[col + 1] = Math.min(MAX_SNOW_H, snowHeights[col + 1] + add * 0.45);
            }
            flakes[i] = makeFlake(false);
            continue;
          }
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(125, 185, 232, ${f.opacity * 0.45})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Gently smooth neighboring snow columns
      if (!reduceMotion && snowHeights.length > 2) {
        for (let i = 1; i < snowHeights.length - 1; i++) {
          const avg = (snowHeights[i - 1] + snowHeights[i + 1]) * 0.5;
          if (snowHeights[i] - avg > 3) {
            snowHeights[i] -= 0.14;
          }
        }
      }

      drawSnowBank();

      // Move yellow ATV snow-blower cleaner back and forth
      if (!reduceMotion) {
        plow.x += plow.dir * plow.speed;
        plow.wheelAngle += 0.17;
        plow.augerAngle += 0.45;
        plow.beaconPhase += 0.14;

        if (plow.x > width - 64) {
          plow.dir = -1;
        } else if (plow.x < 64) {
          plow.dir = 1;
        }

        // Scoop position clears snow bank directly in front of the ATV
        const scoopX = plow.x + plow.dir * 42;
        const scoopCol = Math.max(0, Math.min(snowHeights.length - 1, Math.floor(scoopX / COL_W)));
        let clearedAmount = 0;
        for (let d = -2; d <= 2; d++) {
          const c = scoopCol + d;
          if (c >= 0 && c < snowHeights.length && snowHeights[c] > 3) {
            clearedAmount += snowHeights[c] - 3;
            snowHeights[c] = 3;
          }
        }

        // Shoot satisfying snow spray particles up from the yellow discharge chute
        const chuteX = plow.x + plow.dir * 29;
        const chuteY = height - 48;
        const burst = Math.min(6, Math.max(1, Math.ceil(clearedAmount * 0.25)));
        for (let p = 0; p < burst; p++) {
          spray.push({
            x: chuteX + (Math.random() - 0.5) * 4,
            y: chuteY,
            vx: -plow.dir * (1.2 + Math.random() * 2.4) + (Math.random() - 0.5) * 0.8,
            vy: -(3.6 + Math.random() * 3.1),
            r: 1.6 + Math.random() * 2.4,
            life: 0,
            maxLife: 32 + Math.random() * 22,
          });
        }
      }

      // Update & draw chute snow spray plume
      for (let i = spray.length - 1; i >= 0; i--) {
        const sp = spray[i];
        sp.life += 1;
        sp.vy += 0.18;
        sp.x += sp.vx;
        sp.y += sp.vy;
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        if (alpha <= 0 || sp.y > height) {
          spray.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
        ctx.fill();
      }

      drawSnowBlowerATV(t);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60]"
    />
  );
}
