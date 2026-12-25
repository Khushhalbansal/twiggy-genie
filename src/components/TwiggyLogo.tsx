export function TwiggyLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Steam lines */}
      <path d="M22 10c-2 2.5 2 4.5 0 7" stroke="#FDB813" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M29 8c-2 2.5 2 4.5 0 7" stroke="#FDB813" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M36 10c-2 2.5 2 4.5 0 7" stroke="#FDB813" strokeWidth="2.6" strokeLinecap="round" />
      {/* Chopsticks */}
      <path d="M34 25L54 9" stroke="#FDB813" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M34 25L54 9" stroke="#14489B" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M38 27L56 15" stroke="#FDB813" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M38 27L56 15" stroke="#14489B" strokeWidth="1.2" strokeLinecap="round" />
      {/* Noodle mound */}
      <path
        d="M17 29c2-7 8-10 15-10s13 3 15 10"
        fill="#FDB813"
        stroke="#14489B"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M21 25c3-2 6 2 10 0s7 2 10 0" stroke="#14489B" strokeWidth="1.8" strokeLinecap="round" />
      {/* Left/Right flaps */}
      <path d="M16 30L9 25l6-4 5 9z" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M48 30l7-5-6-4-5 9z" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Takeout box body */}
      <path d="M15 30h34l-4 24H19L15 30z" fill="#FFFDF8" stroke="#14489B" strokeWidth="2.8" strokeLinejoin="round" />
      {/* Cobalt stripe & star emblem */}
      <path d="M17 37h30" stroke="#14489B" strokeWidth="2" />
      <path d="M32 39l1.6 3.5 3.8.5-2.8 2.6.7 3.8L32 47.5 28.7 49.4l.7-3.8-2.8-2.6 3.8-.5L32 39z" fill="#FDB813" stroke="#14489B" strokeWidth="1.4" />
    </svg>
  );
}
