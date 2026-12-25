'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';

interface OrderItem {
  dish_id: string;
  dish_name: string;
  quantity: number;
  unit_price: number;
}

interface OrderRecord {
  id: string;
  restaurant_name: string;
  status: string;
  can_cancel: boolean;
  eta_remaining_minutes: number;
  total_amount: number;
  delivery_address_snapshot: string;
  placed_at: string;
  order_items: OrderItem[];
  timeline: Array<{ status: string; label: string; reached: boolean; atIso?: string }>;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const check = await fetch('/api/profile');
    const body = check.ok ? await check.json() : null;
    if (!body?.profile) {
      await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    }
    const res = await fetch('/api/orders');
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await load();
    };
    const kickoff = setTimeout(run, 0);
    const timer = setInterval(run, 5000);
    return () => {
      active = false;
      clearTimeout(kickoff);
      clearInterval(timer);
    };
  }, [load]);

  const handleCancel = async (orderId: string) => {
    setMsg(null);
    const res = await fetch(`/api/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Cancelled from Orders UI' }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setMsg(data.message || 'Could not cancel order');
    }
    await load();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Live Order Lifecycle Tracker</h1>
          <p className="text-xs text-slate-500">
            Deterministic simulator: PLACED (0s) → ACCEPTED (15s) → PREPARING (40s) → OUT_FOR_DELIVERY (75s) → DELIVERED (110s)
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {msg && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{msg}</div>}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No orders yet. Place an order from Genie Chat to watch live lifecycle updates.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-900/10 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900">{order.id}</span>
                  <span className="text-xs text-slate-600">· {order.restaurant_name}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      order.status === 'CANCELLED'
                        ? 'bg-red-100 text-red-800'
                        : order.status === 'DELIVERED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-orange-100 text-[#EA580C]'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {order.eta_remaining_minutes > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Clock className="h-3.5 w-3.5" />~{order.eta_remaining_minutes}m
                    </span>
                  )}
                  <span className="font-mono text-sm font-bold text-slate-900">₹{order.total_amount}</span>
                  {order.can_cancel && (
                    <button
                      type="button"
                      onClick={() => handleCancel(order.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-700">Items</p>
                  {order.order_items?.map((i, idx) => (
                    <div key={idx} className="flex justify-between text-slate-600">
                      <span>
                        {i.quantity}x {i.dish_name}
                      </span>
                      <span className="font-mono">₹{i.unit_price * i.quantity}</span>
                    </div>
                  ))}
                  <p className="pt-1 text-[11px] text-slate-400">Deliver to: {order.delivery_address_snapshot}</p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-700">Timeline</p>
                  {order.timeline?.map((step) => (
                    <div key={step.status} className="flex items-center gap-2">
                      <CheckCircle2 className={`h-3.5 w-3.5 ${step.reached ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <span className={`font-mono text-[11px] ${step.reached ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>
                        {step.status}
                      </span>
                      <span className="text-[11px] text-slate-500">{step.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
