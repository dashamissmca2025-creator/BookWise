# DEVELOPMENT_LOG.md — Chronological Development History

---

## 2026-12-07 — Phase 4 (Step 9): Razorpay Payments, GST, Invoices, Shipping & Production Config
- **Summary:**
  - Conducted mandatory full-repo audit (RLS, `.env`, `vercel.json`, `AuthContext.jsx`, Edge Functions) and identified root cause of `Caller profile lookup failed: permission denied for table profiles` (`service_role` SQL `GRANT`s / `ALTER DEFAULT PRIVILEGES` pending execution alongside `phase3_staff_setup.sql`, plus `42501` diagnostic hint added to `admin-staff-manage`).
  - After owner approval, created `c:\Project\phase4_payments_gst_invoices.sql` adding `payment_settings`, `payment_attempts`, `payments`, `payment_refunds`, `webhook_events`, `reconciliation_logs`, `credit_notes`, `credit_note_items`, `shipping_pincode_rules`, `email_logs`, decimal-safe paise `_compute_checkout_summary`, and transactional invoice/payment/COD/credit-note RPCs.
  - Built 6 Supabase Edge Functions + `_shared/common.ts` for Razorpay order creation, HMAC+API verification, raw-body idempotent webhooks, Admin refunds, reconciliation, and server-side A4 PDF invoice generation (`pdf-lib`).
  - Integrated Razorpay Checkout into `CheckoutPage.jsx` & `CustomerOrdersPages.jsx`, built `/admin/payments` (`PaymentsPage.jsx`) and `/admin/payment-settings` (`PaymentSettingsPage.jsx`), enhanced `TaxSettingsPage.jsx`, `ShippingSettingsPage.jsx`, `OrderDetailPage.jsx`, `StaffOrdersPages.jsx`, and `BookFormPage.jsx`.
  - Centralized `VITE_APP_URL` in `src/config/appConfig.js`, added `src/lib/gstCalculator.js` + `tests/gstCalculator.test.js` (`8/8` passing), verified `npm run lint` (0 errors) and `npm run build` (`1730` modules, `6.37s`).

## 2026-12-04 — Phase 3: Staff Panel & Management System Implementation
- Built `/staff/*` operational portal, `phase3_staff_setup.sql`, and `admin-staff-manage` Edge Function.

## 2026-12-04 — Development Seed Package (`supabase/seed-data/`)
- Added 20 dummy books + 41 generated assets + `seed.sql` + `upload-assets.js`.

## 2026-12-04 — Phase 2: Customer Website & `phase2_customer_setup.sql` Implementation
- Built Customer Storefront under `/` and `phase2_customer_setup.sql`.

## 2026-12-03 — Step 5 & Supabase Connection
- Built Admin Panel + consolidated `database_setup.sql` (35 tables, RLS, Storage, RBAC).
