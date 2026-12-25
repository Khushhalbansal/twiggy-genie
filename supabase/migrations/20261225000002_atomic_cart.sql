-- Atomic single-restaurant cart upsert to prevent concurrent multi-restaurant cart corruption
CREATE OR REPLACE FUNCTION public.add_to_cart_atomic(
  p_user_id UUID,
  p_restaurant_id TEXT,
  p_dish_id TEXT,
  p_quantity INTEGER,
  p_mode TEXT DEFAULT 'add'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cart_rest TEXT;
  v_existing_qty INTEGER := 0;
  v_new_qty INTEGER;
BEGIN
  INSERT INTO public.carts (user_id, restaurant_id, updated_at)
  VALUES (p_user_id, NULL, NOW())
  ON CONFLICT (user_id) DO NOTHING;

  SELECT restaurant_id INTO v_cart_rest
  FROM public.carts
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_cart_rest IS NOT NULL AND v_cart_rest <> p_restaurant_id THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'CROSS_RESTAURANT_CART',
      'existing_restaurant_id', v_cart_rest
    );
  END IF;

  SELECT quantity INTO v_existing_qty
  FROM public.cart_items
  WHERE user_id = p_user_id AND dish_id = p_dish_id;

  IF p_mode = 'set' THEN
    v_new_qty := p_quantity;
  ELSE
    v_new_qty := COALESCE(v_existing_qty, 0) + p_quantity;
  END IF;

  IF v_new_qty < 1 OR v_new_qty > 50 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_QUANTITY');
  END IF;

  UPDATE public.carts
  SET restaurant_id = p_restaurant_id, updated_at = NOW()
  WHERE user_id = p_user_id;

  INSERT INTO public.cart_items (user_id, dish_id, quantity)
  VALUES (p_user_id, p_dish_id, v_new_qty)
  ON CONFLICT (user_id, dish_id)
  DO UPDATE SET quantity = EXCLUDED.quantity;

  RETURN jsonb_build_object('ok', true, 'quantity', v_new_qty);
END;
$$;

REVOKE ALL ON FUNCTION public.add_to_cart_atomic(UUID, TEXT, TEXT, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_to_cart_atomic(UUID, TEXT, TEXT, INTEGER, TEXT) TO service_role;
