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

function IllustratedSticker({
  src,
  alt,
  className,
  yOffset,
  rotateRange,
  duration,
  delay = 0,
}: {
  src: string;
  alt: string;
  className: string;
  yOffset: number;
  rotateRange: [number, number];
  duration: number;
  delay?: number;
}) {
  return (
    <motion.div
      animate={{ y: [0, yOffset, 0], rotate: [rotateRange[0], rotateRange[1], rotateRange[0]] }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut', delay }}
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* mix-blend-multiply fuses the warm #FAF5EA illustration paper directly into the zine canvas */}
      <img
        src={src}
        alt={alt}
        className={`${className} object-contain mix-blend-multiply brightness-[1.09] contrast-[1.12]`}
        loading="eager"
        decoding="async"
      />
    </motion.div>
  );
}

export function RamenSticker({ className = 'h-24 w-24' }: { className?: string }) {
  return (
    <IllustratedSticker
      src="/images/stickers/ramen.jpg"
      alt=""
      className={className}
      yOffset={-6}
      rotateRange={[-7, -3]}
      duration={4.2}
    />
  );
}

export function TacoSticker({ className = 'h-20 w-24' }: { className?: string }) {
  return (
    <IllustratedSticker
      src="/images/stickers/tacos.jpg"
      alt=""
      className={className}
      yOffset={5}
      rotateRange={[-11, -7]}
      duration={4.7}
      delay={0.4}
    />
  );
}

export function BobaSticker({ className = 'h-24 w-20' }: { className?: string }) {
  return (
    <IllustratedSticker
      src="/images/stickers/boba.jpg"
      alt=""
      className={className}
      yOffset={6}
      rotateRange={[4, 8]}
      duration={4.8}
      delay={0.7}
    />
  );
}

export function BurgerSticker({ className = 'h-24 w-24' }: { className?: string }) {
  return (
    <IllustratedSticker
      src="/images/stickers/burger.jpg"
      alt=""
      className={className}
      yOffset={-5}
      rotateRange={[7, 11]}
      duration={4.4}
      delay={0.2}
    />
  );
}

export function PizzaSticker({ className = 'h-24 w-24' }: { className?: string }) {
  return (
    <IllustratedSticker
      src="/images/stickers/pizza.jpg"
      alt=""
      className={className}
      yOffset={-6}
      rotateRange={[10, 15]}
      duration={3.9}
      delay={0.3}
    />
  );
}

export function DumplingSticker({ className = 'h-22 w-24' }: { className?: string }) {
  return (
    <IllustratedSticker
      src="/images/stickers/dumplings.jpg"
      alt=""
      className={className}
      yOffset={5}
      rotateRange={[-5, -1]}
      duration={4.5}
      delay={1}
    />
  );
}
