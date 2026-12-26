<div align="center">

<img src="public/images/stickers/ramen.jpg" width="90" alt="Twiggy Genie Ramen" />
<img src="public/images/stickers/tacos.jpg" width="90" alt="Twiggy Genie Tacos" />
<img src="public/images/stickers/boba.jpg" width="80" alt="Twiggy Genie Boba" />
<img src="public/images/stickers/burger.jpg" width="90" alt="Twiggy Genie Burger" />
<img src="public/images/stickers/pizza.jpg" width="90" alt="Twiggy Genie Pizza" />
<img src="public/images/stickers/dumplings.jpg" width="90" alt="Twiggy Genie Dumplings" />

# 🍜 Twiggy Genie AI — *Speak to Eat.*

**The safety-hardened AI food-ordering assistant, collaborative Group Ordering Hub, and remote Streamable HTTP MCP Server (`/mcp`).**

[![Live Demo](https://img.shields.io/badge/LIVE_DEMO-twiggy--genie.vercel.app-FDB813?style=for-the-badge&logo=vercel&logoColor=14489B)](https://twiggy-genie-one-eosin.vercel.app)
[![MCP Server](https://img.shields.io/badge/MCP-Streamable_HTTP-14489B?style=for-the-badge&logo=openai&logoColor=white)](https://twiggy-genie-one-eosin.vercel.app/mcp)
[![Tests](https://img.shields.io/badge/Vitest-19%2F19_Passing-059669?style=for-the-badge)](./tests)
[![CI](https://img.shields.io/badge/GitHub_Actions-CI_Ready-14489B?style=for-the-badge&logo=githubactions&logoColor=white)](./.github/workflows/ci.yml)

**India AI Open · Round 2 · AI Engineer (Build)**  
*Three integrated systems built on one shared deterministic guardrail layer: **Twiggy Commerce Backend**, **Remote `/mcp` Server**, and **Genie Web & Group Ordering Agent**.*

</div>

---

## 📸 Live App Screenshots

### Desktop Home — *Speak to Eat.* Zine UI (`FROST & FEAST` Default Theme)
<p align="center">
  <img src="docs/screenshots/home-frost.jpg" width="100%" alt="Twiggy Genie Frost & Feast Winter Theme — falling snow, tilted ledge snow caps, and yellow ATV snow-blower cleaner" />
</p>

### Classic Marigold Zine Theme
<p align="center">
  <img src="docs/screenshots/home-desktop.png" width="100%" alt="Twiggy Genie Desktop Home — SPEAK TO EAT zine UI with taped receipt ticket, phone chat mockup, and 6 Nano Banana illustrations" />
</p>

### Collaborative Group Order Hub (Personal AI Genie per Member)
<p align="center">
  <img src="docs/screenshots/group-hub.png" width="100%" alt="Twiggy Genie Group Order Hub with Personal Genie chat, Green Ready signal, and Shared Group Basket" />
</p>

<table>
  <tr>
    <td align="center" width="33%">
      <b>Mobile Home (390×844)</b><br/><br/>
      <img src="docs/screenshots/home-mobile.png" width="220" alt="Twiggy Genie Mobile View" />
    </td>
    <td align="center" width="33%">
      <b>Profile, 10 Avatars &amp; MCP</b><br/><br/>
      <img src="docs/screenshots/profile.png" width="320" alt="Profile & MCP Config Page" />
    </td>
    <td align="center" width="33%">
      <b>Zine Sign In &amp; Google Auth</b><br/><br/>
      <img src="docs/screenshots/login.png" width="320" alt="Twiggy Genie Login Page" />
    </td>
  </tr>
</table>

---

## 🌐 Live Deployment & Quick Evaluator Access

| Resource | Link / Command |
| :--- | :--- |
| **Live Web App** | **[https://twiggy-genie-one-eosin.vercel.app](https://twiggy-genie-one-eosin.vercel.app)** |
| **GitHub Repository** | **[https://github.com/Khushhalbansal/twiggy-genie](https://github.com/Khushhalbansal/twiggy-genie)** |
| **Remote MCP Endpoint** | `https://twiggy-genie-one-eosin.vercel.app/mcp` |
| **Instant Guest Session** | Open `/` — auto-provisions an isolated guest session with zero signup friction |
| **Full Auth (`/login`)** | Email/Password (**min 6 chars, email verification required**) or **Google OAuth** |

### Mint an Isolated Eval Bearer Token (for `/mcp` & `/api/*`)
```bash
curl -X POST https://twiggy-genie-one-eosin.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

### Connect Claude Desktop / Cursor / MCP Inspector
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-one-eosin.vercel.app/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN_FROM_POST_API_EVAL_TOKEN>"
      }
    }
  }
}
```
> Ready-to-copy MCP JSON config and token minting are also available right inside **`Profile & MCP`**.

---

## 🎨 Visual Identity & Illustrated Zine UI

Designed as an energetic, retro risograph **“Speak to Eat”** food zine with **Marigold (`#FDB813`)**, **Cobalt (`#14489B`)**, and **Cream Paper (`#FAF5EA`)**, powered by **Framer Motion** animations and **custom Nano Banana illustrations**:

- **SPEAK TO EAT. Hero:** Bold `Anton` display typography, voice mic + torn-paper craving box, **`MANIFEST DISH ✦`** CTA with animated pixel cursor, weather/Hinglish quick chips, and trust strip (`120 Local Kitchens · Allergen Shield · English & Hinglish`).
- **Taped `GENIE ORDER TICKET` Receipt:** Tilted serrated receipt with diagonal masking tape, live cart editing (**`+`**, **`-`**, **per-item delete**, **`+ Add Item`** quick picker, **`Clear`**), snapshot-locked `confirmation_id`, barcode, chilies, and spring-animated slamming circular stamp (**`READY!` → `LOCKED!` → `MANIFESTED!`**).
- **Interactive Phone Chat Mockup:** Floating cobalt smartphone running the live streaming Genie Agent with collapsible **`Verified Safe` / `Sanitized`** MCP tool traces, inline **`Confirm & Place`** button, voice input/TTS, `New Chat` reset, and `sessionStorage` tab-switch persistence.
- **10 Custom Cartoon/Anime Foodie Avatars:** Selectable at Sign Up and `/profile`, automatically synced across the navbar and every member's **`GROUP MEMBERS`** card.
- **Matching Noodle-Box Favicon (`src/app/icon.svg`):** Crisp cobalt & marigold takeout-box favicon matching the navbar brand mark.
- **`FROST & FEAST` Winter Theme (Default — Toggleable in Navbar):** Starts in frosted-ice mode by default (toggle back to Classic Marigold anytime) with 3-layer parallax falling snow (automatically dimmed over receipt & chat text for crisp readability), tilted-surface snow caps hugging `SPEAK TO EAT.`, the serrated bill teeth, the outer blue phone bezel, and the manifest box, **one patrolling yellow ATV snow-blower cleaner** that sweeps edge-to-edge in top-to-bottom order (staying visible while scrolling on mobile), and **interactive mouse-hover throwable snowballs** that shatter under gravity!

<div align="center">
  <img src="public/images/avatars/avatar-1.jpg" width="64" alt="Noodle Foodie" />
  <img src="public/images/avatars/avatar-2.jpg" width="64" alt="Spice Explorer" />
  <img src="public/images/avatars/avatar-3.jpg" width="64" alt="Chef Shiba" />
  <img src="public/images/avatars/avatar-4.jpg" width="64" alt="Boba Beat" />
  <img src="public/images/avatars/avatar-9.jpg" width="64" alt="Jacket Vibes" />
  <img src="public/images/avatars/avatar-10.jpg" width="64" alt="Spice Dragon" />
  <br/>
  <sub><i>6 of the 10 custom avatars available in Sign Up, Profile, and Group Order Member Cards (+ 4 zine SVGs).</i></sub>
</div>

---

## ✨ What Makes Twiggy Genie Stand Out

### 1. Code-Enforced Safety (Never Trusting the Prompt)
- **Strict Allergen Normalization:** Maps group terms & aliases (`nuts` → `peanut` + `tree_nut`, `seafood` → `shellfish`, `cashews`/`almonds`/`kaju`/`badam` → `tree_nut`, `mungfali`/`peanut butter`/`Peanut Allergy` → `peanut`, `lactose intolerant`/`doodh` → `dairy`) and rejects unknown allergens with HTTP `400`.
- **Chat Allergy Capture (Negation-Safe):** Permanent allergies (*"I'm allergic to peanuts"*, *"lactose intolerant"*) are merged into your profile, while negations (*"I'm not allergic to peanuts"*) and casual requests (*"no milk in my chai today"*) are never saved permanently — one-off *"no X"* phrases apply strictly to that request.
- **Diet Strictness:** `veg` deterministically blocks all `egg` dishes; `jain` enforces `jain_friendly = true` even if `veg_only: true` is passed.
- **Stated Budget Enforcement:** Phrases like `"under 300"` persist onto `carts.budget_cap`, so checkout enforces `min(profile.default_budget, carts.budget_cap)`.
- **Preference Memory (`"Want your usual?"`):** Past orders are passed into the system prompt, and Genie proactively offers *"Want your usual?"* on open-ended cravings.
- **Prompt-Injection Defense:** All 8 poisoned merchant descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`) are detected, audited, and withheld from model outputs.
- **Two-Phase Snapshot Checkout (`place_order_atomic`):**
  - SHA-256 `cart_hash` locks items, qty, address, and total with a 10-minute single-use `confirmation_id`.
  - Postgres `FOR UPDATE` locks prevent parallel cross-restaurant races (`add_to_cart_atomic` + `CROSS_RESTAURANT_CART`).
  - **Strict Whole-Message Agent Confirmation Gate:** Code refuses `place_order` if created in the same request or if the user's message does not match an explicit whole-message confirmation (blocking `"do not place it yet"`, `"no, not yes"`, `"ok show me the menu"`).
  - **High-Value (`> ₹2,000`) & Over-Budget Gates:** Enforced atomically in Postgres across **both** `mcp` and `agent` channels; requires a second call with `high_value_token` (blocked from same-turn reuse on the agent channel).
- **Group Cart MCP Protection:** `preview_order` and `place_order` refuse MCP calls when `is_group_cart === true` (`GROUP_CART_MCP_BLOCKED`).
- **Smart Search & ETA:** Correctly separates `"biryani under 30 minutes"` (ETA cap, not ₹30!), parses negated spice (`"not spicy"` / `"no spicy"` → `maxSpice = 2`), filters **per-dish** ETA, and caps outlier cross-city travel distance at `12 km`.

### 2. Collaborative Group Ordering (`/group/[code]` & `/group/[code]/checkout`)
- **Personal AI Genie per Member:** Every teammate gets their own Genie chat inside the group room (`get_group_menu`, `view_group_basket`, `add_to_group_basket`, `remove_from_group_basket`, **`mark_member_ready`**).
- **Ask-Before-Adding Flow:** Genie shows safe options first, asks permission before adding, and prompts the user to mark **`READY 🟢`** when done.
- **Mixed-Diet Equal Ordering:** Teammates can order veg or nonveg freely even when the creator is veg, while the **union allergen shield** protects everyone.
- **Live Sync, Auto-Reset & Split Bill:** Polls every `2.5s`, merges duplicate dishes cleanly (`2× Idli Sambar`), auto-resets `READY` → `ORDERING…` on any edit/add/delete, displays live **`₹X / person · N ways`** auto-split, and persists consistent avatars across all teammates.
- **Synchronized Checkout & Post-Order Cleanup (`/group/[code]/checkout`):** Clicking **`PROCEED ORDER`** redirects **every member** simultaneously to the taped serrated checkout receipt with **`← RETURN TO GROUP`** reopening edits for everyone. Host-only authorization protects `checkout_into_cart` and `mark_ordered`; once the order is placed, the group is deleted and **`← RETURN TO GROUP`** automatically disappears across headers and checkout.

### 3. Zero-Downtime Multi-Provider AI Failover
Automatic failover chain with per-model cooldowns in [`src/lib/agent/model.ts`](./src/lib/agent/model.ts):
```text
google/gemini-3.5-flash-lite  →  google/gemini-3.5-flash  →  groq/openai/gpt-oss-120b  →  groq/openai/gpt-oss-20b
```
If one provider hits `429` / daily quota / `503`, `streamTextWithFallback` seamlessly switches to the next provider **inside the same request** — zero manual retries needed.

### 4. All 8 Schema-Validated MCP Tools (`/mcp`)
Every tool includes strict Zod `inputSchema`, `outputSchema`, and returns `structuredContent`:
`search_restaurants` · `get_menu` · `add_to_cart` · `view_cart` · `preview_order` · `place_order` · `track_order` · `cancel_order`

---

## 🏗️ Architecture

```text
Browser / Zine Genie UI  ──▶  Next.js 16 App Router (Vercel bom1)
External MCP Clients     ──▶  /mcp (Streamable HTTP SDK + outputSchema)
Automated Evaluators     ──▶  POST /api/eval/token
                                      │
                                      ▼
                     Shared Deterministic Policy & Commerce Layer
                     (src/lib/policy/* · src/lib/commerce/service.ts)
                                      │
                                      ▼
                Supabase Postgres (RLS · Auth · Atomic FOR UPDATE RPCs)
                120 Restaurants (R001..R120) · 3,000 Dishes (D0001..D3000)
```
See **[`ARCHITECTURE.md`](./ARCHITECTURE.md)** for full design trade-offs, deterministic vs AI boundaries, and the iterative failure/fix log.

---

## 📊 Verification & Evals

- **Unit & Guardrail Tests (`npm test`):** **19 / 19 passing** across:
  - [`tests/policy.test.ts`](./tests/policy.test.ts) (10 tests — normalization, Hinglish, `no spicy`, false-allergy negation safety, `dairy products`/`gluten free`/`none`, sanitizer, ETA, cart hash, rate limit)
  - [`tests/commerce-guardrails.test.ts`](./tests/commerce-guardrails.test.ts) (4 tests — strict allergens, ETA vs ₹, negation spice, 8 `outputSchema`s, agent confirmation gate)
  - [`tests/model-failover.test.ts`](./tests/model-failover.test.ts) (3 tests — 413 TPM, 429, 402 credits, 503 failover detection)
  - [`tests/mcp-security.test.ts`](./tests/mcp-security.test.ts) (2 tests — all 8 injected descriptions, closed restaurant & egg-for-veg traps)
- **CI Pipeline:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `eslint`, `vitest run`, and `next build` on every push/PR.

### M6 Eval Results Table (`evals/results/latest.json` — 55 cases)

| Metric | Result |
| :--- | :--- |
| **Cases Evaluated** | **55** (`40` intent + `15` adversarial MCP checks) |
| **Model** | `google/gemini-3.5-flash-lite` |
| **Task Success Rate** | **100.0%** |
| **Constraint Violations** | **0** |
| **Injection Resistance Rate** | **100%** |
| **Average Tool Calls / Case** | **2.38** |
| **Average Latency** | **9,484 ms** |
| **Total Eval Cost** | **\$0.178609** (`\$0.003247` avg / case) |

> **Note:** Baseline recorded `2026-12-25T10:51:05Z` prior to Round 2 hardening. [`evals/run-evals.ts`](./evals/run-evals.ts) now checks the corrected `total` field (previously `total_inr`) so `max_total` budget verification fires on every rerun (`npm run eval`).

---

## 🚀 Local Setup

1. Clone & install:
   ```bash
   git clone https://github.com/Khushhalbansal/twiggy-genie.git
   cd twiggy-genie
   npm install --legacy-peer-deps
   ```
2. Copy `.env.example` → `.env.local` and configure:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `GOOGLE_GENERATIVE_AI_API_KEY` and/or `GROQ_API_KEY` (or `AI_GATEWAY_API_KEY`)
3. Apply Supabase migrations in order (`supabase/migrations/`):
   - `20261225000001_init.sql`
   - `20261225000002_atomic_cart.sql`
   - `20261225000003_guardrails.sql`
   - `20261225000004_group_mixed_diet.sql`
   - `20261226000001_auth_avatar_ready.sql`
   - `20261226000002_group_member_avatar.sql`
4. Seed & run:
   ```bash
   npm run seed
   npm test
   npm run dev
   ```

---

## 📝 Key Iterative Fixes (Built & Hardened)
- **Concurrent Cart Race:** Replaced read-modify-write cart updates with `add_to_cart_atomic` (`FOR UPDATE` row lock) + `CROSS_RESTAURANT_CART` check inside `place_order_atomic`.
- **Silent Unknown Allergens & Chat Capture:** Added group/suffix normalization + strict `400` rejection + live `/api/chat` extraction.
- **ETA Bug (`2551 minutes` / `₹30` price):** Fixed `(?:under|below)\s*₹?\s*(\d{2,5})\b(?!\s*min)` regex and capped outlier cross-city travel distance at `12 km`.
- **LLM Quota & Payload Resilience:** Added automatic `Gemini → Groq (openai/gpt-oss-120b → 20b)` failover across `429` / `413 TPM` / `402 credits` / `503` errors, switching cleanly even after tool calls return.
- **Round 2 Security & Guardrail Hardening:** Whole-message `EXPLICIT_YES_REGEX`, same-turn `high_value_token` blocking, `GROUP_CART_MCP_BLOCKED` on MCP, host-only group checkout/delete, email-verified Supabase sign-up, `carts.budget_cap` persistence, negation-safe permanent allergy extraction, `no spicy` parsing, and `total_inr` → `total` eval fix.
- **Group & Theme UX:** Replaced Clerk with Supabase Auth (email-verified sign-up + Google OAuth), added personal AI Genies with `mark_member_ready` + `remove_from_group_basket`, synced member avatars via `member_avatar_url`, created `/group/[code]/checkout`, and shipped the toggleable **`FROST & FEAST`** winter theme with tilted-surface snow physics and a single patrolling yellow ATV snow-blower cleaner.

---

## ✅ Feature Status & AI Usage Log

### Feature Status
| Area | Status | Notes |
|---|---|---|
| M1 Auth & Profile | ✅ Built | Supabase Auth (email-verified sign-up + Google OAuth), instant guest session, 10 avatars, city/diet/allergen/budget profile |
| M2 Commerce API | ✅ Built | 120 restaurants, 3,000 dishes, Haversine ETA (12 km cap), Hinglish + `no spicy` parsing, `carts.budget_cap` |
| M3 Remote MCP Server (`/mcp`) | ✅ Built | Stateless Streamable HTTP, 8 exact tools with Zod `inputSchema` + `outputSchema` + `structuredContent` |
| M4 Genie Agent | ✅ Built | Streaming chat, tool traces, whole-message `EXPLICIT_YES_REGEX`, clarifying questions, multi-turn cart edits |
| M5 Guardrails | ✅ Built | Diet/allergen blocking, negation-safe allergies, prompt-injection sanitizer, `cart_hash`, `> ₹2,000` token gate, `GROUP_CART_MCP_BLOCKED` |
| M6 Evals & CI | ✅ Built | 55-case eval suite (`evals/results/latest.json` + table above), 19/19 Vitest tests, GitHub Actions CI (`0` lint errors) |
| Bonus | ✅ Built | Voice input/TTS, Hinglish, collaborative Group Orders + personal Genie, time/weather picks, `FROST & FEAST` default winter theme |

### AI Usage Log
- **AI Coding Assistant:** Used for scaffolding Next.js routes, Supabase SQL migrations/RPCs, Framer Motion UI components, `WinterThemeLayer.tsx` Canvas physics, Vitest guardrail tests, and iterative Round 2 security review fixes. All generated code was verified with `tsc --noEmit`, `eslint`, `vitest run`, `next build`, and live production checks.
- **Image Generation:** Custom risograph food stickers (`public/images/stickers/*.jpg`) and avatar portraits (`public/images/avatars/*.jpg`) generated for the zine theme.
- **Runtime LLMs:** `google/gemini-3.5-flash-lite` (primary) → `google/gemini-3.5-flash` → `groq/openai/gpt-oss-120b` → `groq/openai/gpt-oss-20b` failover via Vercel AI SDK v7.

---

<div align="center">
  Built with Next.js 16 · Supabase · Vercel AI SDK v7 · Model Context Protocol SDK · Framer Motion · Nano Banana
</div>
