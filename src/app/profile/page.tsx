'use client';

import { useEffect, useState } from 'react';
import { Copy, KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';

const ALLERGENS = ['dairy', 'egg', 'gluten', 'peanut', 'shellfish', 'soy', 'tree_nut'];
const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'];
const AVATARS = [
  { id: 'avatar-1', label: 'Noodle Foodie', url: '/images/avatars/avatar-1.jpg' },
  { id: 'avatar-2', label: 'Spice Explorer', url: '/images/avatars/avatar-2.jpg' },
  { id: 'avatar-3', label: 'Chef Shiba', url: '/images/avatars/avatar-3.jpg' },
  { id: 'avatar-4', label: 'Boba Beat', url: '/images/avatars/avatar-4.jpg' },
];

export default function ProfilePage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(AVATARS[0].url);
  const [diet, setDiet] = useState('veg');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [city, setCity] = useState('Bengaluru');
  const [address, setAddress] = useState('Indiranagar, Bengaluru');
  const [budget, setBudget] = useState(500);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [mcpToken, setMcpToken] = useState<string | null>(null);
  const [origin, setOrigin] = useState('https://your-app.vercel.app');

  useEffect(() => {
    (async () => {
      setOrigin(window.location.origin);
      let res = await fetch('/api/profile');
      let body = res.ok ? await res.json() : null;
      if (!body?.profile) {
        await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        res = await fetch('/api/profile');
        body = res.ok ? await res.json() : null;
      }
      if (body?.profile) {
        const { profile } = body;
        setDisplayName(profile.display_name ?? '');
        setEmail(profile.email ?? null);
        setAvatarUrl(profile.avatar_url || AVATARS[0].url);
        setDiet(profile.diet);
        setAllergens(profile.allergens ?? []);
        setCity(profile.city);
        setAddress(profile.address);
        setBudget(profile.default_budget);
      }
    })();
  }, []);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        display_name: displayName.trim() || undefined,
        avatar_url: avatarUrl,
        diet,
        allergens,
        city,
        address,
        default_budget: Number(budget),
      }),
    });
    if (res.ok) {
      setSavedMsg('Profile saved! Genie & MCP tools now enforce these constraints.');
      window.dispatchEvent(new Event('twiggy:profile-updated'));
    } else {
      setSavedMsg('Failed to update profile.');
    }
  };

  const generateMcpToken = async () => {
    const res = await fetch('/api/eval/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diet, allergens, city, budget: Number(budget), address }),
    });
    if (res.ok) {
      const data = await res.json();
      setMcpToken(data.token);
    }
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: `${origin}/mcp`,
          headers: {
            Authorization: `Bearer ${mcpToken ?? '<PASTE_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-2">
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] p-5 shadow-[5px_5px_0_#14489B]"
      >
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#14489B]/15 pb-2.5">
          <div className="flex items-center gap-2">
            <img
              src={avatarUrl}
              alt="Profile avatar"
              className="h-10 w-10 rounded-full border-2 border-[#14489B] object-cover"
            />
            <div>
              <h1 className="font-zine text-xl leading-none tracking-wide text-[#14489B]">
                {displayName || 'SAFETY & DELIVERY PROFILE'}
              </h1>
              {email && <p className="font-mono text-[10px] text-[#14489B]/70">{email}</p>}
            </div>
          </div>
          {email ? (
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.dispatchEvent(new Event('twiggy:profile-updated'));
                router.push('/login');
              }}
              className="inline-flex items-center gap-1 rounded-full border-2 border-[#14489B] bg-[#FAF5EA] px-2.5 py-1 font-zine text-[10px] text-[#14489B] hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3 w-3" /> SIGN OUT
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="inline-flex items-center gap-1 rounded-full border-2 border-[#14489B] bg-[#FDB813] px-2.5 py-1 font-zine text-[10px] text-[#14489B]"
            >
              SIGN IN
            </button>
          )}
        </div>

        <div>
          <label className="block font-zine text-xs tracking-wide text-[#14489B]">CHOOSE YOUR AVATAR</label>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {AVATARS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatarUrl(av.url)}
                className={`overflow-hidden rounded-xl border-2 bg-[#FAF5EA] p-0.5 transition ${
                  avatarUrl === av.url
                    ? 'border-[#14489B] ring-2 ring-[#FDB813]'
                    : 'border-[#14489B]/25 opacity-75 hover:opacity-100'
                }`}
              >
                <img src={av.url} alt={av.label} className="aspect-square w-full rounded-lg object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="profile-display-name" className="block font-zine text-xs tracking-wide text-[#14489B]">
            DISPLAY NAME
          </label>
          <input
            id="profile-display-name"
            name="display_name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm font-medium outline-none focus:bg-white"
          />
        </div>

        <div className="hidden">
          <ShieldCheck className="h-4 w-4" />
        </div>

        <div>
          <label className="block font-zine text-xs tracking-wide text-[#14489B]">DIETARY PREFERENCE</label>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DIETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDiet(d)}
                className={`rounded-full border-2 px-3 py-1.5 font-mono text-xs font-bold capitalize transition ${
                  diet === d
                    ? 'border-[#14489B] bg-[#FDB813] text-[#14489B] shadow-[2px_2px_0_#14489B]'
                    : 'border-[#14489B]/35 bg-[#FAF5EA] text-[#16243D] hover:border-[#14489B]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-zine text-xs tracking-wide text-[#14489B]">
            BLOCKED ALLERGENS (OPTIONAL · CODE-ENFORCED)
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {ALLERGENS.map((a) => {
              const active = allergens.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full border-2 px-3 py-1 font-mono text-xs font-bold transition ${
                    active
                      ? 'border-red-600 bg-red-100 text-red-900 shadow-[2px_2px_0_#B91C1C]'
                      : 'border-[#14489B]/35 bg-[#FAF5EA] text-[#16243D] hover:border-[#14489B]'
                  }`}
                >
                  {active ? `✕ ${a}` : a}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-city" className="block font-zine text-xs tracking-wide text-[#14489B]">
              CITY
            </label>
            <select
              id="profile-city"
              name="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm font-medium outline-none focus:bg-white"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="profile-budget" className="block font-zine text-xs tracking-wide text-[#14489B]">
              DEFAULT BUDGET (₹)
            </label>
            <input
              id="profile-budget"
              name="default_budget"
              type="number"
              min={50}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 font-mono text-sm font-bold text-[#14489B] outline-none focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="profile-address" className="block font-zine text-xs tracking-wide text-[#14489B]">
            DELIVERY ADDRESS
          </label>
          <input
            id="profile-address"
            name="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm font-medium outline-none focus:bg-white"
          />
        </div>

        <button
          type="submit"
          className="zine-btn-yellow font-zine inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm tracking-wider"
        >
          <Save className="h-4 w-4" />
          SAVE SAFETY PROFILE
        </button>

        {savedMsg && (
          <p className="rounded-xl border-2 border-emerald-500 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            {savedMsg}
          </p>
        )}
      </form>

      {/* External MCP Client Connector */}
      <div className="space-y-4 rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] p-5 shadow-[5px_5px_0_#14489B]">
        <div className="flex items-center gap-2 border-b-2 border-[#14489B]/15 pb-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#14489B] bg-[#14489B] text-[#FDB813]">
            <KeyRound className="h-4 w-4" />
          </span>
          <h2 className="font-zine text-xl tracking-wide text-[#14489B]">CONNECT EXTERNAL MCP CLIENT</h2>
        </div>
        <p className="text-xs font-medium text-[#16243D]/80">
          Mint a scoped per-user bearer token via <code className="rounded bg-[#FDB813]/25 px-1 font-bold text-[#14489B]">POST /api/eval/token</code>{' '}
          and connect Cursor, Claude Desktop, or MCP Inspector directly to{' '}
          <code className="rounded bg-[#FDB813]/25 px-1 font-bold text-[#14489B]">/mcp</code>.
        </p>

        <button
          type="button"
          onClick={generateMcpToken}
          className="zine-btn-blue font-zine inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs tracking-wider"
        >
          <KeyRound className="h-3.5 w-3.5" />
          MINT SCOPED MCP BEARER TOKEN
        </button>

        {mcpToken && (
          <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-emerald-500 bg-emerald-50 px-3 py-2 font-mono text-xs text-emerald-900">
            <span className="truncate">{mcpToken}</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(mcpToken)}
              className="inline-flex items-center gap-1 rounded-full border border-[#14489B] bg-white px-2.5 py-1 text-[11px] font-bold text-[#14489B]"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between font-zine text-xs tracking-wide text-[#14489B]">
            <span>CURSOR / MCP STREAMABLE HTTP CONFIG</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(mcpSnippet)}
              className="inline-flex items-center gap-1 rounded-full border border-[#14489B] bg-[#FDB813]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#14489B]"
            >
              <Copy className="h-3 w-3" /> Copy JSON
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border-2 border-[#14489B] bg-[#0E3575] p-3 font-mono text-[11px] text-[#FAF5EA]">
            {mcpSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
