-- ============================================================================
-- BOOKWISE — PHASE 4 (STEP 9): RAZORPAY PAYMENTS, GST, INVOICES & PRODUCTION
-- ============================================================================
-- Execution: Manual execution by Project Owner via Supabase SQL Editor
-- Prerequisites:
--   1. database_setup.sql executed
--   2. phase2_customer_setup.sql executed
--   3. phase3_staff_setup.sql executed
-- Safety:
--   - Strictly additive & non-destructive (no DROP TABLE, no column renames).
--   - Preserves all existing orders, order_items, customers, books, and RBAC.
--   - Resolves service_role table/schema privilege grants on public schema
--     (fixing `Caller profile lookup failed: permission denied for table profiles`).
--   - Never hardcodes GSTIN, HSN codes, tax rates, shipping charges, or secrets.
-- ============================================================================

-- ============================================================================
-- SECTION 1: IMMEDIATE SERVICE_ROLE PRIVILEGE FIX + DEFAULT PRIVILEGES
-- ============================================================================
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO service_role;

-- ============================================================================
-- SECTION 2: EXTEND PAYMENT_STATUS ENUM SAFELY
-- ============================================================================
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'created';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'authorized';
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'cancelled';

-- ============================================================================
-- SECTION 3: ADDITIVE COLUMN EXTENSIONS ON EXISTING TABLES
-- ============================================================================

-- 3.1 Tax Categories: distinguish taxable vs zero_rated vs exempt vs nil_rated vs non_gst
ALTER TABLE public.tax_categories
  ADD COLUMN IF NOT EXISTS tax_treatment TEXT NOT NULL DEFAULT 'taxable',
  ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS pricing_tax_mode_override public.pricing_tax_mode,
  ADD COLUMN IF NOT EXISTS effective_from DATE,
  ADD COLUMN IF NOT EXISTS effective_to DATE;

