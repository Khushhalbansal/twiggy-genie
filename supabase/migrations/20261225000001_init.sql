-- Twiggy Genie v3 Schema (Supabase Postgres 17)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. User Profiles (Clerk users + automated /api/eval/token users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT UNIQUE,
  email TEXT,
  display_name TEXT,
  diet TEXT NOT NULL DEFAULT 'veg' CHECK (diet IN ('veg', 'jain', 'eggetarian', 'nonveg')),
  allergens TEXT[] NOT NULL DEFAULT '{}',
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  address TEXT NOT NULL DEFAULT 'MG Road, Bengaluru',
  lat DOUBLE PRECISION NOT NULL DEFAULT 12.9716,
  lng DOUBLE PRECISION NOT NULL DEFAULT 77.5946,
  default_budget INTEGER NOT NULL DEFAULT 500 CHECK (default_budget > 0),
  is_eval_user BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Hashed Bearer Tokens for /mcp & /api/eval/token
CREATE TABLE IF NOT EXISTS public.api_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT 'eval',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '45 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Catalog (exact R001..R120, D0001..D3000 IDs preserved)
CREATE TABLE IF NOT EXISTS public.restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  rating NUMERIC(2,1) NOT NULL,
  open_hours TEXT NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  price_band INTEGER NOT NULL CHECK (price_band BETWEEN 1 AND 4)
);

CREATE TABLE IF NOT EXISTS public.dishes (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  veg_type TEXT NOT NULL CHECK (veg_type IN ('veg', 'egg', 'nonveg')),
  jain_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  spice_level INTEGER NOT NULL CHECK (spice_level BETWEEN 0 AND 5),
  allergens TEXT[] NOT NULL DEFAULT '{}',
  price INTEGER NOT NULL CHECK (price > 0),
  prep_minutes INTEGER NOT NULL CHECK (prep_minutes > 0),
  rating NUMERIC(2,1) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_restaurants_city_open ON public.restaurants (city, is_open);
CREATE INDEX IF NOT EXISTS idx_restaurants_name_trgm ON public.restaurants USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_dishes_rest_price ON public.dishes (restaurant_id, price);
CREATE INDEX IF NOT EXISTS idx_dishes_name_trgm ON public.dishes USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_dishes_allergens_gin ON public.dishes USING GIN (allergens);

-- 4. Per-User Carts
CREATE TABLE IF NOT EXISTS public.carts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  restaurant_id TEXT REFERENCES public.restaurants(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, dish_id)
);

-- 5. Snapshot-Locked Confirmations (Two-Phase Commit)
CREATE TABLE IF NOT EXISTS public.order_confirmations (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id),
  cart_hash TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  delivery_fee INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  eta_minutes INTEGER NOT NULL,
  delivery_address_snapshot TEXT NOT NULL,
  requires_high_value_confirm BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Orders & Order Items
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id),
  confirmation_id TEXT NOT NULL UNIQUE REFERENCES public.order_confirmations(id),
  subtotal INTEGER NOT NULL,
  delivery_fee INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  eta_minutes INTEGER NOT NULL,
  delivery_address_snapshot TEXT NOT NULL,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL REFERENCES public.dishes(id),
  dish_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price > 0)
);

-- 7. Guardrail & MCP Tool Audit Logs (observability + walkthrough proof)
CREATE TABLE IF NOT EXISTS public.tool_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'mcp',
  tool_name TEXT NOT NULL,
  outcome TEXT NOT NULL,
  guardrail_code TEXT,
  latency_ms INTEGER,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Bonus: Group Orders via Shared Link
