-- ============================================================================
-- BOOKWISE — PHASE 5: RAZORPAY PAYMENT RETRY, EXPIRY & UPI RELIABILITY FIXES
-- ============================================================================
-- Execution: Manual execution by Project Owner via Supabase SQL Editor
-- Prerequisites: database_setup.sql, phase2, phase3, phase4 executed.
-- Safety: Strictly additive & idempotent; preserves all existing orders/payments.
-- ============================================================================

-- 1. Ensure 'expired' is available on payment_status enum
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'expired';

-- 2. Update reserve_order_for_online_checkout so 'cancelled' / 'expired' orders
--    matched by idempotency_key also safely re-reserve released stock.
CREATE OR REPLACE FUNCTION public.reserve_order_for_online_checkout(
  p_customer_id UUID,
  p_address_id UUID,
  p_shipping_method_id UUID DEFAULT NULL,
  p_payment_method public.payment_method DEFAULT 'upi',
  p_coupon_code TEXT DEFAULT NULL,
  p_customer_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_customer_gstin TEXT DEFAULT NULL,
  p_reservation_minutes INTEGER DEFAULT 30
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
  v_addr public.customer_addresses;
  v_existing public.orders;
  v_summary JSONB;
  v_order public.orders;
  v_order_num TEXT;
  v_idem TEXT;
  v_addr_json JSONB;
  v_item JSONB;
  v_inv public.inventory;
BEGIN
  IF p_payment_method = 'cod' THEN
    RAISE EXCEPTION 'Use place_customer_order for Cash on Delivery.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_customer_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Your account is inactive or missing a profile.';
  END IF;

  v_idem := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.orders
    WHERE customer_id = p_customer_id AND idempotency_key = v_idem
    FOR UPDATE;

    IF FOUND THEN
      IF v_existing.order_status IN ('cancelled', 'refunded', 'returned') THEN
        RAISE EXCEPTION 'This order can no longer be paid.';
      END IF;

      IF v_existing.payment_status IN ('created', 'pending', 'failed', 'cancelled', 'expired')
         AND v_existing.stock_state = 'released' THEN
        FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_existing.id
        LOOP
          SELECT * INTO v_inv FROM public.inventory WHERE variant_id = v_item.variant_id FOR UPDATE;
          IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < v_item.quantity THEN
            RAISE EXCEPTION 'Insufficient stock to retry this order.';
          END IF;
          UPDATE public.inventory SET reserved_quantity = reserved_quantity + v_item.quantity WHERE id = v_inv.id;
        END LOOP;
        UPDATE public.orders
        SET stock_state = 'reserved',
            reservation_expires_at = now() + make_interval(mins => COALESCE(p_reservation_minutes, 30)),
            payment_status = 'pending'
        WHERE id = v_existing.id
        RETURNING * INTO v_existing;
      END IF;
      RETURN v_existing;
    END IF;
  END IF;

  IF p_address_id IS NULL THEN
    RAISE EXCEPTION 'Please select a delivery address.';
  END IF;

  SELECT * INTO v_addr FROM public.customer_addresses WHERE id = p_address_id AND customer_id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery address was not found.';
  END IF;

  v_summary := public._compute_checkout_summary(
    p_customer_id, p_address_id, p_shipping_method_id, p_payment_method, p_coupon_code
  );

  v_addr_json := jsonb_build_object(
    'recipient_name', v_addr.recipient_name,
    'phone', v_addr.phone,
    'address_line_1', v_addr.address_line_1,
    'address_line_2', v_addr.address_line_2,
    'landmark', v_addr.landmark,
    'city', v_addr.city,
    'state', v_addr.state,
    'pincode', v_addr.pincode,
    'country', v_addr.country
  );

  v_order_num := 'BW-' || to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.orders (
    order_number, customer_id,
    customer_name_snapshot, customer_email_snapshot, customer_phone_snapshot,
    shipping_address_snapshot, billing_address_snapshot,
    coupon_id, coupon_code_snapshot,
    subtotal, discount_total, shipping_charge, cod_fee,
    shipping_tax_total, shipping_cgst_total, shipping_sgst_total, shipping_igst_total,
    tax_total, cgst_total, sgst_total, igst_total, rounding_adjustment, grand_total,
    payment_method, payment_status, order_status,
    shipping_method_snapshot, customer_notes, idempotency_key,
    stock_state, reservation_expires_at, customer_gstin
  ) VALUES (
    v_order_num, p_customer_id,
    COALESCE(NULLIF(btrim(v_profile.full_name), ''), v_addr.recipient_name),
    v_profile.email,
    COALESCE(NULLIF(btrim(v_profile.phone), ''), v_addr.phone),
    v_addr_json, v_addr_json,
    NULLIF(v_summary->>'coupon_id', '')::uuid,
    NULLIF(v_summary->>'coupon_code', ''),
    (v_summary->>'subtotal')::numeric,
    (v_summary->>'discount_total')::numeric,
    (v_summary->>'shipping_charge')::numeric,
    (v_summary->>'cod_fee')::numeric,
    (v_summary->>'shipping_tax_total')::numeric,
    (v_summary->>'shipping_cgst_total')::numeric,
    (v_summary->>'shipping_sgst_total')::numeric,
    (v_summary->>'shipping_igst_total')::numeric,
    (v_summary->>'tax_total')::numeric,
    (v_summary->>'cgst_total')::numeric,
    (v_summary->>'sgst_total')::numeric,
    (v_summary->>'igst_total')::numeric,
    (v_summary->>'rounding_adjustment')::numeric,
    (v_summary->>'grand_total')::numeric,
    p_payment_method, 'created', 'pending',
    NULLIF(v_summary->>'shipping_method_name', ''),
    NULLIF(btrim(COALESCE(p_customer_notes, '')), ''),
    v_idem,
    'reserved',
    now() + make_interval(mins => COALESCE(p_reservation_minutes, 30)),
    NULLIF(btrim(COALESCE(p_customer_gstin, '')), '')
  ) RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_summary->'items')
  LOOP
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE variant_id = (v_item->>'variant_id')::uuid
    FOR UPDATE;

    IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < (v_item->>'quantity')::integer THEN
      RAISE EXCEPTION 'Insufficient stock for "%" during checkout.', v_item->>'title';
    END IF;

    UPDATE public.inventory
    SET reserved_quantity = reserved_quantity + (v_item->>'quantity')::integer
    WHERE id = v_inv.id;

    INSERT INTO public.order_items (
      order_id, book_id, variant_id,
      title_snapshot, author_names_snapshot, publisher_name_snapshot,
      format_snapshot, edition_snapshot, isbn_snapshot, sku_snapshot,
      quantity, unit_mrp_snapshot, unit_selling_price_snapshot, discount_amount_snapshot,
      hsn_code_snapshot, tax_rate_snapshot, tax_treatment_snapshot, pricing_tax_mode_snapshot,
      taxable_value, cgst_amount, sgst_amount, igst_amount, line_total
    ) VALUES (
      v_order.id,
      (v_item->>'book_id')::uuid,
      (v_item->>'variant_id')::uuid,
      v_item->>'title',
      NULLIF(v_item->>'author_names', ''),
      NULLIF(v_item->>'publisher_name', ''),
      NULLIF(v_item->>'format', ''),
      NULLIF(v_item->>'edition', ''),
      NULLIF(v_item->>'isbn', ''),
      NULLIF(v_item->>'sku', ''),
      (v_item->>'quantity')::integer,
      (v_item->>'unit_mrp')::numeric,
      (v_item->>'unit_selling_price')::numeric,
      (v_item->>'unit_discount')::numeric,
      NULLIF(v_item->>'hsn_code', ''),
      NULLIF(v_item->>'tax_rate', '')::numeric,
      NULLIF(v_item->>'tax_treatment', ''),
      NULLIF(v_item->>'pricing_tax_mode', ''),
      (v_item->>'taxable_value')::numeric,
      (v_item->>'cgst_amount')::numeric,
      (v_item->>'sgst_amount')::numeric,
      (v_item->>'igst_amount')::numeric,
      (v_item->>'line_total')::numeric
    );
  END LOOP;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (v_order.id, NULL, 'pending', 'Online checkout initiated; awaiting Razorpay payment confirmation', p_customer_id);

  RETURN v_order;
