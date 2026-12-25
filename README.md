# Twiggy Genie — AI Food Ordering Platform over MCP

> **India AI Open · Round 2 · AI Engineer (Build)**  
> Three integrated systems built on one shared deterministic guardrail layer: **Twiggy Commerce Backend**, **Remote Streamable HTTP MCP Server (`/mcp`)**, and **Genie Web Ordering Agent**.

## Live Deployment & Test Token

- **Live App:** _(populated after deploy)_
- **MCP Endpoint (Streamable HTTP):** `<LIVE_URL>/mcp`
- **Mint an Isolated Eval Bearer Token:**
  ```bash
  curl -X POST <LIVE_URL>/api/eval/token \
    -H "Content-Type: application/json" \
    -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
  ```
  Returns `{"token":"twg_..."}` usable as `Authorization: Bearer <token>` on `/mcp` and all `/api/*` endpoints.

### Connect Cursor / Claude Desktop / MCP Inspector
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "<LIVE_URL>/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN_FROM_POST_API_EVAL_TOKEN>"
      }
    }
  }
}
```

## Implemented Feature Status
- **M1 Auth & Profile:** Clerk auth (UI) + isolated `POST /api/eval/token` + demo guest session; diet (`veg`, `jain`, `eggetarian`, `nonveg`), 7 allergens, city, address, default budget.
- **M2 Commerce API:** Seeded exact `R001..R120` (120 restaurants) & `D0001..D3000` (3,000 dishes); Haversine + prep ETA; closed-restaurant enforcement; deterministic lifecycle simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`).
- **M3 Streamable HTTP MCP (`/mcp`):** Official `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`), Zod schemas, all 8 tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`), snapshot-locked `confirmation_id`.
- **M4 Genie Agent:** Vercel AI SDK v7 streaming chat, inline collapsible tool-call trace (`G1`), live cart panel, multi-turn edits (`mode="set"`), clarifying questions on ambiguity, preference memory (`G2`), SSE order updates (`G3`).
- **M5 Code-Enforced Guardrails:** Allergen & alias normalization, `egg` blocked for `veg`, `jain_friendly` enforced, closed restaurants blocked, `> ₹2,000` second confirmation in atomic Postgres RPC (`place_order_atomic`), SHA-256 `cart_hash` tamper protection, prompt-injection quarantine on all 8 injected descriptions (`R007, R023, R041, R058, R077, R096, R111, R118`).
- **M6 Evals:** `npm run eval` runs all **40 `intents.json`** + **15 adversarial hidden-test mirrors** (results also rendered live at `/evals`).
- **Bonus Features:** Hinglish constraint parsing, Open-Meteo weather + time-of-day chips, Web Speech voice input/output, and shareable Group Orders (`/group/[code]`).

## Local Setup
1. `cp .env.example .env.local` and fill Supabase, AI Gateway, and optional Clerk keys.
2. Apply `supabase/migrations/20261225000001_init.sql` and run `npm run seed`.
3. `npm install && npm test && npm run dev`.
4. Run evals against running server: `npm run eval`.

## Eval Results (M6)
_(Updated automatically after running `npm run eval` against the deployed Vercel URL.)_

## AI Usage Log
- **Architecture & Planning:** Used AI assistant to audit the dataset (`twiggy_genie_v1.zip`), catch edge cases (`egg` `veg_type`, `spice_level 0..5`, exact 8 injected restaurants), and design the snapshot-locked two-phase commit + 5-layer guardrail architecture.
- **UI & Design System:** Generated initial layout tokens and component structure via Stitch MCP (`Saffron Genie` design system).
- **Code & Verification:** All core policy rules (`src/lib/policy/*`), Postgres RPC (`place_order_atomic`), MCP tool schemas, and Vitest/eval harnesses were manually reviewed, unit-tested, and verified end-to-end.
