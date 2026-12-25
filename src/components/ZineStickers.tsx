'use client';

import { motion } from 'framer-motion';

export function SparkleBurst({ className = 'h-7 w-7', color = '#FDB813' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path d="M20 2v36M2 20h36M8 8l24 24M32 8L8 32" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="20" cy="20" r="4.5" fill={color} />
    </svg>
  );
}

export function SmallStar({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2l2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1L12 2z"
        fill="#FDB813"
      />
    </svg>
  );
}

export function PixelCursor({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 2v23l6.2-5.4 4.2 8.9 3.9-1.8-4.1-8.8L21 17.6 3 2z"
        fill="#FFFDF8"
        stroke="#16243D"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChiliSticker({ className = 'h-7 w-7', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <path
        d="M11 36c10 2 22-4 27-18 1.4-3.8-1-7.5-4.5-6.5-4 1.2-7.5 7.5-11 11.5-3.2 3.6-8.4 6.2-13.5 7.5-2.3.6-1.4 4.8 2 5.5z"
        fill="#DCE6F4"
        stroke="#14489B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M35 12c1-4 4-6 7-5" stroke="#14489B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18 30c5-1.5 10-5 13-10" stroke="#14489B" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 3" />
    </svg>
  );
}

export function TicketBarcode({ className = 'h-9 w-40' }: { className?: string }) {
  const bars = [2, 1, 3, 1, 2, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1, 2];
  let x = 0;
  return (
    <svg viewBox="0 0 180 40" className={className} aria-hidden="true">
      {bars.map((w, i) => {
        const px = x;
        x += w * 2.4 + 2.1;
        return <rect key={i} x={px} y={1} width={w * 2.2} height={38} fill="#16243D" />;
      })}
    </svg>
  );
}

export function RamenSticker({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, -5, 0], rotate: [-8, -5, -8] }}
      transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
      className="pointer-events-none select-none drop-shadow-[2.5px_2.5px_0_rgba(20,72,155,0.22)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 92 92" className={className}>
        <path d="M30 16c-4 5 4 9 0 15M45 11c-4 6 4 10 0 16M60 16c-4 5 4 9 0 15" stroke="#14489B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M26 30L69 17" stroke="#FDB813" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M26 30L69 17" stroke="#14489B" strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="46" cy="49" rx="33" ry="11.5" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.8" />
        <path d="M13 49c0 18 14.5 29 33 29s33-11 33-29" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.8" />
        <path d="M15 58c20 5 42 5 62 0" stroke="#14489B" strokeWidth="3.2" fill="none" />
        <path d="M21 67c16 4 34 4 50 0" stroke="#FDB813" strokeWidth="3.5" fill="none" />
        <ellipse cx="46" cy="49" rx="26" ry="7.5" fill="#FDB813" />
        <circle cx="34" cy="48" r="6" fill="#FFFDF8" stroke="#14489B" strokeWidth="2" />
        <circle cx="34" cy="48" r="3" fill="#EA580C" />
        <path d="M46 46c6-3 11 3 16-1M47 51c5-2 9 2 13-1" stroke="#14489B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
    </motion.div>
  );
}

export function TacoSticker({ className = 'h-14 w-16' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, 4, 0], rotate: [-12, -9, -12] }}
      transition={{ duration: 4.7, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
      className="pointer-events-none select-none drop-shadow-[2.5px_2.5px_0_rgba(20,72,155,0.22)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 92 68" className={className}>
        <path d="M12 46c0-18 15-30 34-30s34 12 34 30z" fill="#14489B" stroke="#14489B" strokeWidth="2.5" />
        <path d="M17 44c4-10 14-14 29-14s25 4 29 14" fill="#059669" stroke="#14489B" strokeWidth="2" />
        <circle cx="36" cy="36" r="3.5" fill="#DC2626" />
        <circle cx="52" cy="35" r="3.5" fill="#DC2626" />
        <path d="M10 48c0-16 16-24 36-24s36 8 36 24c0 6-6 9-12 9H22c-6 0-12-3-12-9z" fill="#FDB813" stroke="#14489B" strokeWidth="2.8" />
        <path d="M24 46h4M36 42h4M49 47h4M62 43h4" stroke="#14489B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </motion.div>
  );
}

