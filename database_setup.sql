-- ============================================================================
-- BOOKWISE — CONSOLIDATED SUPABASE POSTGRESQL DATABASE SETUP
-- ============================================================================
-- Scope: Direct Online Bookstore (India / Pan-India) — Admin Panel & Core Schema
-- Execution: Manual execution by Project Owner via Supabase SQL Editor
-- Important:
--   1. Review all sections before running.
--   2. Do NOT store or seed hardcoded admin passwords here.
--   3. After running this script, create your first Admin user in Supabase Auth
--      (Authentication -> Users -> Add user), then run the manual promotion
--      query documented at the end of Section 32.
--   4. Suppliers/procurement tables are intentionally deferred (pending owner
--      approval of procurement workflow).
--   5. Non-admin staff role_permissions are NOT seeded by default; only the
--      role definitions, permissions catalog, and Admin permissions are seeded
--      until the owner approves the exact permission matrix.
-- ============================================================================

-- ============================================================================
-- SECTION 1: SETUP INSTRUCTIONS & TRANSACTIONAL SAFETY NOTES
-- ============================================================================
-- Run this entire file in Supabase Dashboard -> SQL Editor -> New Query.
-- All statements use idempotent guards (IF NOT EXISTS / DO blocks / ON CONFLICT)
-- so re-running after review remains predictable.

-- ============================================================================
-- SECTION 2: REQUIRED POSTGRESQL EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- SECTION 3: CUSTOM ENUMS AND TYPES
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE public.book_status AS ENUM ('draft', 'published', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.book_format AS ENUM (
    'paperback',
    'hardcover',
    'board_book',
    'box_set',
    'spiral_bound',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.stock_movement_type AS ENUM (
    'opening',
    'restock',
    'sale',
    'return',
    'adjustment_in',
    'adjustment_out',
    'damaged',
    'reserved',
    'released'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.discount_type AS ENUM ('percentage', 'fixed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM (
    'pending',
    'confirmed',
    'processing',
    'packed',
    'shipped',
    'in_transit',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'returned',
    'refunded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_method AS ENUM ('upi', 'card', 'netbanking', 'cod');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM (
    'pending',
    'paid',
    'failed',
    'refunded',
    'partially_refunded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pricing_tax_mode AS ENUM ('exclusive', 'inclusive');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_severity AS ENUM ('info', 'warning', 'alert', 'success');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.homepage_section_type AS ENUM (
    'featured_books',
    'new_arrivals',
    'bestsellers',
    'category_highlights',
    'editorial_story'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- SECTION 4: ROLES AND PERMISSION DEFINITIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_staff BOOLEAN NOT NULL DEFAULT false,
  is_system BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  granted_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (role_id, permission_id)
);

-- ============================================================================
-- SECTION 5: CORE PROFILE TABLES & CUSTOMER ADDRESSES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  phone TEXT,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_path TEXT,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT,
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line_1 TEXT NOT NULL,
  address_line_2 TEXT,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  is_default_shipping BOOLEAN NOT NULL DEFAULT false,
  is_default_billing BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 6: AUTHOR AND PUBLISHER TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  biography TEXT,
  image_path TEXT,
  website_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.publishers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  imprint_name TEXT,
  description TEXT,
  logo_path TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 7: CATEGORY TABLES (PARENT-CHILD TAXONOMY)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_path TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT categories_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

-- ============================================================================
-- SECTION 8: TAX REFERENCE PRE-DECLARATION & PRODUCT / VARIANT TABLES
-- ============================================================================
-- Tax categories declared before books so books can reference tax_category_id cleanly.
CREATE TABLE IF NOT EXISTS public.tax_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  hsn_code TEXT,
  description TEXT,
  cgst_rate NUMERIC(5,2),
  sgst_rate NUMERIC(5,2),
  igst_rate NUMERIC(5,2),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tax_rates_non_negative CHECK (
    (cgst_rate IS NULL OR cgst_rate >= 0) AND
    (sgst_rate IS NULL OR sgst_rate >= 0) AND
    (igst_rate IS NULL OR igst_rate >= 0)
  )
);

CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subtitle TEXT,
  description TEXT,
  isbn_10 TEXT,
  isbn_13 TEXT,
  sku TEXT,
  publisher_id UUID REFERENCES public.publishers(id) ON DELETE SET NULL,
  imprint TEXT,
  edition TEXT,
  language TEXT NOT NULL DEFAULT 'English',
  format public.book_format NOT NULL DEFAULT 'paperback',
  publication_date DATE,
  publication_year INTEGER,
  page_count INTEGER,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  tax_category_id UUID REFERENCES public.tax_categories(id) ON DELETE SET NULL,
  hsn_code TEXT,
  mrp NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  selling_price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  discount_valid_from TIMESTAMPTZ,
  discount_valid_until TIMESTAMPTZ,
  weight_grams INTEGER,
  status public.book_status NOT NULL DEFAULT 'draft',
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_bestseller BOOLEAN NOT NULL DEFAULT false,
  is_new_arrival BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT books_prices_non_negative CHECK (mrp >= 0 AND selling_price >= 0 AND discount_amount >= 0),
  CONSTRAINT books_selling_le_mrp CHECK (mrp = 0 OR selling_price <= mrp),
  CONSTRAINT books_discount_pct_range CHECK (discount_percentage >= 0 AND discount_percentage <= 100),
  CONSTRAINT books_page_count_positive CHECK (page_count IS NULL OR page_count > 0),
  CONSTRAINT books_weight_positive CHECK (weight_grams IS NULL OR weight_grams > 0)
);

CREATE TABLE IF NOT EXISTS public.book_authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.authors(id) ON DELETE RESTRICT,
  author_role TEXT NOT NULL DEFAULT 'Author',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (book_id, author_id)
);

CREATE TABLE IF NOT EXISTS public.book_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  variant_title TEXT,
  format public.book_format NOT NULL DEFAULT 'paperback',
  edition TEXT,
  language TEXT,
  isbn_10 TEXT,
  isbn_13 TEXT,
  sku TEXT NOT NULL,
  mrp NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  selling_price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  discount_valid_from TIMESTAMPTZ,
  discount_valid_until TIMESTAMPTZ,
  weight_grams INTEGER,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT variants_prices_non_negative CHECK (mrp >= 0 AND selling_price >= 0 AND discount_amount >= 0),
  CONSTRAINT variants_selling_le_mrp CHECK (mrp = 0 OR selling_price <= mrp),
  CONSTRAINT variants_discount_pct_range CHECK (discount_percentage >= 0 AND discount_percentage <= 100)
);

