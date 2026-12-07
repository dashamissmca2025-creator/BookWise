# ARCHITECTURE.md — System Architecture & Technical Decisions

> **Last Updated:** 2026-12-07 (Phase 4 Payments, GST, Invoices & Production Config Integrated)

---

## 1. Confirmed Technology Stack
- **Frontend:** React 19 + Vite (JavaScript ESM) + `react-router-dom` + Tailwind CSS + `lucide-react` + Razorpay Standard Checkout (`checkout.js` loaded dynamically)
- **Backend & Database:** Supabase (PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security, `SECURITY DEFINER` RPCs, Deno Edge Functions in `supabase/functions/`)
- **Hosting:** Vercel (`vercel.json` -> `vite` + `dist` + SPA fallback)
- **Execution Model:** Additive SQL migrations executed manually by owner (`database_setup.sql` + `phase2_customer_setup.sql` + `phase3_staff_setup.sql` + `phase4_payments_gst_invoices.sql`)

---

## 2. Route Boundaries (Storefront vs. Staff Portal vs. Admin Panel)
- **Customer Storefront (`StorefrontLayout` at `/`):** Public discovery, cart, wishlist, offers, info pages, customer auth, and `CustomerProtectedRoute` (`/checkout`, `/account/*`, invoice PDF downloads, payment retry).
- **Staff Operational Portal (`StaffLayout` at `/staff/*`):** Isolated operational portal (`StaffProtectedRoute`) with COD payment collection (`orders.update_status`) on `/staff/orders/:orderId`.
- **Admin Panel (`AdminLayout` at `/admin/*`):** Strictly gated by `isAdmin` + permissions; includes `/admin/payments` (`payments.view`, `payments.refund`, `payments.reconcile`) and `/admin/payment-settings` (`settings.manage`).

---

## 3. Payment, GST & Security Architecture
1. **Zero Client-Side Secrets:** Browser bundles receive only `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, canonical `VITE_APP_URL`, and optional public `VITE_RAZORPAY_KEY_ID`. All privileged keys (`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`) stay strictly inside Supabase Edge Function Secrets.
2. **Authoritative Backend Pricing & GST:** `_compute_checkout_summary` (mirrored in `src/lib/gstCalculator.js`) computes paise-accurate discounts, CGST+SGST (intra-state) vs IGST (inter-state) for inclusive/exclusive pricing, variant/book HSN & tax treatments (`taxable`, `exempt`, `nil_rated`, `zero_rated`, `non_gst`), pincode rules, and shipping GST.
3. **Trusted Payment State Separation:** `orders.payment_status` & `payments.status` are separated from `orders.order_status`. Online orders reserve `inventory.reserved_quantity` in `create-razorpay-order` without emptying `cart_items`, and only transition to `paid`/`confirmed`, deduct `stock_quantity`, clear cart, and issue an immutable invoice after server-side HMAC-SHA256 verification + Razorpay API check or verified webhook (`confirm_razorpay_payment_tx`).
4. **Immutable Invoices & Credit Notes:** Issued rows in `invoices` and `invoice_items` are protected by DB triggers (`protect_issued_invoice`). Refunds processed via `refund-razorpay-payment` or `razorpay-webhook` generate proportional `credit_notes` without altering historical invoices.
5. **Centralized URL Resolution (`src/config/appConfig.js`):** Normalizes `VITE_APP_URL` for Supabase Auth email redirects (`AuthContext.jsx`) while preserving local development on `localhost`, and derives the canonical Edge Function webhook URL (`getRazorpayWebhookUrl()`).