END;
$$;

-- 3. Dedicated safe retry preparation RPC (re-reserves released inventory, validates eligibility)
CREATE OR REPLACE FUNCTION public.prepare_order_for_payment_retry(
  p_order_id UUID,
  p_customer_id UUID,
  p_reservation_minutes INTEGER DEFAULT 30
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_item RECORD;
  v_inv public.inventory;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for retry.';
  END IF;

  IF v_order.order_status IN ('cancelled', 'refunded', 'returned') THEN
    RAISE EXCEPTION 'Orders with status "%" cannot be retried.', v_order.order_status;
  END IF;

  IF v_order.payment_status IN ('paid', 'refunded', 'partially_refunded') THEN
    RETURN v_order;
  END IF;

  IF v_order.payment_method = 'cod' THEN
    RAISE EXCEPTION 'Cash on Delivery orders do not require online payment retry.';
  END IF;

  IF v_order.stock_state = 'released' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_order.id
    LOOP
      SELECT * INTO v_inv
      FROM public.inventory
      WHERE variant_id = v_item.variant_id
      FOR UPDATE;

      IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < v_item.quantity THEN
        RAISE EXCEPTION 'Insufficient stock for "%" to retry this order.', v_item.title_snapshot;
      END IF;

      UPDATE public.inventory
      SET reserved_quantity = reserved_quantity + v_item.quantity
      WHERE id = v_inv.id;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET stock_state = CASE WHEN stock_state = 'committed' THEN 'committed' ELSE 'reserved' END,
      reservation_expires_at = now() + make_interval(mins => COALESCE(p_reservation_minutes, 30)),
      payment_status = CASE WHEN payment_status = 'paid' THEN 'paid'::public.payment_status ELSE 'pending'::public.payment_status END
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_order_for_payment_retry(UUID, UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prepare_order_for_payment_retry(UUID, UUID, INTEGER) TO service_role;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
