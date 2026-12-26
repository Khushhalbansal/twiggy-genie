'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowUpRight, LogIn, ShieldCheck, ShoppingCart, Snowflake, Sun } from 'lucide-react';
import { TwiggyLogo } from './TwiggyLogo';

interface ProfileChip {
  city: string;
  diet: string;
  email: string | null;
  display_name: string | null;
  avatar_url?: string | null;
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

export function NavHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileChip | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [showPrefTip, setShowPrefTip] = useState(false);
  const [activeGroupCode, setActiveGroupCode] = useState<string | null>(null);
  const [frostMode, setFrostMode] = useState(true);

  useEffect(() => {
    const syncFrost = () => {
      try {
        const saved = localStorage.getItem('twiggy_theme');
        setFrostMode(saved !== 'classic');
      } catch {
        // ignore storage errors
      }
    };
    const id = window.setTimeout(syncFrost, 0);
    window.addEventListener('twiggy:theme-changed', syncFrost);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('twiggy:theme-changed', syncFrost);
    };
  }, []);

  const toggleFrostTheme = () => {
    const next = !frostMode;
    setFrostMode(next);
    try {
      if (next) {
        document.documentElement.dataset.theme = 'frost';
        localStorage.setItem('twiggy_theme', 'frost');
      } else {
        delete document.documentElement.dataset.theme;
        localStorage.setItem('twiggy_theme', 'classic');
      }
      window.dispatchEvent(new Event('twiggy:theme-changed'));
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    let active = true;
    const syncActiveGroup = () => {
      try {
        const urlGroup = new URLSearchParams(window.location.search).get('group');
        const candidate =
          urlGroup || localStorage.getItem('twiggy_active_group') || sessionStorage.getItem('twiggy_active_group');
        if (!candidate) {
          setActiveGroupCode(null);
          return;
        }
        if (urlGroup) {
          localStorage.setItem('twiggy_active_group', urlGroup);
          sessionStorage.setItem('twiggy_active_group', urlGroup);
        }
        setActiveGroupCode(candidate);
        // Verify the group still exists (auto-clear once order is placed & group deleted)
        fetch(`/api/group/${encodeURIComponent(candidate)}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!active) return;
            if (!d?.group || d.group.status === 'ORDERED') {
              localStorage.removeItem('twiggy_active_group');
              sessionStorage.removeItem('twiggy_active_group');
              setActiveGroupCode(null);
            }
          })
          .catch(() => undefined);
      } catch {
        // ignore storage errors
      }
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

    const loadProfile = () => {
      fetch('/api/profile')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d?.profile) {
            setProfile(d.profile);
            loadCartCount();
            try {
              const dismissed = localStorage.getItem('twiggy_pref_tip_dismissed');
              if (!dismissed && (d.profile.allergens?.length ?? 0) === 0) {
                setShowPrefTip(true);
              }
            } catch {
              // ignore storage errors
            }
          }
        })
        .catch(() => undefined);
    };

    syncActiveGroup();
    loadProfile();

    const onCartEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === 'number') setCartCount(detail.count);
      else loadCartCount();
    };
    window.addEventListener('twiggy:profile-updated', loadProfile);
    window.addEventListener('twiggy:cart-updated', onCartEvent);
    window.addEventListener('twiggy:group-updated', syncActiveGroup);
    return () => {
      active = false;
      window.removeEventListener('twiggy:profile-updated', loadProfile);
      window.removeEventListener('twiggy:cart-updated', onCartEvent);
      window.removeEventListener('twiggy:group-updated', syncActiveGroup);
    };
  }, [pathname]);

  const handleTryChat = () => {
    if (pathname === '/') {
      const chatInput = document.getElementById('genie-chat-input') as HTMLInputElement | null;
      if (chatInput) {
        chatInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        chatInput.focus();
        chatInput.classList.add('ring-4', 'ring-[#FDB813]');
        setTimeout(() => chatInput.classList.remove('ring-4', 'ring-[#FDB813]'), 1400);
      }
      if (chatInput && !chatInput.value) {
        window.dispatchEvent(
          new CustomEvent('twiggy:try-chat', {
            detail: { prompt: 'Order something spicy veg under ₹300, no peanuts' },
          }),
        );
      }
    } else {
      router.push('/?try=1');
    }
  };

  const handleCartClick = () => {
    if (pathname === '/') {
      window.dispatchEvent(new Event('twiggy:open-cart'));
    } else {
      router.push('/');
    }
  };

  const dismissPrefTip = () => {
    setShowPrefTip(false);
    try {
      localStorage.setItem('twiggy_pref_tip_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <header className="frost-header sticky top-0 z-40 shrink-0 border-b-[2.5px] border-[#14489B] bg-[#FAF5EA]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <Link href="/" className="group flex shrink-0 items-center gap-1.5 sm:gap-2">
            <TwiggyLogo className="h-8 w-8 shrink-0 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105 sm:h-10 sm:w-10" />
            <div className="font-zine leading-[0.95] text-[#14489B]">
              <div className="text-[13px] sm:text-base">TWIGGY</div>
              <div className="text-[13px] sm:text-base">GENIE AI</div>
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleFrostTheme}
            title={frostMode ? 'Switch to Classic Zine theme' : 'Switch to Frost & Feast winter theme'}
            aria-label={frostMode ? 'Switch to Classic Zine theme' : 'Switch to Frost & Feast winter theme'}
            aria-pressed={frostMode}
            className={`font-zine inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-[#14489B] p-1.5 text-[11px] tracking-wide transition sm:px-2.5 ${
              frostMode
                ? 'bg-[#FEF3C7] text-[#14489B] hover:bg-[#FDB813]/40'
                : 'bg-[#e0f2fe] text-[#0E3575] shadow-[2px_2px_0_#14489B] hover:bg-[#bae6fd]'
            }`}
          >
            {frostMode ? (
              <Sun className="h-3.5 w-3.5 text-[#b45309]" />
            ) : (
              <Snowflake className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">{frostMode ? 'CLASSIC ZINE' : 'FROST & FEAST'}</span>
          </button>
          {activeGroupCode && !pathname.startsWith('/group/') && (
            <Link
              href={`/group/${activeGroupCode}`}
              className="zine-btn-yellow font-zine hidden items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs tracking-wide sm:inline-flex"
            >
              ← RETURN TO GROUP
            </Link>
          )}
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
            className="zine-btn-blue font-zine inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] tracking-wide sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <ShoppingCart className="h-3.5 w-3.5" strokeWidth={2.5} />
            CART ({cartCount})
          </button>

          {profile?.email ? (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#14489B] bg-[#FFFDF8] p-0.5 text-[11px] font-bold text-[#14489B] transition hover:bg-[#FDB813]/25 sm:pr-2.5"
              title="Edit Profile & Avatar"
            >
              <img
                src={profile.avatar_url || '/images/avatars/avatar-1.jpg'}
                alt="Avatar"
                className="h-7 w-7 rounded-full border border-[#14489B] object-cover"
              />
              <span className="hidden max-w-[72px] truncate sm:inline">{profile.display_name || 'Profile'}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-[#14489B] bg-[#FFFDF8] px-2.5 py-1 font-zine text-[11px] tracking-wide text-[#14489B] transition hover:bg-[#FDB813]/25 sm:px-3 sm:text-xs"
            >
              <LogIn className="h-3.5 w-3.5" />
              SIGN IN
            </Link>
          )}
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

      {/* Mobile-only Return to Group bar (keeps top header uncluttered & overlap-free) */}
      {activeGroupCode && !pathname.startsWith('/group/') && (
        <div className="flex items-center justify-center border-t border-[#14489B]/20 bg-[#FDB813]/35 px-3 py-1 sm:hidden">
          <Link
            href={`/group/${activeGroupCode}`}
            className="font-zine inline-flex items-center gap-1 text-[11px] tracking-wide text-[#14489B] hover:underline"
          >
            ← RETURN TO GROUP {activeGroupCode.slice(-4)}
          </Link>
        </div>
      )}

      {/* Active Safety Guardrail Strip + Optional New-User Preference Arrow Tooltip */}
      {profile && (
        <div className="relative border-t border-[#14489B]/15 bg-[#FDB813]/20 px-3 py-1 font-mono text-[10px] font-medium text-[#14489B] sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <Link href="/profile" className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-700" />
              <span className="truncate">
                <span className="hidden sm:inline">ACTIVE GUARDRAILS: </span>
                {profile.city.toUpperCase()} · {profile.diet.toUpperCase()}
                {profile.allergens.length > 0 ? ` · NO ${profile.allergens.join(', ').toUpperCase()}` : ''} · ₹
                {profile.default_budget}
              </span>
            </Link>
            <Link href="/profile" className="shrink-0 font-bold underline">
              Edit Preferences →
            </Link>
          </div>

          {showPrefTip && pathname === '/' && (
            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#14489B] bg-[#FFFDF8] px-3 py-1 font-sans text-[11px] font-semibold text-[#14489B] shadow-[2.5px_2.5px_0_#14489B] sm:absolute sm:right-5 sm:top-full sm:z-50 sm:mt-1.5 sm:justify-start sm:py-1.5">
              <span className="font-mono text-xs text-[#FDB813]">▲</span>
              <span>Optional: set your diet &amp; allergies here!</span>
              <button
                type="button"
                onClick={dismissPrefTip}
                aria-label="Dismiss tip"
                className="ml-1 rounded-full border border-[#14489B]/40 px-1.5 text-[10px] font-bold hover:bg-[#FDB813]/30"
              >
                ×
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
