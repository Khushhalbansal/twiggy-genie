'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Clock, Minus, Plus, Trash2 } from 'lucide-react';
import { ChiliSticker, TicketBarcode } from '@/components/ZineStickers';
import { getMemberAvatar } from '@/lib/avatars';

interface CartState {
  empty: boolean;
  restaurant: { id: string; name: string; city: string; is_open: boolean } | null;
  items: Array<{
    dish_id: string;
    name: string;
    veg_type: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
  subtotal: number;
  delivery_fee: number;
  total: number;
  eta_minutes: number;
  delivery_address: string;
  over_budget: boolean;
  above_2000: boolean;
}

interface PreviewState {
  confirmation_id: string;
  total: number;
  eta_minutes: number;
  requires_high_value_confirm: boolean;
}

export default function GroupCheckoutPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params.code;

  const [cart, setCart] = useState<CartState | null>(null);
  const [groupTitle, setGroupTitle] = useState('Team Order');
  const [memberCount, setMemberCount] = useState(1);
  const [groupMembers, setGroupMembers] = useState<Array<{ name: string; ready: boolean; avatar: string }>>([]);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{ order_id: string; status: string; eta_minutes: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [quickDishes, setQuickDishes] = useState<Array<{ id: string; name: string; price: number }>>([]);

  const refreshCart = useCallback(async () => {
    const res = await fetch('/api/cart', { cache: 'no-store' });
    if (res.ok) {
      const d = (await res.json()) as CartState;
      setCart(d);
      const count = d.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
      window.dispatchEvent(new CustomEvent('twiggy:cart-updated', { detail: { count } }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const profRes = await fetch('/api/profile');
      const profBody = profRes.ok ? await profRes.json() : null;
      if (!profBody?.profile) {
        await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      }
      if (!active) return;

      const gRes = await fetch(`/api/group/${code}`, { cache: 'no-store' });
      if (gRes.ok) {
        const gData = await gRes.json();
        setGroupTitle(gData.group?.title ?? 'Team Order');
        const rawItems = (gData.items ?? []) as Array<{ member_name?: string; member_avatar_url?: string | null }>;
        const readyList = ((gData.group?.ready_members as string[] | undefined) ?? []).map((r) => r.trim().toLowerCase());
        const mMap = new Map<string, string | null>();
        for (const it of rawItems) {
          const n = (it.member_name ?? 'Guest').trim();
          if (!mMap.has(n) || (!mMap.get(n) && it.member_avatar_url)) mMap.set(n, it.member_avatar_url ?? null);
        }
        setGroupMembers(
          [...mMap.entries()].map(([name, url]) => ({
            name,
            ready: readyList.includes(name.toLowerCase()),
            avatar: getMemberAvatar(name, url),
          })),
        );
        setMemberCount(Math.max(1, mMap.size));
        // Ensure cart holds group items for this member cleanly
        const impRes = await fetch(`/api/group/${code}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'checkout_into_cart' }),
        }).catch(() => null);
        if (impRes && !impRes.ok) {
          const impData = await impRes.json().catch(() => ({}));
          if (active && impData?.error) setMsg(impData.error);
        }
      }
      if (active) await refreshCart();
    };
    init();

    // Poll group status only to update member badges (never auto-bounce into a redirect loop!)
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const gRes = await fetch(`/api/group/${code}`, { cache: 'no-store' });
      if (gRes.ok && active) {
        const gData = await gRes.json();
        const rawItems = (gData.items ?? []) as Array<{ member_name?: string; member_avatar_url?: string | null }>;
        const readyList = ((gData.group?.ready_members as string[] | undefined) ?? []).map((r) => r.trim().toLowerCase());
        const mMap = new Map<string, string | null>();
        for (const it of rawItems) {
          const n = (it.member_name ?? 'Guest').trim();
          if (!mMap.has(n) || (!mMap.get(n) && it.member_avatar_url)) mMap.set(n, it.member_avatar_url ?? null);
        }
        setGroupMembers(
          [...mMap.entries()].map(([name, url]) => ({
            name,
            ready: readyList.includes(name.toLowerCase()),
            avatar: getMemberAvatar(name, url),
          })),
        );
      }
    }, 3000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [code, refreshCart, router]);

  const handleReturnToGroup = async () => {
    await fetch(`/api/group/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reopen_group' }),
    });
    router.push(`/group/${code}`);
  };

  const updateCartQty = async (dishId: string, quantity: number) => {
    setMsg(null);
    setPreview(null);
    await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish_id: dishId, quantity, mode: quantity <= 0 ? 'remove' : 'set' }),
    });
    await refreshCart();
  };

  const handleClearCart = async () => {
    setMsg(null);
    setPreview(null);
    await fetch('/api/cart', { method: 'DELETE' });
    await refreshCart();
  };

  const toggleAddPicker = async () => {
    const next = !showAddPicker;
    setShowAddPicker(next);
    if (!next || !cart?.restaurant?.id) return;
    const res = await fetch(`/api/restaurants/${cart.restaurant.id}/menu`);
    if (res.ok) {
      const d = await res.json();
      setQuickDishes((d.dishes ?? []).slice(0, 8));
    }
  };

  const handleQuickAdd = async (dishId: string) => {
    setMsg(null);
    setPreview(null);
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish_id: dishId, quantity: 1, mode: 'add' }),
    });
    if (!res.ok) {
      const d = await res.json();
      setMsg(d.blocked_reason || d.error || 'Could not add item.');
      return;
    }
    await refreshCart();
  };

  const handlePreviewOrder = async () => {
    setMsg(null);
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'preview' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.message || data.error || 'Could not lock snapshot.');
      return;
    }
    setPreview(data);
    setHighValueAck(false);
  };

  const handlePlaceOrder = async () => {
    if (!preview || placingOrder) return;
    setMsg(null);
    setPlacingOrder(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmation_id: preview.confirmation_id,
          high_value_confirmed: highValueAck,
          over_budget_confirmed: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMsg(data.message || data.error_code || 'Order blocked.');
        return;
      }

      await fetch(`/api/group/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_ordered' }),
      });
      try {
        sessionStorage.removeItem('twiggy_active_group');
        localStorage.removeItem('twiggy_active_group');
        window.dispatchEvent(new Event('twiggy:group-updated'));
      } catch {
        // ignore
      }

      setPlacedOrder({
        order_id: data.order_id,
        status: data.status,
        eta_minutes: data.eta_minutes,
        total: data.total_amount ?? preview.total,
      });
      setPreview(null);
      await refreshCart();
    } finally {
      setPlacingOrder(false);
    }
  };

  const stampText = placedOrder ? 'MANIFESTED!' : preview ? 'LOCKED!' : 'READY!';
  const ticketNumber = placedOrder
    ? `#${placedOrder.order_id.slice(-4)}`
    : preview
      ? `#${preview.confirmation_id.slice(-4).toUpperCase()}`
      : '#042';

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-xl items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 20, rotate: 1.5 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 210, damping: 20 }}
        className="relative w-full max-w-[400px]"
      >
        {/* Diagonal Masking Tape Strips */}
        <div className="zine-tape pointer-events-none absolute -right-5 -top-1 z-20 h-7 w-20 rotate-[32deg]" />
        <div className="zine-tape pointer-events-none absolute -bottom-1 -left-5 z-20 h-7 w-20 rotate-[36deg]" />

        <div className="zine-receipt rounded-sm px-5 py-6 font-mono text-[#14489B] sm:px-6">
          {/* Prominent Return to Group bar (hidden once order is placed & group deleted) */}
          {!placedOrder && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border-2 border-[#14489B] bg-[#FDB813]/35 px-3 py-1.5">
              <button
                type="button"
                onClick={handleReturnToGroup}
                className="font-zine inline-flex items-center gap-1 text-xs tracking-wide text-[#14489B] hover:underline"
              >
                ← RETURN TO GROUP {code.slice(-4)}
              </button>
              <span className="text-[10px] font-bold text-[#14489B]/70">{groupTitle}</span>
            </div>
          )}

          {/* Header */}
          <div className="border-b-2 border-dashed border-[#14489B]/40 pb-2 text-center">
            <h1 className="font-zine text-2xl tracking-wide text-[#14489B]">
              GENIE ORDER TICKET {ticketNumber}
            </h1>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#14489B]/70">
              {cart?.restaurant
                ? `${cart.restaurant.name} · ${cart.restaurant.city}`
                : placedOrder
                  ? `GROUP ORDER ${placedOrder.status}`
                  : 'Loading Group Cart…'}
            </p>
            {groupMembers.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {groupMembers.map((gm) => (
                  <span
                    key={gm.name}
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold ${
                      gm.ready
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-amber-500 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <img src={gm.avatar} alt={gm.name} className="h-3.5 w-3.5 rounded-full object-cover" />
                    <span>{gm.name}</span>
                    <span>{gm.ready ? '· READY' : '· ORDERING…'}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {placedOrder ? (
            <div className="my-4 space-y-2 rounded-xl border-2 border-emerald-600 bg-emerald-50 p-3 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>GROUP ORDER {placedOrder.status}!</span>
              </div>
              <p>
                <strong>Order ID:</strong> {placedOrder.order_id}
              </p>
              <p>
                <strong>Total:</strong> ₹{placedOrder.total} (≈ ₹{Math.round(placedOrder.total / memberCount)}/person)
              </p>
              <p>
                <strong>ETA:</strong> ~{placedOrder.eta_minutes} minutes
              </p>
              <Link href="/orders" className="inline-block font-bold underline">
                Track Live Delivery →
              </Link>
            </div>
          ) : !cart || cart.empty ? (
            <div className="py-6 text-center text-xs text-[#14489B]/75">
              Importing group basket…
            </div>
          ) : (
            <div className="space-y-3 py-3 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <Clock className="h-3 w-3" /> ETA {cart.eta_minutes}m
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleAddPicker}
                    className="inline-flex items-center gap-0.5 rounded-full border border-[#14489B] bg-[#FDB813]/35 px-2.5 py-0.5 text-[10px] font-bold text-[#14489B]"
                  >
                    <Plus className="h-2.5 w-2.5" /> Add Item
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCart}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" /> Clear
                  </button>
                </div>
              </div>

              {showAddPicker && (
                <div className="space-y-1 rounded-lg border-[1.5px] border-[#14489B] bg-[#FAF5EA] p-2">
                  {quickDishes.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleQuickAdd(d.id)}
                      className="flex w-full items-center justify-between rounded bg-white px-2 py-1 text-[10px] hover:bg-[#FDB813]/25"
                    >
                      <span className="truncate font-semibold text-[#16243D]">{d.name}</span>
                      <span className="font-bold text-[#14489B]">+ ₹{d.price}</span>
                    </button>
                  ))}
                </div>
              )}

              <ul className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
                {cart.items.map((item) => (
                  <li
                    key={item.dish_id}
                    className="flex items-center justify-between gap-2 border-b border-dotted border-[#14489B]/25 pb-1.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#16243D]">
                        {item.quantity}x {item.name.toUpperCase()}
                      </div>
                      <div className="text-[10px] text-[#14489B]/70">
                        {item.dish_id} · ₹{item.unit_price}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.dish_id, item.quantity - 1)}
                        className="flex h-5 w-5 items-center justify-center rounded border border-[#14489B] bg-white text-[#14489B]"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                      <span className="w-4 text-center font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.dish_id, item.quantity + 1)}
                        className="flex h-5 w-5 items-center justify-center rounded border border-[#14489B] bg-white text-[#14489B]"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.dish_id, 0)}
                        className="ml-0.5 flex h-5 w-5 items-center justify-center rounded border border-red-400 bg-white text-red-700"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="space-y-0.5 border-t border-dashed border-[#14489B]/40 pt-2 text-[11px] text-[#16243D]">
                <div className="flex justify-between">
                  <span>SUBTOTAL</span>
                  <span>₹{cart.subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>DELIVERY (FREE ≥ ₹399)</span>
                  <span>{cart.delivery_fee === 0 ? 'FREE' : `₹${cart.delivery_fee}`}</span>
                </div>
                <div className="flex justify-between border-t-2 border-[#14489B] pt-1.5 text-sm font-black text-[#14489B]">
                  <span>TOTAL:</span>
                  <span>₹{cart.total}</span>
                </div>
                <p className="text-[10px] text-[#14489B]/75">
                  To: {cart.delivery_address} · ≈ ₹{Math.round(cart.total / memberCount)}/person ({memberCount} ways)
                </p>
              </div>

              {cart.above_2000 && (
                <div className="flex items-start gap-1.5 rounded border border-amber-500 bg-amber-50 p-2 text-[10px] text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>High-value order (&gt; ₹2,000): second confirmation required.</span>
                </div>
              )}

              {!preview ? (
                <button
                  type="button"
                  onClick={handlePreviewOrder}
                  className="zine-btn-blue font-zine w-full rounded-full py-2.5 text-xs tracking-wider"
                >
                  PREVIEW &amp; LOCK TICKET
                </button>
              ) : (
                <div className="space-y-2 rounded-lg border-2 border-emerald-600 bg-emerald-50/90 p-2">
                  <div className="flex items-center justify-between text-[10px] font-bold text-emerald-900">
                    <span>SNAPSHOT LOCKED</span>
                    <span className="truncate pl-2 text-[9px]">{preview.confirmation_id}</span>
                  </div>
                  {preview.requires_high_value_confirm && (
                    <label className="flex cursor-pointer items-start gap-1.5 rounded bg-white p-1.5 text-[10px] text-amber-900 ring-1 ring-amber-400">
                      <input
                        type="checkbox"
                        checked={highValueAck}
                        onChange={(e) => setHighValueAck(e.target.checked)}
                        className="mt-0.5 accent-[#14489B]"
                      />
                      <span>I explicitly confirm ₹{preview.total} (&gt; ₹2,000).</span>
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={placingOrder || (preview.requires_high_value_confirm && !highValueAck)}
                    className="zine-btn-yellow font-zine w-full rounded-full py-2.5 text-xs tracking-wider disabled:opacity-40"
                  >
                    {placingOrder ? 'PLACING ORDER…' : `CONFIRM & PLACE ORDER (₹${preview.total})`}
                  </button>
                </div>
              )}

              {msg && (
                <div className="rounded border border-red-400 bg-red-50 px-2 py-1.5 text-[10px] font-semibold text-red-800">
                  {msg}
                </div>
              )}
            </div>
          )}

          {/* Footer: Order Status + Stamp + Chilies + Barcode */}
          <div className="relative mt-2 border-t-2 border-dashed border-[#14489B]/40 pt-3">
            <div className="flex items-end justify-between gap-2">
              <div className="text-[10px] leading-tight">
                <div className="font-bold uppercase text-[#14489B]">ORDER STATUS:</div>
                <div className="font-semibold text-slate-700">
                  {placedOrder ? `${placedOrder.status} · MAGIC WOK!` : preview ? 'LOCKED & READY!' : 'COOKING IN THE MAGIC WOK!'}
                </div>
              </div>
              <motion.div
                key={stampText}
                initial={{ scale: 2, rotate: -26, opacity: 0 }}
                animate={{ scale: 1, rotate: -12, opacity: 0.92 }}
                transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-[2.5px] border-double border-[#14489B] bg-[#FAF5EA]/85 text-center"
              >
                <span className="font-zine text-[10px] leading-none tracking-wider text-[#14489B]">{stampText}</span>
                <span className="mt-0.5 text-[7px] font-bold uppercase text-[#14489B]/70">MCP SAFE</span>
              </motion.div>
            </div>
            <div className="mt-2.5 flex items-center justify-center gap-2">
              <ChiliSticker className="h-6 w-6" />
              <TicketBarcode className="h-8 w-36" />
              <ChiliSticker className="h-6 w-6" flip />
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
