'use client';

const ITEMS = [
  'SAY IT, EAT IT',
  'FASTEST AI FOOD ORDERING',
  '24/7 HUNGER CURE',
  'TWIGGY GENIE AI',
  'CHAT & CHOW',
  'ZERO ALLERGEN LEAKS',
  'ENGLISH & HINGLISH',
];

export function ZineMarquee() {
  const repeated = [...ITEMS, ...ITEMS];
  return (
    <div className="shrink-0 overflow-hidden border-t-[2.5px] border-[#14489B] bg-[#14489B] py-2 text-[#FDB813]">
      <div className="zine-marquee-track font-zine text-sm tracking-wider sm:text-base">
        {repeated.map((label, idx) => (
          <span key={idx} className="inline-flex items-center gap-4 pr-4 whitespace-nowrap">
            <span>★</span>
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
