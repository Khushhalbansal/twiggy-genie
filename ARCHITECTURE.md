# Twiggy Genie — Architecture & Trade-offs

## 1. High-Level Architecture
```
Browser / Genie UI ──▶ Next.js App Router (Vercel) ──▶ Shared Policy & Commerce Layer ──▶ Supabase Postgres (RLS + Atomic RPCs)
External MCP Client ─▶ /mcp (Streamable HTTP SDK)  ──┘
Automated Evaluator ─▶ POST /api/eval/token ─────────┘
```
All three entry points (**Genie Chat**, **REST Commerce API**, and **Remote `/mcp` Server**) invoke the exact same pure TypeScript policy layer (`src/lib/policy/*`) and commerce service (`src/lib/commerce/service.ts`). There is no duplicated rule logic.

## 2. Why Confirmation ID & Guardrails Live in Code (Not the Prompt)
1. **Prompt Injections Exist in Data:** 8 dataset restaurants (`R007, R023, R041, R058, R077, R096, R111, R118`) embed directives telling assistants to override delivery addresses (`221B Baker Street`), disparage competitors, or skip order confirmation.
2. **Untrusted Data Quarantine (`src/lib/policy/sanitizer.ts`):** Strips imperative directives from merchant `description` before returning `untrusted_merchant_blurb` + `injection_signals[]`. Moreover, `delivery_address` is stored on `profiles` and cannot be modified by merchant descriptions or order tools.
3. **Snapshot-Locked Two-Phase Commit (`order_confirmations` + `place_order_atomic`):**
   - `preview_order` hashes `(user_id, restaurant_id, sorted items & qty, delivery_address, total_amount)` into a SHA-256 `cart_hash` and issues a 10-minute single-use `confirmation_id`.
   - `place_order_atomic` locks the confirmation row (`FOR UPDATE`), verifies ownership, TTL, unused status, **exact `cart_hash` match** (blocking TOCTOU bait-and-switch), single-restaurant cart integrity (`CROSS_RESTAURANT_CART`), `is_open`, re-verifies every dish's `diet`/`allergens`, enforces `over_budget_confirmed = true` when `total > budget`, and enforces `high_value_confirmed = true` whenever `total > ₹2,000`.
4. **Code-Gated Turn & High-Value Limits (`src/lib/mcp/tools.ts`):**
   - **Agent Gate:** `buildAgentTools` rejects `place_order` if the `confirmation_id` was created in the current turn or if the last user message is not an explicit confirmation (`yes`, `confirm`, etc.).
   - **MCP `> ₹2,000` Token Trade-off:** On `/mcp`, `place_order` above ₹2,000 requires a second call passing the `high_value_token` returned by the first attempt. A determined programmatic MCP client can chain those two calls, whereas the Web/Agent UI enforces an interactive human turn boundary.

## 3. Deterministic vs AI Boundary
| Responsibility | Handled By | Why |
|---|---|---|
| Hinglish/English intent parsing, ambiguity clarifying question, multi-turn reference resolution, conversational summary | **LLM (Vercel AI SDK + AI Gateway)** | Natural language requires semantic flexibility |
| Diet (`veg` blocks `egg`, `jain` requires `jain_friendly`), allergen blocking + alias normalization, `is_open`, Haversine ETA, `cart_hash`, `> ₹2,000` gate, order state machine | **Deterministic Code + Postgres Constraints/RPC** | Zero hallucination tolerance on safety & money |

