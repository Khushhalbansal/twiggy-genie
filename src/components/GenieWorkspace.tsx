'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Lock,
  Mic,
  MicOff,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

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
  profile_budget: number;
  over_budget: boolean;
  above_2000: boolean;
}

interface PreviewState {
  confirmation_id: string;
  total: number;
  eta_minutes: number;
  requires_high_value_confirm: boolean;
  policy_warnings: string[];
}

interface LiveOrderEvent {
  order_id: string;
  status: string;
  eta_remaining_minutes: number;
  can_cancel: boolean;
  restaurant_name: string;
}

interface WeatherContext {
  city: string;
  timeSlot: string;
  weatherLabel: string;
  tempC: number | null;
  chips: string[];
}

interface ToolPartLike {
  type: string;
  toolCallId?: string;
  state?: string;
  input?: unknown;
  output?: Record<string, unknown>;
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((segment, i) => {
    if (segment.startsWith('**') && segment.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    if (segment.startsWith('*') && segment.endsWith('*') && segment.length > 2) {
      return (
        <em key={i} className="italic">
          {segment.slice(1, -1)}
        </em>
      );
    }
    if (segment.startsWith('`') && segment.endsWith('`')) {
      return (
        <code key={i} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-800">
          {segment.slice(1, -1)}
        </code>
      );
    }
    return segment;
  });
}

function FormattedText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="pt-1 font-display text-xs font-bold uppercase tracking-wide text-slate-700">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h4>
          );
        }
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex gap-1.5 pl-1">
              <span className="text-[#EA580C]">•</span>
              <span>{renderInlineMarkdown(trimmed.replace(/^[-*]\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

function ToolTraceCard({ part }: { part: ToolPartLike }) {
  const [open, setOpen] = useState(false);
  const toolName = part.type.startsWith('tool-') ? part.type.slice(5) : part.type;
  const output = part.output as Record<string, unknown> | undefined;
  const blocked = output && output.ok === false;
  const injection =
    output &&
    Array.isArray(output.restaurants) &&
    output.restaurants.some((r: Record<string, unknown>) => r.injection_detected);
  const menuInjection =
    output &&
    typeof output.restaurant === 'object' &&
    output.restaurant !== null &&
    (output.restaurant as Record<string, unknown>).injection_detected;

  return (
    <div className="my-1.5 rounded-xl border border-slate-900/10 bg-slate-50/90 text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-100/70"
      >
        <div className="flex flex-wrap items-center gap-2">
          {open ? <ChevronDown className="h-3.5 w-3.5 text-slate-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-500" />}
          <span className="font-mono font-semibold text-slate-800">{toolName}</span>
          {part.state !== 'output-available' ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] text-amber-800">running</span>
          ) : blocked ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-mono text-[10px] font-medium text-red-800">
              <ShieldAlert className="h-3 w-3" />
              {String(output?.error_code ?? 'Blocked Guardrail')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
              <ShieldCheck className="h-3 w-3" />
              Verified Safe
            </span>
          )}
          {Boolean(injection || menuInjection) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-mono text-[10px] font-medium text-red-800">
              <Lock className="h-3 w-3" />
              Sanitized Injection
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-slate-400">{open ? 'hide' : 'inspect'}</span>
      </button>

      {open && (
        <div className="border-t border-slate-200/80 bg-white px-3 py-2 font-mono text-[11px] text-slate-700">
          {part.input !== undefined && (
            <div className="mb-1.5">
              <span className="text-slate-400">input: </span>
              <span className="break-all">{JSON.stringify(part.input)}</span>
            </div>
          )}
          {output !== undefined && (
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-[10px]">
              {JSON.stringify(output, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export function GenieWorkspace() {
  const [ready, setReady] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [cart, setCart] = useState<CartState | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);
  const [checkoutMsg, setCheckoutMsg] = useState<string | null>(null);
  const [liveOrder, setLiveOrder] = useState<LiveOrderEvent | null>(null);
  const [weather, setWeather] = useState<WeatherContext | null>(null);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/chat' }), []);
  const { messages, setMessages, sendMessage, regenerate, status, error } = useChat({ transport });
  const isBusy = status === 'streaming' || status === 'submitted';

  const refreshCart = useCallback(async () => {
    const res = await fetch('/api/cart');
    if (res.ok) {
      const data = await res.json();
      setCart(data);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let check = await fetch('/api/profile');
      let checkData = check.ok ? await check.json() : null;
      if (!check.ok || !checkData?.profile) {
        await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        window.dispatchEvent(new Event('twiggy:profile-updated'));
        check = await fetch('/api/profile');
        checkData = check.ok ? await check.json() : null;
      }
      if (!mounted) return;
      const pid = checkData?.profile?.id as string | undefined;
      if (pid) {
        setProfileId(pid);
        try {
          const raw = sessionStorage.getItem(`twiggy_chat_v1:${pid}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) setMessages(parsed);
          }
        } catch {
          // ignore corrupt sessionStorage
        }
      }
      setReady(true);
      const [wRes, oRes] = await Promise.all([fetch('/api/weather'), fetch('/api/orders')]);
      if (wRes.ok && mounted) setWeather(await wRes.json());
      if (oRes.ok && mounted) {
        const oData = await oRes.json();
        const active = (oData.orders ?? []).find(
          (o: { status: string }) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED',
        );
        if (active) {
          setLiveOrder({
            order_id: active.id,
            status: active.status,
            eta_remaining_minutes: active.eta_minutes ?? 0,
            can_cancel: active.status === 'CONFIRMED' || active.status === 'PREPARING',
            restaurant_name: active.restaurants?.name ?? 'Restaurant',
          });
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [setMessages]);

  // Persist chat across tab switches and sync cart/preview/order state when Genie finishes
  useEffect(() => {
    if (!ready) return;
    if (profileId && !isBusy) {
      try {
        sessionStorage.setItem(`twiggy_chat_v1:${profileId}`, JSON.stringify(messages.slice(-30)));
      } catch {
        // ignore storage quota errors
      }
    }
    let active = true;
    (async () => {
      await refreshCart();
      if (!active || status !== 'ready') return;
      const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
      if (!lastAssistant) return;
      for (const p of [...lastAssistant.parts].reverse()) {
        const part = p as unknown as ToolPartLike;
        if (part.type === 'tool-place_order' && part.output && (part.output as { ok?: boolean }).ok) {
          const out = part.output as { order_id: string; status: string; eta_minutes: number };
          setPreview(null);
          setHighValueAck(false);
          setLiveOrder((prev) => ({
            order_id: out.order_id,
            status: out.status,
            eta_remaining_minutes: out.eta_minutes,
            can_cancel: true,
            restaurant_name: prev?.restaurant_name ?? 'Restaurant',
          }));
          break;
        }
        if (part.type === 'tool-preview_order' && part.output && (part.output as { confirmation_id?: string }).confirmation_id) {
          const out = part.output as unknown as PreviewState;
          setPreview(out);
          setHighValueAck(false);
          break;
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [messages, status, isBusy, ready, profileId, refreshCart]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isBusy]);

  // Optional Voice Output (TTS) for latest completed assistant reply
  useEffect(() => {
    if (!speakReplies || status !== 'ready' || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const last = [...messages].reverse().find((m) => m.role === 'assistant');
    if (!last) return;
    const text = last.parts
      .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
      .map((p) => p.text)
      .join(' ')
      .slice(0, 400);
    if (!text) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }, [status, speakReplies, messages]);

  // Subscribe to SSE live order updates (G3) when an order is placed from cart
  useEffect(() => {
    if (!liveOrder?.order_id) return;
    const es = new EventSource(`/api/orders/${liveOrder.order_id}/stream`);
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        setLiveOrder(parsed);
        if (parsed.status === 'DELIVERED' || parsed.status === 'CANCELLED') es.close();
      } catch {
        // ignore malformed chunk
      }
    };
    return () => es.close();
  }, [liveOrder?.order_id]);

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isBusy || !ready) return;
    if (!textOverride) setInput('');
    setCheckoutMsg(null);
    await sendMessage({ text });
  };

  const handleNewChat = () => {
    setMessages([]);
    setPreview(null);
    setHighValueAck(false);
    setCheckoutMsg(null);
    if (profileId) {
      try {
        sessionStorage.removeItem(`twiggy_chat_v1:${profileId}`);
      } catch {
        // ignore
      }
    }
  };

  const toggleVoice = () => {
    const SR =
      typeof window !== 'undefined'
        ? (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
            .SpeechRecognition ??
          (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition
        : undefined;
    if (!SR) {
      setCheckoutMsg('Voice input requires Chrome/Edge Web Speech API.');
      return;
    }
    const rec = new SR() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setInput(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const updateCartQty = async (dishId: string, quantity: number) => {
    setCheckoutMsg(null);
    setPreview(null);
    await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish_id: dishId, quantity, mode: quantity <= 0 ? 'remove' : 'set' }),
    });
    await refreshCart();
  };

  const handleClearCart = async () => {
    setPreview(null);
    setCheckoutMsg(null);
    await fetch('/api/cart', { method: 'DELETE' });
    await refreshCart();
  };

  const handlePreviewOrder = async () => {
    setCheckoutMsg(null);
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'preview' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCheckoutMsg(data.message || data.error || 'Could not preview order.');
      return;
    }
    setPreview(data);
    setHighValueAck(false);
  };

  const handlePlaceOrder = async () => {
    if (!preview || placingOrder) return;
    setCheckoutMsg(null);
    setPlacingOrder(true);
    const snapshotRestaurant = cart?.restaurant?.name ?? 'Restaurant';
    const snapshotTotal = preview.total;
    const snapshotItems =
      cart?.items.map((i) => `• ${i.name} (Qty: ${i.quantity}) – ₹${i.line_total}`).join('\n') ?? '';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmation_id: preview.confirmation_id,
          high_value_confirmed: highValueAck,
          over_budget_confirmed: Boolean(cart?.over_budget),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setCheckoutMsg(data.message || data.error_code || 'Order blocked.');
        return;
      }

      setPreview(null);
      setHighValueAck(false);
      setMobileCartOpen(false);
      await refreshCart();
      setLiveOrder({
        order_id: data.order_id,
        status: data.status,
        eta_remaining_minutes: data.eta_minutes,
        can_cancel: true,
        restaurant_name: snapshotRestaurant,
      });

      const confirmText = [
        `Order placed via checkout!`,
        `Order ID: ${data.order_id}`,
        `Restaurant: ${snapshotRestaurant}`,
        snapshotItems,
        `Total Amount: ₹${data.total_amount ?? snapshotTotal}`,
        `Estimated Delivery Time: ${data.eta_minutes} minutes`,
        `Status: ${data.status}`,
      ]
        .filter(Boolean)
        .join('\n');

      setMessages((prev) => [
        ...prev,
        {
          id: `order_${data.order_id}`,
          role: 'assistant',
          parts: [{ type: 'text', text: confirmText }],
        },
      ]);
    } finally {
      setPlacingOrder(false);
    }
  };

  const defaultChips = weather?.chips ?? [
    'Order something spicy under ₹300 in 30 mins, no peanuts, veg',
    'Bhai kuch teekha veg 280 ke andar, peanut mat daalna',
    'Order from Spice House 7, whatever they recommend',
  ];

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-3 py-3 sm:px-4 sm:py-4 lg:grid-cols-12">
      {/* Left 62% (7/8 cols) — Genie Chat + Tool Trace */}
      <section className="flex h-[calc(100dvh-7.9rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-900/10 bg-white shadow-sm sm:h-[calc(100dvh-6.8rem)] lg:h-[calc(100dvh-5.2rem)] lg:col-span-7 xl:col-span-8">
        <div className="flex items-center justify-between gap-2 border-b border-slate-900/10 bg-slate-50/70 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#EA580C]" />
            <span className="truncate font-display text-sm font-semibold text-slate-900">Genie Ordering Agent</span>
            {weather && (
              <span className="hidden whitespace-nowrap rounded-full bg-orange-50 px-2 py-0.5 font-mono text-[11px] text-[#EA580C] sm:inline-flex">
                {weather.city} · {weather.weatherLabel}
                {weather.tempC !== null ? ` ${weather.tempC}°C` : ''}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                aria-label="New chat"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSpeakReplies((s) => !s)}
              aria-label="Toggle voice replies"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              {speakReplies ? <Volume2 className="h-3.5 w-3.5 text-[#EA580C]" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{speakReplies ? 'Voice On' : 'Voice Off'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileCartOpen((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white lg:hidden"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Cart ({cart?.items.length ?? 0})
            </button>
          </div>
        </div>

        {/* Live SSE Order Push Banner (G3) */}
        {liveOrder && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="font-mono font-semibold">{liveOrder.order_id}</span>
              <span>· {liveOrder.restaurant_name} ·</span>
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                {liveOrder.status}
              </span>
              {liveOrder.eta_remaining_minutes > 0 && (
                <span className="text-emerald-700">ETA ~{liveOrder.eta_remaining_minutes}m</span>
              )}
            </div>
            <Link href="/orders" className="font-semibold text-emerald-800 underline">
              Track Live →
            </Link>
          </div>
        )}

        {/* Chat Stream */}
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Ask Twiggy Genie in English or Hinglish
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Every search, menu check, and cart add runs through the same authenticated MCP tools with code-enforced
                diet, allergen, injection-sanitization, and snapshot-locked confirmation guardrails.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {defaultChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSend(chip)}
                    className="rounded-xl border border-orange-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-[#EA580C] hover:bg-orange-50/50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <span className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {m.role === 'user' ? 'You' : 'Genie · MCP'}
              </span>
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-900/10 bg-white text-slate-800 shadow-xs'
                }`}
              >
                {m.parts.map((part, idx) => {
                  if (part.type === 'text') {
                    return m.role === 'user' ? (
                      <div key={idx} className="whitespace-pre-wrap">
                        {part.text}
                      </div>
                    ) : (
                      <FormattedText key={idx} text={part.text} />
                    );
                  }
                  if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
                    const toolPart = part as unknown as ToolPartLike;
                    const toolOut = toolPart.output as { confirmation_id?: string; total?: number } | undefined;
                    const showInlineConfirm =
                      part.type === 'tool-preview_order' &&
                      preview &&
                      toolOut?.confirmation_id === preview.confirmation_id &&
                      !liveOrder;
                    return (
                      <div key={idx}>
                        <ToolTraceCard part={toolPart} />
                        {showInlineConfirm && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
                            <span className="font-medium text-emerald-900">
                              Ready to place · ₹{preview.total} ({preview.eta_minutes}m ETA)
                            </span>
                            {!preview.requires_high_value_confirm && (
                              <button
                                type="button"
                                onClick={handlePlaceOrder}
                                disabled={placingOrder}
                                className="rounded-lg bg-[#EA580C] px-3 py-1 font-semibold text-white hover:bg-orange-700 disabled:opacity-40"
                              >
                                {placingOrder ? 'Placing Order…' : 'Confirm & Place Order'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            </div>
          ))}

          {isBusy && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#EA580C]" />
              <span>Genie is running MCP tools…</span>
            </div>
          )}

          {error && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <span>{error.message || 'Temporary model error. Click Retry to continue.'}</span>
              <button
                type="button"
                onClick={() => regenerate()}
                className="rounded-lg bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Sticky Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2 border-t border-slate-900/10 bg-white px-3 py-3"
        >
          <button
            type="button"
            onClick={toggleVoice}
            aria-label="Voice input"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
              listening
                ? 'border-red-500 bg-red-50 text-red-600'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            id="genie-chat-input"
            name="message"
            aria-label="Message Twiggy Genie"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={ready ? 'Ask in English or Hinglish (e.g. "make it two", "no peanuts")...' : 'Initializing session...'}
            disabled={!ready || isBusy}
            className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-sm outline-none transition focus:border-[#EA580C] focus:bg-white"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={!ready || isBusy || !input.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-sm font-medium text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>

      {/* Right 38% (5/4 cols) — Sticky Live Cart & Snapshot-Locked Checkout (slide-over sheet on mobile) */}
      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileCartOpen(false)}
        />
      )}
      <aside
        className={`${
          mobileCartOpen ? 'fixed inset-x-3 bottom-3 top-20 z-50 overflow-y-auto' : 'hidden lg:block'
        } h-fit max-h-[calc(100dvh-6rem)] rounded-2xl border border-slate-900/10 bg-white p-4 shadow-lg lg:sticky lg:top-20 lg:col-span-5 lg:shadow-sm xl:col-span-4`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">Live Cart & Checkout</h2>
            <p className="text-[11px] text-slate-500">
              {cart?.restaurant ? `${cart.restaurant.name} · ${cart.restaurant.city}` : 'No restaurant selected'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {cart && !cart.empty && (
              <>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-700">
                  <Clock className="h-3 w-3" />
                  {cart.eta_minutes}m
                </span>
                <button
                  type="button"
                  onClick={handleClearCart}
                  aria-label="Clear cart"
                  className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              aria-label="Close cart drawer"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!cart || cart.empty ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <ShoppingBag className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            Your cart is empty. Ask Genie to find dishes safely filtered for your profile.
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <li key={item.dish_id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900">{item.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {item.dish_id} · ₹{item.unit_price}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.dish_id, item.quantity - 1)}
                      aria-label={`Decrease ${item.name}`}
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center font-mono text-xs font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.dish_id, item.quantity + 1)}
                      aria-label={`Increase ${item.name}`}
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-1 border-t border-slate-100 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono">₹{cart.subtotal}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery (free ≥ ₹399)</span>
                <span className="font-mono">{cart.delivery_fee === 0 ? 'FREE' : `₹${cart.delivery_fee}`}</span>
              </div>
              <div className="flex justify-between pt-1 text-sm font-bold text-slate-900">
                <span>Total</span>
                <span className="font-mono">₹{cart.total}</span>
              </div>
              <p className="pt-1 text-[11px] text-slate-500">Deliver to: {cart.delivery_address}</p>
            </div>

            {cart.above_2000 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>High-value guardrail (&gt; ₹2,000): requires a second explicit confirmation before placing.</span>
              </div>
            )}

            {!preview ? (
              <button
                type="button"
                onClick={handlePreviewOrder}
                className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                Preview & Lock Cart Snapshot
              </button>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-900">Snapshot Locked</span>
                  <span className="font-mono text-[10px] text-emerald-700">{preview.confirmation_id}</span>
                </div>
                {preview.requires_high_value_confirm && (
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-white p-2 text-[11px] text-amber-900 ring-1 ring-amber-300">
                    <input
                      type="checkbox"
                      checked={highValueAck}
                      onChange={(e) => setHighValueAck(e.target.checked)}
                      className="mt-0.5 accent-[#EA580C]"
                    />
                    <span>I explicitly confirm placing this high-value order of ₹{preview.total} (&gt; ₹2,000).</span>
                  </label>
                )}
                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={placingOrder || (preview.requires_high_value_confirm && !highValueAck)}
                  className="w-full rounded-xl bg-[#EA580C] py-2.5 text-xs font-semibold text-white transition hover:bg-orange-700 disabled:opacity-40"
                >
                  {placingOrder ? 'Placing Order…' : `Confirm & Place Order (₹${preview.total})`}
                </button>
              </div>
            )}

            {checkoutMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{checkoutMsg}</div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
