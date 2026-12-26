'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { AnimatePresence, motion } from 'framer-motion';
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
import {
  BobaSticker,
  BurgerSticker,
  ChiliSticker,
  DumplingSticker,
  PixelCursor,
  PizzaSticker,
  RamenSticker,
  SmallStar,
  SparkleBurst,
  TacoSticker,
  TicketBarcode,
} from './ZineStickers';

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
        <strong key={i} className="font-bold">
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
        <code key={i} className="rounded bg-[#FDB813]/25 px-1 py-0.5 font-mono text-[11px] text-[#0E3575]">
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
        if (!trimmed) return <div key={idx} className="h-0.5" />;
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="pt-1 font-display text-[11px] font-bold uppercase tracking-wide text-[#14489B]">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h4>
          );
        }
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex gap-1.5 pl-0.5">
              <span className="font-bold text-[#14489B]">•</span>
              <span>{renderInlineMarkdown(trimmed.replace(/^[-*•]\s+/, ''))}</span>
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
    <div className="my-1.5 overflow-hidden rounded-lg border-[1.5px] border-[#14489B]/30 bg-[#FAF5EA] text-[11px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left hover:bg-[#FDB813]/15"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {open ? (
            <ChevronDown className="h-3 w-3 text-[#14489B]" />
          ) : (
            <ChevronRight className="h-3 w-3 text-[#14489B]" />
          )}
          <span className="font-mono font-bold text-[#14489B]">{toolName}</span>
          {part.state !== 'output-available' ? (
            <span className="rounded-full bg-[#FDB813]/40 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0E3575]">
              running
            </span>
          ) : blocked ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-red-800">
              <ShieldAlert className="h-2.5 w-2.5" />
              {String(output?.error_code ?? 'Blocked')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-800">
              <ShieldCheck className="h-2.5 w-2.5" />
              Verified Safe
            </span>
          )}
          {Boolean(injection || menuInjection) && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-red-800">
              <Lock className="h-2.5 w-2.5" />
              Sanitized
            </span>
          )}
        </div>
        <span className="font-mono text-[9px] font-semibold text-[#14489B]/60">{open ? 'hide' : 'inspect'}</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-[#14489B]/20 bg-white px-2 py-1.5 font-mono text-[10px] text-slate-700"
          >
            {part.input !== undefined && (
              <div className="mb-1">
                <span className="font-bold text-[#14489B]">input: </span>
                <span className="break-all">{JSON.stringify(part.input)}</span>
              </div>
            )}
            {output !== undefined && (
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded bg-[#FAF5EA] p-1.5 text-[9px]">
                {JSON.stringify(output, null, 2)}
              </pre>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function GenieWorkspace() {
  const [ready, setReady] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [heroInput, setHeroInput] = useState('');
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
  const [activeGroupCode, setActiveGroupCode] = useState<string | null>(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [quickDishes, setQuickDishes] = useState<Array<{ id: string; name: string; price: number; restaurant_name?: string }>>([]);
  const [loadingQuickDishes, setLoadingQuickDishes] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const ticketRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/chat' }), []);
  const { messages, setMessages, sendMessage, regenerate, status, error } = useChat({ transport });
  const isBusy = status === 'streaming' || status === 'submitted';

  const refreshCart = useCallback(async () => {
    const res = await fetch('/api/cart');
    if (res.ok) {
      const data = (await res.json()) as CartState;
      setCart(data);
      const count = data.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
      window.dispatchEvent(new CustomEvent('twiggy:cart-updated', { detail: { count } }));
    }
  }, []);

  useEffect(() => {
    const openCartHandler = () => {
      if (window.innerWidth < 1280) setMobileCartOpen(true);
      else ticketRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    const tryChatHandler = (ev: Event) => {
      const prompt = (ev as CustomEvent<{ prompt?: string }>).detail?.prompt;
      if (prompt) setInput(prompt);
    };
    window.addEventListener('twiggy:open-cart', openCartHandler);
    window.addEventListener('twiggy:try-chat', tryChatHandler);
    return () => {
      window.removeEventListener('twiggy:open-cart', openCartHandler);
      window.removeEventListener('twiggy:try-chat', tryChatHandler);
    };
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
          const urlGroup = new URLSearchParams(window.location.search).get('group');
          if (urlGroup) {
            setActiveGroupCode(urlGroup);
            sessionStorage.setItem('twiggy_active_group', urlGroup);
          } else {
            const savedGroup = sessionStorage.getItem('twiggy_active_group');
            if (savedGroup) setActiveGroupCode(savedGroup);
          }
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

  // Persist chat across tab switches (including errors) and sync cart/preview/order state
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
        if (
          part.type === 'tool-preview_order' &&
          part.output &&
          (part.output as { confirmation_id?: string }).confirmation_id
        ) {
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

  // Optional Voice Output (TTS)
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

  // Subscribe to SSE live order updates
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

  const handleHeroManifest = async () => {
    const craving = heroInput.trim() || defaultChips[0];
    setHeroInput('');
    await handleSend(craving);
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

  const toggleVoice = (target: 'hero' | 'chat') => {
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
      if (transcript) {
        if (target === 'hero') setHeroInput(transcript);
        else setInput(transcript);
      }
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

  const toggleAddPicker = async () => {
    const next = !showAddPicker;
    setShowAddPicker(next);
    if (!next) return;
    setLoadingQuickDishes(true);
    try {
      if (cart?.restaurant?.id) {
        const res = await fetch(`/api/restaurants/${cart.restaurant.id}/menu?safe_for_user=true`);
        if (res.ok) {
          const d = await res.json();
          setQuickDishes(
            (d.dishes ?? []).slice(0, 8).map((item: { id: string; name: string; price: number }) => ({
              id: item.id,
              name: item.name,
              price: item.price,
            })),
          );
        }
      } else {
        const res = await fetch('/api/restaurants?limit=3');
        if (res.ok) {
          const d = await res.json();
          const flattened: Array<{ id: string; name: string; price: number; restaurant_name?: string }> = [];
          for (const r of d.restaurants ?? []) {
            for (const dish of (r.matching_dishes ?? []).slice(0, 2)) {
              flattened.push({ id: dish.id, name: dish.name, price: dish.price, restaurant_name: r.name });
            }
          }
          setQuickDishes(flattened.slice(0, 6));
        }
      }
    } finally {
      setLoadingQuickDishes(false);
    }
  };

  const quickAddDish = async (dishId: string) => {
    setCheckoutMsg(null);
    setPreview(null);
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dish_id: dishId, quantity: 1, mode: 'add' }),
    });
    const d = await res.json();
    if (!res.ok || !d.ok) {
      setCheckoutMsg(d.blocked_reason || d.error || 'Could not add dish.');
      return;
    }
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
      setActiveGroupCode(null);
      try {
        sessionStorage.removeItem('twiggy_active_group');
        localStorage.removeItem('twiggy_active_group');
        window.dispatchEvent(new Event('twiggy:group-updated'));
      } catch {
        // ignore
      }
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
    'Order something spicy under ₹300, veg, no peanuts',
    'Bhai kuch teekha veg 280 ke andar, peanut mat daalna',
    'Biryani under 30 minutes',
  ];

  const stampText = liveOrder ? 'MANIFESTED!' : preview ? 'LOCKED!' : 'READY!';
  const ticketNumber = liveOrder
    ? `#${liveOrder.order_id.slice(-4)}`
    : preview
      ? `#${preview.confirmation_id.slice(-4).toUpperCase()}`
      : '#042';

  const renderOrderTicketBody = () => (
    <div className="font-mono text-[#14489B]">
      {/* Receipt Header */}
      {activeGroupCode && (
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border-2 border-[#14489B] bg-[#FDB813]/35 px-2.5 py-1.5">
          <Link
            href={`/group/${activeGroupCode}`}
            className="font-zine inline-flex items-center gap-1 text-[11px] tracking-wide text-[#14489B] hover:underline"
          >
            ← RETURN TO GROUP {activeGroupCode.slice(-4)}
          </Link>
          <button
            type="button"
            onClick={() => {
              setActiveGroupCode(null);
              try {
                sessionStorage.removeItem('twiggy_active_group');
              } catch {
                // ignore
              }
            }}
            aria-label="Dismiss group link"
            className="text-[11px] font-bold text-[#14489B]/70 hover:text-[#14489B]"
          >
            ×
          </button>
        </div>
      )}
      <div className="border-b-2 border-dashed border-[#14489B]/40 pb-2 text-center">
        <div className="font-zine text-xl tracking-wide text-[#14489B] sm:text-2xl">
          GENIE ORDER TICKET {ticketNumber}
        </div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-[#14489B]/70">
          {cart?.restaurant
            ? `${cart.restaurant.name} · ${cart.restaurant.city}`
            : liveOrder
              ? `${liveOrder.restaurant_name} · ${liveOrder.status}`
              : 'Awaiting Your Wish'}
        </div>
      </div>

      {/* Live Cart Items or Sample Prompt Preview */}
      {!cart || cart.empty ? (
        <div className="space-y-2 py-4 text-[11px] leading-relaxed text-[#16243D]">
          {liveOrder ? (
            <div className="space-y-1.5 rounded-lg border-[1.5px] border-emerald-600/40 bg-emerald-50 p-2.5 text-emerald-900">
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>ORDER {liveOrder.status}</span>
              </div>
              <p className="text-[11px]">
                <strong>{liveOrder.order_id}</strong> · {liveOrder.restaurant_name}
              </p>
              {liveOrder.eta_remaining_minutes > 0 && (
                <p className="text-[10px]">ETA ~{liveOrder.eta_remaining_minutes} mins</p>
              )}
              <Link href="/orders" className="inline-block font-bold underline">
                Track Live Delivery →
              </Link>
            </div>
          ) : (
            <>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#14489B]">USER:</div>
                <p className="italic text-slate-700">
                  &ldquo;{heroInput.trim() || 'feed me something spicy & veg under ₹300!'}&rdquo;
                </p>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#14489B]">GENIE:</div>
                <p className="text-slate-700">
                  ✨ Safe options filtered for your diet, allergens &amp; budget appear right here as your locked ticket!
                </p>
              </div>
              <div className="border-t border-dashed border-[#14489B]/30 pt-2 text-[10px] text-[#14489B]/70">
                <div className="flex justify-between">
                  <span>1x SAFE DISH PICK</span>
                  <span>₹240</span>
                </div>
                <div className="flex justify-between">
                  <span>DELIVERY (FREE ≥ ₹399)</span>
                  <span>₹30</span>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 py-3 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              <Clock className="h-3 w-3" /> ETA {cart.eta_minutes}m
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleAddPicker}
                className="inline-flex items-center gap-0.5 rounded-full border border-[#14489B] bg-[#FDB813]/35 px-2 py-0.5 text-[10px] font-bold text-[#14489B] hover:bg-[#FDB813]/60"
              >
                <Plus className="h-2.5 w-2.5" /> Add Item
              </button>
              <button
                type="button"
                onClick={handleClearCart}
                aria-label="Clear cart"
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            </div>
          </div>

          {showAddPicker && (
            <div className="space-y-1.5 rounded-lg border-[1.5px] border-[#14489B] bg-[#FAF5EA] p-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#14489B]">
                <span>QUICK ADD {cart.restaurant ? `· ${cart.restaurant.name.toUpperCase()}` : ''}</span>
                <button type="button" onClick={() => setShowAddPicker(false)} className="underline">
                  Close
                </button>
              </div>
              {loadingQuickDishes ? (
                <p className="text-[10px] text-slate-500">Loading safe dishes…</p>
              ) : quickDishes.length === 0 ? (
                <p className="text-[10px] text-slate-500">No extra safe dishes found.</p>
              ) : (
                <div className="max-h-28 space-y-1 overflow-y-auto">
                  {quickDishes.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => quickAddDish(d.id)}
                      className="flex w-full items-center justify-between gap-2 rounded bg-white px-2 py-1 text-left text-[10px] hover:bg-[#FDB813]/25"
                    >
                      <span className="truncate font-semibold text-[#16243D]">{d.name}</span>
                      <span className="shrink-0 font-bold text-[#14489B]">+ ₹{d.price}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
            {cart.items.map((item) => (
              <li key={item.dish_id} className="flex items-center justify-between gap-2 border-b border-dotted border-[#14489B]/25 pb-1.5">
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
                    aria-label={`Decrease ${item.name}`}
                    className="flex h-5 w-5 items-center justify-center rounded border border-[#14489B] bg-white text-[#14489B] hover:bg-[#FDB813]/30"
                  >
                    <Minus className="h-2.5 w-2.5" />
                  </button>
                  <span className="w-4 text-center text-[11px] font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.dish_id, item.quantity + 1)}
                    aria-label={`Increase ${item.name}`}
                    className="flex h-5 w-5 items-center justify-center rounded border border-[#14489B] bg-white text-[#14489B] hover:bg-[#FDB813]/30"
                  >
                    <Plus className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.dish_id, 0)}
                    aria-label={`Remove ${item.name}`}
                    className="ml-0.5 flex h-5 w-5 items-center justify-center rounded border border-red-400 bg-white text-red-700 hover:bg-red-50"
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
            <p className="truncate pt-0.5 text-[10px] text-[#14489B]/75">To: {cart.delivery_address}</p>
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
              className="zine-btn-blue font-zine w-full rounded-full py-2 text-xs tracking-wider"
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
                className="zine-btn-yellow font-zine w-full rounded-full py-2 text-xs tracking-wider disabled:opacity-40"
              >
                {placingOrder ? 'PLACING ORDER…' : `CONFIRM & PLACE ORDER (₹${preview.total})`}
              </button>
            </div>
          )}

          {checkoutMsg && (
            <div className="rounded border border-red-400 bg-red-50 px-2 py-1.5 text-[10px] font-semibold text-red-800">
              {checkoutMsg}
            </div>
          )}
        </div>
      )}

      {/* Order Status + Rubber Stamp + Barcode */}
      <div className="relative mt-2 border-t-2 border-dashed border-[#14489B]/40 pt-3">
        <div className="flex items-end justify-between gap-2">
          <div className="text-[10px] leading-tight">
            <div className="font-bold uppercase text-[#14489B]">ORDER STATUS:</div>
            <div className="font-semibold text-slate-700">
              {liveOrder ? `${liveOrder.status} · MAGIC WOK!` : preview ? 'LOCKED & READY!' : 'COOKING IN THE MAGIC WOK!'}
            </div>
          </div>

          {/* Animated Circular Rubber Stamp */}
          <motion.div
            key={stampText}
            initial={{ scale: 2.1, rotate: -26, opacity: 0 }}
            animate={{ scale: 1, rotate: -12, opacity: 0.92 }}
            transition={{ type: 'spring', stiffness: 360, damping: 18 }}
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-[2.5px] border-double border-[#14489B] bg-[#FAF5EA]/85 text-center shadow-xs"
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
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 sm:py-7 xl:py-9">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)_minmax(0,1.16fr)] xl:gap-7">
        {/* LEFT COLUMN — SPEAK TO EAT. Hero + Unified Torn-Paper Prompt Slab + MANIFEST DISH CTA */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative lg:col-span-4 xl:col-span-1"
        >
          <div className="flex items-start gap-3 sm:gap-4">
            <h1 className="font-zine zine-hero-text shrink-0 text-[62px] leading-[0.86] tracking-tight sm:text-[74px] xl:text-[82px]">
              SPEAK
              <br />
              TO EAT
              <span className="text-[#FDB813] [text-shadow:2.5px_2.5px_0_#14489B]">.</span>
            </h1>

            {/* Non-overlapping Starbursts + Tilted Zine Callout Stack */}
            <div className="relative flex flex-col gap-2 pt-1 sm:gap-2.5 sm:pt-2">
              <div className="flex items-center gap-1">
                <motion.div
                  animate={{ rotate: [0, 18, 0], scale: [1, 1.12, 1] }}
                  transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <SparkleBurst className="h-6 w-6 sm:h-7 sm:w-7" />
                </motion.div>
                <SmallStar className="h-3.5 w-3.5" />
              </div>
              <span className="-rotate-3 inline-block font-zine text-[11px] leading-tight text-[#14489B] sm:text-xs">
                100% AI
                <br />
                POWERED
              </span>
              <span className="rotate-2 inline-block font-zine text-[11px] leading-tight text-[#14489B] sm:text-xs">
                NO ENDLESS
                <br />
                SCROLLING
              </span>
              <span className="-rotate-2 inline-block font-zine text-[11px] leading-tight text-[#14489B] sm:text-xs">
                JUST CHAT,
                <br />
                WE DELIVER
              </span>
            </div>
          </div>

          <p className="font-zine mt-4 max-w-[330px] text-lg leading-snug tracking-wide text-[#16243D] sm:text-xl">
            THE AI FOOD-ORDERING REVOLUTION: YOUR WISH IS OUR DISH.
          </p>

          {/* Unified Torn-Paper Composite Slab: Prompt Input + MANIFEST DISH CTA + Pixel Cursor */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleHeroManifest();
            }}
            className="zine-torn-slab relative mt-5 -rotate-[0.7deg] rounded-xl p-3 transition-transform focus-within:rotate-0 sm:p-3.5"
          >
            <div className="zine-torn-box rounded-lg p-2.5">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => toggleVoice('hero')}
                  aria-label="Speak craving"
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#14489B] transition ${
                    listening ? 'bg-red-100 text-red-700' : 'bg-[#FDB813]/25 text-[#14489B] hover:bg-[#FDB813]/50'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <textarea
                  id="hero-craving-input"
                  rows={2}
                  value={heroInput}
                  onChange={(e) => setHeroInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleHeroManifest();
                    }
                  }}
                  placeholder='"Spicy veg dish under ₹300, no peanuts..."'
                  disabled={!ready || isBusy}
                  className="w-full resize-none bg-transparent text-sm font-medium text-[#16243D] placeholder:text-[#14489B]/55 outline-none"
                />
              </div>
            </div>

            <div className="relative mt-3">
              <motion.button
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={!ready || isBusy}
                className="zine-btn-yellow font-zine flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-base tracking-wider disabled:opacity-50"
              >
                <span>{isBusy ? 'MANIFESTING…' : 'MANIFEST DISH'}</span>
                <Sparkles className="h-4 w-4" strokeWidth={2.6} />
              </motion.button>
              <motion.div
                animate={{ x: [0, -3, 0], y: [0, -3, 0] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -bottom-4 right-1 z-20 hidden sm:block"
              >
                <PixelCursor className="h-8 w-8 drop-shadow-[1px_1px_0_rgba(255,255,255,0.9)]" />
              </motion.div>
            </div>
          </form>

          {/* Weather & Quick Zine Chips */}
          <div className="mt-5 flex flex-wrap gap-1.5">
            {weather && (
              <span className="inline-flex items-center rounded-full border-[1.5px] border-[#14489B] bg-[#14489B] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FDB813]">
                {weather.city} · {weather.weatherLabel}
                {weather.tempC !== null ? ` ${weather.tempC}°C` : ''}
              </span>
            )}
            {defaultChips.slice(0, 3).map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSend(chip)}
                disabled={!ready || isBusy}
                className="rounded-full border-[1.5px] border-[#14489B] bg-[#FFFDF8] px-2.5 py-1 text-left text-[11px] font-semibold text-[#14489B] shadow-[2px_2px_0_#14489B] transition hover:-translate-y-0.5 hover:bg-[#FDB813]/25 disabled:opacity-40"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Retention Trust Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9.5px] font-bold uppercase tracking-normal text-[#14489B]/85 sm:whitespace-nowrap">
            <span>⚡ 120 Local Kitchens</span>
            <span>·</span>
            <span>🔒 Allergen Shield</span>
            <span>·</span>
            <span>🌶 English &amp; Hinglish</span>
          </div>
        </motion.div>

        {/* CENTER COLUMN — Taped GENIE ORDER TICKET (Live Cart & Checkout Receipt!) */}
        <motion.div
          ref={ticketRef}
          initial={{ opacity: 0, y: 24, rotate: 2.5 }}
          animate={{ opacity: 1, y: 0, rotate: 1.1 }}
          whileHover={{ rotate: 0, y: -3 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20, delay: 0.1 }}
          className="relative mx-auto w-full max-w-[355px] lg:col-span-4 xl:col-span-1"
        >
          {/* Authentic Diagonal Masking Tape Strips */}
          <div className="zine-tape pointer-events-none absolute -right-5 -top-1 z-20 h-7 w-20 rotate-[32deg]" />
          <div className="zine-tape pointer-events-none absolute -bottom-1 -left-5 z-20 h-7 w-20 rotate-[36deg]" />

          <div className="zine-receipt rounded-sm px-5 py-6 sm:px-6">{renderOrderTicketBody()}</div>
        </motion.div>

        {/* RIGHT COLUMN — Tilted Phone Collage + Colorful Food Stickers + Overlapping 01/02/03 */}
        <div className="relative mx-auto w-full max-w-[460px] lg:col-span-4 xl:col-span-1 xl:max-w-none">
          {/* Playful Geometric Zine Paper Swatches behind Collage */}
          <div
            className="pointer-events-none absolute left-6 top-16 z-0 hidden h-28 w-24 -rotate-12 rounded-sm bg-[#FDB813]/75 sm:block"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute right-8 top-28 z-0 hidden h-24 w-28 rotate-12 rounded-sm bg-[#14489B]/15 sm:block"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute bottom-28 left-10 z-0 hidden h-20 w-24 rotate-[16deg] rounded-sm bg-[#14489B]/80 sm:block"
            aria-hidden="true"
          />

          {/* Compact Non-Clipping Nano Banana Illustrated Sticker Collage Framing the Phone */}
          <div className="relative px-0 sm:px-10 xl:px-14">
            <div className="pointer-events-none absolute -left-2 top-6 z-20 hidden sm:block">
              <RamenSticker className="h-24 w-24" />
            </div>
            <div className="pointer-events-none absolute -left-3 top-36 z-20 hidden sm:block">
              <TacoSticker className="h-20 w-24" />
            </div>
            <div className="pointer-events-none absolute bottom-4 -left-1 z-20 hidden sm:block">
              <BobaSticker className="h-24 w-20" />
            </div>
            <div className="pointer-events-none absolute -right-2 top-2 z-20 hidden sm:block">
              <BurgerSticker className="h-24 w-24" />
            </div>
            <div className="pointer-events-none absolute -right-2 top-32 z-20 hidden sm:block">
              <PizzaSticker className="h-24 w-24" />
            </div>
            <div className="pointer-events-none absolute bottom-4 -right-2 z-20 hidden sm:block">
              <DumplingSticker className="h-22 w-24" />
            </div>

            {/* Interactive Phone Frame */}
            <motion.section
              data-snow-ledge="phone"
              initial={{ opacity: 0, y: 28, rotate: 2.5 }}
              animate={{ opacity: 1, y: 0, rotate: 1.4 }}
              transition={{ type: 'spring', stiffness: 180, damping: 22, delay: 0.16 }}
              className="relative z-10 mx-auto flex h-[470px] w-full max-w-[330px] flex-col overflow-hidden rounded-[28px] border-[4px] border-[#14489B] bg-[#FFFDF8] shadow-[6px_6px_0_rgba(20,72,155,0.28)] sm:h-[490px]"
            >
            {/* Phone Notch & App Header */}
            <div className="flex shrink-0 flex-col border-b-2 border-[#14489B]/15 bg-[#14489B] px-3.5 pb-2.5 pt-2 text-white">
              <div className="mx-auto mb-1.5 h-1.5 w-16 rounded-full bg-white/30" />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-zine truncate text-sm tracking-wide text-[#FDB813]">
                    TWIGGY GENIE · LIVE CHAT
                  </div>
                  <div className="font-mono text-[9px] text-white/75">MCP Guardrails Armed</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={handleNewChat}
                      aria-label="New chat"
                      className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSpeakReplies((s) => !s)}
                    aria-label="Toggle voice replies"
                    className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
                  >
                    {speakReplies ? (
                      <Volume2 className="h-3.5 w-3.5 text-[#FDB813]" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Live Order SSE Banner inside Phone */}
            {liveOrder && (
              <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[10px] text-emerald-900">
                <span className="truncate font-mono font-bold">
                  {liveOrder.order_id} · {liveOrder.status}
                  {liveOrder.eta_remaining_minutes > 0 ? ` · ~${liveOrder.eta_remaining_minutes}m` : ''}
                </span>
                <Link href="/orders" className="shrink-0 font-bold underline">
                  Track →
                </Link>
              </div>
            )}

            {/* Chat Messages Stream */}
            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[#FAF5EA]/70 px-3 py-3">
              {messages.length === 0 && (
                <div className="rounded-2xl border-2 border-dashed border-[#14489B]/30 bg-white/90 p-3.5 text-center text-xs text-slate-600">
                  <Sparkles className="mx-auto mb-1.5 h-5 w-5 text-[#FDB813]" />
                  <p className="font-bold text-[#14489B]">Ready to manifest your dish!</p>
                  <p className="mt-0.5 text-[11px]">
                    Type your craving on the left or below — every search, allergen check &amp; order runs live over MCP.
                  </p>
                </div>
              )}

              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 font-mono text-[9px] font-bold uppercase text-[#14489B]/60">
                    {m.role === 'user' ? 'You' : 'Genie · MCP'}
                  </span>
                  <div
                    className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#14489B] text-white shadow-[2px_2px_0_rgba(253,184,19,0.65)]'
                        : 'border-[1.5px] border-[#14489B]/25 bg-white text-[#16243D] shadow-xs'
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
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border-2 border-emerald-600 bg-emerald-50 px-2 py-1.5 text-[10px]">
                                <span className="font-bold text-emerald-900">
                                  ₹{preview.total} · {preview.eta_minutes}m ETA
                                </span>
                                {!preview.requires_high_value_confirm && (
                                  <button
                                    type="button"
                                    onClick={handlePlaceOrder}
                                    disabled={placingOrder}
                                    className="zine-btn-yellow font-zine rounded-full px-2.5 py-0.5 text-[10px] tracking-wide disabled:opacity-40"
                                  >
                                    {placingOrder ? 'Placing…' : 'Confirm & Place'}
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
                </motion.div>
              ))}

              {isBusy && (
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#14489B]">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#FDB813]" />
                  <span>Genie is cooking up safe options…</span>
                </div>
              )}

              {error && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-2.5 py-2 text-[11px] text-red-800">
                  <span className="truncate">{error.message || 'Temporary model error.'}</span>
                  <button
                    type="button"
                    onClick={() => regenerate()}
                    className="shrink-0 rounded-full bg-red-700 px-2 py-0.5 font-bold text-white"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>

            {/* Phone Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex shrink-0 items-center gap-1.5 border-t-2 border-[#14489B]/15 bg-white px-2.5 py-2"
            >
              <button
                type="button"
                onClick={() => toggleVoice('chat')}
                aria-label="Voice input"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#14489B] ${
                  listening ? 'bg-red-100 text-red-700' : 'bg-[#FAF5EA] text-[#14489B]'
                }`}
              >
                {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              </button>
              <input
                id="genie-chat-input"
                name="message"
                aria-label="Message Twiggy Genie"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={ready ? 'Send message or "yes"...' : 'Starting...'}
                disabled={!ready || isBusy}
                className="h-8 flex-1 rounded-full border-[1.5px] border-[#14489B]/30 bg-[#FAF5EA] px-3 text-xs outline-none focus:border-[#14489B] focus:bg-white"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!ready || isBusy || !input.trim()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#14489B] text-[#FDB813] transition hover:bg-[#0E3575] disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.section>
          </div>

          {/* 01 / 02 / 03 Tilted Zine Steps Strip cleanly spaced below phone composer */}
          <div className="relative z-30 mt-4 grid grid-cols-3 gap-2.5 px-1 sm:mt-5">
            {[
              { num: '01 /', title: 'SPEAK YOUR CRAVING', sub: 'Voice or text', bg: 'bg-[#FFFDF8]', tilt: '-rotate-2' },
              { num: '02 /', title: 'GENIE AI CURATES', sub: 'Safe local match', bg: 'bg-[#FDB813]', tilt: 'rotate-1' },
              { num: '03 /', title: 'DISPATCH IN 20 MIN', sub: 'Live SSE tracking', bg: 'bg-[#FFFDF8]', tilt: '-rotate-1' },
            ].map((step) => (
              <div
                key={step.num}
                className={`${step.bg} ${step.tilt} rounded-lg border-2 border-[#14489B] p-2.5 shadow-[3px_3px_0_#14489B] transition-transform hover:rotate-0 hover:-translate-y-0.5`}
              >
                <div className="font-zine text-sm text-[#14489B]">{step.num}</div>
                <div className="font-zine text-[11px] leading-tight text-[#14489B]">{step.title}</div>
                <div className="mt-0.5 text-[9px] font-semibold text-[#16243D]/75">{step.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Animated Mobile Cart Ticket Drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-[#0E3575]/45 backdrop-blur-[2px]"
              onClick={() => setMobileCartOpen(false)}
            />
            <motion.aside
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="fixed inset-x-3 bottom-3 z-50 max-h-[82dvh] overflow-y-auto rounded-2xl border-[3px] border-[#14489B] bg-[#FFFDF8] p-4 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#14489B]/20 pb-2">
                <span className="inline-flex items-center gap-1.5 font-zine text-lg text-[#14489B]">
                  <ShoppingBag className="h-4 w-4" /> ORDER TICKET
                </span>
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  aria-label="Close cart drawer"
                  className="rounded-full border border-[#14489B] p-1 text-[#14489B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderOrderTicketBody()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