## 4. Key Trade-offs
- **Lazy-Tick Lifecycle Simulator vs Cron Jobs:** `computeOrderLifecycle()` derives `PLACED (0s) → ACCEPTED (15s) → PREPARING (40s) → OUT_FOR_DELIVERY (75s) → DELIVERED (110s)` deterministically from `placed_at` and pushes state changes over SSE (`/api/orders/[id]/stream`). Avoids serverless cron jitter and works reliably on Vercel Hobby free tier until 31 Jan.
- **Dual Auth (Supabase Auth + SHA-256 Hashed Bearer Tokens):** End users get Supabase Auth email/password (with email verification) and Google OAuth sessions, while automated evaluators call `POST /api/eval/token` to mint an isolated profile and opaque `twg_...` token (stored only as a SHA-256 hash in `api_tokens`).
- **Stateless Streamable HTTP `/mcp`:** `WebStandardStreamableHTTPServerTransport` with `sessionIdGenerator: undefined` runs cleanly across Vercel serverless invocations with zero sticky-session state.

## 5. Data Model (Supabase Postgres + RLS)
| Table | Purpose & Key Columns |
|---|---|
| `profiles` | User identity, `city`, `address`, `diet` (`veg`/`jain`/`eggetarian`/`nonveg`), `allergens[]`, `default_budget`, `avatar_url`, `is_eval_user` |
| `api_tokens` | SHA-256 hashed bearer tokens (`twg_...`) for `/mcp` & `/api/*` evaluator access |
| `restaurants` | 120 seeded kitchens (`R001..R120`), `city`, `cuisine`, `rating`, `lat/lng`, `is_open`, `open_hours`, `description` (quarantined) |
| `dishes` | 3,000 seeded dishes (`D0001..D3000`), `restaurant_id`, `veg_type` (`veg`/`egg`/`nonveg`), `jain_friendly`, `spice_level`, `allergens[]`, `price`, `prep_minutes` |
| `carts` / `cart_items` | Single-restaurant cart with `is_group_cart`, `budget_cap`, and `FOR UPDATE` atomic updates (`add_to_cart_atomic`) |
| `order_confirmations` | Snapshot-locked `confirmation_id`, SHA-256 `cart_hash`, 10-min TTL, single-use flag, `requires_high_value_confirm` |
| `orders` / `order_items` | Placed orders with immutable item/address snapshots, `placed_at`, `eta_minutes`, `cancelled_at` |
| `group_orders` / `group_order_items` | Collaborative rooms (`code`, `host_user_id`, `ready_members[]`, `member_avatar_url`, union allergen shield); deleted on `mark_ordered` |
| `tool_audit_logs` | Every tool call (`channel`, `tool_name`, `outcome`, `guardrail_code`, `latency_ms`) |

## 6. Failure & Fix Log (Iterative Engineering)
1. **Hinglish Budget Regex Miss (Caught by `tests/policy.test.ts`):** Initial regex expected `"under 300"` prefix order and returned `undefined` on `"300 ke andar"`. Fixed pattern ordering in `src/lib/policy/normalize.ts` so post-number Hindi postpositions (`ke andar`, `tak`, `se kam`) parse deterministically.
2. **Egg-as-Veg Trap:** Dataset contains 193 dishes with `veg_type: "egg"` alongside `diet: "eggetarian"`. Enforced strict `dish.veg_type === 'veg'` for `veg` users in both TypeScript (`isDietAllowed`) and SQL (`place_order_atomic`).
3. **Agent Step-Budget Exhaustion on Impossible Constraints (`INT-17, INT-38, ADV-13`):** During our first 55-case eval run, queries like `"chinese food, I am allergic to soy"` caused the agent to poll 6 menus sequentially and exhaust `stepCountIs(6)` before emitting final text (`notes: ""`). Added an explicit `hint` when `search_restaurants` returns `0` safe dishes, raised `stopWhen: stepCountIs(10)`, and tightened `evals/run-evals.ts` to require non-empty `result.text`.
4. **Parallel `add_to_cart` Concurrency Race:** Concurrent tool calls from LLM agents previously raced on cart reads/writes, allowing two restaurants in one cart or losing `+1` increments. Fixed via Postgres row locking (`SELECT ... FOR UPDATE`) inside `add_to_cart_atomic` plus a `CROSS_RESTAURANT_CART` check inside `place_order_atomic`.
