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

interface FallingSnowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface Ledge {
  key: string;
  el: HTMLElement | null; // null = bottom ground bank
  x: number;
  y: number;
  w: number;
  angle: number; // CSS rotation angle in radians so snow hugs tilted elements (e.g. phone)
  insetX: number; // horizontal trim for rounded corners
  offsetY: number; // small vertical tuck so snow rests directly on ink/bezel
  colW: number;
  maxH: number;
  heights: Float32Array;
  isGround: boolean;
}

function getElementRotationRad(el: HTMLElement): number {
  const tr = window.getComputedStyle(el).transform;
  if (!tr || tr === 'none') return 0;
  const m = tr.match(/matrix\(([^)]+)\)/);
  if (!m) return 0;
  const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return 0;
  return Math.atan2(parts[1], parts[0]);
}

function computeTopSurface(el: HTMLElement, insetX: number, offsetY: number) {
  const r = el.getBoundingClientRect();
  const angle = getElementRotationRad(el);
  const w = Math.max(40, el.offsetWidth || r.width);
  const h = Math.max(20, el.offsetHeight || r.height);
  const cx = r.left + r.width * 0.5;
  const cy = r.top + r.height * 0.5;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // Top-left corner in local coordinates (insetX to avoid overhanging rounded corners)
  const lx = -w * 0.5 + insetX;
  const ly = -h * 0.5 + offsetY;
  const x = cx + lx * cos - ly * sin;
  const y = cy + lx * sin + ly * cos;
  return { x, y, w: Math.max(30, w - insetX * 2), angle };
}

function surfaceYAt(l: Ledge, worldX: number): number {
  if (l.isGround || Math.abs(l.angle) < 0.0005) return l.y;
  return l.y + (worldX - l.x) * Math.tan(l.angle);
}

interface RectBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Full-viewport non-blocking canvas for "FROST & FEAST":
 * - 3-layer parallax snow (dims slightly over receipt/chat so text stays crystal clear)
 * - Snow gathers as puffy white caps along the TOP edges of headings, cards, phone & bill
 * - Single yellow ATV snow-blower car patrols & cleans snow from every ledge + ground
 * - Hovering over snow collects it into a growing snowball; throwing/dropping it into open air
 *   makes it fall under gravity and shatter into flying snow chunks!
 */
