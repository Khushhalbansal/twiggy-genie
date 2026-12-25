'use client';

import { useEffect, useState } from 'react';
import { Copy, KeyRound, Save, ShieldCheck } from 'lucide-react';

const ALLERGENS = ['dairy', 'egg', 'gluten', 'peanut', 'shellfish', 'soy', 'tree_nut'];
const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'];

export default function ProfilePage() {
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
      body: JSON.stringify({ diet, allergens, city, address, default_budget: Number(budget) }),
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
      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-slate-900/10 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <h1 className="font-display text-lg font-bold text-slate-900">Safety & Delivery Profile</h1>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Dietary Preference</label>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DIETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDiet(d)}
                className={`rounded-xl border px-3 py-2 font-mono text-xs font-medium capitalize ${
                  diet === d ? 'border-[#EA580C] bg-orange-50 text-[#EA580C]' : 'border-slate-200 text-slate-600'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Blocked Allergens (Code-Enforced)</label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {ALLERGENS.map((a) => {
              const active = allergens.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full border px-3 py-1 font-mono text-xs ${
                    active ? 'border-red-300 bg-red-50 font-semibold text-red-800' : 'border-slate-200 text-slate-600'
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
            <label htmlFor="profile-city" className="block text-xs font-semibold text-slate-700">City</label>
            <select
              id="profile-city"
              name="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="profile-budget" className="block text-xs font-semibold text-slate-700">Default Budget (₹)</label>
            <input
              id="profile-budget"
              name="default_budget"
              type="number"
              min={50}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="profile-address" className="block text-xs font-semibold text-slate-700">Delivery Address</label>
          <input
            id="profile-address"
            name="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Save className="h-4 w-4" />
          Save Safety Profile
        </button>

        {savedMsg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{savedMsg}</p>}
      </form>

      {/* External MCP Client Connector */}
      <div className="space-y-4 rounded-2xl border border-slate-900/10 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#EA580C]" />
          <h2 className="font-display text-lg font-bold text-slate-900">Connect External MCP Client</h2>
        </div>
        <p className="text-xs text-slate-600">
          Mint a scoped per-user bearer token via <code className="rounded bg-slate-100 px-1">POST /api/eval/token</code>{' '}
          and connect Cursor, Claude Desktop, or MCP Inspector directly to{' '}
          <code className="rounded bg-slate-100 px-1">/mcp</code>.
        </p>

        <button
          type="button"
          onClick={generateMcpToken}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Mint Scoped MCP Bearer Token
        </button>

        {mcpToken && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-mono text-xs text-emerald-900">
            <span className="truncate">{mcpToken}</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(mcpToken)}
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Cursor / MCP Streamable HTTP Config</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(mcpSnippet)}
              className="inline-flex items-center gap-1 text-[11px] text-[#EA580C]"
            >
              <Copy className="h-3 w-3" /> Copy JSON
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-slate-100">{mcpSnippet}</pre>
        </div>
      </div>
    </div>
  );
}
