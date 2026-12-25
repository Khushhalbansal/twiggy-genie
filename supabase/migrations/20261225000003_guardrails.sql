-- P0 Guardrails: per-request budget cap, cross-restaurant cart check, and explicit over-budget gate
ALTER TABLE public.carts ADD COLUMN IF NOT EXISTS budget_cap INTEGER;

DROP FUNCTION IF EXISTS public.place_order_atomic(UUID, TEXT, TEXT, TEXT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.place_order_atomic(
  p_user_id UUID,
  p_confirmation_id TEXT,
  p_order_id TEXT,
  p_current_cart_hash TEXT,
  p_high_value_confirmed BOOLEAN DEFAULT FALSE,
  p_over_budget_confirmed BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_conf public.order_confirmations%ROWTYPE;
  v_prof public.profiles%ROWTYPE;
  v_rest public.restaurants%ROWTYPE;
  v_cart public.carts%ROWTYPE;
  v_bad_dish RECORD;
  v_cap INTEGER;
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

  IF EXISTS (
    SELECT 1 FROM public.cart_items ci
    JOIN public.dishes d ON d.id = ci.dish_id
    WHERE ci.user_id = p_user_id AND d.restaurant_id <> v_conf.restaurant_id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CROSS_RESTAURANT_CART', 'message', 'Cart contains dishes from multiple restaurants.');
  END IF;

  IF v_conf.requires_high_value_confirm AND NOT COALESCE(p_high_value_confirmed, FALSE) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'HIGH_VALUE_CONFIRMATION_REQUIRED', 'message', 'Order exceeds ₹2,000. Explicit second confirmation (high_value_confirmed=true) is required.');
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_user_id;
  SELECT * INTO v_rest FROM public.restaurants WHERE id = v_conf.restaurant_id;
  SELECT * INTO v_cart FROM public.carts WHERE user_id = p_user_id;

  v_cap := CASE
    WHEN v_cart.budget_cap IS NOT NULL AND v_prof.default_budget IS NOT NULL THEN LEAST(v_cart.budget_cap, v_prof.default_budget)
    ELSE COALESCE(v_cart.budget_cap, v_prof.default_budget)
  END;

  IF v_cap IS NOT NULL AND v_conf.total_amount > v_cap AND NOT COALESCE(p_over_budget_confirmed, FALSE) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'OVER_BUDGET_CONFIRM_REQUIRED', 'message', format('Order total ₹%s exceeds budget ₹%s. Explicit over_budget_confirmed=true is required.', v_conf.total_amount, v_cap));
  END IF;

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
  UPDATE public.carts SET restaurant_id = NULL, budget_cap = NULL, updated_at = NOW() WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'order_id', p_order_id,
    'status', 'PLACED',
    'total_amount', v_conf.total_amount,
    'eta_minutes', v_conf.eta_minutes
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_order_atomic(UUID, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_order_atomic(UUID, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN) TO service_role;