export function WinterThemeLayer() {
  const [enabled, setEnabled] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const sync = () => {
      try {
        setEnabled(document.documentElement.dataset.theme === 'frost');
      } catch {
        setEnabled(false);
      }
    };

    try {
      const saved = localStorage.getItem('twiggy_theme');
      if (saved === 'classic') {
        delete document.documentElement.dataset.theme;
      } else {
        document.documentElement.dataset.theme = 'frost';
      }
    } catch {
      document.documentElement.dataset.theme = 'frost';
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

    const COL_W = 8;
    const MAX_CARD_SNOW = 18;
    const MAX_GROUND_SNOW = 42;

    let ledges: Ledge[] = [];
    const ledgeCache = new Map<HTMLElement, Float32Array>();
    let readabilityZones: RectBox[] = [];
    let flakes: Snowflake[] = [];
    const spray: SprayParticle[] = [];
    const snowballs: FallingSnowball[] = [];

    const pointer = {
      x: -999,
      y: -999,
      prevX: -999,
      prevY: -999,
      vx: 0,
      vy: 0,
      lastMoveAt: 0,
    };

    const heldBall = {
      r: 0,
      lastSnowAt: 0,
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (pointer.prevX > -500) {
        const dt = Math.max(8, now - pointer.lastMoveAt);
        pointer.vx = Math.max(-14, Math.min(14, ((e.clientX - pointer.prevX) / dt) * 16));
        pointer.vy = Math.max(-14, Math.min(14, ((e.clientY - pointer.prevY) / dt) * 16));
      }
      pointer.prevX = e.clientX;
      pointer.prevY = e.clientY;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastMoveAt = now;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onPointerLeave = () => {
      if (heldBall.r >= 5) {
        snowballs.push({
          x: pointer.x,
          y: pointer.y,
          vx: pointer.vx * 0.65,
          vy: Math.max(-2, pointer.vy * 0.5),
          r: heldBall.r,
        });
      }
      heldBall.r = 0;
      pointer.x = -999;
      pointer.y = -999;
    };
    window.addEventListener('pointerleave', onPointerLeave);

    const makeFlake = (randomY = false): Snowflake => {
      const layer = Math.random() < 0.45 ? 0 : Math.random() < 0.8 ? 1 : 2;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 40,
        r: layer === 0 ? 1.3 + Math.random() * 1.1 : layer === 1 ? 2.1 + Math.random() * 1.5 : 3.0 + Math.random() * 1.8,
        vy: layer === 0 ? 0.55 + Math.random() * 0.45 : layer === 1 ? 0.95 + Math.random() * 0.6 : 1.4 + Math.random() * 0.8,
        vx: (Math.random() - 0.5) * 0.4,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.01 + Math.random() * 0.022,
        opacity: layer === 0 ? 0.5 : layer === 1 ? 0.72 : 0.9,
        layer,
      };
    };

    const getOrCreateHeights = (keyEl: HTMLElement | null, cols: number, isGround: boolean): Float32Array => {
      if (keyEl && ledgeCache.has(keyEl)) {
        const prev = ledgeCache.get(keyEl)!;
        if (prev.length === cols) return prev;
        const resized = new Float32Array(cols);
        for (let i = 0; i < Math.min(prev.length, cols); i++) resized[i] = prev[i];
        ledgeCache.set(keyEl, resized);
        return resized;
      }
      const arr = new Float32Array(cols);
      // Pre-seed visible winter snow blanket right away
      const base = isGround ? 16 : 7.5;
      const amp = isGround ? 5 : 2.8;
      for (let i = 0; i < cols; i++) {
        arr[i] = base + Math.sin(i * 0.25) * amp + Math.random() * (isGround ? 6 : 3.5);
      }
      if (keyEl) ledgeCache.set(keyEl, arr);
      return arr;
    };

    const groundHeightsForWidth = (w: number): Float32Array => {
      const cols = Math.ceil(w / COL_W) + 1;
      const existing = ledges.find((l) => l.isGround);
      if (existing && existing.heights.length === cols) return existing.heights;
      const arr = new Float32Array(cols);
      for (let i = 0; i < cols; i++) {
        arr[i] = 16 + Math.sin(i * 0.16) * 5 + Math.random() * 6;
      }
      return arr;
    };

    const scanLedges = () => {
      const next: Ledge[] = [];
      const zones: RectBox[] = [];

      // Track receipt/bill & phone chat containers so falling snow softens over readable text
      document
        .querySelectorAll<HTMLElement>('.zine-receipt, [data-snow-ledge="phone"], [data-snow-readable], #genie-chat-scroll')
        .forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 40 && r.height > 40 && r.bottom > 0 && r.top < height) {
            zones.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
          }
        });
      readabilityZones = zones;

      const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 72;

      const accepted: { el: HTMLElement; insetX: number; offsetY: number }[] = [];
      const routeSpecs: { sel: string; insetX: number; offsetY: number }[] = [
        { sel: 'main h1', insetX: 4, offsetY: 0 },
        { sel: 'main .zine-receipt', insetX: 2, offsetY: -8 },
        { sel: 'main [data-snow-ledge="phone"]', insetX: 16, offsetY: 1 },
        { sel: 'main .zine-torn-slab', insetX: 10, offsetY: -1 },
      ];

      for (const spec of routeSpecs) {
        const el = document.querySelector<HTMLElement>(spec.sel);
        if (!el || el.closest('header') || el.closest('nav')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 90 || rect.height < 28) continue;
        if (rect.top < headerBottom + 4 || rect.top > height - 70) continue;
        accepted.push({ el, insetX: spec.insetX, offsetY: spec.offsetY });
      }

      // Fallback on secondary pages (/orders, /group, /profile, etc.) where homepage elements aren't mounted
      if (accepted.length === 0) {
        const fallbackNodes = Array.from(document.querySelectorAll<HTMLElement>('main h1, main .zine-receipt, main .rounded-2xl, main .rounded-3xl'));
        for (const el of fallbackNodes) {
          if (el.closest('header') || el.closest('nav') || el.closest('[data-snow-ledge="phone"]')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 110 || rect.width > width * 0.92 || rect.height < 36) continue;
          if (rect.top < headerBottom + 4 || rect.top > height - 80) continue;
          const overlaps = accepted.some((a) => {
            const ar = a.el.getBoundingClientRect();
            return Math.abs(ar.top - rect.top) < 20 && Math.min(ar.right, rect.right) - Math.max(ar.left, rect.left) > 60;
          });
          if (!overlaps) accepted.push({ el, insetX: 8, offsetY: 2 });
          if (accepted.length >= 6) break;
        }
      }

      // On mobile/phone view, sort strictly top-to-bottom in the visible viewport so the ATV cleans in scroll order
      if (width < 640) {
        accepted.sort((a, b) => a.el.getBoundingClientRect().top - b.el.getBoundingClientRect().top);
      }

      accepted.forEach((item, idx) => {
        const surf = computeTopSurface(item.el, item.insetX, item.offsetY);
        const cols = Math.max(6, Math.ceil(surf.w / COL_W) + 1);
        next.push({
          key: `ledge-${idx}-${Math.round(surf.x)}`,
          el: item.el,
          x: surf.x,
          y: surf.y,
          w: surf.w,
          angle: surf.angle,
          insetX: item.insetX,
          offsetY: item.offsetY,
          colW: surf.w / (cols - 1),
          maxH: MAX_CARD_SNOW,
          heights: getOrCreateHeights(item.el, cols, false),
          isGround: false,
        });
      });

      const gHeights = groundHeightsForWidth(width);
      next.push({
        key: 'ground',
        el: null,
        x: 0,
        y: height,
        w: width,
        angle: 0,
        insetX: 0,
        offsetY: 0,
        colW: COL_W,
        maxH: MAX_GROUND_SNOW,
        heights: gHeights,
        isGround: true,
      });

      ledges = next;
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

      scanLedges();
      const targetCount = reduceMotion ? 60 : Math.min(230, Math.max(120, Math.floor((width * height) / 6200)));
      flakes = Array.from({ length: targetCount }, () => makeFlake(true));
    };

    resize();
    window.addEventListener('resize', resize);
    const onScroll = () => scanLedges();
    window.addEventListener('scroll', onScroll, { passive: true });
    const scanTimer = window.setInterval(scanLedges, 1200);

    // Single yellow ATV snow-blower cleaner with fixed route:
    // 1) SPEAK TO EAT -> 2) Bill -> 3) Phone -> 4) Manifest box -> 5) Ground -> loop
    const plow = {
      x: 110,
      y: height - 4,
      targetY: height - 4,
      dir: 1 as 1 | -1,
      speed: 1.25,
      wheelAngle: 0,
      augerAngle: 0,
      beaconPhase: 0,
      routeIndex: 0,
      activeLedge: null as HTMLElement | null, // null = ground
      jumping: false,
      jumpFrames: 0,
      jumpStartX: 110,
      jumpStartY: height - 4,
      jumpEndX: 110,
      jumpEndY: height - 4,
      reachedRight: false,
      reachedLeft: false,
      scale: 0.78,
    };

    // Start the single ATV cleanly at stop #1 (SPEAK TO EAT) if present
    if (ledges.length > 0) {
      const first = ledges[0];
      plow.routeIndex = 0;
      plow.activeLedge = first.el;
      plow.x = first.isGround ? 40 : first.x + 12;
      plow.y = first.isGround ? height - 4 : first.y;
      plow.dir = 1;
      plow.reachedLeft = true;
      plow.reachedRight = false;
      plow.scale = first.isGround ? 0.84 : 0.56;
    }

    const pickNextTargetLedge = (): Ledge | null => {
      if (ledges.length === 0) return null;
      plow.routeIndex = (plow.routeIndex + 1) % ledges.length;
      return ledges[plow.routeIndex] ?? ledges[0];
    };

    const startJumpToLedge = (target: Ledge) => {
      plow.jumping = true;
      plow.jumpFrames = 0;
      plow.jumpStartX = plow.x;
      plow.jumpStartY = plow.y;
      // Always land at the exact LEFT edge facing right so it sweeps edge-to-edge
      plow.jumpEndX = target.isGround ? 40 : target.x + 12;
      plow.jumpEndY = target.isGround ? height - 4 : target.y;
      plow.dir = 1;
      plow.activeLedge = target.el;
      plow.reachedRight = false;
      plow.reachedLeft = true;
      plow.scale = target.isGround ? 0.84 : 0.56;
    };

    const spawnSplatter = (x: number, y: number, count: number, power = 1) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * Math.random();
        const speed = (1.5 + Math.random() * 3.8) * power;
        spray.push({
          x,
          y,
          vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? 1 : -1),
          vy: Math.sin(angle) * speed - 1.2,
          r: 1.8 + Math.random() * 2.8,
          life: 0,
          maxLife: 24 + Math.random() * 22,
        });
      }
    };

    const drawSnowBank = (l: Ledge) => {
      const cols = l.heights.length;
      if (cols < 2) return;
      ctx.save();
      ctx.translate(l.x, l.y);
      if (l.angle) ctx.rotate(l.angle);

      ctx.beginPath();
      ctx.moveTo(0, 1.5);
      for (let i = 0; i < cols; i++) {
        const px = i * l.colW;
        const py = -l.heights[i];
        if (i === 0) {
          ctx.lineTo(px, py);
        } else {
          const prevX = (i - 1) * l.colW;
          const prevY = -l.heights[i - 1];
          const midX = (prevX + px) * 0.5;
          const midY = (prevY + py) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        }
      }
      ctx.lineTo(l.w, 1.5);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, -l.maxH, 0, 2);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
      grad.addColorStop(0.65, 'rgba(232, 244, 255, 0.96)');
      grad.addColorStop(1, 'rgba(191, 219, 247, 0.94)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = l.isGround ? 1.6 : 1.1;
      ctx.strokeStyle = 'rgba(148, 197, 238, 0.72)';
      ctx.stroke();
      ctx.restore();
    };

    const drawWheel = (cx: number, cy: number, radius: number, angle: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1f2937';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radius - 1.5), Math.sin(a) * (radius - 1.5));
        ctx.lineTo(Math.cos(a) * (radius + 1.8), Math.sin(a) * (radius + 1.8));
        ctx.stroke();
      }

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

    const drawSnowBlowerATV = (t: number, slopeAngle = 0) => {
      const bounce = reduceMotion || plow.jumping ? 0 : Math.sin(t * 0.02) * 1.0;

      ctx.save();
      ctx.translate(plow.x, plow.y + bounce);
      if (slopeAngle) ctx.rotate(slopeAngle);
      ctx.scale(plow.dir * plow.scale, plow.scale);

      // Shadow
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

      // Seat
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(-24, -30, 19, 8, 3);
      ctx.fill();

      // Yellow ATV body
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

      // Fender arches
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

      // Yellow roll-cage bars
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

      // Flashing red beacon light
      const glow = 0.55 + Math.sin(plow.beaconPhase) * 0.45;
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

      // Front yellow snow-blower scoop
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

      // Inner dark auger housing
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(26, -18, 17, 13, 3);
      ctx.fill();

      // Spinning auger corkscrew blades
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

      drawWheel(-22, -11, 10.5, plow.wheelAngle);
      drawWheel(12, -11, 10.5, plow.wheelAngle);
      ctx.restore();
    };

    const drawSnowball = (x: number, y: number, r: number) => {
      ctx.save();
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.75, '#e6f3ff');
      grad.addColorStop(1, '#bae6fd');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(20, 72, 155, 0.35)';
      ctx.stroke();
      ctx.restore();
    };

    const tick = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      const wind = Math.sin(t * 0.00055) * 0.32;

      // Refresh dynamic tilted ledge coordinates every frame (cheap DOM rect read on <= 6 elements)
      const activeHeaderBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 72;
      for (const l of ledges) {
        if (l.el) {
          const surf = computeTopSurface(l.el, l.insetX, l.offsetY);
          l.x = surf.x;
          l.y = surf.y;
          l.w = surf.w;
          l.angle = surf.angle;
          l.colW = surf.w / Math.max(1, l.heights.length - 1);
        }
      }

      // 1) Update & draw falling snowflakes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reduceMotion) {
          f.wobble += f.wobbleSpeed;
          let pushX = 0;
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 8500 && distSq > 1) {
            pushX = (dx / Math.sqrt(distSq)) * 1.1;
          }
          f.x += f.vx + Math.sin(f.wobble) * 0.5 + wind + pushX;
          f.y += f.vy;

          if (f.x < -12) f.x = width + 10;
          if (f.x > width + 12) f.x = -10;

          // Check collision with any ledge top edge (exact tilted surface so snow never floats in mid-air!)
          let landed = false;
          for (const l of ledges) {
            if (!l.isGround && l.y < activeHeaderBottom + 2) continue;
            if (f.x < l.x || f.x > l.x + l.w) continue;
            const col = Math.max(0, Math.min(l.heights.length - 1, Math.floor((f.x - l.x) / l.colW)));
            const surfY = surfaceYAt(l, f.x);
            const topY = surfY - l.heights[col];
            const hitBand = l.isGround ? f.y >= topY : f.y >= topY && f.y <= surfY + 8 && f.vy > 0;
            if (hitBand) {
              const add = l.isGround ? f.r * 0.52 : f.r * 0.42;
              l.heights[col] = Math.min(l.maxH, l.heights[col] + add);
              if (col > 0) l.heights[col - 1] = Math.min(l.maxH, l.heights[col - 1] + add * 0.65);
              if (col < l.heights.length - 1) {
                l.heights[col + 1] = Math.min(l.maxH, l.heights[col + 1] + add * 0.65);
              }
              flakes[i] = makeFlake(false);
              landed = true;
              break;
            }
          }
          if (landed) continue;
          if (f.y > height + 10) {
            flakes[i] = makeFlake(false);
            continue;
          }
        }

        // Keep bill/receipt & chat text crystal clear by softening overlapping flakes
        let overReadable = false;
        for (const z of readabilityZones) {
          if (f.x >= z.left && f.x <= z.right && f.y >= z.top && f.y <= z.bottom) {
            overReadable = true;
            break;
          }
        }
        const alpha = overReadable ? f.opacity * 0.26 : f.opacity;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fill();
        if (!overReadable) {
          ctx.strokeStyle = `rgba(125, 185, 232, ${alpha * 0.42})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      // 2) Smooth & draw all snow ledges (skipping ledges scrolled behind sticky header)
      for (const l of ledges) {
        if (!l.isGround && l.y < activeHeaderBottom + 2) continue;
        if (!reduceMotion && l.heights.length > 2) {
          for (let i = 1; i < l.heights.length - 1; i++) {
            const avg = (l.heights[i - 1] + l.heights[i + 1]) * 0.5;
            if (l.heights[i] - avg > 2.6) l.heights[i] -= 0.14;
          }
        }
        drawSnowBank(l);
      }

      // 3) Interactive mouse hover snow-collecting -> growing snowball -> throw & shatter!
      let scoopingNow = false;
      if (pointer.x > -500 && !reduceMotion) {
        for (const l of ledges) {
          if (!l.isGround && l.y < activeHeaderBottom + 2) continue;
          if (pointer.x < l.x - 10 || pointer.x > l.x + l.w + 10) continue;
          const surfY = surfaceYAt(l, pointer.x);
          const nearTop = Math.abs(pointer.y - (surfY - l.maxH * 0.35)) < (l.isGround ? 36 : 24);
          if (!nearTop) continue;
          const col = Math.max(0, Math.min(l.heights.length - 1, Math.floor((pointer.x - l.x) / l.colW)));
          let scooped = 0;
          for (let d = -2; d <= 2; d++) {
            const c = col + d;
            if (c >= 0 && c < l.heights.length && l.heights[c] > 0.8) {
              const take = Math.min(l.heights[c] - 0.6, 1.15);
              if (take > 0) {
                l.heights[c] -= take;
                scooped += take;
              }
            }
          }
          if (scooped > 0.15) {
            scoopingNow = true;
            heldBall.lastSnowAt = t;
            heldBall.r = Math.min(18, Math.max(3.5, heldBall.r + scooped * 0.34));
          }
        }

        // Release snowball when user drags/throws it out into empty air!
        if (!scoopingNow && heldBall.r >= 5 && t - heldBall.lastSnowAt > 90) {
          snowballs.push({
            x: pointer.x,
            y: pointer.y,
            vx: pointer.vx * 0.72,
            vy: Math.min(6, pointer.vy * 0.55) - 1.4,
            r: heldBall.r,
          });
          heldBall.r = 0;
        }
        if (heldBall.r > 0) {
          drawSnowball(pointer.x, pointer.y - 4, heldBall.r);
        }
      }

      // 4) Update & draw thrown falling snowballs (fall under gravity & shatter on impact)
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i];
        b.vy += 0.42;
        b.x += b.vx;
        b.y += b.vy;

        let smashed = false;
        // Check impact against lower ledges (using exact tilted surfaceY)
        for (const l of ledges) {
          if (!l.isGround && l.y < activeHeaderBottom + 2) continue;
          if (b.x < l.x || b.x > l.x + l.w) continue;
          const surfY = surfaceYAt(l, b.x);
          const hitY = surfY - 4;
          if (b.vy > 0 && b.y + b.r >= hitY && b.y - b.r <= surfY + 12) {
            spawnSplatter(b.x, hitY, Math.round(10 + b.r * 0.9), 1.1);
            smashed = true;
            break;
          }
        }
        if (!smashed && b.y + b.r >= height) {
          spawnSplatter(b.x, height - 4, Math.round(12 + b.r * 0.9), 1.15);
          smashed = true;
        }
        if (smashed || b.x < -40 || b.x > width + 40) {
          snowballs.splice(i, 1);
          continue;
        }
        drawSnowball(b.x, b.y, b.r);
      }

      // 5) Single Yellow ATV Snow-Blower patrolling & cleaning EVERYWHERE (always kept visible while scrolling!)
      if (!reduceMotion && ledges.length > 0) {
        plow.wheelAngle += 0.11;
        plow.augerAngle += 0.36;
        plow.beaconPhase += 0.12;

        const isVisibleLedge = (l: Ledge) =>
          l.isGround || (l.y >= activeHeaderBottom + 8 && l.y <= height - 44);
        const visibleLedges = ledges.filter(isVisibleLedge);
        const matched = ledges.find((l) => l.el === plow.activeLedge);
        const currentLedge =
          matched && isVisibleLedge(matched)
            ? matched
            : visibleLedges[0] ?? ledges.find((l) => l.isGround)!;

        // If the ledge scrolled off-screen (e.g. phone scrolling), immediately hop to the top-most visible ledge
        if (!plow.jumping && currentLedge.el !== plow.activeLedge) {
          plow.routeIndex = Math.max(0, ledges.indexOf(currentLedge));
          startJumpToLedge(currentLedge);
        }

        if (plow.jumping) {
          plow.jumpFrames += 1;
          const p = Math.min(1, plow.jumpFrames / 44);
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          plow.x = plow.jumpStartX + (plow.jumpEndX - plow.jumpStartX) * ease;
          const arcLift = Math.sin(p * Math.PI) * 76;
          plow.y = Math.max(
            activeHeaderBottom + 24,
            Math.min(height - 4, plow.jumpStartY + (plow.jumpEndY - plow.jumpStartY) * ease - arcLift),
          );
          if (p >= 1) {
            plow.jumping = false;
            plow.dir = 1;
            spawnSplatter(plow.x, plow.y, 7, 0.7);
          }
        } else {
          const isMobile = width < 640;
          plow.y = currentLedge.isGround ? height - 4 : surfaceYAt(currentLedge, plow.x);
          plow.scale = currentLedge.isGround ? (isMobile ? 0.68 : 0.84) : isMobile ? 0.48 : 0.56;
          plow.x += plow.dir * (currentLedge.isGround ? plow.speed : plow.speed * 0.8);

          const minX = currentLedge.x + (currentLedge.isGround ? 36 : 12);
          const maxX = currentLedge.x + currentLedge.w - (currentLedge.isGround ? 36 : 12);
          if (plow.x >= maxX) {
            plow.x = maxX;
            plow.dir = -1;
            plow.reachedRight = true;
          } else if (plow.x <= minX) {
            plow.x = minX;
            plow.dir = 1;
            plow.reachedLeft = true;
          }

          // Clear snow right in front of the yellow scoop (edge-to-edge guaranteed)
          const scoopOffset = 40 * plow.scale;
          const scoopX = plow.x + plow.dir * scoopOffset;
          const scoopCol = Math.max(
            0,
            Math.min(currentLedge.heights.length - 1, Math.floor((scoopX - currentLedge.x) / currentLedge.colW)),
          );
          const minFloor = currentLedge.isGround ? 2.5 : 0.4;
          let cleared = 0;
          for (let d = -3; d <= 3; d++) {
            const c = scoopCol + d;
            if (c >= 0 && c < currentLedge.heights.length && currentLedge.heights[c] > minFloor) {
              cleared += currentLedge.heights[c] - minFloor;
              currentLedge.heights[c] = minFloor;
            }
          }
          // Explicitly shave left & right outer edge columns when ATV reaches either end
          if (plow.x <= minX + 6) {
            for (let c = 0; c < Math.min(6, currentLedge.heights.length); c++) {
              if (currentLedge.heights[c] > minFloor) {
                cleared += currentLedge.heights[c] - minFloor;
                currentLedge.heights[c] = minFloor;
              }
            }
          }
          if (plow.x >= maxX - 6) {
            for (let c = Math.max(0, currentLedge.heights.length - 6); c < currentLedge.heights.length; c++) {
              if (currentLedge.heights[c] > minFloor) {
                cleared += currentLedge.heights[c] - minFloor;
                currentLedge.heights[c] = minFloor;
              }
            }
          }

          // Spray snow powder out of the curved yellow discharge chute
          if (cleared > 0.2) {
            const chuteX = plow.x + plow.dir * (29 * plow.scale);
            const chuteY = plow.y - 46 * plow.scale;
            const burst = Math.min(5, Math.max(1, Math.ceil(cleared * 0.28)));
            for (let p = 0; p < burst; p++) {
              spray.push({
                x: chuteX + (Math.random() - 0.5) * 4,
                y: chuteY,
                vx: -plow.dir * (1.2 + Math.random() * 2.1) + (Math.random() - 0.5) * 0.7,
                vy: -(3.2 + Math.random() * 2.6) * (currentLedge.isGround ? 1 : 0.8),
                r: (1.5 + Math.random() * 2.1) * (currentLedge.isGround ? 1 : 0.78),
                life: 0,
                maxLife: 28 + Math.random() * 18,
              });
            }
          }

          // After finishing the FULL edge-to-edge sweep, advance to the next stop in order:
          // SPEAK TO EAT -> Bill -> Phone -> Manifest box -> Ground
          if (plow.reachedLeft && plow.reachedRight) {
            const nextLedge = pickNextTargetLedge();
            if (nextLedge && nextLedge.el !== currentLedge.el) {
              startJumpToLedge(nextLedge);
            } else {
              plow.reachedLeft = false;
              plow.reachedRight = false;
            }
          }
        }
      }

      // 6) Update & draw snow spray / shattered snowball chunks
      for (let i = spray.length - 1; i >= 0; i--) {
        const sp = spray[i];
        sp.life += 1;
        sp.vy += 0.18;
        sp.x += sp.vx;
        sp.y += sp.vy;
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        if (alpha <= 0 || sp.y > height + 10) {
          spray.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.94})`;
        ctx.fill();
      }

      const activePlowLedge = plow.jumping ? null : ledges.find((l) => l.el === plow.activeLedge);
      drawSnowBlowerATV(t, activePlowLedge?.angle ?? 0);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(scanTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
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
