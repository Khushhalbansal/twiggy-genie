'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Copy, ShieldAlert, ShoppingCart, Users } from 'lucide-react';

interface GroupDish {
  id: string;
  name: string;
  price: number;
  veg_type: string;
  allergens: string[];
  spice_level: number;
}

interface GroupItem {
  id: string;
  member_name: string;
  member_allergens: string[];
  dish_id: string;
  quantity: number;
  dishes: GroupDish;
}

export default function GroupOrderPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params.code;
  const isNew = code === 'new';

  const [title, setTitle] = useState('Team Dinner');
  const [restaurantId, setRestaurantId] = useState('R001');
  const [group, setGroup] = useState<{ code: string; title: string; restaurants: { id: string; name: string; city: string } } | null>(null);
  const [items, setItems] = useState<GroupItem[]>([]);
  const [menu, setMenu] = useState<GroupDish[]>([]);
  const [unionAllergens, setUnionAllergens] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [memberName, setMemberName] = useState('Aarav');
  const [memberAllergens, setMemberAllergens] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const ensureAuth = async () => {
    const res = await fetch('/api/profile');
    const body = res.ok ? await res.json() : null;
    if (!body?.profile) {
      await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    }
  };

  const loadGroup = useCallback(async () => {
    if (isNew) return;
    const res = await fetch(`/api/group/${code}`);
    if (res.ok) {
      const d = await res.json();
      setGroup(d.group);
      setItems(d.items ?? []);
      setMenu(d.menu ?? []);
      setUnionAllergens(d.union_allergens ?? []);
      setTotal(d.total ?? 0);
    }
  }, [code, isNew]);

  useEffect(() => {
    ensureAuth().then(loadGroup);
  }, [loadGroup]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await ensureAuth();
    const res = await fetch('/api/group', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, restaurant_id: restaurantId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Could not create group order.');
      return;
    }
    router.push(data.share_path);
  };

  const handleAddItem = async (dishId: string) => {
    setMsg(null);
    const allergens = memberAllergens
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch(`/api/group/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ member_name: memberName || 'Guest', member_allergens: allergens, dish_id: dishId, quantity: 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Blocked by allergen guardrail.');
      return;
    }
    await loadGroup();
  };

  const handleHostCheckout = async () => {
    setMsg(null);
    await ensureAuth();
    const res = await fetch(`/api/group/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'checkout_into_cart' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Failed to import into host cart.');
      return;
    }
    if (data.blocked_items?.length) {
      setMsg(`Imported safe items; blocked for host profile: ${data.blocked_items.join('; ')}`);
      return;
    }
    router.push('/');
  };

  if (isNew) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <form onSubmit={handleCreate} className="space-y-4 rounded-2xl border border-slate-900/10 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#EA580C]" />
            <h1 className="font-display text-lg font-bold text-slate-900">Start a Shareable Group Order</h1>
          </div>
          <p className="text-xs text-slate-500">
            Share the generated link with friends — each person adds dishes safely checked against their own allergens.
          </p>
          <div>
            <label htmlFor="group-title" className="block text-xs font-semibold text-slate-700">Group Title</label>
            <input id="group-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="group-restaurant-id" className="block text-xs font-semibold text-slate-700">Restaurant ID (e.g. R001..R120)</label>
            <input id="group-restaurant-id" name="restaurant_id" value={restaurantId} onChange={(e) => setRestaurantId(e.target.value.toUpperCase())} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm" />
          </div>
          {msg && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{msg}</p>}
          <button type="submit" className="w-full rounded-xl bg-[#EA580C] py-2.5 text-sm font-semibold text-white hover:bg-orange-700">
            Create Group Link
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-900/10 bg-white p-4 shadow-xs">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900">
            {group?.title ?? 'Group Order'} · <span className="font-mono text-[#EA580C]">{code}</span>
          </h1>
          <p className="text-xs text-slate-500">
            {group?.restaurants ? `${group.restaurants.name} (${group.restaurants.city})` : 'Loading...'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(window.location.href)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <Copy className="h-3.5 w-3.5" /> Copy Share Link
          </button>
          <button
            type="button"
            onClick={handleHostCheckout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
          >
            <ShoppingCart className="h-3.5 w-3.5" /> Host Checkout (₹{total})
          </button>
        </div>
      </div>

      {unionAllergens.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          <span>Group allergen shield active: {unionAllergens.join(', ')}</span>
        </div>
      )}

      {msg && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{msg}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-slate-900/10 bg-white p-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              id="group-member-name"
              name="member_name"
              aria-label="Your name"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Your name"
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
            />
            <input
              id="group-member-allergens"
              name="member_allergens"
              aria-label="Your allergens"
              value={memberAllergens}
              onChange={(e) => setMemberAllergens(e.target.value)}
              placeholder="Your allergens (e.g. peanut, dairy)"
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {menu.slice(0, 15).map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{d.name}</p>
                  <p className="font-mono text-[10px] text-slate-500">
                    {d.veg_type} · spice {d.spice_level}/5 {d.allergens.length ? `· allergens: ${d.allergens.join(', ')}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddItem(d.id)}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-[11px] font-semibold text-white hover:bg-[#EA580C]"
                >
                  + ₹{d.price}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-900/10 bg-white p-4 lg:col-span-5">
          <h2 className="font-display text-sm font-bold text-slate-900">Group Basket ({items.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {items.length === 0 ? (
              <p className="text-slate-400">No dishes added yet.</p>
            ) : (
              items.map((item) => (
                <div key={item.id} className="flex justify-between rounded-lg border border-slate-100 px-3 py-2">
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.quantity}x {item.dishes?.name}
                    </p>
                    <p className="text-[10px] text-slate-500">Added by {item.member_name}</p>
                  </div>
                  <span className="font-mono font-semibold">₹{(item.dishes?.price ?? 0) * item.quantity}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
