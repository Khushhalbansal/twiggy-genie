'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { LogIn, Sparkles, UserPlus } from 'lucide-react';
import { TwiggyLogo } from '@/components/TwiggyLogo';

const AVATARS = [
  { id: 'avatar-1', label: 'Noodle Foodie', url: '/images/avatars/avatar-1.jpg' },
  { id: 'avatar-2', label: 'Spice Explorer', url: '/images/avatars/avatar-2.jpg' },
  { id: 'avatar-3', label: 'Chef Shiba', url: '/images/avatars/avatar-3.jpg' },
  { id: 'avatar-4', label: 'Boba Beat', url: '/images/avatars/avatar-4.jpg' },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(AVATARS[0].url);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Handle Google OAuth return hash (#access_token=...)
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || !hash.includes('access_token=')) return;
    const params = new URLSearchParams(hash.slice(1));
    const accessToken = params.get('access_token');
    if (!accessToken) return;
    (async () => {
      setBusy(true);
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_token: accessToken }),
      });
      if (res.ok) {
        window.dispatchEvent(new Event('twiggy:profile-updated'));
        router.push('/profile');
      } else {
        setError('Could not complete Google sign-in.');
        setBusy(false);
      }
    })();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'login'
            ? { email, password }
            : { email, password, display_name: displayName.trim() || undefined, avatar_url: avatarUrl },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      window.dispatchEvent(new Event('twiggy:profile-updated'));
      router.push('/profile');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) {
      setError('Google login requires Supabase public keys.');
      return;
    }
    const supabase = createClient(url, anon);
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/login` },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-12">
      <div className="rounded-2xl border-[3px] border-[#14489B] bg-[#FFFDF8] p-6 shadow-[6px_6px_0_#14489B]">
        <div className="flex flex-col items-center text-center">
          <TwiggyLogo className="h-12 w-12" />
          <h1 className="font-zine mt-2 text-2xl tracking-wide text-[#14489B]">
            {mode === 'login' ? 'WELCOME BACK, FOODIE!' : 'CREATE YOUR GENIE PASS'}
          </h1>
          <p className="mt-1 text-xs font-medium text-[#16243D]/70">
            No email verification needed — sign in instantly and pick your avatar!
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-full border-2 border-[#14489B] bg-[#FAF5EA] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-full py-1.5 font-zine text-xs tracking-wide transition ${
              mode === 'login' ? 'bg-[#FDB813] text-[#14489B]' : 'text-[#14489B]/70'
            }`}
          >
            SIGN IN
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-full py-1.5 font-zine text-xs tracking-wide transition ${
              mode === 'signup' ? 'bg-[#14489B] text-[#FDB813]' : 'text-[#14489B]/70'
            }`}
          >
            SIGN UP
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === 'signup' && (
            <>
              <div>
                <label className="block font-zine text-[11px] tracking-wide text-[#14489B]">DISPLAY NAME</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Khushhal"
                  className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm outline-none focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-zine text-[11px] tracking-wide text-[#14489B]">PICK YOUR AVATAR</label>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarUrl(av.url)}
                      className={`overflow-hidden rounded-xl border-2 transition ${
                        avatarUrl === av.url
                          ? 'border-[#14489B] ring-2 ring-[#FDB813] scale-105'
                          : 'border-[#14489B]/25 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={av.url} alt={av.label} className="aspect-square w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block font-zine text-[11px] tracking-wide text-[#14489B]">
              EMAIL
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm outline-none focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block font-zine text-[11px] tracking-wide text-[#14489B]">
              PASSWORD (MIN 6 CHARS)
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm outline-none focus:bg-white"
            />
          </div>

          {error && (
            <div className="rounded-xl border-2 border-red-400 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="zine-btn-yellow font-zine flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm tracking-wider disabled:opacity-50"
          >
            {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {busy ? 'PLEASE WAIT…' : mode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-2 text-[10px] font-bold uppercase text-[#14489B]/50">
          <span className="h-[1.5px] flex-1 bg-[#14489B]/20" />
          <span>OR</span>
          <span className="h-[1.5px] flex-1 bg-[#14489B]/20" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#14489B] bg-white py-2.5 font-zine text-xs tracking-wide text-[#14489B] shadow-[3px_3px_0_#14489B] transition hover:bg-[#FAF5EA] disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4 text-[#FDB813]" />
          CONTINUE WITH GOOGLE
        </button>
      </div>
    </div>
  );
}
