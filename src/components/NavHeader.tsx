'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { ArrowUpRight, ShieldCheck, ShoppingCart } from 'lucide-react';
import { TwiggyLogo } from './TwiggyLogo';

interface ProfileChip {
  city: string;
  diet: string;
  allergens: string[];
  default_budget: number;
}

const NAV_LINKS = [
  { href: '/', label: 'GENIE CHAT' },
  { href: '/orders', label: 'ORDERS' },
  { href: '/evals', label: 'EVALS' },
  { href: '/profile', label: 'PROFILE & MCP' },
  { href: '/group/new', label: 'GROUP ORDER' },
];

export function NavHeader({ clerkEnabled }: { clerkEnabled: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileChip | null>(null);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadProfile = () => {
      fetch('/api/profile')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d?.profile) {
            setProfile(d.profile);
            loadCartCount();
          }
        })
        .catch(() => undefined);
    };
    const loadCartCount = () => {
      fetch('/api/cart')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!active || !d) return;
          const totalQty = Array.isArray(d.items)
            ? d.items.reduce((s: number, i: { quantity?: number }) => s + (i.quantity ?? 1), 0)
            : 0;
          setCartCount(totalQty);
        })
        .catch(() => undefined);
    };
    loadProfile();
    const onCartEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === 'number') setCartCount(detail.count);
      else loadCartCount();
    };
    window.addEventListener('twiggy:profile-updated', loadProfile);
    window.addEventListener('twiggy:cart-updated', onCartEvent);
    return () => {
      active = false;
      window.removeEventListener('twiggy:profile-updated', loadProfile);
      window.removeEventListener('twiggy:cart-updated', onCartEvent);
    };
  }, [pathname]);

  const handleTryChat = () => {
    if (pathname === '/') {
      const el = document.getElementById('hero-craving-input') ?? document.getElementById('genie-chat-input');
      el?.focus();
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      router.push('/');
    }
  };

  const handleCartClick = () => {
    if (pathname === '/') {
      window.dispatchEvent(new Event('twiggy:open-cart'));
    } else {
      router.push('/');
    }
  };

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b-[2.5px] border-[#14489B] bg-[#FAF5EA]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/" className="group flex shrink-0 items-center gap-2">
            <TwiggyLogo className="h-9 w-9 shrink-0 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105 sm:h-10 sm:w-10" />
            <div className="font-zine leading-[0.95] text-[#14489B]">
              <div className="text-sm sm:text-base">TWIGGY</div>
              <div className="text-sm sm:text-base">GENIE AI</div>
            </div>
          </Link>
        </div>

        <nav className="hidden items-center gap-4 lg:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href.replace('/new', ''));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`font-zine relative whitespace-nowrap text-sm tracking-wide transition-colors ${
                  active ? 'text-[#0E3575]' : 'text-[#14489B]/80 hover:text-[#14489B]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[3px] rounded-full bg-[#FDB813]" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleTryChat}
            className="zine-btn-yellow font-zine hidden items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs tracking-wide sm:inline-flex"
          >
            TRY CHAT ORDER
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.8} />
          </button>

          <button
            type="button"
            onClick={handleCartClick}
            className="zine-btn-blue font-zine inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs tracking-wide"
          >
            <ShoppingCart className="h-3.5 w-3.5" strokeWidth={2.5} />
            CART ({cartCount})
          </button>

          {clerkEnabled ? (
            <>
              <Show when="signed-in">
                <UserButton />
              </Show>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="rounded-full border-2 border-[#14489B] bg-[#FFFDF8] px-2.5 py-1 font-mono text-[11px] font-bold text-[#14489B] transition hover:bg-[#FDB813]/25"
                  >
                    Sign in
                  </button>
                </SignInButton>
              </Show>
            </>
          ) : null}
        </div>
      </div>

      {/* Compact mobile nav strip */}
      <nav
        className="flex items-center justify-between border-t border-[#14489B]/20 bg-[#FAF5EA] px-2 py-1 lg:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_LINKS.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href.replace('/new', ''));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`font-zine rounded-full px-2 py-0.5 text-[11px] tracking-wide ${
                active ? 'bg-[#FDB813] text-[#14489B]' : 'text-[#14489B]/80'
              }`}
            >
              {item.label.replace(' & MCP', '').replace(' ORDER', '')}
            </Link>
          );
        })}
      </nav>

      {/* Active Safety Guardrail Strip */}
      {profile && (
        <Link
          href="/profile"
          className="flex items-center justify-between border-t border-[#14489B]/15 bg-[#FDB813]/20 px-3 py-1 font-mono text-[10px] font-medium text-[#14489B] sm:px-5"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-700" />
            <span>
              <span className="hidden sm:inline">ACTIVE GUARDRAILS: </span>
              {profile.city.toUpperCase()} · {profile.diet.toUpperCase()}
              {profile.allergens.length > 0 ? ` · NO ${profile.allergens.join(', ').toUpperCase()}` : ''} · ₹
              {profile.default_budget}
            </span>
          </span>
          <span className="shrink-0 font-bold underline">Edit →</span>
        </Link>
      )}
    </header>
  );
}
