export function TwiggyLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tg-brand-grad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#tg-brand-grad)" />
      <path d="M32 10l2.2 5.8L40 18l-5.8 2.2L32 26l-2.2-5.8L24 18l5.8-2.2L32 10z" fill="#FEF3C7" />
      <path d="M16 41c0-8.8 7.2-16 16-16s16 7.2 16 16H16z" fill="#FFFFFF" />
      <path d="M12 45h40a2.5 2.5 0 0 1 0 5H12a2.5 2.5 0 0 1 0-5z" fill="#FFFFFF" opacity="0.95" />
      <circle cx="50" cy="14" r="6" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
    </svg>
  );
}
