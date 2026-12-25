'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  Lightbulb,
  Minus,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { GroupPersonalGenie } from '@/components/GroupPersonalGenie';
import { getMemberAvatar } from '@/lib/avatars';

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
  member_avatar_url?: string | null;
  dish_id: string;
  quantity: number;
  dishes: GroupDish;
}

interface GroupedBasketRow {
  key: string;
  item_ids: string[];
  member_name: string;
  dish_id: string;
  dish_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export default function GroupOrderPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params.code;
  const isNew = code === 'new';

  const [title, setTitle] = useState('Team Dinner');
  const [restaurantId, setRestaurantId] = useState('R001');
  const [group, setGroup] = useState<{
    code: string;
    title: string;
    host_user_id?: string;
    ready_members?: string[];
    restaurants: { id: string; name: string; city: string };
  } | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState<string | null>(null);
  const [readyMembers, setReadyMembers] = useState<string[]>([]);
  const [items, setItems] = useState<GroupItem[]>([]);
  const [menu, setMenu] = useState<GroupDish[]>([]);
  const [unionAllergens, setUnionAllergens] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [memberName, setMemberName] = useState('Aarav');
  const [memberAllergens, setMemberAllergens] = useState('');
  const [menuQuery, setMenuQuery] = useState('');
  const [vegFilter, setVegFilter] = useState(false);
  const [autoSplit, setAutoSplit] = useState(true);
  const [allowMixedDiet, setAllowMixedDiet] = useState(true);
  const [copied, setCopied] = useState(false);
  const [centerTab, setCenterTab] = useState<'genie' | 'menu'>('genie');
  const [msg, setMsg] = useState<{ text: string; tone: 'error' | 'ok' } | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);

  const ensureAuth = async () => {
    const res = await fetch('/api/profile');
    const body = res.ok ? await res.json() : null;
    if (body?.profile) {
      setCurrentUserId(body.profile.id);
      if (body.profile.display_name && body.profile.display_name !== 'Guest Explorer') {
        setMemberName(body.profile.display_name);
      }
      return;
    }
    const demoRes = await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const demoBody = demoRes.ok ? await demoRes.json() : null;
    if (demoBody?.profile?.id) setCurrentUserId(demoBody.profile.id);
  };

  const loadGroup = useCallback(async () => {
    if (isNew) return;
    const res = await fetch(`/api/group/${code}`, { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setGroup(d.group);
      setItems(d.items ?? []);
      setMenu(d.menu ?? []);
      setUnionAllergens(d.union_allergens ?? []);
      setTotal(d.total ?? 0);
      setReadyMembers(d.group?.ready_members ?? []);
      // Redirect ALL team members simultaneously to the shared checkout receipt page
      if (d.group?.status === 'CHECKOUT') {
        router.push(`/group/${code}/checkout`);
      }
    }
  }, [code, isNew, router]);

  useEffect(() => {
    if (!isNew && code) {
      try {
        localStorage.setItem('twiggy_active_group', code);
        sessionStorage.setItem('twiggy_active_group', code);
        window.dispatchEvent(new Event('twiggy:group-updated'));
      } catch {
        // ignore storage errors
      }
    }
  }, [code, isNew]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const res = await fetch('/api/profile');
      const body = res.ok ? await res.json() : null;
      if (!active) return;
      if (body?.profile) {
        setCurrentUserId(body.profile.id);
        setCurrentAvatarUrl(body.profile.avatar_url ?? null);
        if (body.profile.display_name && body.profile.display_name !== 'Guest Explorer') {
          setMemberName(body.profile.display_name);
        }
      } else {
        const demoRes = await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const demoBody = demoRes.ok ? await demoRes.json() : null;
        if (active && demoBody?.profile?.id) setCurrentUserId(demoBody.profile.id);
      }
      if (active) await loadGroup();
    };
    init();
    if (isNew) return;
    // Live-sync teammate additions without manual page refresh
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadGroup();
    }, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [loadGroup, isNew]);

  // Group duplicate (member_name, dish_id) items into clean single rows
  const groupedBasket = useMemo<GroupedBasketRow[]>(() => {
    const map = new Map<string, GroupedBasketRow>();
    for (const item of items) {
      const key = `${item.member_name.toLowerCase()}::${item.dish_id}`;
      const price = item.dishes?.price ?? 0;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        existing.line_total = existing.quantity * price;
        existing.item_ids.push(item.id);
      } else {
        map.set(key, {
          key,
          item_ids: [item.id],
          member_name: item.member_name,
          dish_id: item.dish_id,
          dish_name: item.dishes?.name ?? item.dish_id,
          unit_price: price,
          quantity: item.quantity,
          line_total: item.quantity * price,
        });
      }
    }
    return [...map.values()];
  }, [items]);

  const members = useMemo(() => {
    const set = new Set<string>();
    for (const i of items) {
      if (i.member_name?.trim()) set.add(i.member_name.trim());
    }
    return [...set];
  }, [items]);

  const memberAvatarMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const i of items) {
      if (i.member_name?.trim() && i.member_avatar_url) {
        map.set(i.member_name.trim().toLowerCase(), i.member_avatar_url);
      }
    }
    return map;
  }, [items]);

  const filteredMenu = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    return menu.filter((d) => {
      if (vegFilter && d.veg_type !== 'veg') return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.veg_type.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menu, menuQuery, vegFilter]);

  const totalQty = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const deliveryFee = total <= 0 ? 0 : total >= 399 ? 0 : 30;
  const grandTotal = total + deliveryFee;
  const splitWays = Math.max(1, members.length);
  const perPerson = Math.round(grandTotal / splitWays);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setMsg({ text: 'Could not copy link. Copy it from the address bar.', tone: 'error' });
    }
  };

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
      setMsg({ text: data.error || 'Could not create group order.', tone: 'error' });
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
      body: JSON.stringify({
        member_name: memberName.trim() || 'Guest',
        member_allergens: allergens,
        dish_id: dishId,
        quantity: 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ text: data.error || 'Blocked by group allergen guardrail.', tone: 'error' });
      return;
    }
    setMsg({ text: `Added to shared basket as ${memberName.trim() || 'Guest'}!`, tone: 'ok' });
    await loadGroup();
  };

  const handleUpdateGroupItem = async (row: GroupedBasketRow, nextQty: number) => {
    setMsg(null);
    if (nextQty <= 0) {
      await Promise.all(
        row.item_ids.map((id) =>
          fetch(`/api/group/${code}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update_item', item_id: id, quantity: 0 }),
          }),
        ),
      );
    } else {
      await fetch(`/api/group/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_item', item_id: row.item_ids[0], quantity: nextQty }),
      });
    }
    await loadGroup();
  };

  const handleToggleReady = async () => {
    const name = memberName.trim() || 'Guest';
    const res = await fetch(`/api/group/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_ready', member_name: name }),
    });
    if (res.ok) {
      const data = await res.json();
      setReadyMembers(data.ready_members ?? []);
    }
  };

  const handleGroupCheckout = async () => {
    setMsg(null);
    setCheckingOut(true);
    try {
      await ensureAuth();
      const res = await fetch(`/api/group/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'checkout_into_cart' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ text: data.error || 'Failed to import into checkout cart.', tone: 'error' });
        return;
      }
      if (data.blocked_items?.length) {
        setMsg({ text: `Some items blocked for safety: ${data.blocked_items.join('; ')}`, tone: 'error' });
        return;
      }
      try {
        localStorage.setItem('twiggy_active_group', code);
        sessionStorage.setItem('twiggy_active_group', code);
        window.dispatchEvent(new Event('twiggy:group-updated'));
      } catch {
        // ignore storage errors
      }
      router.push(`/group/${code}/checkout`);
    } finally {
      setCheckingOut(false);
    }
  };

  const activeMemberName = memberName.trim() || 'Guest';
  const isMemberReady = (name: string) =>
    readyMembers.some((r) => r.trim().toLowerCase() === name.trim().toLowerCase());
  const isMeReady = isMemberReady(activeMemberName);
  const allReady = members.length > 0 && members.every((m) => isMemberReady(m));
  const isCreator = Boolean(group?.host_user_id && currentUserId && group.host_user_id === currentUserId);

  if (isNew) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] p-6 shadow-[5px_5px_0_#14489B]"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#14489B] bg-[#FDB813] text-[#14489B]">
              <Users className="h-5 w-5" />
            </span>
            <h1 className="font-zine text-2xl tracking-wide text-[#14489B]">START GROUP ORDER</h1>
          </div>
          <p className="text-xs font-medium text-[#16243D]/75">
            Share the generated link with teammates — everyone adds dishes in real time, and allergies stay shielded across the whole group.
          </p>
          <div>
            <label htmlFor="group-title" className="block font-zine text-xs tracking-wide text-[#14489B]">
              GROUP TITLE
            </label>
            <input
              id="group-title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 text-sm font-medium outline-none focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="group-restaurant-id" className="block font-zine text-xs tracking-wide text-[#14489B]">
              RESTAURANT ID (E.G. R001..R120)
            </label>
            <input
              id="group-restaurant-id"
              name="restaurant_id"
              value={restaurantId}
              onChange={(e) => setRestaurantId(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded-xl border-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 font-mono text-sm font-bold text-[#14489B] outline-none focus:bg-white"
            />
          </div>
          {msg && (
            <p className="rounded-xl border-2 border-red-400 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              {msg.text}
            </p>
          )}
          <button
            type="submit"
            className="zine-btn-yellow font-zine w-full rounded-full py-2.5 text-base tracking-wider"
          >
            CREATE GROUP LINK ✦
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      {/* Top Group Hub Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] px-4 py-3 shadow-[4px_4px_0_#14489B]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-zine text-xl tracking-wide text-[#14489B] sm:text-2xl">
              {group?.title ?? 'GROUP ORDER'}
            </h1>
            <span className="rounded-full border-2 border-[#14489B] bg-[#FDB813] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#14489B]">
              {code}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
              LIVE SYNC
            </span>
          </div>
          <p className="mt-0.5 text-xs font-medium text-[#16243D]/70">
            {group?.restaurants ? `${group.restaurants.name} (${group.restaurants.city})` : 'Loading restaurant...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#14489B] px-3.5 py-1.5 font-zine text-xs tracking-wide transition ${
              copied ? 'bg-emerald-600 text-white' : 'bg-[#FFFDF8] text-[#14489B] hover:bg-[#FDB813]/30'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'LINK COPIED!' : 'COPY SHARE LINK'}
          </button>
          <button
            type="button"
            onClick={handleToggleReady}
            className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#14489B] px-3.5 py-1.5 font-zine text-xs tracking-wide transition ${
              isMeReady ? 'bg-emerald-600 text-white' : 'bg-[#FFFDF8] text-[#14489B] hover:bg-emerald-50'
            }`}
          >
            {isMeReady ? '🟢 READY TO ORDER!' : "MARK I'M READY"}
          </button>
          <button
            type="button"
            onClick={handleGroupCheckout}
            disabled={checkingOut || items.length === 0 || !allReady}
            title={!allReady ? 'Everyone must mark READY before proceeding' : isCreator ? 'Proceed to group checkout' : 'All ready!'}
            className="zine-btn-yellow font-zine inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs tracking-wide disabled:opacity-45"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {checkingOut
              ? 'IMPORTING…'
              : allReady
                ? `PROCEED ORDER (₹${grandTotal})`
                : `WAITING (${readyMembers.length}/${Math.max(1, members.length)} READY)`}
          </button>
        </div>
      </div>

      {unionAllergens.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border-2 border-amber-500 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 shadow-[2.5px_2.5px_0_rgba(245,158,11,0.35)]">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Group allergen shield active: {unionAllergens.join(', ')}</span>
        </div>
      )}

      {msg && (
        <div
          className={`rounded-xl border-2 px-3 py-2 text-xs font-semibold ${
            msg.tone === 'error'
              ? 'border-red-400 bg-red-50 text-red-800'
              : 'border-emerald-500 bg-emerald-50 text-emerald-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* 3-Column Group Hub matching Reference Layout in Marigold / Cobalt / Cream Zine Theme */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN — Members + Quick Prompts + Controls */}
        <div className="space-y-4 lg:col-span-3">
          {/* Group Members */}
          <div className="overflow-hidden rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] shadow-[4px_4px_0_#14489B]">
            <div className="flex items-center gap-2 border-b-2 border-[#14489B] bg-[#FDB813] px-3 py-2 font-zine text-sm tracking-wide text-[#14489B]">
              <Users className="h-4 w-4" />
              GROUP MEMBERS ({members.length})
            </div>
            <div className="grid grid-cols-2 gap-2 p-3">
              {members.length === 0 ? (
                <p className="col-span-2 text-center text-[11px] font-medium text-[#14489B]/70">
                  Add a dish to join this group!
                </p>
              ) : (
                members.map((m) => {
                  const ready = isMemberReady(m);
                  const isMe = m.trim().toLowerCase() === activeMemberName.toLowerCase();
                  const savedForMember = memberAvatarMap.get(m.trim().toLowerCase()) ?? (isMe ? currentAvatarUrl : null);
                  const avatarSrc = getMemberAvatar(m, savedForMember);
                  return (
                    <div
                      key={m}
                      className={`rounded-xl border-2 p-2 text-center shadow-[2px_2px_0_rgba(20,72,155,0.18)] ${
                        ready ? 'border-emerald-600 bg-emerald-50' : 'border-[#14489B] bg-[#FAF5EA]'
                      }`}
                    >
                      <img
                        src={avatarSrc}
                        alt={m}
                        className="mx-auto mb-1 h-10 w-10 rounded-full border-2 border-[#14489B] bg-[#FFFDF8] object-cover"
                      />
                      <div className="truncate text-[11px] font-bold text-[#14489B]">{m}</div>
                      <div
                        className={`mt-0.5 font-mono text-[9px] font-bold ${
                          ready ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {ready ? 'READY 🟢' : 'ORDERING…'}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Filters / Prompts */}
          <div className="overflow-hidden rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] shadow-[4px_4px_0_#14489B]">
            <div className="flex items-center gap-2 border-b-2 border-[#14489B] bg-[#14489B] px-3 py-2 font-zine text-sm tracking-wide text-[#FDB813]">
              <Lightbulb className="h-4 w-4" />
              QUICK FILTERS
            </div>
            <div className="flex flex-wrap gap-1.5 p-3">
              <button
                type="button"
                onClick={() => setVegFilter((v) => !v)}
                className={`rounded-full border-[1.5px] border-[#14489B] px-2.5 py-1 text-[11px] font-bold transition ${
                  vegFilter ? 'bg-[#14489B] text-[#FDB813]' : 'bg-[#FAF5EA] text-[#14489B] hover:bg-[#FDB813]/30'
                }`}
              >
                {vegFilter ? '✓ Veg only' : 'Veg only'}
              </button>
              {['Paneer', 'Biryani', 'Combo', 'Dosa'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setMenuQuery((cur) => (cur === term ? '' : term))}
                  className={`rounded-full border-[1.5px] border-[#14489B] px-2.5 py-1 text-[11px] font-bold transition ${
                    menuQuery === term ? 'bg-[#FDB813] text-[#14489B]' : 'bg-[#FFFDF8] text-[#14489B] hover:bg-[#FDB813]/25'
                  }`}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Controls */}
          <div className="overflow-hidden rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] shadow-[4px_4px_0_#14489B]">
            <div className="flex items-center gap-2 border-b-2 border-[#14489B] bg-[#FAF5EA] px-3 py-2 font-zine text-sm tracking-wide text-[#14489B]">
              <Settings className="h-4 w-4" />
              GROUP CONTROLS
            </div>
            <div className="space-y-2.5 p-3 text-xs font-semibold text-[#16243D]">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>Auto-Split Bill</span>
                <input
                  type="checkbox"
                  checked={autoSplit}
                  onChange={(e) => setAutoSplit(e.target.checked)}
                  className="h-4 w-4 accent-[#14489B]"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>Allow Mixed Diets</span>
                <input
                  type="checkbox"
                  checked={allowMixedDiet}
                  onChange={(e) => setAllowMixedDiet(e.target.checked)}
                  className="h-4 w-4 accent-[#14489B]"
                />
              </label>
              <p className="text-[10px] font-medium text-[#14489B]/75">
                Allergen shield always stays ON for every member.
              </p>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN — Group Order Room (Member Entry + Live Activity + Menu Picker) */}
        <div className="overflow-hidden rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] shadow-[4px_4px_0_#14489B] lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#14489B] bg-[#14489B] px-4 py-2.5 text-white">
            <span className="font-zine inline-flex items-center gap-2 text-sm tracking-wide text-[#FDB813]">
              <Sparkles className="h-4 w-4" />
              TWIGGY GENIE · GROUP ROOM {code}
            </span>
            <span className="rounded-full bg-[#FDB813] px-2 py-0.5 font-mono text-[9px] font-bold text-[#14489B]">
              Mixed-Diet OK
            </span>
          </div>

          <div className="space-y-3 bg-[#FAF5EA]/70 p-3.5">
            {/* Welcome Genie Bubble */}
            <div className="rounded-xl border-2 border-[#14489B] bg-[#FDB813]/20 px-3 py-2 text-xs text-[#16243D]">
              <span className="font-zine text-[11px] tracking-wide text-[#14489B]">AI GENIE: </span>
              Enter your name &amp; allergies below, then tap any dish to drop it into the shared basket! Teammates can order veg or nonveg freely.
            </div>

            {/* Member & Allergen Inputs */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="group-member-name" className="block font-zine text-[10px] tracking-wide text-[#14489B]">
                  YOUR NAME
                </label>
                <input
                  id="group-member-name"
                  name="member_name"
                  aria-label="Your name"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Your name"
                  className="mt-0.5 w-full rounded-xl border-2 border-[#14489B] bg-white px-3 py-1.5 text-xs font-medium outline-none"
                />
              </div>
              <div>
                <label htmlFor="group-member-allergens" className="block font-zine text-[10px] tracking-wide text-[#14489B]">
                  YOUR ALLERGENS (OPTIONAL)
                </label>
                <input
                  id="group-member-allergens"
                  name="member_allergens"
                  aria-label="Your allergens"
                  value={memberAllergens}
                  onChange={(e) => setMemberAllergens(e.target.value)}
                  placeholder="e.g. peanut, dairy"
                  className="mt-0.5 w-full rounded-xl border-2 border-[#14489B] bg-white px-3 py-1.5 text-xs font-medium outline-none"
                />
              </div>
            </div>

            {/* Toggle: Personal Genie Chat (default) vs Browse Menu */}
            <div className="grid grid-cols-2 gap-1.5 rounded-full border-2 border-[#14489B] bg-white p-1">
              <button
                type="button"
                onClick={() => setCenterTab('genie')}
                className={`rounded-full py-1 font-zine text-xs tracking-wide transition ${
                  centerTab === 'genie' ? 'bg-[#FDB813] text-[#14489B]' : 'text-[#14489B]/70 hover:bg-[#FAF5EA]'
                }`}
              >
                MY GENIE CHAT ✨
              </button>
              <button
                type="button"
                onClick={() => setCenterTab('menu')}
                className={`rounded-full py-1 font-zine text-xs tracking-wide transition ${
                  centerTab === 'menu' ? 'bg-[#14489B] text-[#FDB813]' : 'text-[#14489B]/70 hover:bg-[#FAF5EA]'
                }`}
              >
                BROWSE MENU
              </button>
            </div>

            {centerTab === 'genie' ? (
              <GroupPersonalGenie
                code={code}
                memberName={memberName}
                memberAllergens={memberAllergens}
                onBasketUpdated={loadGroup}
              />
            ) : (
              <>
                {/* Menu Search */}
                <div className="flex items-center gap-2 rounded-full border-2 border-[#14489B] bg-white px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-[#14489B]" />
                  <input
                    value={menuQuery}
                    onChange={(e) => setMenuQuery(e.target.value)}
                    placeholder="Search dishes in this restaurant..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>

                {/* Menu List */}
                <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                  {filteredMenu.slice(0, 20).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#14489B]/40 bg-white px-3 py-2 text-xs transition hover:border-[#14489B] hover:shadow-[2px_2px_0_#14489B]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              d.veg_type === 'veg' ? 'bg-emerald-600' : d.veg_type === 'egg' ? 'bg-amber-500' : 'bg-red-600'
                            }`}
                          />
                          <p className="truncate font-bold text-[#16243D]">{d.name}</p>
                        </div>
                        <p className="font-mono text-[10px] text-[#14489B]/70">
                          {d.veg_type} · spice {d.spice_level}/5
                          {d.allergens.length ? ` · allergens: ${d.allergens.join(', ')}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddItem(d.id)}
                        className="zine-btn-blue shrink-0 rounded-full px-3 py-1 font-mono text-[11px] font-bold"
                      >
                        + ₹{d.price}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN — Shared Group Basket (Grouped Items + Split Bill + Checkout) */}
        <div className="overflow-hidden rounded-2xl border-[2.5px] border-[#14489B] bg-[#FFFDF8] shadow-[4px_4px_0_#14489B] lg:col-span-4">
          <div className="border-b-2 border-[#14489B] bg-[#FDB813] px-4 py-2.5">
            <div className="flex items-center gap-2 font-zine text-base tracking-wide text-[#14489B]">
              <ShoppingCart className="h-4 w-4" />
              SHARED GROUP BASKET
            </div>
            <div className="font-mono text-[10px] font-bold text-[#14489B]/80">
              {members.length} Members · {totalQty} {totalQty === 1 ? 'Item' : 'Items'}
            </div>
          </div>

          <div className="space-y-3 p-3.5">
            {groupedBasket.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-[#14489B]/30 bg-[#FAF5EA] py-8 text-center text-xs font-medium text-[#14489B]/70">
                No dishes added yet. Share the link or add from the menu!
              </div>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
                {groupedBasket.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#14489B]/35 bg-[#FAF5EA] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-[#16243D]">
                        {row.quantity}× {row.dish_name}
                      </p>
                      <p className="font-mono text-[10px] text-[#14489B]/75">
                        {row.member_name} · ₹{row.line_total}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleUpdateGroupItem(row, row.quantity - 1)}
                        aria-label={`Decrease ${row.dish_name}`}
                        className="flex h-5 w-5 items-center justify-center rounded border border-[#14489B] bg-white text-[#14489B] hover:bg-[#FDB813]/30"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                      <span className="w-4 text-center font-mono text-[11px] font-bold">{row.quantity}</span>
                      <button
                        type="button"
                        onClick={() => handleUpdateGroupItem(row, row.quantity + 1)}
                        aria-label={`Increase ${row.dish_name}`}
                        className="flex h-5 w-5 items-center justify-center rounded border border-[#14489B] bg-white text-[#14489B] hover:bg-[#FDB813]/30"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateGroupItem(row, 0)}
                        aria-label={`Remove ${row.dish_name}`}
                        className="ml-0.5 flex h-5 w-5 items-center justify-center rounded border border-red-400 bg-white text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1 rounded-xl border-2 border-[#14489B] bg-[#FDB813]/20 p-3 font-mono text-xs text-[#16243D]">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>₹{total}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery (Free ≥ ₹399):</span>
                <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
              </div>
              <div className="flex justify-between border-t-2 border-[#14489B] pt-1.5 text-sm font-black text-[#14489B]">
                <span>Total:</span>
                <span>
                  ₹{grandTotal}
                  {autoSplit && grandTotal > 0 ? (
                    <span className="ml-1 text-[10px] font-bold">
                      (₹{perPerson} / person · {splitWays} ways)
                    </span>
                  ) : null}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGroupCheckout}
              disabled={checkingOut || items.length === 0}
              className="zine-btn-yellow font-zine w-full rounded-full py-2.5 text-sm tracking-wider disabled:opacity-45"
            >
              {checkingOut ? 'IMPORTING TO CHECKOUT…' : `ORDER FOR GROUP • ₹${grandTotal} →`}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAutoSplit((v) => !v)}
                className="rounded-full border-2 border-[#14489B] bg-white py-1.5 font-zine text-[11px] tracking-wide text-[#14489B] transition hover:bg-[#FDB813]/25"
              >
                {autoSplit ? 'SPLIT BILL ON' : 'SPLIT BILL OFF'}
              </button>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className={`inline-flex items-center justify-center gap-1 rounded-full border-2 border-[#14489B] py-1.5 font-zine text-[11px] tracking-wide transition ${
                  copied ? 'bg-emerald-600 text-white' : 'bg-white text-[#14489B] hover:bg-[#FDB813]/25'
                }`}
              >
                {copied ? <Check className="h-3 w-3" /> : <UserPlus className="h-3 w-3" />}
                {copied ? 'COPIED!' : '+ INVITE'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
