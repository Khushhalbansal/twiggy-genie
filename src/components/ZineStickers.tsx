'use client';

import { motion } from 'framer-motion';

export function SparkleBurst({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path d="M20 2v36M2 20h36M8 8l24 24M32 8L8 32" stroke="#FDB813" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="20" cy="20" r="4.5" fill="#FDB813" />
    </svg>
  );
}

export function ChiliSticker({ className = 'h-8 w-8', flip = false }: { className?: string; flip?: boolean }) {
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
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M35 12c1-4 4-6 7-5" stroke="#14489B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18 30c5-1.5 10-5 13-10" stroke="#14489B" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 3" />
    </svg>
  );
}

export function TicketBarcode({ className = 'h-10 w-44' }: { className?: string }) {
  const bars = [2, 1, 3, 1, 2, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1, 2];
  let x = 0;
  return (
    <svg viewBox="0 0 180 42" className={className} aria-hidden="true">
      {bars.map((w, i) => {
        const px = x;
        x += w * 2.4 + 2.1;
        return <rect key={i} x={px} y={2} width={w * 2.2} height={38} fill="#14489B" />;
      })}
    </svg>
  );
}

export function RamenSticker() {
  return (
    <motion.div
      animate={{ y: [0, -6, 0], rotate: [-6, -3, -6] }}
      transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
      className="pointer-events-none select-none drop-shadow-[3px_3px_0_rgba(20,72,155,0.2)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 90 90" className="h-16 w-16 sm:h-20 sm:w-20">
        <path d="M30 22c-3 4 3 8 0 12M44 16c-3 5 3 9 0 14M58 22c-3 4 3 8 0 12" stroke="#FDB813" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <ellipse cx="45" cy="48" rx="32" ry="11" fill="#FFFDF8" stroke="#14489B" strokeWidth="3" />
        <path d="M13 48c0 18 14 29 32 29s32-11 32-29" fill="#14489B" stroke="#14489B" strokeWidth="3" />
        <path d="M17 55c18 4 38 4 56 0" stroke="#FDB813" strokeWidth="3" fill="none" />
        <ellipse cx="45" cy="48" rx="25" ry="7" fill="#FDB813" />
        <circle cx="34" cy="47" r="6" fill="#FFFDF8" stroke="#14489B" strokeWidth="2" />
        <circle cx="34" cy="47" r="3" fill="#F59E0B" />
        <path d="M47 45c5-2 10 2 14-1" stroke="#14489B" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    </motion.div>
  );
}

export function BobaSticker() {
  return (
    <motion.div
      animate={{ y: [0, 6, 0], rotate: [5, 8, 5] }}
      transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
      className="pointer-events-none select-none drop-shadow-[3px_3px_0_rgba(20,72,155,0.2)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 96" className="h-16 w-14 sm:h-20 sm:w-16">
        <path d="M44 8L39 36" stroke="#14489B" strokeWidth="6" strokeLinecap="round" />
        <path d="M22 30h36l-4 52H26L22 30z" fill="#FFFDF8" stroke="#14489B" strokeWidth="3" strokeLinejoin="round" />
        <path d="M25 50h30l-2.5 30h-25L25 50z" fill="#FDB813" />
        <ellipse cx="40" cy="30" rx="20" ry="5" fill="#DCE6F4" stroke="#14489B" strokeWidth="2.8" />
        {[31, 38, 45, 34, 42].map((cx, i) => (
          <circle key={i} cx={cx} cy={i < 3 ? 74 : 67} r="3.4" fill="#14489B" />
        ))}
      </svg>
    </motion.div>
  );
}

export function PizzaSticker() {
  return (
    <motion.div
      animate={{ y: [0, -7, 0], rotate: [10, 14, 10] }}
      transition={{ duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
      className="pointer-events-none select-none drop-shadow-[3px_3px_0_rgba(20,72,155,0.2)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 88 88" className="h-14 w-14 sm:h-18 sm:w-18">
        <path d="M14 26c20-12 42-12 60 0L44 76 14 26z" fill="#FDB813" stroke="#14489B" strokeWidth="3" strokeLinejoin="round" />
        <path d="M14 26c20-12 42-12 60 0l-5 8c-16-9-34-9-50 0l-5-8z" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="36" cy="40" r="5" fill="#C2410C" stroke="#14489B" strokeWidth="2" />
        <circle cx="51" cy="42" r="4.5" fill="#C2410C" stroke="#14489B" strokeWidth="2" />
        <circle cx="43" cy="56" r="4.5" fill="#C2410C" stroke="#14489B" strokeWidth="2" />
      </svg>
    </motion.div>
  );
}

export function DumplingSticker() {
  return (
    <motion.div
      animate={{ y: [0, 5, 0], rotate: [-4, -1, -4] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
      className="pointer-events-none select-none drop-shadow-[3px_3px_0_rgba(20,72,155,0.2)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 92 68" className="h-12 w-16 sm:h-14 sm:w-20">
        <ellipse cx="46" cy="44" rx="36" ry="14" fill="#FDB813" stroke="#14489B" strokeWidth="2.8" />
        <path d="M22 42c0-11 7-18 14-18s13 7 13 18" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.5" />
        <path d="M44 42c0-12 7-19 14-19s14 7 14 19" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.5" />
        <path d="M31 28c3 2 6 2 9 0M53 27c3 2 6 2 9 0" stroke="#14489B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
    </motion.div>
  );
}