-- ============================================================================
-- SECTION 9: PRODUCT IMAGES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.book_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.book_variants(id) ON DELETE SET NULL,
  bucket_name TEXT NOT NULL DEFAULT 'book-covers',
  storage_path TEXT NOT NULL,
  alt_text TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 10: SUPPLIER / PROCUREMENT TABLES (DEFERRED)
-- ============================================================================
-- Intentionally omitted in Step 5 per Section 11:
-- "If procurement is not approved, document this module as deferred and avoid
--  unnecessary supplier-related tables."
-- When procurement is approved in a future phase, add suppliers,
-- purchase_orders, and purchase_order_items cleanly via a versioned update.

-- ============================================================================
-- SECTION 11: INVENTORY AND STOCK MOVEMENTS TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL UNIQUE REFERENCES public.book_variants(id) ON DELETE CASCADE,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  reserved_quantity INTEGER NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER NOT NULL DEFAULT 5,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT inventory_stock_non_negative CHECK (stock_quantity >= 0),
  CONSTRAINT inventory_reserved_non_negative CHECK (reserved_quantity >= 0),
  CONSTRAINT inventory_reserved_le_stock CHECK (reserved_quantity <= stock_quantity),
  CONSTRAINT inventory_threshold_non_negative CHECK (low_stock_threshold >= 0)
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE RESTRICT,
  variant_id UUID NOT NULL REFERENCES public.book_variants(id) ON DELETE RESTRICT,
  previous_quantity INTEGER NOT NULL,
  quantity_changed INTEGER NOT NULL,
  new_quantity INTEGER NOT NULL,
  movement_type public.stock_movement_type NOT NULL,
  reason TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_movements_new_non_negative CHECK (new_quantity >= 0)
);

-- ============================================================================
-- SECTION 12: TAX AND GST CONFIGURATION TABLES
-- ============================================================================
-- Note: Do NOT insert fabricated GSTIN or invented tax rates.
CREATE TABLE IF NOT EXISTS public.gst_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_gst_registered BOOLEAN NOT NULL DEFAULT false,
  gstin TEXT,
  legal_business_name TEXT,
  registered_address TEXT,
  registered_state TEXT,
  registered_state_code TEXT,
  pricing_tax_mode public.pricing_tax_mode NOT NULL DEFAULT 'inclusive',
  invoice_prefix TEXT NOT NULL DEFAULT 'BW-INV-',
  next_invoice_number INTEGER NOT NULL DEFAULT 1 CHECK (next_invoice_number >= 1),
  invoice_terms TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 13: COUPON AND PROMOTION TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type public.discount_type NOT NULL,
  discount_value NUMERIC(12,2) NOT NULL,
  min_order_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  max_discount_amount NUMERIC(12,2),
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  usage_limit INTEGER,
  per_customer_limit INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  applies_to_all BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT coupons_value_positive CHECK (discount_value > 0),
  CONSTRAINT coupons_pct_max_100 CHECK (discount_type <> 'percentage' OR discount_value <= 100),
  CONSTRAINT coupons_min_order_non_neg CHECK (min_order_value >= 0),
  CONSTRAINT coupons_max_disc_non_neg CHECK (max_discount_amount IS NULL OR max_discount_amount >= 0),
  CONSTRAINT coupons_usage_limits_valid CHECK (
    (usage_limit IS NULL OR usage_limit > 0) AND
    (per_customer_limit IS NULL OR per_customer_limit > 0) AND
    used_count >= 0
  ),
  CONSTRAINT coupons_dates_valid CHECK (expires_at IS NULL OR starts_at IS NULL OR expires_at >= starts_at)
);

CREATE TABLE IF NOT EXISTS public.coupon_categories (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, category_id)
);

CREATE TABLE IF NOT EXISTS public.coupon_books (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, book_id)
);

CREATE TABLE IF NOT EXISTS public.coupon_excluded_books (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, book_id)
);

-- ============================================================================
-- SECTION 14: ORDER TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_name_snapshot TEXT NOT NULL,
  customer_email_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT,
  shipping_address_snapshot JSONB NOT NULL,
  billing_address_snapshot JSONB NOT NULL,
  coupon_id UUID REFERENCES public.coupons(id) ON DELETE SET NULL,
  coupon_code_snapshot TEXT,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  tax_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  igst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  grand_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  payment_method public.payment_method NOT NULL,
  payment_status public.payment_status NOT NULL DEFAULT 'pending',
  order_status public.order_status NOT NULL DEFAULT 'pending',
  shipping_method_snapshot TEXT,
  tracking_number TEXT,
  courier_name TEXT,
  customer_notes TEXT,
  internal_notes TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT orders_amounts_non_negative CHECK (
    subtotal >= 0 AND discount_total >= 0 AND shipping_charge >= 0 AND
    tax_total >= 0 AND cgst_total >= 0 AND sgst_total >= 0 AND
    igst_total >= 0 AND grand_total >= 0
  )
);

-- ============================================================================
-- SECTION 15: ORDER ITEM SNAPSHOT TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  book_id UUID REFERENCES public.books(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES public.book_variants(id) ON DELETE RESTRICT,
  title_snapshot TEXT NOT NULL,
  author_names_snapshot TEXT,
  publisher_name_snapshot TEXT,
  format_snapshot TEXT,
  edition_snapshot TEXT,
  isbn_snapshot TEXT,
  sku_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_mrp_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  unit_selling_price_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_amount_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  hsn_code_snapshot TEXT,
  tax_rate_snapshot NUMERIC(5,2),
  taxable_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT order_items_amounts_non_negative CHECK (
    unit_mrp_snapshot >= 0 AND unit_selling_price_snapshot >= 0 AND
    discount_amount_snapshot >= 0 AND taxable_value >= 0 AND
    cgst_amount >= 0 AND sgst_amount >= 0 AND igst_amount >= 0 AND line_total >= 0
  )
);