DO $$ BEGIN
  ALTER TABLE public.tax_categories
    ADD CONSTRAINT tax_categories_treatment_check
    CHECK (tax_treatment IN ('taxable', 'zero_rated', 'exempt', 'nil_rated', 'non_gst'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.tax_categories
    ADD CONSTRAINT tax_categories_gst_rate_check
    CHECK (gst_rate IS NULL OR gst_rate IN (0, 5, 12, 18, 28));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.tax_categories
    ADD CONSTRAINT tax_categories_dates_check
    CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3.2 Variant-level Tax & HSN Override Support
ALTER TABLE public.book_variants
  ADD COLUMN IF NOT EXISTS tax_category_id UUID REFERENCES public.tax_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hsn_code TEXT;

-- 3.3 GST & Business / Invoice / Email Settings Extensions
ALTER TABLE public.gst_settings
  ADD COLUMN IF NOT EXISTS seller_contact_email TEXT,
  ADD COLUMN IF NOT EXISTS seller_contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS business_logo_path TEXT,
  ADD COLUMN IF NOT EXISTS shipping_tax_treatment TEXT NOT NULL DEFAULT 'exempt',
  ADD COLUMN IF NOT EXISTS shipping_sac_code TEXT,
  ADD COLUMN IF NOT EXISTS shipping_gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS cod_invoice_trigger TEXT NOT NULL DEFAULT 'on_collection',
  ADD COLUMN IF NOT EXISTS invoice_number_pattern TEXT NOT NULL DEFAULT '{PREFIX}{FY}-{SEQ}',
  ADD COLUMN IF NOT EXISTS invoice_fy_label TEXT,
  ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_provider TEXT,
  ADD COLUMN IF NOT EXISTS email_from_name TEXT,
  ADD COLUMN IF NOT EXISTS email_from_address TEXT;

DO $$ BEGIN
  ALTER TABLE public.gst_settings
    ADD CONSTRAINT gst_shipping_treatment_check
    CHECK (shipping_tax_treatment IN ('exempt', 'zero_rated', 'taxable', 'proportionate'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.gst_settings
    ADD CONSTRAINT gst_shipping_rate_check
    CHECK (shipping_gst_rate IN (0, 5, 12, 18, 28));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.gst_settings
    ADD CONSTRAINT gst_cod_invoice_trigger_check
    CHECK (cod_invoice_trigger IN ('on_order', 'on_dispatch', 'on_delivery', 'on_collection'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3.4 Shipping Settings Extensions
ALTER TABLE public.shipping_settings
  ADD COLUMN IF NOT EXISTS default_flat_shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS pincode_serviceability_mode TEXT NOT NULL DEFAULT 'all_india';

DO $$ BEGIN
  ALTER TABLE public.shipping_settings
    ADD CONSTRAINT shipping_default_flat_non_negative CHECK (default_flat_shipping_charge >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.shipping_settings
    ADD CONSTRAINT shipping_pincode_mode_check
    CHECK (pincode_serviceability_mode IN ('all_india', 'whitelist', 'blacklist'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3.5 Orders Payment, Shipping Tax, Rounding & COD Collection Fields
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS cod_fee NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS shipping_tax_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS shipping_cgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS shipping_sgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS shipping_igst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS rounding_adjustment NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_authorized_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_captured_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cod_collection_status TEXT,
  ADD COLUMN IF NOT EXISTS cod_collected_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS cod_collected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cod_collected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cod_collection_reference TEXT,
  ADD COLUMN IF NOT EXISTS cod_collection_notes TEXT,
  ADD COLUMN IF NOT EXISTS stock_state TEXT NOT NULL DEFAULT 'committed',
  ADD COLUMN IF NOT EXISTS reservation_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS customer_gstin TEXT;

DO $$ BEGIN
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_phase4_amounts_check CHECK (
      cod_fee >= 0 AND shipping_tax_total >= 0 AND
      shipping_cgst_total >= 0 AND shipping_sgst_total >= 0 AND shipping_igst_total >= 0 AND
      (cod_collected_amount IS NULL OR cod_collected_amount >= 0)
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_cod_collection_status_check
    CHECK (cod_collection_status IS NULL OR cod_collection_status IN ('pending', 'collected', 'failed', 'waived'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_stock_state_check
    CHECK (stock_state IN ('reserved', 'committed', 'released'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS orders_razorpay_order_id_idx
  ON public.orders (razorpay_order_id)
  WHERE razorpay_order_id IS NOT NULL AND btrim(razorpay_order_id) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS orders_razorpay_payment_id_idx
  ON public.orders (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL AND btrim(razorpay_payment_id) <> '';

-- 3.6 Order Items Tax Metadata Snapshots
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS tax_treatment_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS pricing_tax_mode_snapshot TEXT;

-- 3.7 Invoices & Invoice Items Compliance Snapshot Extensions
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS invoice_type TEXT NOT NULL DEFAULT 'tax_invoice',
  ADD COLUMN IF NOT EXISTS seller_state_code_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS seller_email_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS seller_phone_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS seller_logo_path_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS customer_gstin_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS customer_state_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS customer_state_code_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS shipping_tax_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS rounding_adjustment NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS payment_method_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS payment_reference_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS invoice_terms_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS financial_year TEXT,
  ADD COLUMN IF NOT EXISTS sequence_number INTEGER;

DO $$ BEGIN
  ALTER TABLE public.invoices
    ADD CONSTRAINT invoices_type_check
    CHECK (invoice_type IN ('tax_invoice', 'bill_of_supply'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.invoice_items
  ADD COLUMN IF NOT EXISTS tax_treatment_snapshot TEXT;

-- ============================================================================
-- SECTION 4: NEW TABLES (PAYMENTS, REFUNDS, WEBHOOKS, CREDIT NOTES, PINCODES, EMAILS)
-- ============================================================================

-- 4.1 Pincode Serviceability & COD Rules
CREATE TABLE IF NOT EXISTS public.shipping_pincode_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pincode TEXT NOT NULL UNIQUE,
  city TEXT,
  state TEXT,
  is_serviceable BOOLEAN NOT NULL DEFAULT true,
  cod_allowed BOOLEAN NOT NULL DEFAULT true,
  extra_shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (extra_shipping_charge >= 0),
  estimated_delivery_text TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.2 Non-Secret Payment Settings (secrets belong in Supabase Edge Function Secrets only)
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  razorpay_enabled BOOLEAN NOT NULL DEFAULT false,
  razorpay_mode TEXT NOT NULL DEFAULT 'test' CHECK (razorpay_mode IN ('test', 'live')),
  razorpay_key_id_public TEXT,
  webhook_endpoint_url TEXT,
  connection_status TEXT NOT NULL DEFAULT 'unverified' CHECK (connection_status IN ('unverified', 'connected', 'error')),
  webhook_status TEXT NOT NULL DEFAULT 'unverified' CHECK (webhook_status IN ('unverified', 'active', 'error')),
  last_verified_at TIMESTAMPTZ,
  last_webhook_received_at TIMESTAMPTZ,
  auto_refund_on_cancel BOOLEAN NOT NULL DEFAULT false,
  reservation_timeout_minutes INTEGER NOT NULL DEFAULT 30 CHECK (reservation_timeout_minutes BETWEEN 5 AND 1440),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.3 Payment Attempts (1-to-many per Order; supports safe retry without duplicating internal order)
CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  gateway TEXT NOT NULL DEFAULT 'razorpay' CHECK (gateway IN ('razorpay', 'cod')),
  razorpay_order_id TEXT UNIQUE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created' CHECK (
    status IN ('created', 'pending', 'authorized', 'paid', 'failed', 'cancelled', 'expired')
  ),
  failure_code TEXT,
  failure_description TEXT,
  idempotency_key TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (order_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS payment_attempts_order_idx ON public.payment_attempts(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_attempts_customer_idx ON public.payment_attempts(customer_id, created_at DESC);

-- 4.4 Verified Payment Transactions (never store raw card numbers / CVV / secrets)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  payment_attempt_id UUID REFERENCES public.payment_attempts(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  gateway TEXT NOT NULL DEFAULT 'razorpay' CHECK (gateway IN ('razorpay', 'cod')),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT UNIQUE,
  payment_method TEXT CHECK (payment_method IN ('upi', 'card', 'netbanking', 'wallet', 'emi', 'cod', 'other')),
  method_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status public.payment_status NOT NULL DEFAULT 'pending',
  refunded_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (refunded_amount >= 0),
  reconciliation_status TEXT NOT NULL DEFAULT 'unreconciled' CHECK (
    reconciliation_status IN ('unreconciled', 'matched', 'mismatch', 'resolved')
  ),
  reconciliation_notes TEXT,
  last_reconciled_at TIMESTAMPTZ,
  verified_via TEXT CHECK (verified_via IN ('callback_and_api', 'webhook', 'reconciliation', 'cod_staff')),
  authorized_at TIMESTAMPTZ,
  captured_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payments_refund_le_amount CHECK (refunded_amount <= amount)
);

CREATE INDEX IF NOT EXISTS payments_order_id_idx ON public.payments(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_customer_id_idx ON public.payments(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_status_idx ON public.payments(status, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_rzp_order_idx ON public.payments(razorpay_order_id);

-- 4.5 Refunds Table
CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  razorpay_refund_id TEXT UNIQUE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  reason TEXT NOT NULL,
  refund_type TEXT NOT NULL DEFAULT 'full' CHECK (refund_type IN ('full', 'partial')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  idempotency_key TEXT UNIQUE,
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  gateway_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_refunds_order_idx ON public.payment_refunds(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_refunds_payment_idx ON public.payment_refunds(payment_id);

-- 4.6 Webhook Event Log (Idempotency + Replay & Error Recovery)
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'razorpay',
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT false,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_refund_id TEXT,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (
    processing_status IN ('received', 'processed', 'ignored_duplicate', 'failed')
  ),
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS webhook_events_order_idx ON public.webhook_events(razorpay_order_id, received_at DESC);
CREATE INDEX IF NOT EXISTS webhook_events_status_idx ON public.webhook_events(processing_status, received_at DESC);

-- 4.7 Payment Reconciliation Audit Log
CREATE TABLE IF NOT EXISTS public.reconciliation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  previous_status TEXT,
  provider_status TEXT,
  mismatch_reason TEXT,
  resolution_action TEXT NOT NULL,
  notes TEXT,
  performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.8 Credit Notes (Immutable Adjustment Documents Linked to Issued Invoices)
CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number TEXT NOT NULL UNIQUE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  payment_refund_id UUID UNIQUE REFERENCES public.payment_refunds(id) ON DELETE RESTRICT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reason TEXT NOT NULL,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  taxable_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  igst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.credit_note_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_id UUID NOT NULL REFERENCES public.credit_notes(id) ON DELETE CASCADE,
  invoice_item_id UUID REFERENCES public.invoice_items(id) ON DELETE RESTRICT,
  description_snapshot TEXT NOT NULL,
  hsn_code_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  taxable_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.9 Idempotent Transactional Email Log
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  recipient_email TEXT NOT NULL,
  template_key TEXT NOT NULL,
  subject TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  provider TEXT,
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'skipped_unconfigured', 'failed')),
  error_message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Updated_at triggers for new mutable tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'shipping_pincode_rules', 'payment_settings', 'payment_attempts', 'payments', 'payment_refunds'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- SECTION 5: ISSUED INVOICE IMMUTABILITY GUARD TRIGGER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_issued_invoice()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('issued', 'credited') THEN
      RAISE EXCEPTION 'Issued invoice % cannot be deleted. Issue a credit note instead.', OLD.invoice_number;
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status IN ('issued', 'credited') THEN
    -- Only allow status transition from 'issued' -> 'credited' when recording a credit note
    IF NEW.status = 'credited'
       AND OLD.status = 'issued'
       AND NEW.invoice_number = OLD.invoice_number
       AND NEW.grand_total = OLD.grand_total
       AND NEW.taxable_total = OLD.taxable_total
       AND NEW.cgst_total = OLD.cgst_total
       AND NEW.sgst_total = OLD.sgst_total
       AND NEW.igst_total = OLD.igst_total
       AND NEW.seller_gstin_snapshot IS NOT DISTINCT FROM OLD.seller_gstin_snapshot THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Issued invoice % is immutable and cannot be modified.', OLD.invoice_number;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoices_protect_issued ON public.invoices;
CREATE TRIGGER trg_invoices_protect_issued
  BEFORE UPDATE OR DELETE ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_issued_invoice();

CREATE OR REPLACE FUNCTION public.protect_issued_invoice_items()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status TEXT;
BEGIN
  SELECT status INTO v_status FROM public.invoices WHERE id = COALESCE(OLD.invoice_id, NEW.invoice_id);
  IF v_status IN ('issued', 'credited') THEN
    RAISE EXCEPTION 'Line items on an issued invoice are immutable.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_invoice_items_protect_issued ON public.invoice_items;
CREATE TRIGGER trg_invoice_items_protect_issued
  BEFORE UPDATE OR DELETE ON public.invoice_items
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_issued_invoice_items();

-- ============================================================================
-- SECTION 6: DECIMAL-SAFE PAISE HELPER + AUTHORITATIVE CHECKOUT ENGINE
-- ============================================================================

-- Recompute Indian FY label (April-March)
CREATE OR REPLACE FUNCTION public.get_indian_fy_label(p_ts TIMESTAMPTZ DEFAULT now())
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_ist TIMESTAMP := p_ts AT TIME ZONE 'Asia/Kolkata';
  v_yr INTEGER := EXTRACT(YEAR FROM v_ist)::integer;
  v_mo INTEGER := EXTRACT(MONTH FROM v_ist)::integer;
  v_start INTEGER;
BEGIN
  v_start := CASE WHEN v_mo >= 4 THEN v_yr ELSE v_yr - 1 END;
  RETURN format('%s-%s', v_start, lpad(((v_start + 1) % 100)::text, 2, '0'));
END;
$$;

-- Updated _compute_checkout_summary: supports variant-level tax/HSN, tax_treatment,
-- penny-exact paise splits, pincode serviceability, shipping tax, and rounding.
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
  v_pin_rule public.shipping_pincode_rules;
  v_coupon public.coupons;
  v_code TEXT;
  v_subtotal_p BIGINT := 0;
  v_eligible_sub_p BIGINT := 0;
  v_discount_p BIGINT := 0;
  v_shipping_p BIGINT := 0;
  v_cod_fee_p BIGINT := 0;
  v_ship_tax_p BIGINT := 0;
  v_ship_cgst_p BIGINT := 0;
  v_ship_sgst_p BIGINT := 0;
  v_ship_igst_p BIGINT := 0;
  v_cgst_total_p BIGINT := 0;
  v_sgst_total_p BIGINT := 0;
  v_igst_total_p BIGINT := 0;
  v_tax_total_p BIGINT := 0;
  v_grand_total_p BIGINT := 0;
  v_item_count INTEGER := 0;
  v_is_intra_state BOOLEAN := false;
  v_items_json JSONB := '[]'::jsonb;
  v_final_items JSONB := '[]'::jsonb;
  v_coupon_message TEXT := NULL;
  v_coupon_applied BOOLEAN := false;
  v_has_cat_filter BOOLEAN := false;
  v_has_book_filter BOOLEAN := false;
  v_cust_coupon_uses INTEGER := 0;
  rec RECORD;
  v_unit_price NUMERIC(12,2);
  v_unit_disc NUMERIC(12,2);
  v_line_sub_p BIGINT;
  v_alloc_disc_p BIGINT := 0;
  v_line_disc_p BIGINT;
  v_line_net_p BIGINT;
  v_idx INTEGER := 0;
  v_total_lines INTEGER := 0;
  v_net_sub_p BIGINT := 0;
  v_treatment TEXT;
  v_mode public.pricing_tax_mode;
  v_cgst_r NUMERIC(5,2);
  v_sgst_r NUMERIC(5,2);
  v_igst_r NUMERIC(5,2);
  v_eff_rate NUMERIC(5,2);
  v_eff_bps NUMERIC;
  v_taxable_p BIGINT;
  v_total_line_tax_p BIGINT;
  v_cgst_p BIGINT;
  v_sgst_p BIGINT;
  v_igst_p BIGINT;
  v_line_total_p BIGINT;
  v_gross_items_total_p BIGINT := 0;
  v_ship_rate NUMERIC(5,2);
  v_ship_tax_base_p BIGINT := 0;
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

  -- Check optional pincode serviceability rules
  IF v_addr.pincode IS NOT NULL THEN
    SELECT * INTO v_pin_rule
    FROM public.shipping_pincode_rules
    WHERE pincode = btrim(v_addr.pincode) AND is_active = true
    LIMIT 1;

    IF COALESCE(v_ship.pincode_serviceability_mode, 'all_india') = 'whitelist' THEN
      IF v_pin_rule.id IS NULL OR v_pin_rule.is_serviceable = false THEN
        RAISE EXCEPTION 'Delivery is currently unavailable for PIN code %.', v_addr.pincode;
      END IF;
    ELSIF COALESCE(v_ship.pincode_serviceability_mode, 'all_india') = 'blacklist' THEN
      IF v_pin_rule.id IS NOT NULL AND v_pin_rule.is_serviceable = false THEN
        RAISE EXCEPTION 'Delivery is currently unavailable for PIN code %.', v_addr.pincode;
      END IF;
    END IF;
  END IF;

  -- First pass: fetch authoritative products/variants, prices, stock, and tax config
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
      b.tax_category_id AS book_tax_cat_id,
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
      bv.hsn_code AS variant_hsn,
      bv.tax_category_id AS variant_tax_cat_id,
      inv.stock_quantity,
      inv.reserved_quantity,
      tc.hsn_code AS tax_hsn,
      tc.tax_treatment,
      tc.pricing_tax_mode_override,
      tc.effective_from,
      tc.effective_to,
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
    LEFT JOIN public.tax_categories tc
      ON tc.id = COALESCE(bv.tax_category_id, b.tax_category_id)
      AND tc.is_active = true
      AND (tc.effective_from IS NULL OR tc.effective_from <= CURRENT_DATE)
      AND (tc.effective_to IS NULL OR tc.effective_to >= CURRENT_DATE)
    WHERE ci.cart_id = v_cart_id
    ORDER BY ci.created_at
  LOOP
    IF rec.book_status <> 'published' OR rec.variant_active = false THEN
      RAISE EXCEPTION '"%" is no longer available for purchase. Please remove it from your cart.', rec.title;
    END IF;

    IF (rec.stock_quantity - rec.reserved_quantity) < rec.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for "%" (% available).', rec.title, GREATEST(0, rec.stock_quantity - rec.reserved_quantity);
    END IF;

    IF (rec.discount_valid_from IS NULL OR rec.discount_valid_from <= now())
       AND (rec.discount_valid_until IS NULL OR rec.discount_valid_until >= now()) THEN
      v_unit_price := rec.selling_price;
    ELSE
      v_unit_price := CASE WHEN rec.mrp > 0 THEN rec.mrp ELSE rec.selling_price END;
    END IF;

    v_unit_disc := GREATEST(0.00, CASE WHEN rec.mrp > v_unit_price THEN rec.mrp - v_unit_price ELSE 0.00 END);
    v_line_sub_p := round(v_unit_price * 100)::bigint * rec.quantity;
    v_subtotal_p := v_subtotal_p + v_line_sub_p;
    v_item_count := v_item_count + rec.quantity;
    v_total_lines := v_total_lines + 1;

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
      'line_subtotal_paise', v_line_sub_p,
      'line_subtotal', round(v_line_sub_p / 100.0, 2),
      'hsn_code', COALESCE(NULLIF(btrim(rec.variant_hsn), ''), NULLIF(btrim(rec.book_hsn), ''), rec.tax_hsn),
      'tax_treatment', COALESCE(rec.tax_treatment, 'taxable'),
      'pricing_tax_mode', COALESCE(rec.pricing_tax_mode_override, v_gst.pricing_tax_mode, 'inclusive')::text,
      'cgst_rate', rec.cgst_rate,
      'sgst_rate', rec.sgst_rate,
      'igst_rate', rec.igst_rate
    );
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Your shopping cart is empty.';
  END IF;

  -- Validate coupon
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
        AND order_status <> 'cancelled'
        AND payment_status <> 'cancelled';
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
        v_eligible_sub_p := v_eligible_sub_p + (rec.value->>'line_subtotal_paise')::bigint;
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
        v_eligible_sub_p := v_eligible_sub_p + (rec.value->>'line_subtotal_paise')::bigint;
      END IF;
    END LOOP;

    IF v_eligible_sub_p <= 0 THEN
      RAISE EXCEPTION 'Coupon "%" does not apply to the books in your cart.', v_code;
    END IF;

    IF round(v_subtotal_p / 100.0, 2) < v_coupon.min_order_value THEN
      RAISE EXCEPTION 'Minimum order value of ₹% is required for coupon "%".', v_coupon.min_order_value, v_code;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount_p := round((v_eligible_sub_p::numeric * v_coupon.discount_value) / 100.0)::bigint;
      IF v_coupon.max_discount_amount IS NOT NULL THEN
        v_discount_p := LEAST(v_discount_p, round(v_coupon.max_discount_amount * 100)::bigint);
      END IF;
    ELSE
      v_discount_p := LEAST(round(v_coupon.discount_value * 100)::bigint, v_eligible_sub_p);
    END IF;

    v_coupon_applied := true;
    v_coupon_message := format('Coupon %s applied.', v_coupon.code);
  END IF;

  v_net_sub_p := GREATEST(0, v_subtotal_p - v_discount_p);

  -- Second pass: exact paise discount allocation & decimal-safe GST split
  FOR rec IN SELECT * FROM jsonb_array_elements(v_items_json)
  LOOP
    v_idx := v_idx + 1;
    v_line_sub_p := (rec.value->>'line_subtotal_paise')::bigint;

    IF v_subtotal_p > 0 AND v_discount_p > 0 THEN
      IF v_idx = v_total_lines THEN
        v_line_disc_p := GREATEST(0, LEAST(v_line_sub_p, v_discount_p - v_alloc_disc_p));
      ELSE
        v_line_disc_p := LEAST(v_line_sub_p, round((v_line_sub_p::numeric / v_subtotal_p::numeric) * v_discount_p)::bigint);
        v_alloc_disc_p := v_alloc_disc_p + v_line_disc_p;
      END IF;
    ELSE
      v_line_disc_p := 0;
    END IF;

    v_line_net_p := GREATEST(0, v_line_sub_p - v_line_disc_p);
    v_treatment := COALESCE(rec.value->>'tax_treatment', 'taxable');
    v_mode := COALESCE(rec.value->>'pricing_tax_mode', 'inclusive')::public.pricing_tax_mode;
    v_cgst_r := NULLIF(rec.value->>'cgst_rate', '')::numeric;
    v_sgst_r := NULLIF(rec.value->>'sgst_rate', '')::numeric;
    v_igst_r := NULLIF(rec.value->>'igst_rate', '')::numeric;

    v_cgst_p := 0;
    v_sgst_p := 0;
    v_igst_p := 0;
    v_eff_rate := CASE WHEN v_treatment IN ('exempt', 'nil_rated', 'zero_rated', 'non_gst') THEN 0.00 ELSE NULL END;
    v_taxable_p := v_line_net_p;
    v_line_total_p := v_line_net_p;

    IF COALESCE(v_gst.is_gst_registered, false) = true AND v_treatment = 'taxable' THEN
      IF v_is_intra_state AND (v_cgst_r IS NOT NULL OR v_sgst_r IS NOT NULL) THEN
        v_eff_rate := COALESCE(v_cgst_r, 0) + COALESCE(v_sgst_r, 0);
        v_eff_bps := v_eff_rate * 100.0;
        IF v_mode = 'inclusive' AND v_eff_rate > 0 THEN
          v_taxable_p := round((v_line_net_p::numeric * 10000.0) / (10000.0 + v_eff_bps))::bigint;
          v_total_line_tax_p := v_line_net_p - v_taxable_p;
          v_cgst_p := floor(v_total_line_tax_p / 2.0)::bigint;
          v_sgst_p := v_total_line_tax_p - v_cgst_p;
          v_line_total_p := v_line_net_p;
        ELSIF v_mode = 'exclusive' AND v_eff_rate > 0 THEN
          v_cgst_p := round((v_line_net_p::numeric * COALESCE(v_cgst_r, 0)) / 100.0)::bigint;
          v_sgst_p := round((v_line_net_p::numeric * COALESCE(v_sgst_r, 0)) / 100.0)::bigint;
          v_line_total_p := v_line_net_p + v_cgst_p + v_sgst_p;
        END IF;
      ELSIF (NOT v_is_intra_state) AND v_igst_r IS NOT NULL THEN
        v_eff_rate := v_igst_r;
        v_eff_bps := v_eff_rate * 100.0;
        IF v_mode = 'inclusive' AND v_eff_rate > 0 THEN
          v_taxable_p := round((v_line_net_p::numeric * 10000.0) / (10000.0 + v_eff_bps))::bigint;
          v_igst_p := v_line_net_p - v_taxable_p;
          v_line_total_p := v_line_net_p;
        ELSIF v_mode = 'exclusive' AND v_eff_rate > 0 THEN
          v_igst_p := round((v_line_net_p::numeric * v_eff_rate) / 100.0)::bigint;
          v_line_total_p := v_line_net_p + v_igst_p;
        END IF;
      END IF;
    END IF;

    v_cgst_total_p := v_cgst_total_p + v_cgst_p;
    v_sgst_total_p := v_sgst_total_p + v_sgst_p;
    v_igst_total_p := v_igst_total_p + v_igst_p;
    v_gross_items_total_p := v_gross_items_total_p + v_line_total_p;

    v_final_items := v_final_items || (rec.value || jsonb_build_object(
      'line_discount', round(v_line_disc_p / 100.0, 2),
      'tax_rate', v_eff_rate,
      'taxable_value', round(v_taxable_p / 100.0, 2),
      'cgst_amount', round(v_cgst_p / 100.0, 2),
      'sgst_amount', round(v_sgst_p / 100.0, 2),
      'igst_amount', round(v_igst_p / 100.0, 2),
      'line_total', round(v_line_total_p / 100.0, 2)
    ));
  END LOOP;

  -- Shipping calculation
  IF p_shipping_method_id IS NOT NULL THEN
    SELECT * INTO v_method FROM public.shipping_methods WHERE id = p_shipping_method_id AND is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected shipping method is invalid or inactive.';
    END IF;
    v_shipping_p := round(COALESCE(v_method.flat_rate, 0.00) * 100)::bigint;
  ELSIF COALESCE(v_ship.default_flat_shipping_charge, 0.00) > 0 THEN
    v_shipping_p := round(v_ship.default_flat_shipping_charge * 100)::bigint;
  END IF;

  IF v_pin_rule.id IS NOT NULL AND COALESCE(v_pin_rule.extra_shipping_charge, 0) > 0 THEN
    v_shipping_p := v_shipping_p + round(v_pin_rule.extra_shipping_charge * 100)::bigint;
  END IF;

  IF COALESCE(v_ship.free_shipping_enabled, false) = true
     AND v_ship.free_shipping_threshold IS NOT NULL
     AND round(v_net_sub_p / 100.0, 2) >= v_ship.free_shipping_threshold THEN
    v_shipping_p := 0;
  END IF;

  IF p_payment_method = 'cod' THEN
    IF COALESCE(v_ship.cod_enabled, false) = false THEN
      RAISE EXCEPTION 'Cash on Delivery is currently disabled.';
    END IF;
    IF v_method.id IS NOT NULL AND v_method.cod_supported = false THEN
      RAISE EXCEPTION 'Cash on Delivery is not supported for the selected shipping method.';
    END IF;
    IF v_pin_rule.id IS NOT NULL AND v_pin_rule.cod_allowed = false THEN
      RAISE EXCEPTION 'Cash on Delivery is not available for PIN code %.', v_addr.pincode;
    END IF;
    IF v_ship.cod_min_order_amount IS NOT NULL AND round(v_net_sub_p / 100.0, 2) < v_ship.cod_min_order_amount THEN
      RAISE EXCEPTION 'Minimum order amount for COD is ₹%.', v_ship.cod_min_order_amount;
    END IF;
    IF v_ship.cod_max_order_amount IS NOT NULL AND round(v_net_sub_p / 100.0, 2) > v_ship.cod_max_order_amount THEN
      RAISE EXCEPTION 'Maximum order amount for COD is ₹%.', v_ship.cod_max_order_amount;
    END IF;
    v_cod_fee_p := round(COALESCE(v_ship.cod_fee, 0.00) * 100)::bigint;
    v_shipping_p := v_shipping_p + v_cod_fee_p;
  END IF;

  -- Shipping GST calculation (only if GST registered and shipping_tax_treatment = 'taxable')
  IF COALESCE(v_gst.is_gst_registered, false) = true
     AND COALESCE(v_gst.shipping_tax_treatment, 'exempt') = 'taxable'
     AND COALESCE(v_gst.shipping_gst_rate, 0) > 0
     AND v_shipping_p > 0 THEN
    v_ship_rate := v_gst.shipping_gst_rate;
    IF COALESCE(v_gst.pricing_tax_mode, 'inclusive') = 'inclusive' THEN
      v_ship_tax_base_p := round((v_shipping_p::numeric * 10000.0) / (10000.0 + v_ship_rate * 100.0))::bigint;
      v_ship_tax_p := v_shipping_p - v_ship_tax_base_p;
    ELSE
      v_ship_tax_p := round((v_shipping_p::numeric * v_ship_rate) / 100.0)::bigint;
    END IF;

    IF v_is_intra_state THEN
      v_ship_cgst_p := floor(v_ship_tax_p / 2.0)::bigint;
      v_ship_sgst_p := v_ship_tax_p - v_ship_cgst_p;
    ELSE
      v_ship_igst_p := v_ship_tax_p;
    END IF;
  END IF;

  v_cgst_total_p := v_cgst_total_p + v_ship_cgst_p;
  v_sgst_total_p := v_sgst_total_p + v_ship_sgst_p;
  v_igst_total_p := v_igst_total_p + v_ship_igst_p;
  v_tax_total_p := v_cgst_total_p + v_sgst_total_p + v_igst_total_p;

  IF COALESCE(v_gst.is_gst_registered, false) = true
     AND COALESCE(v_gst.shipping_tax_treatment, 'exempt') = 'taxable'
     AND COALESCE(v_gst.pricing_tax_mode, 'inclusive') = 'exclusive' THEN
    v_grand_total_p := v_gross_items_total_p + v_shipping_p + v_ship_tax_p;
  ELSE
    v_grand_total_p := v_gross_items_total_p + v_shipping_p;
  END IF;

  RETURN jsonb_build_object(
    'cart_id', v_cart_id,
    'coupon_id', v_coupon.id,
    'coupon_code', v_coupon.code,
    'coupon_applied', v_coupon_applied,
    'coupon_message', v_coupon_message,
    'shipping_method_name', v_method.name,
    'subtotal', round(v_subtotal_p / 100.0, 2),
    'discount_total', round(v_discount_p / 100.0, 2),
    'shipping_charge', round(v_shipping_p / 100.0, 2),
    'cod_fee', round(v_cod_fee_p / 100.0, 2),
    'shipping_tax_total', round(v_ship_tax_p / 100.0, 2),
    'shipping_cgst_total', round(v_ship_cgst_p / 100.0, 2),
    'shipping_sgst_total', round(v_ship_sgst_p / 100.0, 2),
    'shipping_igst_total', round(v_ship_igst_p / 100.0, 2),
    'tax_total', round(v_tax_total_p / 100.0, 2),
    'cgst_total', round(v_cgst_total_p / 100.0, 2),
    'sgst_total', round(v_sgst_total_p / 100.0, 2),
    'igst_total', round(v_igst_total_p / 100.0, 2),
    'rounding_adjustment', 0.00,
    'grand_total', round(v_grand_total_p / 100.0, 2),
    'grand_total_paise', v_grand_total_p,
    'pricing_tax_mode', COALESCE(v_gst.pricing_tax_mode::text, 'inclusive'),
    'is_gst_registered', COALESCE(v_gst.is_gst_registered, false),
    'is_intra_state', v_is_intra_state,
    'place_of_supply', v_addr.state,
    'items', v_final_items
  );
END;
$$;

-- ============================================================================
-- SECTION 7: INVOICE ISSUANCE, CREDIT NOTES & ONLINE PAYMENT TX RPCs
-- ============================================================================

-- 7.1 Atomic Invoice Issuance (idempotent: returns existing invoice if already issued)
CREATE OR REPLACE FUNCTION public.issue_invoice_for_order(
  p_order_id UUID,
  p_force_type TEXT DEFAULT NULL
)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_gst public.gst_settings;
  v_ws public.website_settings;
  v_existing public.invoices;
  v_invoice public.invoices;
  v_seq INTEGER;
  v_fy TEXT;
  v_inv_num TEXT;
  v_inv_type TEXT;
  v_taxable_total NUMERIC(12,2) := 0.00;
  v_payment_ref TEXT;
BEGIN
  -- Allow service_role, trusted internal trigger/RPC, Admin, or tax.manage
  IF current_setting('bookwise.trusted_invoice_issuer', true) IS DISTINCT FROM 'true'
     AND auth.uid() IS NOT NULL
     AND NOT (public.is_admin() OR public.has_permission('tax.manage')) THEN
    RAISE EXCEPTION 'Unauthorized: cannot issue invoices.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  SELECT * INTO v_existing FROM public.invoices WHERE order_id = p_order_id LIMIT 1;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  -- Lock singleton gst_settings row to prevent concurrent duplicate invoice numbers
  SELECT * INTO v_gst FROM public.gst_settings WHERE id = 1 FOR UPDATE;
  SELECT * INTO v_ws FROM public.website_settings WHERE id = 1;

  v_seq := COALESCE(v_gst.next_invoice_number, 1);
  v_fy := COALESCE(NULLIF(btrim(v_gst.invoice_fy_label), ''), public.get_indian_fy_label(now()));
  v_inv_num := replace(
    replace(
      replace(
        COALESCE(NULLIF(btrim(v_gst.invoice_number_pattern), ''), '{PREFIX}{FY}-{SEQ}'),
        '{PREFIX}', COALESCE(v_gst.invoice_prefix, 'BW-INV-')
      ),
      '{FY}', v_fy
    ),
    '{SEQ}', lpad(v_seq::text, 4, '0')
  );

  v_inv_type := COALESCE(
    NULLIF(btrim(p_force_type), ''),
    CASE WHEN COALESCE(v_gst.is_gst_registered, false) THEN 'tax_invoice' ELSE 'bill_of_supply' END
  );

  SELECT COALESCE(SUM(taxable_value), 0.00)
  INTO v_taxable_total
  FROM public.order_items
  WHERE order_id = p_order_id;

  v_payment_ref := COALESCE(
    NULLIF(btrim(v_order.razorpay_payment_id), ''),
    NULLIF(btrim(v_order.cod_collection_reference), ''),
    NULLIF(btrim(v_order.razorpay_order_id), '')
  );

  INSERT INTO public.invoices (
    order_id, invoice_number, invoice_date, invoice_type,
    seller_legal_name_snapshot, seller_gstin_snapshot, seller_address_snapshot,
    seller_state_snapshot, seller_state_code_snapshot,
    seller_email_snapshot, seller_phone_snapshot, seller_logo_path_snapshot,
    customer_name_snapshot, billing_address_snapshot, shipping_address_snapshot,
    place_of_supply, customer_gstin_snapshot,
    customer_state_snapshot, customer_state_code_snapshot,
    pricing_tax_mode_snapshot, subtotal, discount_total,
    shipping_charge, shipping_tax_total, taxable_total,
    cgst_total, sgst_total, igst_total, rounding_adjustment, grand_total,
    payment_method_snapshot, payment_reference_snapshot,
    invoice_terms_snapshot, financial_year, sequence_number, status
  ) VALUES (
    v_order.id, v_inv_num, now(), v_inv_type,
    COALESCE(NULLIF(btrim(v_gst.legal_business_name), ''), v_ws.store_name, 'BookWise'),
    NULLIF(btrim(v_gst.gstin), ''),
    COALESCE(NULLIF(btrim(v_gst.registered_address), ''), v_ws.business_address),
    NULLIF(btrim(v_gst.registered_state), ''),
    NULLIF(btrim(v_gst.registered_state_code), ''),
    COALESCE(NULLIF(btrim(v_gst.seller_contact_email), ''), v_ws.support_email),
    COALESCE(NULLIF(btrim(v_gst.seller_contact_phone), ''), v_ws.support_phone),
    COALESCE(NULLIF(btrim(v_gst.business_logo_path), ''), v_ws.logo_storage_path),
    v_order.customer_name_snapshot,
    v_order.billing_address_snapshot,
    v_order.shipping_address_snapshot,
    v_order.shipping_address_snapshot->>'state',
    NULLIF(btrim(v_order.customer_gstin), ''),
    v_order.shipping_address_snapshot->>'state',
    NULL,
    COALESCE(v_gst.pricing_tax_mode, 'inclusive'),
    v_order.subtotal, v_order.discount_total,
    v_order.shipping_charge, v_order.shipping_tax_total, v_taxable_total,
    v_order.cgst_total, v_order.sgst_total, v_order.igst_total,
    v_order.rounding_adjustment, v_order.grand_total,
    v_order.payment_method::text, v_payment_ref,
    v_gst.invoice_terms, v_fy, v_seq, 'issued'
  ) RETURNING * INTO v_invoice;

  INSERT INTO public.invoice_items (
    invoice_id, order_item_id, description_snapshot,
    isbn_snapshot, sku_snapshot, hsn_code_snapshot,
    tax_treatment_snapshot, quantity, unit_price_snapshot,
    discount_amount_snapshot, taxable_value,
    cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount, line_total
  )
  SELECT
    v_invoice.id, oi.id,
    concat_ws(' — ', oi.title_snapshot, NULLIF(oi.format_snapshot, ''), NULLIF(oi.edition_snapshot, '')),
    oi.isbn_snapshot, oi.sku_snapshot, oi.hsn_code_snapshot,
    oi.tax_treatment_snapshot, oi.quantity, oi.unit_selling_price_snapshot,
    oi.discount_amount_snapshot, oi.taxable_value,
    CASE WHEN oi.cgst_amount > 0 AND oi.tax_rate_snapshot IS NOT NULL THEN round(oi.tax_rate_snapshot / 2.0, 2) ELSE 0.00 END,
    oi.cgst_amount,
    CASE WHEN oi.sgst_amount > 0 AND oi.tax_rate_snapshot IS NOT NULL THEN round(oi.tax_rate_snapshot / 2.0, 2) ELSE 0.00 END,
    oi.sgst_amount,
    CASE WHEN oi.igst_amount > 0 AND oi.tax_rate_snapshot IS NOT NULL THEN oi.tax_rate_snapshot ELSE 0.00 END,
    oi.igst_amount,
    oi.line_total
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id
  ORDER BY oi.created_at;

  UPDATE public.gst_settings
  SET next_invoice_number = v_seq + 1
  WHERE id = 1;

  RETURN v_invoice;
END;
$$;

-- 7.2 Reserve Order & Stock for Online Razorpay Checkout (called by Edge Function via service_role)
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
    LIMIT 1;

    IF FOUND THEN
      -- If retryable and stock was previously released, re-reserve cleanly
      IF v_existing.payment_status IN ('created', 'pending', 'failed') AND v_existing.stock_state = 'released' THEN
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

  -- Reserve stock (do NOT deduct stock_quantity or clear cart until payment succeeds)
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

-- 7.3 Idempotent Payment Confirmation & Order Activation Transaction (service_role)
CREATE OR REPLACE FUNCTION public.confirm_razorpay_payment_tx(
  p_order_id UUID,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_method TEXT DEFAULT 'other',
  p_method_details JSONB DEFAULT '{}'::jsonb,
  p_amount_paise BIGINT DEFAULT 0,
  p_currency TEXT DEFAULT 'INR',
  p_verified_via TEXT DEFAULT 'callback_and_api'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_attempt public.payment_attempts;
  v_payment public.payments;
  v_invoice public.invoices;
  v_expected_paise BIGINT;
  v_mapped_method public.payment_method;
  v_item RECORD;
  v_inv public.inventory;
  v_new_qty INTEGER;
  v_new_reserved INTEGER;
  v_cart_id UUID;
  v_already_paid BOOLEAN := false;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  v_expected_paise := round(v_order.grand_total * 100)::bigint;
  IF p_amount_paise <> v_expected_paise THEN
    RAISE EXCEPTION 'Payment amount mismatch: expected % paise, got % paise.', v_expected_paise, p_amount_paise;
  END IF;

  IF upper(COALESCE(p_currency, 'INR')) <> 'INR' THEN
    RAISE EXCEPTION 'Unsupported currency: %', p_currency;
  END IF;

  SELECT * INTO v_attempt
  FROM public.payment_attempts
  WHERE razorpay_order_id = p_razorpay_order_id AND order_id = p_order_id
  FOR UPDATE;

  -- Idempotent exit if already recorded paid with this payment ID
  SELECT * INTO v_payment
  FROM public.payments
  WHERE razorpay_payment_id = p_razorpay_payment_id
  FOR UPDATE;

  IF FOUND AND v_payment.status = 'paid' THEN
    v_already_paid := true;
    SELECT * INTO v_invoice FROM public.invoices WHERE order_id = v_order.id LIMIT 1;
    IF NOT FOUND THEN
      v_invoice := public.issue_invoice_for_order(v_order.id, NULL);
    END IF;
    RETURN jsonb_build_object(
      'already_processed', true,
      'order_id', v_order.id,
      'order_number', v_order.order_number,
      'payment_id', v_payment.id,
      'invoice_id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number
    );
  END IF;

  -- Commit reserved stock exactly once
  IF v_order.stock_state <> 'committed' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_order.id
    LOOP
      SELECT * INTO v_inv FROM public.inventory WHERE variant_id = v_item.variant_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory record missing for variant %.', v_item.variant_id;
      END IF;

      IF v_order.stock_state = 'reserved' THEN
        v_new_qty := GREATEST(0, v_inv.stock_quantity - v_item.quantity);
        v_new_reserved := GREATEST(0, v_inv.reserved_quantity - v_item.quantity);
      ELSE
        -- Released earlier (e.g. delayed webhook): ensure available stock exists
        IF (v_inv.stock_quantity - v_inv.reserved_quantity) < v_item.quantity THEN
          RAISE EXCEPTION 'Stock unavailable during delayed capture for "%". Manual review required.', v_item.title_snapshot;
        END IF;
        v_new_qty := v_inv.stock_quantity - v_item.quantity;
        v_new_reserved := v_inv.reserved_quantity;
      END IF;

      UPDATE public.inventory
      SET stock_quantity = v_new_qty,
          reserved_quantity = v_new_reserved
      WHERE id = v_inv.id;

      INSERT INTO public.stock_movements (
        book_id, variant_id, previous_quantity, quantity_changed, new_quantity,
        movement_type, reason, reference_type, reference_id, performed_by
      ) VALUES (
        v_item.book_id, v_item.variant_id, v_inv.stock_quantity, -v_item.quantity, v_new_qty,
        'sale', format('Paid order %s (%s)', v_order.order_number, p_razorpay_payment_id),
        'order', v_order.id, v_order.customer_id
      );

      IF v_new_qty = 0 THEN
        INSERT INTO public.notifications (
          recipient_role_code, type, severity, title, message, entity_type, entity_id
        ) VALUES (
          'admin', 'out_of_stock', 'alert', 'Out of Stock Alert',
          format('"%s" reached 0 stock after order %s.', v_item.title_snapshot, v_order.order_number),
          'book', v_item.book_id
        );
      ELSIF v_new_qty <= v_inv.low_stock_threshold THEN
        INSERT INTO public.notifications (
          recipient_role_code, type, severity, title, message, entity_type, entity_id
        ) VALUES (
          'admin', 'low_stock', 'warning', 'Low Stock Alert',
          format('"%s" has low stock (%s remaining) after order %s.', v_item.title_snapshot, v_new_qty, v_inv.low_stock_threshold),
          'book', v_item.book_id
        );
      END IF;
    END LOOP;
  END IF;

  IF v_attempt.id IS NOT NULL THEN
    UPDATE public.payment_attempts
    SET status = 'paid'
    WHERE id = v_attempt.id;
  END IF;

  INSERT INTO public.payments (
    order_id, payment_attempt_id, customer_id, gateway,
    razorpay_order_id, razorpay_payment_id, payment_method, method_details,
    amount, amount_paise, currency, status, reconciliation_status, verified_via, captured_at
  ) VALUES (
    v_order.id, v_attempt.id, v_order.customer_id, 'razorpay',
    p_razorpay_order_id, p_razorpay_payment_id,
    CASE WHEN p_method IN ('upi', 'card', 'netbanking', 'wallet', 'emi') THEN p_method ELSE 'other' END,
    COALESCE(p_method_details, '{}'::jsonb),
    round(p_amount_paise / 100.0, 2), p_amount_paise, 'INR', 'paid', 'matched', p_verified_via, now()
  )
  ON CONFLICT (razorpay_payment_id) DO UPDATE
  SET status = 'paid',
      method_details = COALESCE(EXCLUDED.method_details, public.payments.method_details),
      reconciliation_status = 'matched',
      captured_at = COALESCE(public.payments.captured_at, now())
  RETURNING * INTO v_payment;

  v_mapped_method := CASE
    WHEN p_method IN ('upi', 'card', 'netbanking') THEN p_method::public.payment_method
    ELSE v_order.payment_method
  END;

  UPDATE public.orders
  SET payment_status = 'paid',
      payment_method = v_mapped_method,
      razorpay_order_id = p_razorpay_order_id,
      razorpay_payment_id = p_razorpay_payment_id,
      payment_captured_at = COALESCE(payment_captured_at, now()),
      stock_state = 'committed',
      reservation_expires_at = NULL,
      order_status = CASE WHEN order_status = 'pending' THEN 'confirmed'::public.order_status ELSE order_status END
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  IF v_order.order_status = 'confirmed' THEN
    INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
    VALUES (
      v_order.id, 'pending', 'confirmed',
      format('Razorpay payment %s verified (%s)', p_razorpay_payment_id, p_verified_via),
      v_order.customer_id
    );
  END IF;

  IF v_order.coupon_id IS NOT NULL AND v_already_paid = false THEN
    UPDATE public.coupons SET used_count = used_count + 1 WHERE id = v_order.coupon_id;
  END IF;

  -- Clear customer cart items upon verified paid confirmation
  SELECT id INTO v_cart_id FROM public.carts WHERE customer_id = v_order.customer_id;
  IF v_cart_id IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE cart_id = v_cart_id;
  END IF;

  -- Issue immutable invoice atomically
  v_invoice := public.issue_invoice_for_order(v_order.id, NULL);

  INSERT INTO public.notifications (
    recipient_role_code, type, severity, title, message, entity_type, entity_id
  ) VALUES (
    'admin', 'new_order', 'success',
    'Paid Order Confirmed',
    format('Order %s confirmed (₹%s via %s).', v_order.order_number, v_order.grand_total, COALESCE(p_method, 'razorpay')),
    'order', v_order.id
  );

  RETURN jsonb_build_object(
    'already_processed', false,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_id', v_payment.id,
    'invoice_id', v_invoice.id,
    'invoice_number', v_invoice.invoice_number
  );
END;
$$;

-- 7.4 Release Expired / Failed Stock Reservation (service_role)
CREATE OR REPLACE FUNCTION public.release_order_stock_reservation(
  p_order_id UUID,
  p_new_payment_status public.payment_status DEFAULT 'failed',
  p_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_item RECORD;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.payment_status = 'paid' THEN
    RETURN;
  END IF;

  IF v_order.stock_state = 'reserved' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_order.id
    LOOP
      UPDATE public.inventory
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
      WHERE variant_id = v_item.variant_id;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET stock_state = CASE WHEN stock_state = 'committed' THEN 'committed' ELSE 'released' END,
      payment_status = CASE WHEN payment_status = 'paid' THEN 'paid'::public.payment_status ELSE p_new_payment_status END,
      reservation_expires_at = NULL
  WHERE id = v_order.id;

  IF p_note IS NOT NULL THEN
    INSERT INTO public.order_status_history (order_id, from_status, to_status, note)
    VALUES (v_order.id, v_order.order_status, v_order.order_status, p_note);
  END IF;
END;
$$;

-- 7.5 Update COD place_customer_order to set cod_collection_status & optional on_order invoice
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
  v_gst public.gst_settings;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in to place an order.';
  END IF;

  IF p_payment_method <> 'cod' THEN
    RAISE EXCEPTION 'Online payments must use Razorpay checkout.';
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

  SELECT * INTO v_addr FROM public.customer_addresses WHERE id = p_address_id AND customer_id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery address was not found.';
  END IF;

  v_summary := public._compute_checkout_summary(
    v_user_id, p_address_id, p_shipping_method_id, p_payment_method, p_coupon_code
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
    cod_collection_status, stock_state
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
    'cod', 'pending', 'pending',
    NULLIF(v_summary->>'shipping_method_name', ''),
    NULLIF(btrim(COALESCE(p_customer_notes, '')), ''),
    v_idem,
    'pending', 'committed'
  ) RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_summary->'items')
  LOOP
    SELECT * INTO v_inv FROM public.inventory WHERE variant_id = (v_item->>'variant_id')::uuid FOR UPDATE;
    IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < (v_item->>'quantity')::integer THEN
      RAISE EXCEPTION 'Insufficient stock for "%" during order confirmation.', v_item->>'title';
    END IF;

    v_new_qty := v_inv.stock_quantity - (v_item->>'quantity')::integer;
    UPDATE public.inventory SET stock_quantity = v_new_qty WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      book_id, variant_id, previous_quantity, quantity_changed, new_quantity,
      movement_type, reason, reference_type, reference_id, performed_by
    ) VALUES (
      (v_item->>'book_id')::uuid, (v_item->>'variant_id')::uuid,
      v_inv.stock_quantity, -((v_item->>'quantity')::integer), v_new_qty,
      'sale', format('Customer COD order %s', v_order_num), 'order', v_order.id, v_user_id
    );

    INSERT INTO public.order_items (
      order_id, book_id, variant_id,
      title_snapshot, author_names_snapshot, publisher_name_snapshot,
      format_snapshot, edition_snapshot, isbn_snapshot, sku_snapshot,
      quantity, unit_mrp_snapshot, unit_selling_price_snapshot, discount_amount_snapshot,
      hsn_code_snapshot, tax_rate_snapshot, tax_treatment_snapshot, pricing_tax_mode_snapshot,
      taxable_value, cgst_amount, sgst_amount, igst_amount, line_total
    ) VALUES (
      v_order.id, (v_item->>'book_id')::uuid, (v_item->>'variant_id')::uuid,
      v_item->>'title', NULLIF(v_item->>'author_names', ''), NULLIF(v_item->>'publisher_name', ''),
      NULLIF(v_item->>'format', ''), NULLIF(v_item->>'edition', ''), NULLIF(v_item->>'isbn', ''),
      NULLIF(v_item->>'sku', ''), (v_item->>'quantity')::integer,
      (v_item->>'unit_mrp')::numeric, (v_item->>'unit_selling_price')::numeric, (v_item->>'unit_discount')::numeric,
      NULLIF(v_item->>'hsn_code', ''), NULLIF(v_item->>'tax_rate', '')::numeric,
      NULLIF(v_item->>'tax_treatment', ''), NULLIF(v_item->>'pricing_tax_mode', ''),
      (v_item->>'taxable_value')::numeric, (v_item->>'cgst_amount')::numeric,
      (v_item->>'sgst_amount')::numeric, (v_item->>'igst_amount')::numeric, (v_item->>'line_total')::numeric
    );
  END LOOP;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (v_order.id, NULL, 'pending', 'COD order placed by customer', v_user_id);

  IF NULLIF(v_summary->>'coupon_id', '') IS NOT NULL THEN
    UPDATE public.coupons SET used_count = used_count + 1 WHERE id = (v_summary->>'coupon_id')::uuid;
  END IF;

  INSERT INTO public.notifications (
    recipient_role_code, type, severity, title, message, entity_type, entity_id
  ) VALUES (
    'admin', 'new_order', 'info', 'New COD Order',
    format('COD Order %s placed for ₹%s.', v_order_num, v_order.grand_total),
    'order', v_order.id
  );

  DELETE FROM public.cart_items WHERE cart_id = (v_summary->>'cart_id')::uuid;

  SELECT * INTO v_gst FROM public.gst_settings WHERE id = 1;
  IF COALESCE(v_gst.cod_invoice_trigger, 'on_collection') = 'on_order' THEN
    PERFORM set_config('bookwise.trusted_invoice_issuer', 'true', true);
    PERFORM public.issue_invoice_for_order(v_order.id, NULL);
  END IF;

  RETURN v_order;
END;
$$;

-- Trigger to auto-issue COD invoice on dispatch/delivery when configured
CREATE OR REPLACE FUNCTION public.auto_issue_cod_invoice_on_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gst public.gst_settings;
BEGIN
  IF NEW.payment_method = 'cod' AND NEW.order_status IS DISTINCT FROM OLD.order_status THEN
    SELECT * INTO v_gst FROM public.gst_settings WHERE id = 1;
    IF (v_gst.cod_invoice_trigger = 'on_dispatch' AND NEW.order_status = 'shipped')
       OR (v_gst.cod_invoice_trigger = 'on_delivery' AND NEW.order_status = 'delivered') THEN
      PERFORM set_config('bookwise.trusted_invoice_issuer', 'true', true);
      PERFORM public.issue_invoice_for_order(NEW.id, NULL);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_auto_issue_cod_invoice ON public.orders;
CREATE TRIGGER trg_orders_auto_issue_cod_invoice
  AFTER UPDATE OF order_status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_issue_cod_invoice_on_status();

-- 7.6 COD Collection Recording RPC (authorized staff / Admin only)
CREATE OR REPLACE FUNCTION public.record_cod_collection(
  p_order_id UUID,
  p_collected_amount NUMERIC,
  p_reference TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_gst public.gst_settings;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('orders.update_status')) THEN
    RAISE EXCEPTION 'Unauthorized: missing order collection permission.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.payment_method <> 'cod' THEN
    RAISE EXCEPTION 'COD collection only applies to Cash on Delivery orders.';
  END IF;

  IF v_order.payment_status = 'paid' AND v_order.cod_collection_status = 'collected' THEN
    RETURN v_order;
  END IF;

  IF p_collected_amount IS NULL OR p_collected_amount < v_order.grand_total THEN
    RAISE EXCEPTION 'Collected amount (₹%) is less than order grand total (₹%).', COALESCE(p_collected_amount, 0), v_order.grand_total;
  END IF;

  UPDATE public.orders
  SET payment_status = 'paid',
      payment_captured_at = now(),
      cod_collection_status = 'collected',
      cod_collected_amount = p_collected_amount,
      cod_collected_at = now(),
      cod_collected_by = auth.uid(),
      cod_collection_reference = NULLIF(btrim(COALESCE(p_reference, '')), ''),
      cod_collection_notes = NULLIF(btrim(COALESCE(p_notes, '')), '')
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.payments (
    order_id, customer_id, gateway, payment_method, method_details,
    amount, amount_paise, currency, status, reconciliation_status, verified_via, captured_at
  ) VALUES (
    v_order.id, v_order.customer_id, 'cod', 'cod',
    jsonb_build_object('reference', NULLIF(btrim(COALESCE(p_reference, '')), ''), 'notes', NULLIF(btrim(COALESCE(p_notes, '')), '')),
    p_collected_amount, round(p_collected_amount * 100)::bigint, 'INR', 'paid', 'matched', 'cod_staff', now()
  );

  SELECT * INTO v_gst FROM public.gst_settings WHERE id = 1;
  IF COALESCE(v_gst.cod_invoice_trigger, 'on_collection') IN ('on_collection', 'on_delivery') THEN
    PERFORM set_config('bookwise.trusted_invoice_issuer', 'true', true);
    PERFORM public.issue_invoice_for_order(v_order.id, NULL);
  END IF;

  PERFORM public.log_admin_activity(
    'order.cod_collected',
    'order',
    v_order.id::text,
    format('Recorded COD collection of ₹%s for order %s', p_collected_amount, v_order.order_number),
    jsonb_build_object('order_number', v_order.order_number, 'amount', p_collected_amount, 'reference', p_reference)
  );

  RETURN v_order;
END;
$$;

-- 7.7 Issue Credit Note on Verified Refund (service_role or Admin)
CREATE OR REPLACE FUNCTION public.issue_credit_note_for_refund(
  p_refund_id UUID
)
RETURNS public.credit_notes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_refund public.payment_refunds;
  v_existing public.credit_notes;
  v_invoice public.invoices;
  v_order public.orders;
  v_ratio NUMERIC;
  v_cn public.credit_notes;
  v_cn_num TEXT;
  v_taxable NUMERIC(12,2);
  v_cgst NUMERIC(12,2);
  v_sgst NUMERIC(12,2);
  v_igst NUMERIC(12,2);
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only Administrator accounts can issue credit notes.';
  END IF;

  SELECT * INTO v_refund FROM public.payment_refunds WHERE id = p_refund_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Refund % not found.', p_refund_id;
  END IF;

  SELECT * INTO v_existing FROM public.credit_notes WHERE payment_refund_id = p_refund_id LIMIT 1;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  SELECT * INTO v_invoice FROM public.invoices WHERE order_id = v_refund.order_id LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No issued invoice exists for order % to credit.', v_refund.order_id;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_refund.order_id;
  v_ratio := CASE WHEN v_order.grand_total > 0 THEN LEAST(1.0, v_refund.amount / v_order.grand_total) ELSE 1.0 END;

  v_taxable := round(v_invoice.taxable_total * v_ratio, 2);
  v_cgst := round(v_invoice.cgst_total * v_ratio, 2);
  v_sgst := round(v_invoice.sgst_total * v_ratio, 2);
  v_igst := round(v_invoice.igst_total * v_ratio, 2);

  v_cn_num := 'BW-CN-' || to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  INSERT INTO public.credit_notes (
    credit_note_number, invoice_id, order_id, payment_refund_id,
    reason, subtotal, taxable_total, cgst_total, sgst_total, igst_total, total_amount, created_by
  ) VALUES (
    v_cn_num, v_invoice.id, v_order.id, v_refund.id,
    v_refund.reason, round(v_invoice.subtotal * v_ratio, 2),
    v_taxable, v_cgst, v_sgst, v_igst, v_refund.amount, auth.uid()
  ) RETURNING * INTO v_cn;

  INSERT INTO public.credit_note_items (
    credit_note_id, invoice_item_id, description_snapshot, hsn_code_snapshot,
    quantity, taxable_value, cgst_amount, sgst_amount, igst_amount, line_total
  )
  SELECT
    v_cn.id, ii.id, ii.description_snapshot, ii.hsn_code_snapshot,
    ii.quantity,
    round(ii.taxable_value * v_ratio, 2),
    round(ii.cgst_amount * v_ratio, 2),
    round(ii.sgst_amount * v_ratio, 2),
    round(ii.igst_amount * v_ratio, 2),
    round(ii.line_total * v_ratio, 2)
  FROM public.invoice_items ii
  WHERE ii.invoice_id = v_invoice.id;

  IF v_ratio >= 0.9999 AND v_invoice.status = 'issued' THEN
    UPDATE public.invoices SET status = 'credited' WHERE id = v_invoice.id;
  END IF;

  RETURN v_cn;
END;
$$;

-- ============================================================================
-- SECTION 8: RLS POLICIES, HARDENING & PERMISSION SEEDS
-- ============================================================================
ALTER TABLE public.shipping_pincode_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_note_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

-- Pincode rules (Public read active; Admin/shipping write)
DROP POLICY IF EXISTS shipping_pincodes_public_read ON public.shipping_pincode_rules;
CREATE POLICY shipping_pincodes_public_read ON public.shipping_pincode_rules FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin() OR public.has_permission('shipping.manage'));

DROP POLICY IF EXISTS shipping_pincodes_admin_write ON public.shipping_pincode_rules;
CREATE POLICY shipping_pincodes_admin_write ON public.shipping_pincode_rules FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('shipping.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('shipping.manage'));

-- Payment Settings (Admin only — never public, never stores secrets)
DROP POLICY IF EXISTS payment_settings_admin_all ON public.payment_settings;
CREATE POLICY payment_settings_admin_all ON public.payment_settings FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Payment Attempts (Customer reads own; Admin/orders.view reads; writes service_role only)
DROP POLICY IF EXISTS payment_attempts_read ON public.payment_attempts;
CREATE POLICY payment_attempts_read ON public.payment_attempts FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR public.is_admin() OR public.has_permission('orders.view'));

-- Payments (Customer reads own; Admin/payments.view/orders.view reads; writes service_role/RPCs only)
DROP POLICY IF EXISTS payments_read ON public.payments;
CREATE POLICY payments_read ON public.payments FOR SELECT TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR public.has_permission('payments.view')
    OR public.has_permission('orders.view')
  );

-- Refunds (Customer reads own via order_id; Admin/payments.view reads; writes service_role only)
DROP POLICY IF EXISTS payment_refunds_read ON public.payment_refunds;
CREATE POLICY payment_refunds_read ON public.payment_refunds FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_admin()
    OR public.has_permission('payments.view')
    OR public.has_permission('orders.view')
  );

-- Webhook Events, Reconciliation Logs, Email Logs (Admin only read; writes service_role only)
DROP POLICY IF EXISTS webhook_events_admin_read ON public.webhook_events;
CREATE POLICY webhook_events_admin_read ON public.webhook_events FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('payments.view'));

DROP POLICY IF EXISTS reconciliation_logs_admin_read ON public.reconciliation_logs;
CREATE POLICY reconciliation_logs_admin_read ON public.reconciliation_logs FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('payments.view'));

DROP POLICY IF EXISTS reconciliation_logs_admin_insert ON public.reconciliation_logs;
CREATE POLICY reconciliation_logs_admin_insert ON public.reconciliation_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.has_permission('payments.reconcile'));

DROP POLICY IF EXISTS email_logs_admin_read ON public.email_logs;
CREATE POLICY email_logs_admin_read ON public.email_logs FOR SELECT TO authenticated
  USING (public.is_admin());

-- Credit Notes (Customer reads own; Admin/orders.view reads)
DROP POLICY IF EXISTS credit_notes_read ON public.credit_notes;
CREATE POLICY credit_notes_read ON public.credit_notes FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_admin() OR public.has_permission('orders.view') OR public.has_permission('tax.manage')
  );

DROP POLICY IF EXISTS credit_note_items_read ON public.credit_note_items;
CREATE POLICY credit_note_items_read ON public.credit_note_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.credit_notes cn
      JOIN public.orders o ON o.id = cn.order_id
      WHERE cn.id = credit_note_id AND o.customer_id = auth.uid()
    )
    OR public.is_admin() OR public.has_permission('orders.view') OR public.has_permission('tax.manage')
  );

-- Harden existing invoices write policy so issued invoices cannot be created/edited arbitrarily from client
DROP POLICY IF EXISTS invoices_admin_write ON public.invoices;
CREATE POLICY invoices_admin_write ON public.invoices FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.has_permission('tax.manage'));

-- Grants for authenticated users (controlled by RLS)
GRANT SELECT ON
  public.shipping_pincode_rules,
  public.payment_attempts,
  public.payments,
  public.payment_refunds,
  public.webhook_events,
  public.reconciliation_logs,
  public.credit_notes,
  public.credit_note_items,
  public.email_logs
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_pincode_rules TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payment_settings TO authenticated;
GRANT INSERT ON public.reconciliation_logs TO authenticated;
GRANT SELECT ON public.shipping_pincode_rules TO anon;

-- Explicit RPC Execute Grants
REVOKE ALL ON FUNCTION public.issue_invoice_for_order(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_order_for_online_checkout(UUID, UUID, UUID, public.payment_method, TEXT, TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.confirm_razorpay_payment_tx(UUID, TEXT, TEXT, TEXT, JSONB, BIGINT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_order_stock_reservation(UUID, public.payment_status, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_cod_collection(UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.issue_credit_note_for_refund(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.issue_invoice_for_order(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reserve_order_for_online_checkout(UUID, UUID, UUID, public.payment_method, TEXT, TEXT, TEXT, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_razorpay_payment_tx(UUID, TEXT, TEXT, TEXT, JSONB, BIGINT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_order_stock_reservation(UUID, public.payment_status, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_cod_collection(UUID, NUMERIC, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.issue_credit_note_for_refund(UUID) TO authenticated, service_role;

-- Update public store config RPC to include razorpay_enabled + public key_id + shipping flat/pincode mode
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
  v_pay JSONB;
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
  ) INTO v_ws FROM public.website_settings WHERE id = 1;

  SELECT jsonb_build_object(
    'is_gst_registered', is_gst_registered,
    'pricing_tax_mode', pricing_tax_mode,
    'registered_state', registered_state,
    'shipping_tax_treatment', shipping_tax_treatment,
    'shipping_gst_rate', shipping_gst_rate
  ) INTO v_gst FROM public.gst_settings WHERE id = 1;

  SELECT jsonb_build_object(
    'free_shipping_enabled', free_shipping_enabled,
    'free_shipping_threshold', free_shipping_threshold,
    'default_flat_shipping_charge', default_flat_shipping_charge,
    'pincode_serviceability_mode', pincode_serviceability_mode,
    'cod_enabled', cod_enabled,
    'cod_min_order_amount', cod_min_order_amount,
    'cod_max_order_amount', cod_max_order_amount,
    'cod_fee', cod_fee,
    'default_estimated_delivery_text', default_estimated_delivery_text,
    'shipping_policy_content', shipping_policy_content
  ) INTO v_ship FROM public.shipping_settings WHERE id = 1;

  SELECT jsonb_build_object(
    'razorpay_enabled', razorpay_enabled,
    'razorpay_mode', razorpay_mode,
    'razorpay_key_id_public', razorpay_key_id_public
  ) INTO v_pay FROM public.payment_settings WHERE id = 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'name', name, 'regions', regions, 'is_pan_india', is_pan_india
  ) ORDER BY name), '[]'::jsonb)
  INTO v_zones FROM public.shipping_zones WHERE is_active = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', m.id, 'zone_id', m.zone_id, 'name', m.name, 'description', m.description,
    'flat_rate', m.flat_rate, 'estimated_delivery_text', m.estimated_delivery_text, 'cod_supported', m.cod_supported
  ) ORDER BY m.display_order, m.name), '[]'::jsonb)
  INTO v_methods
  FROM public.shipping_methods m
  JOIN public.shipping_zones z ON z.id = m.zone_id
  WHERE m.is_active = true AND z.is_active = true;

  RETURN jsonb_build_object(
    'website', COALESCE(v_ws, '{}'::jsonb),
    'gst', COALESCE(v_gst, '{}'::jsonb),
    'shipping', COALESCE(v_ship, '{}'::jsonb),
    'payment', COALESCE(v_pay, '{}'::jsonb),
    'shipping_zones', v_zones,
    'shipping_methods', v_methods
  );
END;
$$;

-- Seed new Phase 4 Permissions (non-financial staff do NOT receive refund/reconcile/settings)
INSERT INTO public.permissions (key, module, name, description)
VALUES
  ('payments.view', 'Payments', 'View Transactions & Webhooks', 'Inspect Razorpay & COD transaction records'),
  ('payments.refund', 'Payments', 'Issue Refunds', 'Initiate payment refunds through Razorpay'),
  ('payments.reconcile', 'Payments', 'Reconcile Payments', 'Reconcile gateway state with internal payment records'),
  ('invoices.view', 'Invoices', 'View Invoices & Credit Notes', 'View generated tax invoices and credit notes'),
  ('invoices.manage', 'Invoices', 'Manage & Issue Invoices', 'Generate invoices for eligible orders')
ON CONFLICT (key) DO NOTHING;

-- Re-assert service_role grants on all newly created objects
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- ============================================================================
-- SECTION 9: NON-DESTRUCTIVE VERIFICATION QUERIES
-- ============================================================================
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'payment_settings', 'payment_attempts', 'payments', 'payment_refunds',
    'webhook_events', 'reconciliation_logs', 'credit_notes', 'credit_note_items',
    'shipping_pincode_rules', 'email_logs'
  )
ORDER BY tablename;

SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'issue_invoice_for_order',
    'reserve_order_for_online_checkout',
    'confirm_razorpay_payment_tx',
    'release_order_stock_reservation',
    'record_cod_collection',
    'issue_credit_note_for_refund'
  )
ORDER BY routine_name;