export function BobaSticker({ className = 'h-16 w-14' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, 5, 0], rotate: [4, 7, 4] }}
      transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.7 }}
      className="pointer-events-none select-none drop-shadow-[2.5px_2.5px_0_rgba(20,72,155,0.22)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 96" className={className}>
        <path d="M44 6L39 36" stroke="#14489B" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M22 30h36l-4 53H26L22 30z" fill="#FFFDF8" stroke="#14489B" strokeWidth="3" strokeLinejoin="round" />
        <path d="M25 50h30l-2.5 31h-25L25 50z" fill="#FDB813" />
        <ellipse cx="40" cy="30" rx="20" ry="5" fill="#DCE6F4" stroke="#14489B" strokeWidth="2.8" />
        {[31, 38, 45, 34, 42].map((cx, i) => (
          <circle key={i} cx={cx} cy={i < 3 ? 75 : 68} r="3.4" fill="#14489B" />
        ))}
      </svg>
    </motion.div>
  );
}

export function BurgerSticker({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, -5, 0], rotate: [8, 11, 8] }}
      transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
      className="pointer-events-none select-none drop-shadow-[2.5px_2.5px_0_rgba(20,72,155,0.22)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 92 82" className={className}>
        <path d="M16 40c0-17 13-26 30-26s30 9 30 26H16z" fill="#FDB813" stroke="#14489B" strokeWidth="2.8" />
        <circle cx="33" cy="26" r="1.8" fill="#FFFDF8" />
        <circle cx="46" cy="22" r="1.8" fill="#FFFDF8" />
        <circle cx="58" cy="27" r="1.8" fill="#FFFDF8" />
        <path d="M12 44c5-4 10 4 15 0s10 4 15 0 10 4 15 0 10 4 15 0" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <rect x="14" y="47" width="64" height="10" rx="5" fill="#7C2D12" stroke="#14489B" strokeWidth="2.6" />
        <path d="M16 61h60c0 8-5 12-12 12H28c-7 0-12-4-12-12z" fill="#FDB813" stroke="#14489B" strokeWidth="2.8" />
      </svg>
    </motion.div>
  );
}

export function PizzaSticker({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, -6, 0], rotate: [12, 16, 12] }}
      transition={{ duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
      className="pointer-events-none select-none drop-shadow-[2.5px_2.5px_0_rgba(20,72,155,0.22)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 88 88" className={className}>
        <path d="M14 26c20-12 42-12 60 0L44 76 14 26z" fill="#FDB813" stroke="#14489B" strokeWidth="3" strokeLinejoin="round" />
        <path d="M14 26c20-12 42-12 60 0l-5 8c-16-9-34-9-50 0l-5-8z" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="36" cy="40" r="5" fill="#DC2626" stroke="#14489B" strokeWidth="2" />
        <circle cx="51" cy="42" r="4.5" fill="#DC2626" stroke="#14489B" strokeWidth="2" />
        <circle cx="43" cy="56" r="4.5" fill="#DC2626" stroke="#14489B" strokeWidth="2" />
      </svg>
    </motion.div>
  );
}

export function DumplingSticker({ className = 'h-14 w-20' }: { className?: string }) {
  return (
    <motion.div
      animate={{ y: [0, 4, 0], rotate: [-4, -1, -4] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
      className="pointer-events-none select-none drop-shadow-[2.5px_2.5px_0_rgba(20,72,155,0.22)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 96 72" className={className}>
        <rect x="10" y="38" width="76" height="22" rx="6" fill="#FDB813" stroke="#14489B" strokeWidth="2.8" />
        <ellipse cx="48" cy="38" rx="38" ry="11" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.8" />
        <path d="M22 36c0-10 7-17 13-17s12 7 12 17" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.4" />
        <path d="M47 36c0-10 7-17 13-17s12 7 12 17" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.4" />
        <path d="M35 28c0-9 6-15 13-15s13 6 13 15" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.4" />
        <path d="M42 19l3 3M48 17l0 4M54 19l-3 3" stroke="#14489B" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </motion.div>
  );
}