-- ============================================================================
-- SECTION 16: ORDER STATUS HISTORY
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 17: INVOICE AND INVOICE ITEM SNAPSHOT TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  invoice_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  seller_legal_name_snapshot TEXT,
  seller_gstin_snapshot TEXT,
  seller_address_snapshot TEXT,
  seller_state_snapshot TEXT,
  customer_name_snapshot TEXT NOT NULL,
  billing_address_snapshot JSONB NOT NULL,
  shipping_address_snapshot JSONB NOT NULL,
  place_of_supply TEXT,
  pricing_tax_mode_snapshot public.pricing_tax_mode NOT NULL DEFAULT 'inclusive',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  taxable_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sgst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  igst_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  grand_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'cancelled', 'credited')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE RESTRICT,
  description_snapshot TEXT NOT NULL,
  isbn_snapshot TEXT,
  sku_snapshot TEXT,
  hsn_code_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  discount_amount_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  taxable_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cgst_rate NUMERIC(5,2),
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sgst_rate NUMERIC(5,2),
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  igst_rate NUMERIC(5,2),
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 18: SHIPPING CONFIGURATION TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  free_shipping_enabled BOOLEAN NOT NULL DEFAULT false,
  free_shipping_threshold NUMERIC(12,2),
  cod_enabled BOOLEAN NOT NULL DEFAULT true,
  cod_min_order_amount NUMERIC(12,2),
  cod_max_order_amount NUMERIC(12,2),
  cod_fee NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  default_estimated_delivery_text TEXT,
  shipping_policy_content TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT shipping_amounts_non_negative CHECK (
    (free_shipping_threshold IS NULL OR free_shipping_threshold >= 0) AND
    (cod_min_order_amount IS NULL OR cod_min_order_amount >= 0) AND
    (cod_max_order_amount IS NULL OR cod_max_order_amount >= 0) AND
    cod_fee >= 0
  )
);

CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  regions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_pan_india BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES public.shipping_zones(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  flat_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (flat_rate >= 0),
  estimated_delivery_text TEXT,
  cod_supported BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 19: BANNER AND HOMEPAGE CONTENT TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT,
  eyebrow TEXT,
  cta_text TEXT,
  cta_url TEXT,
  image_path TEXT,
  placement TEXT NOT NULL DEFAULT 'hero',
  display_order INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT banners_dates_valid CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

CREATE TABLE IF NOT EXISTS public.homepage_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_type public.homepage_section_type NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  eyebrow TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  max_items INTEGER NOT NULL DEFAULT 6 CHECK (max_items > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.homepage_section_books (
  section_id UUID NOT NULL REFERENCES public.homepage_sections(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (section_id, book_id)
);

CREATE TABLE IF NOT EXISTS public.homepage_section_categories (
  section_id UUID NOT NULL REFERENCES public.homepage_sections(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (section_id, category_id)
);

-- ============================================================================
-- SECTION 20: WEBSITE SETTINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.website_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'BookWise',
  tagline TEXT DEFAULT 'READ • SHOP • EXPLORE',
  logo_storage_path TEXT,
  support_email TEXT,
  support_phone TEXT,
  business_address TEXT,
  currency_code TEXT NOT NULL DEFAULT 'INR',
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  country TEXT NOT NULL DEFAULT 'India',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  announcement_text TEXT,
  announcement_active BOOLEAN NOT NULL DEFAULT false,
  customer_support_hours TEXT,
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  footer_about TEXT,
  privacy_policy_content TEXT,
  terms_content TEXT,
  refund_policy_content TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 21: NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_role_code TEXT,
  type TEXT NOT NULL,
  severity public.notification_severity NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 22: ACTIVITY / AUDIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email_snapshot TEXT,
  actor_role_snapshot TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 23: ADDITIONAL FOREIGN KEYS & UNIQUENESS CONSTRAINTS
-- ============================================================================
DO $$ BEGIN
  ALTER TABLE public.role_permissions
    ADD CONSTRAINT role_permissions_granted_by_fkey
    FOREIGN KEY (granted_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS books_isbn10_unique_idx
  ON public.books (isbn_10) WHERE isbn_10 IS NOT NULL AND btrim(isbn_10) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS books_isbn13_unique_idx
  ON public.books (isbn_13) WHERE isbn_13 IS NOT NULL AND btrim(isbn_13) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS books_sku_unique_idx
  ON public.books (sku) WHERE sku IS NOT NULL AND btrim(sku) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS book_variants_sku_unique_idx
  ON public.book_variants (sku) WHERE btrim(sku) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS book_variants_isbn10_unique_idx
  ON public.book_variants (isbn_10) WHERE isbn_10 IS NOT NULL AND btrim(isbn_10) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS book_variants_isbn13_unique_idx
  ON public.book_variants (isbn_13) WHERE isbn_13 IS NOT NULL AND btrim(isbn_13) <> '';

-- ============================================================================
-- SECTION 24: INDEXES FOR SEARCH, FILTERING & ANALYTICS
-- ============================================================================
CREATE INDEX IF NOT EXISTS profiles_role_id_idx ON public.profiles(role_id);
CREATE INDEX IF NOT EXISTS customer_addresses_customer_id_idx ON public.customer_addresses(customer_id);
CREATE INDEX IF NOT EXISTS categories_parent_id_idx ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS categories_active_order_idx ON public.categories(is_active, display_order);

CREATE INDEX IF NOT EXISTS books_title_idx ON public.books(title);
CREATE INDEX IF NOT EXISTS books_category_status_idx ON public.books(category_id, status);
CREATE INDEX IF NOT EXISTS books_subcategory_idx ON public.books(subcategory_id);
CREATE INDEX IF NOT EXISTS books_publisher_idx ON public.books(publisher_id);
CREATE INDEX IF NOT EXISTS books_status_created_idx ON public.books(status, created_at DESC);

CREATE INDEX IF NOT EXISTS book_variants_book_id_idx ON public.book_variants(book_id);
CREATE INDEX IF NOT EXISTS book_authors_author_id_idx ON public.book_authors(author_id);
CREATE INDEX IF NOT EXISTS book_images_book_sort_idx ON public.book_images(book_id, sort_order);

CREATE INDEX IF NOT EXISTS inventory_book_id_idx ON public.inventory(book_id);
CREATE INDEX IF NOT EXISTS stock_movements_variant_created_idx ON public.stock_movements(variant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS stock_movements_book_created_idx ON public.stock_movements(book_id, created_at DESC);

CREATE INDEX IF NOT EXISTS orders_customer_id_idx ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS orders_status_placed_idx ON public.orders(order_status, placed_at DESC);
CREATE INDEX IF NOT EXISTS orders_payment_status_idx ON public.orders(payment_status);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS order_items_book_id_idx ON public.order_items(book_id);
CREATE INDEX IF NOT EXISTS order_status_history_order_idx ON public.order_status_history(order_id, created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_read_created_idx ON public.notifications(is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS activity_logs_created_idx ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS activity_logs_entity_idx ON public.activity_logs(entity_type, entity_id);

-- ============================================================================
-- SECTION 25: TIMESTAMP FUNCTIONS AND TRIGGERS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Prevent non-admin users from altering their own role_id or is_active status
CREATE OR REPLACE FUNCTION public.prevent_self_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_is_admin BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT r.code = 'admin'
  INTO v_actor_is_admin
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.is_active = true;

  IF COALESCE(v_actor_is_admin, false) = false THEN
    IF NEW.role_id IS DISTINCT FROM OLD.role_id OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Unauthorized: only active admins can change role_id or is_active.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Automatically create a customer profile when a new auth.users record is created
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_role_id UUID;
BEGIN
  SELECT id INTO v_customer_role_id FROM public.roles WHERE code = 'customer' LIMIT 1;

  IF v_customer_role_id IS NOT NULL THEN
    INSERT INTO public.profiles (id, email, full_name, role_id)
    VALUES (
      NEW.id,
      COALESCE(NEW.email, ''),
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      v_customer_role_id
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roles', 'profiles', 'customer_addresses', 'authors', 'publishers',
    'categories', 'tax_categories', 'books', 'book_variants', 'inventory',
    'gst_settings', 'coupons', 'orders', 'invoices', 'shipping_settings',
    'shipping_zones', 'shipping_methods', 'banners', 'homepage_sections',
    'website_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_self_role_escalation();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- SECTION 26: BUSINESS LOGIC & AUTHORIZATION HELPER FUNCTIONS (PRE-RLS)
-- ============================================================================
-- Declared here before RLS policies reference them.
CREATE OR REPLACE FUNCTION public.get_my_role_code()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_code TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT r.code
  INTO v_role_code
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;

  RETURN v_role_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role_code() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_staff BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  SELECT r.is_staff
  INTO v_is_staff
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;

  RETURN COALESCE(v_is_staff, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
  v_role_code TEXT;
  v_allowed BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  SELECT p.role_id, r.code
  INTO v_role_id, v_role_code
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;

  IF v_role_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_role_code = 'admin' THEN
    RETURN true;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.role_permissions rp
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE rp.role_id = v_role_id AND perm.key = p_permission_key
  ) INTO v_allowed;

  RETURN COALESCE(v_allowed, false);
END;
$$;

-- ============================================================================
-- SECTION 27: BUSINESS LOGIC RPC FUNCTIONS (ATOMIC INVENTORY, ORDERS, AUDIT)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.log_admin_activity(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id TEXT,
  p_summary TEXT,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_role TEXT;
  v_log_id UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: only active staff/admin can write activity logs.';
  END IF;

  SELECT p.email, r.code
  INTO v_email, v_role
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid();

  INSERT INTO public.activity_logs (
    actor_id, actor_email_snapshot, actor_role_snapshot,
    action, entity_type, entity_id, summary, metadata
  )
  VALUES (
    auth.uid(), v_email, v_role,
    p_action, p_entity_type, p_entity_id, p_summary, COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_variant_id UUID,
  p_quantity_changed INTEGER,
  p_movement_type public.stock_movement_type,
  p_reason TEXT
)
RETURNS public.inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.inventory;
  v_new_qty INTEGER;
  v_book_title TEXT;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('inventory.adjust')) THEN
    RAISE EXCEPTION 'Unauthorized: missing inventory.adjust permission.';
  END IF;

  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'Stock adjustment reason is required.';
  END IF;

  SELECT * INTO v_inv
  FROM public.inventory
  WHERE variant_id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory record not found for variant %', p_variant_id;
  END IF;

  v_new_qty := v_inv.stock_quantity + p_quantity_changed;

  IF v_new_qty < 0 THEN
    RAISE EXCEPTION 'Invalid stock operation: stock cannot fall below zero (current: %, change: %)',
      v_inv.stock_quantity, p_quantity_changed;
  END IF;

  IF v_new_qty < v_inv.reserved_quantity THEN
    RAISE EXCEPTION 'Invalid stock operation: stock (%) cannot be less than reserved quantity (%)',
      v_new_qty, v_inv.reserved_quantity;
  END IF;

  UPDATE public.inventory
  SET stock_quantity = v_new_qty,
      updated_by = auth.uid()
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  INSERT INTO public.stock_movements (
    book_id, variant_id, previous_quantity, quantity_changed, new_quantity,
    movement_type, reason, reference_type, performed_by
  ) VALUES (
    v_inv.book_id, v_inv.variant_id, v_inv.stock_quantity - p_quantity_changed,
    p_quantity_changed, v_new_qty, p_movement_type, btrim(p_reason), 'manual', auth.uid()
  );

  SELECT title INTO v_book_title FROM public.books WHERE id = v_inv.book_id;

  IF v_new_qty = 0 THEN
    INSERT INTO public.notifications (
      recipient_role_code, type, severity, title, message, entity_type, entity_id
    ) VALUES (
      'admin', 'out_of_stock', 'alert',
      'Out of Stock Alert',
      format('"%s" is now out of stock (0 units remaining).', COALESCE(v_book_title, 'Book')),
      'book', v_inv.book_id
    );
  ELSIF v_new_qty <= v_inv.low_stock_threshold THEN
    INSERT INTO public.notifications (
      recipient_role_code, type, severity, title, message, entity_type, entity_id
    ) VALUES (
      'admin', 'low_stock', 'warning',
      'Low Stock Alert',
      format('"%s" has reached low stock (%s units remaining; threshold %s).',
        COALESCE(v_book_title, 'Book'), v_new_qty, v_inv.low_stock_threshold),
      'book', v_inv.book_id
    );
  END IF;

  PERFORM public.log_admin_activity(
    'inventory.adjusted',
    'inventory',
    v_inv.id::text,
    format('Adjusted stock for "%s" by %s (new stock: %s)', COALESCE(v_book_title, v_inv.book_id::text), p_quantity_changed, v_new_qty),
    jsonb_build_object(
      'book_id', v_inv.book_id,
      'variant_id', v_inv.variant_id,
      'movement_type', p_movement_type,
      'quantity_changed', p_quantity_changed,
      'new_quantity', v_new_qty,
      'reason', btrim(p_reason)
    )
  );

  RETURN v_inv;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_status_with_history(
  p_order_id UUID,
  p_to_status public.order_status,
  p_note TEXT DEFAULT NULL,
  p_tracking_number TEXT DEFAULT NULL,
  p_courier_name TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_from_status public.order_status;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('orders.update_status')) THEN
    RAISE EXCEPTION 'Unauthorized: missing orders.update_status permission.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_id;
  END IF;

  v_from_status := v_order.order_status;

  UPDATE public.orders
  SET order_status = p_to_status,
      tracking_number = COALESCE(NULLIF(btrim(p_tracking_number), ''), tracking_number),
      courier_name = COALESCE(NULLIF(btrim(p_courier_name), ''), courier_name)
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (p_order_id, v_from_status, p_to_status, NULLIF(btrim(p_note), ''), auth.uid());

  PERFORM public.log_admin_activity(
    'order.status_updated',
    'order',
    v_order.id::text,
    format('Updated order %s from %s to %s', v_order.order_number, v_from_status, p_to_status),
    jsonb_build_object('order_number', v_order.order_number, 'from_status', v_from_status, 'to_status', p_to_status, 'note', p_note)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_role_code() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_permission(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_admin_activity(TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.adjust_inventory_stock(UUID, INTEGER, public.stock_movement_type, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_order_status_with_history(UUID, public.order_status, TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_my_role_code() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_admin_activity(TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(UUID, INTEGER, public.stock_movement_type, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_order_status_with_history(UUID, public.order_status, TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- SECTION 28: ROW LEVEL SECURITY (RLS) ENABLEMENT
-- ============================================================================
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publishers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gst_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_excluded_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_section_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_section_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- SECTION 29: RLS POLICIES (LEAST-PRIVILEGE ACCESS)
-- ============================================================================

-- Roles & Permissions
DROP POLICY IF EXISTS roles_staff_read ON public.roles;
CREATE POLICY roles_staff_read ON public.roles FOR SELECT TO authenticated
  USING (public.is_staff() OR code = 'customer');

DROP POLICY IF EXISTS roles_admin_manage ON public.roles;
CREATE POLICY roles_admin_manage ON public.roles FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS permissions_staff_read ON public.permissions;
CREATE POLICY permissions_staff_read ON public.permissions FOR SELECT TO authenticated
  USING (public.is_staff());

DROP POLICY IF EXISTS permissions_admin_manage ON public.permissions;
CREATE POLICY permissions_admin_manage ON public.permissions FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS role_permissions_staff_read ON public.role_permissions;
CREATE POLICY role_permissions_staff_read ON public.role_permissions FOR SELECT TO authenticated
  USING (public.is_staff());

DROP POLICY IF EXISTS role_permissions_admin_manage ON public.role_permissions;
CREATE POLICY role_permissions_admin_manage ON public.role_permissions FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles
DROP POLICY IF EXISTS profiles_self_read ON public.profiles;
CREATE POLICY profiles_self_read ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_staff_read ON public.profiles;
CREATE POLICY profiles_staff_read ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('customers.view') OR public.has_permission('staff.manage'));

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profiles_admin_manage ON public.profiles;
CREATE POLICY profiles_admin_manage ON public.profiles FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('staff.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('staff.manage'));

-- Customer Addresses
DROP POLICY IF EXISTS addresses_owner_all ON public.customer_addresses;
CREATE POLICY addresses_owner_all ON public.customer_addresses FOR ALL TO authenticated
  USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS addresses_admin_read ON public.customer_addresses;
CREATE POLICY addresses_admin_read ON public.customer_addresses FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('customers.view') OR public.has_permission('orders.view'));

-- Authors, Publishers, Categories (Public active read; Admin/Catalogue write)
DROP POLICY IF EXISTS authors_public_read ON public.authors;
CREATE POLICY authors_public_read ON public.authors FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin() OR public.has_permission('catalogue.view'));

DROP POLICY IF EXISTS authors_admin_write ON public.authors;
CREATE POLICY authors_admin_write ON public.authors FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS publishers_public_read ON public.publishers;
CREATE POLICY publishers_public_read ON public.publishers FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin() OR public.has_permission('catalogue.view'));

DROP POLICY IF EXISTS publishers_admin_write ON public.publishers;
CREATE POLICY publishers_admin_write ON public.publishers FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin() OR public.has_permission('catalogue.view'));

DROP POLICY IF EXISTS categories_admin_write ON public.categories;
CREATE POLICY categories_admin_write ON public.categories FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

-- Books, Variants, Book Authors, Book Images
DROP POLICY IF EXISTS books_public_read ON public.books;
CREATE POLICY books_public_read ON public.books FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_admin() OR public.has_permission('catalogue.view'));

DROP POLICY IF EXISTS books_admin_write ON public.books;
CREATE POLICY books_admin_write ON public.books FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS book_authors_public_read ON public.book_authors;
CREATE POLICY book_authors_public_read ON public.book_authors FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.books b WHERE b.id = book_id AND b.status = 'published')
    OR public.is_admin() OR public.has_permission('catalogue.view')
  );

DROP POLICY IF EXISTS book_authors_admin_write ON public.book_authors;
CREATE POLICY book_authors_admin_write ON public.book_authors FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS book_variants_public_read ON public.book_variants;
CREATE POLICY book_variants_public_read ON public.book_variants FOR SELECT TO anon, authenticated
  USING (
    (is_active = true AND EXISTS (SELECT 1 FROM public.books b WHERE b.id = book_id AND b.status = 'published'))
    OR public.is_admin() OR public.has_permission('catalogue.view')
  );

DROP POLICY IF EXISTS book_variants_admin_write ON public.book_variants;
CREATE POLICY book_variants_admin_write ON public.book_variants FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

DROP POLICY IF EXISTS book_images_public_read ON public.book_images;
CREATE POLICY book_images_public_read ON public.book_images FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.books b WHERE b.id = book_id AND b.status = 'published')
    OR public.is_admin() OR public.has_permission('catalogue.view')
  );

DROP POLICY IF EXISTS book_images_admin_write ON public.book_images;
CREATE POLICY book_images_admin_write ON public.book_images FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('catalogue.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('catalogue.manage'));

-- Inventory & Stock Movements
DROP POLICY IF EXISTS inventory_read ON public.inventory;
CREATE POLICY inventory_read ON public.inventory FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.books b WHERE b.id = book_id AND b.status = 'published')
    OR public.is_admin() OR public.has_permission('inventory.view')
  );

DROP POLICY IF EXISTS inventory_admin_write ON public.inventory;
CREATE POLICY inventory_admin_write ON public.inventory FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('inventory.adjust'))
  WITH CHECK (public.is_admin() OR public.has_permission('inventory.adjust'));

DROP POLICY IF EXISTS stock_movements_staff_read ON public.stock_movements;
CREATE POLICY stock_movements_staff_read ON public.stock_movements FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('inventory.view'));

DROP POLICY IF EXISTS stock_movements_admin_insert ON public.stock_movements;
CREATE POLICY stock_movements_admin_insert ON public.stock_movements FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.has_permission('inventory.adjust'));

-- Tax & GST (Staff/Admin only — never public)
DROP POLICY IF EXISTS tax_categories_staff_read ON public.tax_categories;
CREATE POLICY tax_categories_staff_read ON public.tax_categories FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('tax.manage') OR public.has_permission('catalogue.view'));

DROP POLICY IF EXISTS tax_categories_admin_write ON public.tax_categories;
CREATE POLICY tax_categories_admin_write ON public.tax_categories FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('tax.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('tax.manage'));

DROP POLICY IF EXISTS gst_settings_admin_all ON public.gst_settings;
CREATE POLICY gst_settings_admin_all ON public.gst_settings FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('tax.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('tax.manage'));

-- Coupons
DROP POLICY IF EXISTS coupons_staff_all ON public.coupons;
CREATE POLICY coupons_staff_all ON public.coupons FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('coupons.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_categories_staff_all ON public.coupon_categories;
CREATE POLICY coupon_categories_staff_all ON public.coupon_categories FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('coupons.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_books_staff_all ON public.coupon_books;
CREATE POLICY coupon_books_staff_all ON public.coupon_books FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('coupons.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('coupons.manage'));

DROP POLICY IF EXISTS coupon_excluded_books_staff_all ON public.coupon_excluded_books;
CREATE POLICY coupon_excluded_books_staff_all ON public.coupon_excluded_books FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('coupons.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('coupons.manage'));

-- Orders, Order Items, Order Status History, Invoices
DROP POLICY IF EXISTS orders_customer_read ON public.orders;
CREATE POLICY orders_customer_read ON public.orders FOR SELECT TO authenticated
  USING (customer_id = auth.uid());

DROP POLICY IF EXISTS orders_staff_read ON public.orders;
CREATE POLICY orders_staff_read ON public.orders FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('orders.view') OR public.has_permission('reports.view'));

DROP POLICY IF EXISTS orders_admin_write ON public.orders;
CREATE POLICY orders_admin_write ON public.orders FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('orders.update_status'))
  WITH CHECK (public.is_admin() OR public.has_permission('orders.update_status'));

DROP POLICY IF EXISTS order_items_read ON public.order_items;
CREATE POLICY order_items_read ON public.order_items FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_admin() OR public.has_permission('orders.view') OR public.has_permission('reports.view')
  );

DROP POLICY IF EXISTS order_items_admin_write ON public.order_items;
CREATE POLICY order_items_admin_write ON public.order_items FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS order_history_read ON public.order_status_history;
CREATE POLICY order_history_read ON public.order_status_history FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_admin() OR public.has_permission('orders.view')
  );

DROP POLICY IF EXISTS order_history_write ON public.order_status_history;
CREATE POLICY order_history_write ON public.order_status_history FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.has_permission('orders.update_status'));

DROP POLICY IF EXISTS invoices_read ON public.invoices;
CREATE POLICY invoices_read ON public.invoices FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_admin() OR public.has_permission('orders.view') OR public.has_permission('tax.manage')
  );

DROP POLICY IF EXISTS invoices_admin_write ON public.invoices;
CREATE POLICY invoices_admin_write ON public.invoices FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('tax.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('tax.manage'));

DROP POLICY IF EXISTS invoice_items_read ON public.invoice_items;
CREATE POLICY invoice_items_read ON public.invoice_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.orders o ON o.id = inv.order_id
      WHERE inv.id = invoice_id AND o.customer_id = auth.uid()
    )
    OR public.is_admin() OR public.has_permission('orders.view') OR public.has_permission('tax.manage')
  );

DROP POLICY IF EXISTS invoice_items_admin_write ON public.invoice_items;
CREATE POLICY invoice_items_admin_write ON public.invoice_items FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Shipping Configuration
DROP POLICY IF EXISTS shipping_settings_admin_all ON public.shipping_settings;
CREATE POLICY shipping_settings_admin_all ON public.shipping_settings FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('shipping.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('shipping.manage'));

DROP POLICY IF EXISTS shipping_zones_admin_all ON public.shipping_zones;
CREATE POLICY shipping_zones_admin_all ON public.shipping_zones FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('shipping.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('shipping.manage'));

DROP POLICY IF EXISTS shipping_methods_admin_all ON public.shipping_methods;
CREATE POLICY shipping_methods_admin_all ON public.shipping_methods FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('shipping.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('shipping.manage'));

-- Banners & Homepage Content
DROP POLICY IF EXISTS banners_public_read ON public.banners;
CREATE POLICY banners_public_read ON public.banners FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin() OR public.has_permission('content.manage'));

DROP POLICY IF EXISTS banners_admin_write ON public.banners;
CREATE POLICY banners_admin_write ON public.banners FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('content.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('content.manage'));

DROP POLICY IF EXISTS homepage_sections_public_read ON public.homepage_sections;
CREATE POLICY homepage_sections_public_read ON public.homepage_sections FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin() OR public.has_permission('content.manage'));

DROP POLICY IF EXISTS homepage_sections_admin_write ON public.homepage_sections;
CREATE POLICY homepage_sections_admin_write ON public.homepage_sections FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('content.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('content.manage'));

DROP POLICY IF EXISTS homepage_section_books_read ON public.homepage_section_books;
CREATE POLICY homepage_section_books_read ON public.homepage_section_books FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS homepage_section_books_write ON public.homepage_section_books;
CREATE POLICY homepage_section_books_write ON public.homepage_section_books FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('content.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('content.manage'));

DROP POLICY IF EXISTS homepage_section_categories_read ON public.homepage_section_categories;
CREATE POLICY homepage_section_categories_read ON public.homepage_section_categories FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS homepage_section_categories_write ON public.homepage_section_categories;
CREATE POLICY homepage_section_categories_write ON public.homepage_section_categories FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('content.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('content.manage'));

-- Website Settings (Staff/Admin only in Step 5)
DROP POLICY IF EXISTS website_settings_admin_all ON public.website_settings;
CREATE POLICY website_settings_admin_all ON public.website_settings FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('settings.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('settings.manage'));

-- Notifications & Activity Logs
DROP POLICY IF EXISTS notifications_staff_read ON public.notifications;
CREATE POLICY notifications_staff_read ON public.notifications FOR SELECT TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR public.is_admin()
    OR (recipient_role_code IS NOT NULL AND recipient_role_code = public.get_my_role_code())
  );

DROP POLICY IF EXISTS notifications_staff_update ON public.notifications;
CREATE POLICY notifications_staff_update ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (recipient_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS notifications_admin_insert ON public.notifications;
CREATE POLICY notifications_admin_insert ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.is_staff());

DROP POLICY IF EXISTS activity_logs_admin_read ON public.activity_logs;
CREATE POLICY activity_logs_admin_read ON public.activity_logs FOR SELECT TO authenticated
  USING (public.is_admin() OR public.has_permission('logs.view'));

DROP POLICY IF EXISTS activity_logs_staff_insert ON public.activity_logs;
CREATE POLICY activity_logs_staff_insert ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_staff());

-- Explicit Table-Level SQL Grants (required alongside RLS in PostgreSQL/Supabase)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON
  public.authors, public.publishers, public.categories,
  public.books, public.book_authors, public.book_variants,
  public.book_images, public.inventory,
  public.banners, public.homepage_sections,
  public.homepage_section_books, public.homepage_section_categories
TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.roles, public.permissions, public.role_permissions,
  public.profiles, public.customer_addresses,
  public.authors, public.publishers, public.categories,
  public.tax_categories, public.books, public.book_authors,
  public.book_variants, public.book_images, public.inventory,
  public.gst_settings, public.coupons, public.coupon_categories,
  public.coupon_books, public.coupon_excluded_books,
  public.orders, public.order_items, public.order_status_history,
  public.invoices, public.invoice_items,
  public.shipping_settings, public.shipping_zones, public.shipping_methods,
  public.banners, public.homepage_sections,
  public.homepage_section_books, public.homepage_section_categories,
  public.website_settings, public.notifications
TO authenticated;

GRANT SELECT, INSERT ON public.stock_movements, public.activity_logs TO authenticated;

-- Service Role grants (required for server-side Edge Functions using service_role)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ============================================================================
-- SECTION 30: SUPABASE STORAGE BUCKET CONFIGURATION
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('book-covers', 'book-covers', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('book-gallery', 'book-gallery', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('author-images', 'author-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('publisher-logos', 'publisher-logos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('category-images', 'category-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('banners', 'banners', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('brand-assets', 'brand-assets', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- SECTION 31: SUPABASE STORAGE ACCESS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS bookwise_storage_public_read ON storage.objects;
CREATE POLICY bookwise_storage_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id IN (
    'book-covers', 'book-gallery', 'author-images',
    'publisher-logos', 'category-images', 'banners', 'brand-assets'
  ));

DROP POLICY IF EXISTS bookwise_storage_admin_insert ON storage.objects;
CREATE POLICY bookwise_storage_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('book-covers', 'book-gallery', 'author-images', 'publisher-logos', 'category-images', 'banners', 'brand-assets')
    AND (public.is_admin() OR public.has_permission('catalogue.manage') OR public.has_permission('content.manage') OR public.has_permission('settings.manage'))
  );

DROP POLICY IF EXISTS bookwise_storage_admin_update ON storage.objects;
CREATE POLICY bookwise_storage_admin_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('book-covers', 'book-gallery', 'author-images', 'publisher-logos', 'category-images', 'banners', 'brand-assets')
    AND (public.is_admin() OR public.has_permission('catalogue.manage') OR public.has_permission('content.manage') OR public.has_permission('settings.manage'))
  )
  WITH CHECK (
    bucket_id IN ('book-covers', 'book-gallery', 'author-images', 'publisher-logos', 'category-images', 'banners', 'brand-assets')
    AND (public.is_admin() OR public.has_permission('catalogue.manage') OR public.has_permission('content.manage') OR public.has_permission('settings.manage'))
  );

DROP POLICY IF EXISTS bookwise_storage_admin_delete ON storage.objects;
CREATE POLICY bookwise_storage_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('book-covers', 'book-gallery', 'author-images', 'publisher-logos', 'category-images', 'banners', 'brand-assets')
    AND (public.is_admin() OR public.has_permission('catalogue.manage') OR public.has_permission('content.manage') OR public.has_permission('settings.manage'))
  );

-- ============================================================================
-- SECTION 32: ESSENTIAL INITIAL CONFIGURATION RECORDS (NO FAKE DATA)
-- ============================================================================
INSERT INTO public.roles (code, name, description, is_staff, is_system)
VALUES
  ('admin', 'Admin', 'Full system administration and configuration access', true, true),
  ('manager', 'Manager', 'Operational oversight (permissions pending owner approval)', true, true),
  ('inventory_staff', 'Inventory Staff', 'Inventory and stock operations (permissions pending owner approval)', true, true),
  ('order_staff', 'Order Staff', 'Order processing and fulfilment (permissions pending owner approval)', true, true),
  ('customer', 'Customer', 'Storefront customer account', false, true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (key, module, name, description)
VALUES
  ('dashboard.view', 'Dashboard', 'View Dashboard', 'View dashboard summary and sales overview'),
  ('catalogue.view', 'Catalogue', 'View Catalogue', 'View books, authors, publishers, categories'),
  ('catalogue.manage', 'Catalogue', 'Manage Catalogue', 'Create, edit, publish, and archive books, variants, authors, publishers, categories'),
  ('inventory.view', 'Inventory', 'View Inventory', 'View stock levels, low-stock alerts, and stock movement history'),
  ('inventory.adjust', 'Inventory', 'Adjust Inventory', 'Record stock adjustments, restocks, and damaged stock'),
  ('orders.view', 'Orders', 'View Orders', 'View customer orders and order details'),
  ('orders.update_status', 'Orders', 'Update Order Status', 'Update authorized order lifecycle statuses'),
  ('customers.view', 'Customers', 'View Customers', 'View customer directory and order history'),
  ('coupons.manage', 'Promotions', 'Manage Coupons', 'Create and manage coupons and promotions'),
  ('tax.manage', 'Tax & GST', 'Manage GST & Tax', 'Configure tax categories and GST settings'),
  ('shipping.manage', 'Shipping', 'Manage Shipping', 'Configure shipping zones, methods, and COD rules'),
  ('content.manage', 'Content', 'Manage Banners & Content', 'Manage homepage banners and featured sections'),
  ('reports.view', 'Reports', 'View Reports & Analytics', 'View business analytics and export reports'),
  ('staff.manage', 'Staff & Access', 'Manage Staff & Permissions', 'Manage staff roles and permission mappings'),
  ('logs.view', 'Activity Logs', 'View Activity Logs', 'View administrative activity audit logs'),
  ('settings.manage', 'Website Settings', 'Manage Website Settings', 'Configure store settings and legal content')
ON CONFLICT (key) DO NOTHING;

-- Seed ONLY Admin role permissions.
-- Non-admin staff roles (manager, inventory_staff, order_staff) intentionally have
-- zero pre-assigned permissions until explicitly approved by the project owner.
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code = 'admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Default singleton configuration records (strictly neutral; no fake GSTIN/contact info)
INSERT INTO public.website_settings (id, store_name, tagline, currency_code, currency_symbol, country, timezone)
VALUES (1, 'BookWise', 'READ • SHOP • EXPLORE', 'INR', '₹', 'India', 'Asia/Kolkata')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.gst_settings (id, is_gst_registered, pricing_tax_mode, invoice_prefix, next_invoice_number)
VALUES (1, false, 'inclusive', 'BW-INV-', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_settings (id, free_shipping_enabled, cod_enabled, cod_fee)
VALUES (1, false, true, 0.00)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- SECURE MANUAL FIRST-ADMIN PROVISIONING PROCEDURE
-- ============================================================================
-- 1. In Supabase Dashboard -> Authentication -> Users -> Add User, create your
--    admin email + strong password (check "Auto Confirm User").
-- 2. Replace 'YOUR_ADMIN_EMAIL@example.com' below and run ONLY those lines in
--    SQL Editor to promote that user to the 'admin' role:
--
-- UPDATE public.profiles
-- SET role_id = (SELECT id FROM public.roles WHERE code = 'admin'),
--     is_active = true
-- WHERE lower(email) = lower('YOUR_ADMIN_EMAIL@example.com');
-- ============================================================================

-- ============================================================================
-- SECTION 33: RECOMMENDED BOOKSTORE CATEGORY SEED DATA
-- ============================================================================
INSERT INTO public.categories (name, slug, description, display_order, is_active)
VALUES
  ('Fiction', 'fiction', 'Contemporary fiction, mystery, romance, fantasy, and storytelling.', 1, true),
  ('Non-Fiction', 'non-fiction', 'Biographies, history, essays, science, and real-world insights.', 2, true),
  ('Academic & Learning', 'academic-learning', 'School, university, competitive exam, and study resources.', 3, true),
  ('Self-Help & Personal Growth', 'self-help-personal-growth', 'Mindfulness, productivity, communication, and personal mastery.', 4, true),
  ('Children & Young Readers', 'children-young-readers', 'Picture books, early readers, middle grade, and young adult.', 5, true),
  ('Literature & Classics', 'literature-classics', 'Timeless classics, Indian literature, poetry, and world literature.', 6, true),
  ('Professional & Technology', 'professional-technology', 'Software engineering, business, finance, design, and leadership.', 7, true),
  ('Religion & Spirituality', 'religion-spirituality', 'Philosophy, sacred texts, spiritual traditions, and meditation.', 8, true),
  ('Art, Culture & Lifestyle', 'art-culture-lifestyle', 'Art, architecture, cooking, travel, cinema, and cultural heritage.', 9, true)
ON CONFLICT (slug) DO NOTHING;

-- Seed initial subcategories cleanly under their parent categories
WITH parents AS (
  SELECT id, slug FROM public.categories WHERE parent_id IS NULL
)
INSERT INTO public.categories (parent_id, name, slug, display_order, is_active)
SELECT p.id, sub.name, sub.slug, sub.ord, true
FROM parents p
JOIN (VALUES
  ('fiction', 'Literary Fiction', 'literary-fiction', 1),
  ('fiction', 'Mystery & Thriller', 'mystery-thriller', 2),
  ('fiction', 'Romance', 'romance', 3),
  ('fiction', 'Science Fiction & Fantasy', 'sci-fi-fantasy', 4),
  ('non-fiction', 'Biography & Memoir', 'biography-memoir', 1),
  ('non-fiction', 'History & Politics', 'history-politics', 2),
  ('non-fiction', 'Science & Nature', 'science-nature', 3),
  ('academic-learning', 'School Textbooks', 'school-textbooks', 1),
  ('academic-learning', 'Competitive Exams', 'competitive-exams', 2),
  ('academic-learning', 'Higher Education', 'higher-education', 3),
  ('self-help-personal-growth', 'Productivity & Habits', 'productivity-habits', 1),
  ('self-help-personal-growth', 'Psychology & Wellness', 'psychology-wellness', 2),
  ('children-young-readers', 'Picture Books', 'picture-books', 1),
  ('children-young-readers', 'Young Adult', 'young-adult', 2),
  ('literature-classics', 'Indian Literature', 'indian-literature', 1),
  ('literature-classics', 'World Classics', 'world-classics', 2),
  ('professional-technology', 'Programming & AI', 'programming-ai', 1),
  ('professional-technology', 'Business & Finance', 'business-finance', 2),
  ('religion-spirituality', 'Indian Philosophy', 'indian-philosophy', 1),
  ('religion-spirituality', 'Mindfulness & Meditation', 'mindfulness-meditation', 2),
  ('art-culture-lifestyle', 'Design & Architecture', 'design-architecture', 1),
  ('art-culture-lifestyle', 'Food & Travel', 'food-travel', 2)
) AS sub(parent_slug, name, slug, ord)
  ON p.slug = sub.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- SECTION 34: VERIFICATION QUERIES (RUN AFTER EXECUTION TO CONFIRM SETUP)
-- ============================================================================
-- 1. Verify all expected tables exist in public schema
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. Verify Row Level Security (RLS) is enabled on every public table
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 3. Verify foreign key relationships
SELECT tc.table_name, kcu.column_name, ccu.table_name AS references_table, ccu.column_name AS references_column
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- 4. Verify indexes
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 5. Verify RLS policies
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 6. Verify functions and triggers
SELECT routine_name FROM information_schema.routines WHERE routine_schema = 'public' ORDER BY routine_name;
SELECT trigger_name, event_object_table FROM information_schema.triggers WHERE trigger_schema = 'public' ORDER BY event_object_table, trigger_name;

-- 7. Verify seeded roles and categories
SELECT code, name, is_staff FROM public.roles ORDER BY code;
SELECT COUNT(*) AS total_categories, COUNT(*) FILTER (WHERE parent_id IS NULL) AS parent_categories FROM public.categories;

-- 8. Verify Storage buckets and storage policies
SELECT id, name, public, file_size_limit FROM storage.buckets ORDER BY id;
SELECT policyname, cmd FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' ORDER BY policyname;
