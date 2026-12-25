'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Send, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';

interface GroupPersonalGenieProps {
  code: string;
  memberName: string;
  memberAllergens: string;
  onBasketUpdated: () => void;
}

export function GroupPersonalGenie({
  code,
  memberName,
  memberAllergens,
  onBasketUpdated,
}: GroupPersonalGenieProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const storageKey = `twiggy_group_genie_${code}`;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `/api/group/${code}/chat`,
      }),
    [code],
  );

  const { messages, setMessages, sendMessage, regenerate, status, error } = useChat({ transport });
  const isBusy = status === 'streaming' || status === 'submitted';

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) setMessages(parsed);
      }
    } catch {
      // ignore corrupt sessionStorage
    }
  }, [storageKey, setMessages]);

  useEffect(() => {
    if (!isBusy && messages.length > 0) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-24)));
      } catch {
        // ignore quota errors
      }
    }
    if (status === 'ready') {
      onBasketUpdated();
    }
  }, [messages, status, isBusy, storageKey, onBasketUpdated]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isBusy]);

  const handleSend = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || isBusy) return;
    if (!override) setInput('');
    await sendMessage(
      { text },
      {
        body: {
          member_name: memberName.trim() || 'Guest',
          member_allergens: memberAllergens,
        },
      },
    );
  };

  const quickChips = [
    'Add something spicy veg under ₹350',
    'Show me the best nonveg pick',
    'Add 1 dosa or idli combo',
  ];

  return (
    <div className="flex h-[390px] flex-col overflow-hidden rounded-xl border-2 border-[#14489B] bg-white">
      <div className="flex items-center justify-between border-b border-[#14489B]/20 bg-[#FDB813]/25 px-3 py-1.5 text-[11px]">
        <span className="font-zine inline-flex items-center gap-1.5 tracking-wide text-[#14489B]">
          <Sparkles className="h-3.5 w-3.5" />
          {(memberName.trim() || 'GUEST').toUpperCase()}&apos;S PERSONAL GENIE
        </span>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              try {
                sessionStorage.removeItem(storageKey);
              } catch {
                // ignore
              }
            }}
            className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#14489B] hover:underline"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto bg-[#FAF5EA]/60 p-3">
        {messages.length === 0 && (
          <div className="space-y-2 rounded-xl border-2 border-dashed border-[#14489B]/30 bg-white p-3 text-xs text-[#16243D]">
            <p className="font-bold text-[#14489B]">
              Hey {memberName.trim() || 'friend'}! Tell me what you want to eat.
            </p>
            <p className="text-[11px] text-slate-600">
              I&apos;ll find matching dishes from this restaurant, respect everyone&apos;s allergies, and drop your picks straight into the shared group basket!
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="rounded-full border border-[#14489B] bg-[#FAF5EA] px-2.5 py-1 text-[10px] font-bold text-[#14489B] hover:bg-[#FDB813]/30"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <span className="mb-0.5 font-mono text-[9px] font-bold uppercase text-[#14489B]/60">
              {m.role === 'user' ? memberName.trim() || 'You' : 'Your Genie'}
            </span>
            <div
              className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#14489B] text-white'
                  : 'border-[1.5px] border-[#14489B]/25 bg-white text-[#16243D]'
              }`}
            >
              {m.parts.map((part, idx) => {
                if (part.type === 'text') {
                  return (
                    <div key={idx} className="whitespace-pre-wrap">
                      {part.text}
                    </div>
                  );
                }
                if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
                  const out = (part as unknown as { output?: { ok?: boolean; added?: { name?: string } } }).output;
                  const blocked = out && out.ok === false;
                  const name = part.type.startsWith('tool-') ? part.type.slice(5) : part.type;
                  return (
                    <div
                      key={idx}
                      className={`my-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold ${
                        blocked ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {blocked ? <ShieldAlert className="h-2.5 w-2.5" /> : <ShieldCheck className="h-2.5 w-2.5" />}
                      <span>
                        {name}
                        {out?.added?.name ? ` · Added ${out.added.name}` : ''}
                      </span>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        ))}

        {isBusy && (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#14489B]">
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#FDB813]" />
            <span>Your Genie is updating the shared basket…</span>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800">
            <span className="truncate">{error.message || 'Temporary error'}</span>
            <button
              type="button"
              onClick={() => regenerate()}
              className="rounded-full bg-red-700 px-2 py-0.5 font-bold text-white"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-1.5 border-t-2 border-[#14489B]/15 bg-white px-2.5 py-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Ask your Genie: "Add 1 spicy paneer..."'
          disabled={isBusy}
          className="h-9 flex-1 rounded-full border-[1.5px] border-[#14489B]/40 bg-[#FAF5EA] px-3 text-xs outline-none focus:border-[#14489B] focus:bg-white"
        />
        <button
          type="submit"
          disabled={isBusy || !input.trim()}
          aria-label="Send to Group Genie"
          className="zine-btn-yellow flex h-9 items-center gap-1 rounded-full px-3 font-zine text-xs tracking-wide disabled:opacity-40"
        >
          <span>SEND</span>
          <Send className="h-3 w-3" />
        </button>
      </form>
    </div>
  );
}
