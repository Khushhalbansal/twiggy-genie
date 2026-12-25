'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { ShieldCheck, Sparkles } from 'lucide-react';

interface ProfileChip {
  city: string;
  diet: string;
  allergens: string[];
  default_budget: number;
}

const NAV_LINKS = [
  { href: '/', label: 'Genie Chat' },
  { href: '/orders', label: 'Orders' },
  { href: '/evals', label: 'Evals' },
  { href: '/profile', label: 'Profile & MCP' },
  { href: '/group/new', label: 'Group Order' },
];

export function NavHeader({ clerkEnabled }: { clerkEnabled: boolean }) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<ProfileChip | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch('/api/profile')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d?.profile) setProfile(d.profile);
        })
        .catch(() => undefined);
    };
    load();
    const handler = () => load();
    window.addEventListener('twiggy:profile-updated', handler);
    return () => {
      active = false;
      window.removeEventListener('twiggy:profile-updated', handler);
    };
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-900/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EA580C] text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>Twiggy Genie</span>
          </Link>

          {profile && (
            <Link
              href="/profile"
              className="hidden items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-800 md:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {profile.city} · {profile.diet}
                {profile.allergens.length > 0 ? ` · No ${profile.allergens.join(', ')}` : ''} · ₹{profile.default_budget}
              </span>
            </Link>
          )}
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href.replace('/new', ''));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-orange-50 text-[#EA580C] ring-1 ring-orange-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            MCP /mcp
          </span>

          {clerkEnabled ? (
            <>
              <Show when="signed-in">
                <UserButton />
              </Show>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Sign in
                  </button>
                </SignInButton>
              </Show>
            </>
          ) : (
            <Link
              href="/profile"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-700 hover:bg-slate-50"
            >
              Session Active
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
