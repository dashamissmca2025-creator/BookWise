-- ============================================================================
-- BOOKWISE — PHASE 2: CUSTOMER WEBSITE ADDITIVE SQL MIGRATION
-- ============================================================================
-- Execution: Manual execution by Project Owner via Supabase SQL Editor
-- Prerequisites:
--   1. database_setup.sql must already be executed.
--   2. Safe & non-destructive: adds carts, cart_items, wishlists, reviews,
--      newsletter_subscribers, orders.idempotency_key, storefront RPCs,
--      RLS policies, and explicit table/function grants.
-- ============================================================================

-- ============================================================================
-- SECTION 1: NEW CUSTOMER TABLES (CARTS, WISHLISTS, REVIEWS, NEWSLETTER)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.book_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cart_id, variant_id)
);

CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (customer_id, book_id)
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  reviewer_name_snapshot TEXT NOT NULL DEFAULT 'BookWise Reader',
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  comment TEXT,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (book_id, customer_id)
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  consent_given BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT newsletter_consent_required CHECK (consent_given = true)
);

-- ============================================================================
-- SECTION 2: ADDITIVE IDEMPOTENCY COLUMN ON ORDERS & INDEXES
-- ============================================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS orders_customer_idempotency_idx
  ON public.orders (customer_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL AND btrim(idempotency_key) <> '';

CREATE INDEX IF NOT EXISTS cart_items_cart_id_idx ON public.cart_items(cart_id);
CREATE INDEX IF NOT EXISTS wishlists_customer_id_idx ON public.wishlists(customer_id);
CREATE INDEX IF NOT EXISTS reviews_book_status_idx ON public.reviews(book_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS reviews_customer_id_idx ON public.reviews(customer_id);

-- ============================================================================
-- SECTION 3: UPDATED_AT TRIGGERS FOR NEW TABLES
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['carts', 'cart_items', 'reviews', 'newsletter_subscribers']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- SECTION 4: PUBLIC STOREFRONT CONFIG & ACTIVE OFFERS RPCs
-- ============================================================================
-- Exposes strictly non-sensitive storefront settings without opening admin
-- columns (such as GSTIN, next_invoice_number, or admin audit metadata).
CREATE OR REPLACE FUNCTION public.get_public_store_config()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ws JSONB;
  v_gst JSONB;
  v_ship JSONB;
  v_zones JSONB;
  v_methods JSONB;
BEGIN
  SELECT jsonb_build_object(
    'store_name', store_name,
    'tagline', tagline,
    'logo_storage_path', logo_storage_path,
    'support_email', support_email,
    'support_phone', support_phone,
    'business_address', business_address,
    'currency_code', currency_code,
    'currency_symbol', currency_symbol,
    'country', country,
    'timezone', timezone,
    'announcement_text', announcement_text,
    'announcement_active', announcement_active,
    'customer_support_hours', customer_support_hours,
    'social_links', social_links,
    'footer_about', footer_about,
    'privacy_policy_content', privacy_policy_content,
    'terms_content', terms_content,
    'refund_policy_content', refund_policy_content
  ) INTO v_ws
  FROM public.website_settings
  WHERE id = 1;

  SELECT jsonb_build_object(
    'is_gst_registered', is_gst_registered,
    'pricing_tax_mode', pricing_tax_mode,
    'registered_state', registered_state
  ) INTO v_gst
  FROM public.gst_settings
  WHERE id = 1;

  SELECT jsonb_build_object(
    'free_shipping_enabled', free_shipping_enabled,
    'free_shipping_threshold', free_shipping_threshold,
    'cod_enabled', cod_enabled,
    'cod_min_order_amount', cod_min_order_amount,
    'cod_max_order_amount', cod_max_order_amount,
    'cod_fee', cod_fee,
    'default_estimated_delivery_text', default_estimated_delivery_text,
    'shipping_policy_content', shipping_policy_content
  ) INTO v_ship
  FROM public.shipping_settings
  WHERE id = 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id,
    'name', name,
    'regions', regions,
    'is_pan_india', is_pan_india
  ) ORDER BY name), '[]'::jsonb)
  INTO v_zones
  FROM public.shipping_zones
  WHERE is_active = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'zone_id', m.zone_id,
    'name', m.name,
    'description', m.description,
    'flat_rate', m.flat_rate,
    'estimated_delivery_text', m.estimated_delivery_text,
    'cod_supported', m.cod_supported
  ) ORDER BY m.display_order, m.name), '[]'::jsonb)
  INTO v_methods
  FROM public.shipping_methods m
  JOIN public.shipping_zones z ON z.id = m.zone_id
  WHERE m.is_active = true AND z.is_active = true;

  RETURN jsonb_build_object(
    'website', COALESCE(v_ws, '{}'::jsonb),
    'gst', COALESCE(v_gst, '{}'::jsonb),
    'shipping', COALESCE(v_ship, '{}'::jsonb),
    'shipping_zones', v_zones,
    'shipping_methods', v_methods
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_public_active_offers()
RETURNS TABLE (
  id UUID,
  code TEXT,
  description TEXT,
  discount_type public.discount_type,
  discount_value NUMERIC(12,2),
  min_order_value NUMERIC(12,2),
  max_discount_amount NUMERIC(12,2),
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  applies_to_all BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id, c.code, c.description, c.discount_type, c.discount_value,
    c.min_order_value, c.max_discount_amount, c.starts_at, c.expires_at,
    c.applies_to_all
  FROM public.coupons c
  WHERE c.is_active = true
    AND (c.starts_at IS NULL OR c.starts_at <= now())
    AND (c.expires_at IS NULL OR c.expires_at >= now())
    AND (c.usage_limit IS NULL OR c.used_count < c.usage_limit)
  ORDER BY c.created_at DESC;
$$;

-- ============================================================================
-- SECTION 5: NEWSLETTER & REVIEW SUBMISSION RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.subscribe_newsletter(
  p_email TEXT,
  p_consent BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
BEGIN
  v_email := lower(btrim(COALESCE(p_email, '')));
  IF v_email = '' OR v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;

  IF COALESCE(p_consent, false) = false THEN
    RAISE EXCEPTION 'Please accept the consent notice to subscribe.';
  END IF;

  INSERT INTO public.newsletter_subscribers (email, consent_given, is_active)
  VALUES (v_email, true, true)
  ON CONFLICT (email) DO UPDATE
    SET consent_given = true,
        is_active = true,
        updated_at = now();

  RETURN jsonb_build_object('subscribed', true, 'email', v_email);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_book_review(
  p_book_id UUID,
  p_rating INTEGER,
  p_title TEXT DEFAULT NULL,
  p_comment TEXT DEFAULT NULL
)
RETURNS public.reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_name TEXT;
  v_order_id UUID;
  v_verified BOOLEAN := false;
  v_review public.reviews;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in to submit a review.';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.books WHERE id = p_book_id AND status = 'published') THEN
    RAISE EXCEPTION 'Book not found or unavailable.';
  END IF;

  SELECT COALESCE(NULLIF(btrim(full_name), ''), 'BookWise Reader')
  INTO v_name
  FROM public.profiles
  WHERE id = v_user_id AND is_active = true;

  IF v_name IS NULL THEN
    RAISE EXCEPTION 'Your account is inactive or missing a profile.';
  END IF;

  -- Check authoritative order records for verified purchase (delivered order)
  SELECT o.id
  INTO v_order_id
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.customer_id = v_user_id
    AND oi.book_id = p_book_id
    AND o.order_status = 'delivered'
  ORDER BY o.placed_at DESC
  LIMIT 1;

  v_verified := v_order_id IS NOT NULL;

  INSERT INTO public.reviews (
    book_id, customer_id, order_id, reviewer_name_snapshot,
    rating, title, comment, is_verified_purchase, status
  )
  VALUES (
    p_book_id, v_user_id, v_order_id, v_name,
    p_rating::smallint, NULLIF(btrim(p_title), ''), NULLIF(btrim(p_comment), ''),
    v_verified, 'approved'
  )
  ON CONFLICT (book_id, customer_id) DO UPDATE
    SET rating = EXCLUDED.rating,
        title = EXCLUDED.title,
        comment = EXCLUDED.comment,
        order_id = COALESCE(EXCLUDED.order_id, public.reviews.order_id),
        is_verified_purchase = (public.reviews.is_verified_purchase OR EXCLUDED.is_verified_purchase),
        reviewer_name_snapshot = EXCLUDED.reviewer_name_snapshot,
        updated_at = now()
  RETURNING * INTO v_review;

  RETURN v_review;
END;
$$;
-- ============================================================================
-- SECTION 6: TRUSTED SERVER-SIDE CHECKOUT & ATOMIC ORDER PLACEMENT RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public._compute_checkout_summary(
  p_customer_id UUID,
  p_address_id UUID,
  p_shipping_method_id UUID,
  p_payment_method public.payment_method,
  p_coupon_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cart_id UUID;
  v_gst public.gst_settings;
  v_ship public.shipping_settings;
  v_addr public.customer_addresses;
  v_method public.shipping_methods;
  v_coupon public.coupons;
  v_code TEXT;
  v_subtotal NUMERIC(12,2) := 0.00;
  v_eligible_subtotal NUMERIC(12,2) := 0.00;
  v_discount_total NUMERIC(12,2) := 0.00;
  v_shipping_charge NUMERIC(12,2) := 0.00;
  v_cod_fee NUMERIC(12,2) := 0.00;
  v_tax_total NUMERIC(12,2) := 0.00;
  v_cgst_total NUMERIC(12,2) := 0.00;
  v_sgst_total NUMERIC(12,2) := 0.00;
  v_igst_total NUMERIC(12,2) := 0.00;
  v_grand_total NUMERIC(12,2) := 0.00;
  v_item_count INTEGER := 0;
  v_is_intra_state BOOLEAN := false;
  v_items_json JSONB := '[]'::jsonb;
  v_coupon_message TEXT := NULL;
  v_coupon_applied BOOLEAN := false;
  v_has_cat_filter BOOLEAN := false;
  v_has_book_filter BOOLEAN := false;
  v_cust_coupon_uses INTEGER := 0;
  rec RECORD;
  v_unit_price NUMERIC(12,2);
  v_unit_disc NUMERIC(12,2);
  v_line_sub NUMERIC(12,2);
  v_line_disc NUMERIC(12,2);
  v_line_net NUMERIC(12,2);
  v_cgst_r NUMERIC(5,2);
  v_sgst_r NUMERIC(5,2);
  v_igst_r NUMERIC(5,2);
  v_eff_rate NUMERIC(5,2);
  v_line_cgst NUMERIC(12,2);
  v_line_sgst NUMERIC(12,2);
  v_line_igst NUMERIC(12,2);
  v_line_taxable NUMERIC(12,2);
  v_line_total NUMERIC(12,2);
BEGIN
  SELECT id INTO v_cart_id FROM public.carts WHERE customer_id = p_customer_id;
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Your shopping cart is empty.';
  END IF;

  SELECT * INTO v_gst FROM public.gst_settings WHERE id = 1;
  SELECT * INTO v_ship FROM public.shipping_settings WHERE id = 1;

  IF p_address_id IS NOT NULL THEN
    SELECT * INTO v_addr
    FROM public.customer_addresses
    WHERE id = p_address_id AND customer_id = p_customer_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected delivery address was not found for your account.';
    END IF;
  END IF;

  IF v_gst.registered_state IS NOT NULL AND v_addr.state IS NOT NULL THEN
    v_is_intra_state := lower(btrim(v_gst.registered_state)) = lower(btrim(v_addr.state));
  END IF;

  -- First pass: validate cart items and compute authoritative subtotal
  FOR rec IN
    SELECT
      ci.id AS cart_item_id,
      ci.quantity,
      b.id AS book_id,
      b.title,
      b.slug,
      b.category_id,
      b.subcategory_id,
      b.status AS book_status,
      b.hsn_code AS book_hsn,
      b.tax_category_id,
      p.name AS publisher_name,
      bv.id AS variant_id,
      bv.variant_title,
      bv.format,
      bv.edition,
      bv.isbn_13,
      bv.isbn_10,
      bv.sku,
      bv.mrp,
      bv.selling_price,
      bv.discount_valid_from,
      bv.discount_valid_until,
      bv.is_active AS variant_active,
      inv.stock_quantity,
      inv.reserved_quantity,
      tc.hsn_code AS tax_hsn,
      tc.cgst_rate,
      tc.sgst_rate,
      tc.igst_rate,
      (
        SELECT string_agg(a.name, ', ' ORDER BY ba.display_order)
        FROM public.book_authors ba
        JOIN public.authors a ON a.id = ba.author_id
        WHERE ba.book_id = b.id
      ) AS author_names
    FROM public.cart_items ci
    JOIN public.books b ON b.id = ci.book_id
    JOIN public.book_variants bv ON bv.id = ci.variant_id AND bv.book_id = b.id
    JOIN public.inventory inv ON inv.variant_id = bv.id
    LEFT JOIN public.publishers p ON p.id = b.publisher_id
    LEFT JOIN public.tax_categories tc ON tc.id = b.tax_category_id AND tc.is_active = true
    WHERE ci.cart_id = v_cart_id
    ORDER BY ci.created_at
  LOOP
    IF rec.book_status <> 'published' OR rec.variant_active = false THEN
      RAISE EXCEPTION '"%" is no longer available for purchase. Please remove it from your cart.', rec.title;
    END IF;

    IF (rec.stock_quantity - rec.reserved_quantity) < rec.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for "%" (% available).', rec.title, GREATEST(0, rec.stock_quantity - rec.reserved_quantity);
    END IF;

    -- Respect discount validity window
    IF (rec.discount_valid_from IS NULL OR rec.discount_valid_from <= now())
       AND (rec.discount_valid_until IS NULL OR rec.discount_valid_until >= now()) THEN
      v_unit_price := rec.selling_price;
    ELSE
      v_unit_price := CASE WHEN rec.mrp > 0 THEN rec.mrp ELSE rec.selling_price END;
    END IF;

    v_unit_disc := GREATEST(0.00, CASE WHEN rec.mrp > v_unit_price THEN rec.mrp - v_unit_price ELSE 0.00 END);
    v_line_sub := round(v_unit_price * rec.quantity, 2);
    v_subtotal := v_subtotal + v_line_sub;
    v_item_count := v_item_count + rec.quantity;

    v_items_json := v_items_json || jsonb_build_object(
      'book_id', rec.book_id,
      'variant_id', rec.variant_id,
      'category_id', rec.category_id,
      'subcategory_id', rec.subcategory_id,
      'title', rec.title,
      'author_names', rec.author_names,
      'publisher_name', rec.publisher_name,
      'format', rec.format::text,
      'edition', rec.edition,
      'isbn', COALESCE(rec.isbn_13, rec.isbn_10),
      'sku', rec.sku,
      'quantity', rec.quantity,
      'unit_mrp', rec.mrp,
      'unit_selling_price', v_unit_price,
      'unit_discount', v_unit_disc,
      'line_subtotal', v_line_sub,
      'hsn_code', COALESCE(NULLIF(btrim(rec.book_hsn), ''), rec.tax_hsn),
      'cgst_rate', rec.cgst_rate,
      'sgst_rate', rec.sgst_rate,
      'igst_rate', rec.igst_rate
    );
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Your shopping cart is empty.';
  END IF;

  -- Validate coupon if provided
  v_code := upper(btrim(COALESCE(p_coupon_code, '')));
  IF v_code <> '' THEN
    SELECT * INTO v_coupon FROM public.coupons WHERE upper(code) = v_code LIMIT 1;
    IF NOT FOUND OR v_coupon.is_active = false THEN
      RAISE EXCEPTION 'Coupon code "%" is invalid or inactive.', v_code;
    END IF;
    IF v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > now() THEN
      RAISE EXCEPTION 'Coupon "%" is not active yet.', v_code;
    END IF;
    IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < now() THEN
      RAISE EXCEPTION 'Coupon "%" has expired.', v_code;
    END IF;
    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon "%" has reached its maximum usage limit.', v_code;
    END IF;
    IF v_coupon.per_customer_limit IS NOT NULL THEN
      SELECT COUNT(*) INTO v_cust_coupon_uses
      FROM public.orders
      WHERE customer_id = p_customer_id
        AND coupon_id = v_coupon.id
        AND order_status <> 'cancelled';
      IF v_cust_coupon_uses >= v_coupon.per_customer_limit THEN
        RAISE EXCEPTION 'You have already used coupon "%" the maximum number of times.', v_code;
      END IF;
    END IF;

    SELECT EXISTS (SELECT 1 FROM public.coupon_categories WHERE coupon_id = v_coupon.id) INTO v_has_cat_filter;
    SELECT EXISTS (SELECT 1 FROM public.coupon_books WHERE coupon_id = v_coupon.id) INTO v_has_book_filter;

    FOR rec IN SELECT * FROM jsonb_array_elements(v_items_json)
    LOOP
      IF EXISTS (
        SELECT 1 FROM public.coupon_excluded_books
        WHERE coupon_id = v_coupon.id AND book_id = (rec.value->>'book_id')::uuid
      ) THEN
        CONTINUE;
      END IF;

      IF v_coupon.applies_to_all = true OR (NOT v_has_cat_filter AND NOT v_has_book_filter) THEN
        v_eligible_subtotal := v_eligible_subtotal + (rec.value->>'line_subtotal')::numeric;
      ELSIF (
        v_has_book_filter AND EXISTS (
          SELECT 1 FROM public.coupon_books
          WHERE coupon_id = v_coupon.id AND book_id = (rec.value->>'book_id')::uuid
        )
      ) OR (
        v_has_cat_filter AND EXISTS (
          SELECT 1 FROM public.coupon_categories
          WHERE coupon_id = v_coupon.id
            AND (category_id = (rec.value->>'category_id')::uuid OR category_id = NULLIF(rec.value->>'subcategory_id', '')::uuid)
        )
      ) THEN
        v_eligible_subtotal := v_eligible_subtotal + (rec.value->>'line_subtotal')::numeric;
      END IF;
    END LOOP;

    IF v_eligible_subtotal <= 0 THEN
      RAISE EXCEPTION 'Coupon "%" does not apply to the books in your cart.', v_code;
    END IF;

    IF v_subtotal < v_coupon.min_order_value THEN
      RAISE EXCEPTION 'Minimum order value of ₹% is required for coupon "%".', v_coupon.min_order_value, v_code;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount_total := round(v_eligible_subtotal * (v_coupon.discount_value / 100.0), 2);
      IF v_coupon.max_discount_amount IS NOT NULL THEN
        v_discount_total := LEAST(v_discount_total, v_coupon.max_discount_amount);
      END IF;
    ELSE
      v_discount_total := LEAST(v_coupon.discount_value, v_eligible_subtotal);
    END IF;

    v_coupon_applied := true;
    v_coupon_message := format('Coupon %s applied.', v_coupon.code);
  END IF;

  -- Second pass: allocate proportional discount & compute configured GST per item
  DECLARE
    v_final_items JSONB := '[]'::jsonb;
    v_net_subtotal NUMERIC(12,2) := GREATEST(0.00, v_subtotal - v_discount_total);
  BEGIN
    FOR rec IN SELECT * FROM jsonb_array_elements(v_items_json)
    LOOP
      v_line_sub := (rec.value->>'line_subtotal')::numeric;
      IF v_subtotal > 0 AND v_discount_total > 0 THEN
        v_line_disc := round((v_line_sub / v_subtotal) * v_discount_total, 2);
      ELSE
        v_line_disc := 0.00;
      END IF;
      v_line_net := GREATEST(0.00, v_line_sub - v_line_disc);

      v_cgst_r := NULLIF(rec.value->>'cgst_rate', '')::numeric;
      v_sgst_r := NULLIF(rec.value->>'sgst_rate', '')::numeric;
      v_igst_r := NULLIF(rec.value->>'igst_rate', '')::numeric;
      v_line_cgst := 0.00;
      v_line_sgst := 0.00;
      v_line_igst := 0.00;
      v_eff_rate := NULL;
      v_line_taxable := v_line_net;
      v_line_total := v_line_net;

      IF COALESCE(v_gst.is_gst_registered, false) = true THEN
        IF v_is_intra_state AND (v_cgst_r IS NOT NULL OR v_sgst_r IS NOT NULL) THEN
          v_eff_rate := COALESCE(v_cgst_r, 0) + COALESCE(v_sgst_r, 0);
          IF v_gst.pricing_tax_mode = 'inclusive' THEN
            v_line_taxable := round(v_line_net / (1 + v_eff_rate / 100.0), 2);
            v_line_cgst := round(v_line_taxable * (COALESCE(v_cgst_r, 0) / 100.0), 2);
            v_line_sgst := round(v_line_taxable * (COALESCE(v_sgst_r, 0) / 100.0), 2);
            v_line_total := v_line_net;
          ELSE
            v_line_cgst := round(v_line_net * (COALESCE(v_cgst_r, 0) / 100.0), 2);
            v_line_sgst := round(v_line_net * (COALESCE(v_sgst_r, 0) / 100.0), 2);
            v_line_total := v_line_net + v_line_cgst + v_line_sgst;
          END IF;
        ELSIF (NOT v_is_intra_state) AND v_igst_r IS NOT NULL THEN
          v_eff_rate := v_igst_r;
          IF v_gst.pricing_tax_mode = 'inclusive' THEN
            v_line_taxable := round(v_line_net / (1 + v_eff_rate / 100.0), 2);
            v_line_igst := round(v_line_net - v_line_taxable, 2);
            v_line_total := v_line_net;
          ELSE
            v_line_igst := round(v_line_net * (v_eff_rate / 100.0), 2);
            v_line_total := v_line_net + v_line_igst;
          END IF;
        END IF;
      END IF;

      v_cgst_total := v_cgst_total + v_line_cgst;
      v_sgst_total := v_sgst_total + v_line_sgst;
      v_igst_total := v_igst_total + v_line_igst;
      v_tax_total := v_tax_total + v_line_cgst + v_line_sgst + v_line_igst;

      v_final_items := v_final_items || (rec.value || jsonb_build_object(
        'line_discount', v_line_disc,
        'tax_rate', v_eff_rate,
        'taxable_value', v_line_taxable,
        'cgst_amount', v_line_cgst,
        'sgst_amount', v_line_sgst,
        'igst_amount', v_line_igst,
        'line_total', v_line_total
      ));
    END LOOP;

    -- Shipping calculation
    IF p_shipping_method_id IS NOT NULL THEN
      SELECT * INTO v_method FROM public.shipping_methods WHERE id = p_shipping_method_id AND is_active = true;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected shipping method is invalid or inactive.';
      END IF;
      v_shipping_charge := COALESCE(v_method.flat_rate, 0.00);
    END IF;

    IF COALESCE(v_ship.free_shipping_enabled, false) = true
       AND v_ship.free_shipping_threshold IS NOT NULL
       AND v_net_subtotal >= v_ship.free_shipping_threshold THEN
      v_shipping_charge := 0.00;
    END IF;

    IF p_payment_method = 'cod' THEN
      IF COALESCE(v_ship.cod_enabled, false) = false THEN
        RAISE EXCEPTION 'Cash on Delivery is currently disabled.';
      END IF;
      IF v_method.id IS NOT NULL AND v_method.cod_supported = false THEN
        RAISE EXCEPTION 'Cash on Delivery is not supported for the selected shipping method.';
      END IF;
      IF v_ship.cod_min_order_amount IS NOT NULL AND v_net_subtotal < v_ship.cod_min_order_amount THEN
        RAISE EXCEPTION 'Minimum order amount for COD is ₹%.', v_ship.cod_min_order_amount;
      END IF;
      IF v_ship.cod_max_order_amount IS NOT NULL AND v_net_subtotal > v_ship.cod_max_order_amount THEN
        RAISE EXCEPTION 'Maximum order amount for COD is ₹%.', v_ship.cod_max_order_amount;
      END IF;
      v_cod_fee := COALESCE(v_ship.cod_fee, 0.00);
      v_shipping_charge := v_shipping_charge + v_cod_fee;
    END IF;

    IF COALESCE(v_gst.pricing_tax_mode, 'inclusive') = 'inclusive' THEN
      v_grand_total := GREATEST(0.00, v_net_subtotal + v_shipping_charge);
    ELSE
      v_grand_total := GREATEST(0.00, v_net_subtotal + v_tax_total + v_shipping_charge);
    END IF;

    RETURN jsonb_build_object(
      'cart_id', v_cart_id,
      'coupon_id', v_coupon.id,
      'coupon_code', v_coupon.code,
      'coupon_applied', v_coupon_applied,
      'coupon_message', v_coupon_message,
      'shipping_method_name', v_method.name,
      'subtotal', v_subtotal,
      'discount_total', v_discount_total,
      'shipping_charge', v_shipping_charge,
      'cod_fee', v_cod_fee,
      'tax_total', v_tax_total,
      'cgst_total', v_cgst_total,
      'sgst_total', v_sgst_total,
      'igst_total', v_igst_total,
      'grand_total', v_grand_total,
      'pricing_tax_mode', COALESCE(v_gst.pricing_tax_mode::text, 'inclusive'),
      'is_gst_registered', COALESCE(v_gst.is_gst_registered, false),
      'items', v_final_items
    );
  END;
END;
$$;

CREATE OR REPLACE FUNCTION public.preview_customer_checkout(
  p_address_id UUID DEFAULT NULL,
  p_shipping_method_id UUID DEFAULT NULL,
  p_payment_method public.payment_method DEFAULT 'cod',
  p_coupon_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  RETURN public._compute_checkout_summary(
    auth.uid(),
    p_address_id,
    p_shipping_method_id,
    p_payment_method,
    p_coupon_code
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.place_customer_order(
  p_address_id UUID,
  p_shipping_method_id UUID DEFAULT NULL,
  p_payment_method public.payment_method DEFAULT 'cod',
  p_coupon_code TEXT DEFAULT NULL,
  p_customer_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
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
  v_new_qty INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in to place an order.';
  END IF;

  -- Online payment gateway integration belongs to a later phase
  IF p_payment_method <> 'cod' THEN
    RAISE EXCEPTION 'Online payment gateway is not integrated yet. Please select Cash on Delivery if available.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Your account is inactive or missing a profile.';
  END IF;

  v_idem := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.orders
    WHERE customer_id = v_user_id AND idempotency_key = v_idem
    LIMIT 1;
    IF FOUND THEN
      RETURN v_existing;
    END IF;
  END IF;

  IF p_address_id IS NULL THEN
    RAISE EXCEPTION 'Please select a delivery address.';
  END IF;

  SELECT * INTO v_addr
  FROM public.customer_addresses
  WHERE id = p_address_id AND customer_id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery address was not found.';
  END IF;

  v_summary := public._compute_checkout_summary(
    v_user_id,
    p_address_id,
    p_shipping_method_id,
    p_payment_method,
    p_coupon_code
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
    subtotal, discount_total, shipping_charge,
    tax_total, cgst_total, sgst_total, igst_total, grand_total,
    payment_method, payment_status, order_status,
    shipping_method_snapshot, customer_notes, idempotency_key
  ) VALUES (
    v_order_num, v_user_id,
    COALESCE(NULLIF(btrim(v_profile.full_name), ''), v_addr.recipient_name),
    v_profile.email,
    COALESCE(NULLIF(btrim(v_profile.phone), ''), v_addr.phone),
    v_addr_json, v_addr_json,
    NULLIF(v_summary->>'coupon_id', '')::uuid,
    NULLIF(v_summary->>'coupon_code', ''),
    (v_summary->>'subtotal')::numeric,
    (v_summary->>'discount_total')::numeric,
    (v_summary->>'shipping_charge')::numeric,
    (v_summary->>'tax_total')::numeric,
    (v_summary->>'cgst_total')::numeric,
    (v_summary->>'sgst_total')::numeric,
    (v_summary->>'igst_total')::numeric,
    (v_summary->>'grand_total')::numeric,
    p_payment_method, 'pending', 'pending',
    NULLIF(v_summary->>'shipping_method_name', ''),
    NULLIF(btrim(COALESCE(p_customer_notes, '')), ''),
    v_idem
  ) RETURNING * INTO v_order;

  -- Lock inventory, create immutable order_items snapshots, deduct stock & record movements
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_summary->'items')
  LOOP
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE variant_id = (v_item->>'variant_id')::uuid
    FOR UPDATE;

    IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < (v_item->>'quantity')::integer THEN
      RAISE EXCEPTION 'Insufficient stock for "%" during order confirmation.', v_item->>'title';
    END IF;

    v_new_qty := v_inv.stock_quantity - (v_item->>'quantity')::integer;

    UPDATE public.inventory
    SET stock_quantity = v_new_qty
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      book_id, variant_id, previous_quantity, quantity_changed, new_quantity,
      movement_type, reason, reference_type, reference_id, performed_by
    ) VALUES (
      (v_item->>'book_id')::uuid,
      (v_item->>'variant_id')::uuid,
      v_inv.stock_quantity,
      -((v_item->>'quantity')::integer),
      v_new_qty,
      'sale',
      format('Customer order %s', v_order_num),
      'order',
      v_order.id,
      v_user_id
    );

    IF v_new_qty = 0 THEN
      INSERT INTO public.notifications (
        recipient_role_code, type, severity, title, message, entity_type, entity_id
      ) VALUES (
        'admin', 'out_of_stock', 'alert',
        'Out of Stock Alert',
        format('"%s" reached 0 stock after order %s.', v_item->>'title', v_order_num),
        'book', (v_item->>'book_id')::uuid
      );
    ELSIF v_new_qty <= v_inv.low_stock_threshold THEN
      INSERT INTO public.notifications (
        recipient_role_code, type, severity, title, message, entity_type, entity_id
      ) VALUES (
        'admin', 'low_stock', 'warning',
        'Low Stock Alert',
        format('"%s" has low stock (%s remaining) after order %s.', v_item->>'title', v_new_qty, v_inv.low_stock_threshold),
        'book', (v_item->>'book_id')::uuid
      );
    END IF;

    INSERT INTO public.order_items (
      order_id, book_id, variant_id,
      title_snapshot, author_names_snapshot, publisher_name_snapshot,
      format_snapshot, edition_snapshot, isbn_snapshot, sku_snapshot,
      quantity, unit_mrp_snapshot, unit_selling_price_snapshot, discount_amount_snapshot,
      hsn_code_snapshot, tax_rate_snapshot, taxable_value,
      cgst_amount, sgst_amount, igst_amount, line_total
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
      (v_item->>'taxable_value')::numeric,
      (v_item->>'cgst_amount')::numeric,
      (v_item->>'sgst_amount')::numeric,
      (v_item->>'igst_amount')::numeric,
      (v_item->>'line_total')::numeric
    );
  END LOOP;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (v_order.id, NULL, 'pending', 'Order placed by customer', v_user_id);

  IF NULLIF(v_summary->>'coupon_id', '') IS NOT NULL THEN
    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = (v_summary->>'coupon_id')::uuid;
  END IF;

  INSERT INTO public.notifications (
    recipient_role_code, type, severity, title, message, entity_type, entity_id
  ) VALUES (
    'admin', 'new_order', 'info',
    'New Customer Order',
    format('Order %s placed for ₹%s (%s).', v_order_num, v_order.grand_total, p_payment_method::text),
    'order', v_order.id
  );

  DELETE FROM public.cart_items WHERE cart_id = (v_summary->>'cart_id')::uuid;

  RETURN v_order;
END;
$$;

-- ============================================================================
-- SECTION 7: RLS ENABLEMENT, POLICIES & GRANTS
-- ============================================================================
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Carts & Cart Items (Owner only)
DROP POLICY IF EXISTS carts_owner_all ON public.carts;
CREATE POLICY carts_owner_all ON public.carts FOR ALL TO authenticated
  USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS cart_items_owner_all ON public.cart_items;
CREATE POLICY cart_items_owner_all ON public.cart_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.customer_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.customer_id = auth.uid()));

-- Wishlists (Owner only)
DROP POLICY IF EXISTS wishlists_owner_all ON public.wishlists;
CREATE POLICY wishlists_owner_all ON public.wishlists FOR ALL TO authenticated
  USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());

-- Reviews (Public approved read; owner read/delete own; Admin manage; submission via RPC)
DROP POLICY IF EXISTS reviews_public_read ON public.reviews;
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT TO anon, authenticated
  USING (status = 'approved' OR customer_id = auth.uid() OR public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS reviews_owner_delete ON public.reviews;
CREATE POLICY reviews_owner_delete ON public.reviews FOR DELETE TO authenticated
  USING (customer_id = auth.uid() OR public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS reviews_admin_manage ON public.reviews;
CREATE POLICY reviews_admin_manage ON public.reviews FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

-- Newsletter Subscribers (Admin read/manage only; customer subscription via subscribe_newsletter RPC)
DROP POLICY IF EXISTS newsletter_admin_all ON public.newsletter_subscribers;
CREATE POLICY newsletter_admin_all ON public.newsletter_subscribers FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('content.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('content.manage'));

-- Grants
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.carts, public.cart_items, public.wishlists, public.reviews, public.newsletter_subscribers
TO authenticated;

REVOKE ALL ON FUNCTION public.get_public_store_config() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_active_offers() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.subscribe_newsletter(TEXT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_book_review(UUID, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._compute_checkout_summary(UUID, UUID, UUID, public.payment_method, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.preview_customer_checkout(UUID, UUID, public.payment_method, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.place_customer_order(UUID, UUID, public.payment_method, TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_public_store_config() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_active_offers() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.subscribe_newsletter(TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_book_review(UUID, INTEGER, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_customer_checkout(UUID, UUID, public.payment_method, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.place_customer_order(UUID, UUID, public.payment_method, TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- SECTION 8: VERIFICATION QUERIES
-- ============================================================================
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('carts', 'cart_items', 'wishlists', 'reviews', 'newsletter_subscribers', 'orders')
ORDER BY tablename;

SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'get_public_store_config',
    'get_public_active_offers',
    'subscribe_newsletter',
    'submit_book_review',
    'preview_customer_checkout',
    'place_customer_order'
  )
ORDER BY routine_name;
