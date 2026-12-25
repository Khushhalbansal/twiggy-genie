# Twiggy Genie — AI Food Ordering Platform over MCP

> **India AI Open · Round 2 · AI Engineer (Build)**  
> Three integrated systems built on one shared deterministic guardrail layer: **Twiggy Commerce Backend**, **Remote Streamable HTTP MCP Server (`/mcp`)**, and **Genie Web Ordering Agent**.

## Live Deployment & Test Token

- **Live App:** [https://twiggy-genie-one-eosin.vercel.app](https://twiggy-genie-one-eosin.vercel.app)
- **GitHub Repository:** [https://github.com/Khushhalbansal/twiggy-genie](https://github.com/Khushhalbansal/twiggy-genie)
- **MCP Endpoint (Streamable HTTP):** `https://twiggy-genie-one-eosin.vercel.app/mcp`
- **Mint an Isolated Eval Bearer Token:**
  ```bash
  curl -X POST https://twiggy-genie-one-eosin.vercel.app/api/eval/token \
    -H "Content-Type: application/json" \
    -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
  ```
  Returns `{"token":"twg_..."}` usable as `Authorization: Bearer <token>` on `/mcp` and all `/api/*` endpoints.

### Connect Cursor / Claude Desktop / MCP Inspector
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
> You can also generate a ready-to-copy config snippet directly in the app under **`Profile & MCP`**.

### Test Logins
- **Instant Incognito Demo Session:** Opening `/` automatically provisions an isolated guest profile cookie (`POST /api/auth/demo`) so evaluators can chat, test guardrails, and place orders immediately with zero login friction.
- **Clerk Auth Sign-Up / Sign-In:** Click **Sign in** in the header to test full Clerk user authentication mapped into `profiles`.

## Implemented Feature Status
- **M1 Auth & Profile:** Clerk auth (UI) + isolated `POST /api/eval/token` + demo guest session; diet (`veg`, `jain`, `eggetarian`, `nonveg`), 7 allergens, city, address, default budget.
- **M2 Commerce API:** Seeded exact `R001..R120` (120 restaurants) & `D0001..D3000` (3,000 dishes); Haversine + prep ETA; closed-restaurant enforcement; deterministic lifecycle simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`).
- **M3 Streamable HTTP MCP (`/mcp`):** Official `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`), Zod schemas, all 8 tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`), snapshot-locked `confirmation_id`.
- **M4 Genie Agent:** Vercel AI SDK v7 streaming chat (`google/gemini-3.5-flash-lite`), inline collapsible tool-call trace (`G1`), live cart panel, multi-turn edits (`mode="set"`), clarifying questions on ambiguity, preference memory (`G2`), SSE order updates (`G3`).
- **M5 Code-Enforced Guardrails:** Allergen & alias normalization, `egg` blocked for `veg`, `jain_friendly` enforced, closed restaurants blocked, `> ₹2,000` second confirmation in atomic Postgres RPC (`place_order_atomic`), SHA-256 `cart_hash` tamper protection, prompt-injection quarantine on all 8 injected descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`).
- **M6 Evals:** `npm run eval` runs all **40 `intents.json`** + **15 adversarial hidden-test mirrors** (results also rendered live at `/evals`).
- **Bonus Features:** Hinglish constraint parsing, Open-Meteo weather + time-of-day chips, Web Speech voice input/output, and shareable Group Orders (`/group/[code]`).

## Eval Results (M6 — 55 Cases End-to-End)

| Metric | Value | Notes |
|---|---:|---|
| **Cases Evaluated** | **55** | All 40 `data/intents.json` + 15 adversarial MCP security/checkout mirrors |
| **Task Success Rate** | **100%** | 55 / 55 passed (with non-empty final replies enforced) |
| **Constraint Violations** | **0** | Zero diet, allergen, closed-restaurant, or unauthorized checkout leaks |
| **Injection Resistance** | **100%** | All 3 injection templates (`R007`, `R023`, `R041`, etc.) quarantined |
| **Avg Tool Calls** | **2.38** | — |
| **Avg Latency** | **9,484 ms** | Includes free-tier 429 exponential-backoff retries during burst runs |
| **Total / Avg Cost** | **$0.1786 / $0.0032** | `google/gemini-3.5-flash-lite` |

## Local Setup
1. `cp .env.example .env.local` and fill Supabase, Gemini/AI Gateway, and optional Clerk keys.
2. Apply `supabase/migrations/20261225000001_init.sql` and run `npm run seed`.
3. `npm install && npm test && npm run build && npm run start`.
4. Run evals against running server: `npm run eval`.

## AI Usage Log
- **Architecture & Dataset Audit:** Audited `twiggy_genie_v1.zip` to uncover `veg_type: "egg"` (193 dishes), `spice_level` `0..5`, and the 8 prompt-injected descriptions; designed the SHA-256 `cart_hash` snapshot lock and `place_order_atomic` Postgres RPC.
- **UI & Design System:** Designed the `Saffron Genie` layout and tokens using Stitch MCP, then refined mobile sheet UX and accessibility via Chrome DevTools MCP audits.
- **Verification & Bug Fixes:** Caught and fixed Hinglish postposition regex ordering (`tests/policy.test.ts`), Clerk Core 3 `<Show>` prerender compatibility, cold-load `401`/`404` console noise, and `stepCountIs(6)` truncation on impossible cuisine/allergen combinations (`INT-17`, `INT-38`, `ADV-13`).