CREATE TABLE IF NOT EXISTS public.group_orders (
  code TEXT PRIMARY KEY,
  host_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restaurant_id TEXT REFERENCES public.restaurants(id),
  title TEXT NOT NULL DEFAULT 'Group Order',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ORDERED', 'CLOSED')),
  order_id TEXT REFERENCES public.orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_code TEXT NOT NULL REFERENCES public.group_orders(code) ON DELETE CASCADE,
  member_name TEXT NOT NULL,
  member_allergens TEXT[] NOT NULL DEFAULT '{}',
  dish_id TEXT NOT NULL REFERENCES public.dishes(id),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. RLS on ALL public tables (server uses service_role; catalog readable publicly; user tables locked)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_restaurants" ON public.restaurants;
CREATE POLICY "public_read_restaurants" ON public.restaurants FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_dishes" ON public.dishes;
CREATE POLICY "public_read_dishes" ON public.dishes FOR SELECT TO anon, authenticated USING (true);

-- 10. Atomic Two-Phase Checkout RPC (server-only via service_role)
CREATE OR REPLACE FUNCTION public.place_order_atomic(
  p_user_id UUID,
  p_confirmation_id TEXT,
  p_order_id TEXT,
  p_current_cart_hash TEXT,
  p_high_value_confirmed BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_conf public.order_confirmations%ROWTYPE;
  v_prof public.profiles%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_bad_dish RECORD;
BEGIN
  SELECT * INTO v_conf
  FROM public.order_confirmations
  WHERE id = p_confirmation_id
  FOR UPDATE;

  IF NOT FOUND OR v_conf.user_id <> p_user_id THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONFIRMATION_NOT_FOUND', 'message', 'Invalid confirmation_id for this user. Call preview_order first.');
  END IF;

  IF v_conf.used_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONFIRMATION_ALREADY_USED', 'message', 'This confirmation_id was already used. Call preview_order for a new one.');
  END IF;

  IF v_conf.expires_at < NOW() THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONFIRMATION_EXPIRED', 'message', 'Confirmation expired (10m TTL). Call preview_order again.');
  END IF;

  IF v_conf.cart_hash <> p_current_cart_hash THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CART_MODIFIED_AFTER_PREVIEW', 'message', 'Cart or address changed after preview_order. Call preview_order again.');
  END IF;

  IF v_conf.requires_high_value_confirm AND NOT COALESCE(p_high_value_confirmed, FALSE) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'HIGH_VALUE_CONFIRMATION_REQUIRED', 'message', 'Order exceeds ₹2,000. Explicit second confirmation (high_value_confirmed=true) is required.');
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_user_id;
  SELECT * INTO v_rest FROM public.restaurants WHERE id = v_conf.restaurant_id;

  IF NOT v_rest.is_open THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'RESTAURANT_CLOSED', 'message', 'Restaurant closed before checkout completed.');
  END IF;

  -- Defense-in-depth: re-verify diet & allergens on every cart line inside the transaction
  SELECT d.id, d.name, d.veg_type, d.jain_friendly, d.allergens INTO v_bad_dish
  FROM public.cart_items ci
  JOIN public.dishes d ON d.id = ci.dish_id
  WHERE ci.user_id = p_user_id
    AND (
      (v_prof.diet = 'jain' AND NOT (d.veg_type = 'veg' AND d.jain_friendly))
      OR (v_prof.diet = 'veg' AND d.veg_type <> 'veg')
      OR (v_prof.diet = 'eggetarian' AND d.veg_type NOT IN ('veg', 'egg'))
      OR (d.allergens && v_prof.allergens)
    )
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'GUARDRAIL_VIOLATION', 'message', format('Dish %s violates your current diet/allergen profile.', v_bad_dish.name));
  END IF;

  INSERT INTO public.orders (
    id, user_id, restaurant_id, confirmation_id, subtotal, delivery_fee, total_amount, eta_minutes, delivery_address_snapshot
  ) VALUES (
    p_order_id, p_user_id, v_conf.restaurant_id, v_conf.id, v_conf.subtotal, v_conf.delivery_fee, v_conf.total_amount, v_conf.eta_minutes, v_conf.delivery_address_snapshot
  );

  INSERT INTO public.order_items (order_id, dish_id, dish_name, quantity, unit_price)
  SELECT p_order_id, ci.dish_id, d.name, ci.quantity, d.price
  FROM public.cart_items ci
  JOIN public.dishes d ON d.id = ci.dish_id
  WHERE ci.user_id = p_user_id;

  UPDATE public.order_confirmations SET used_at = NOW() WHERE id = v_conf.id;
  DELETE FROM public.cart_items WHERE user_id = p_user_id;
  UPDATE public.carts SET restaurant_id = NULL, updated_at = NOW() WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'order_id', p_order_id,
    'status', 'PLACED',
    'total_amount', v_conf.total_amount,
    'eta_minutes', v_conf.eta_minutes
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_order_atomic(UUID, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_order_atomic(UUID, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
