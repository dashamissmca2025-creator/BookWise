# TASKS.md — Phase & Step-Wise Task Tracker

> **Last Updated:** 2026-12-07
> **Legend:** `[ ]` Pending | `[/]` In Progress | `[x]` Completed | `[!]` Blocked / Needs Owner Action

---

## Phase 1 — Admin Panel & Core Database
- [x] `database_setup.sql` executed in Supabase SQL Editor (`categories`, `books` verified live)
- [x] Complete Admin Panel built and routed cleanly under `/admin/*`

## Phase 2 — Customer Website Development
- [x] Built complete storefront, customer account, wishlist, cart, reviews, offers, and `phase2_customer_setup.sql`
- [!] Owner verifies/executes `phase2_customer_setup.sql` in Supabase SQL Editor

## Phase 3 — Staff Panel & Management System
- [x] Step Zero inspection report and least-privilege permission matrix confirmed by owner
- [x] Created `c:\Project\phase3_staff_setup.sql` & `supabase/functions/admin-staff-manage/index.ts`
- [x] Built `/staff/*` portal and `/admin/staff-access` management UI
- [!] Owner executes `phase3_staff_setup.sql` in Supabase SQL Editor and deploys `admin-staff-manage`

## Phase 4 (Step 9) — Razorpay Payments, GST, Invoices, Shipping & Production Config
- [x] Audited entire project, RLS policies, `.env`, `vercel.json`, and `Caller profile lookup failed: permission denied for table profiles`
- [x] Created `c:\Project\phase4_payments_gst_invoices.sql` (fixes `service_role` schema/table grants, adds payment/refund/webhook/credit-note/pincode/email tables, decimal-safe `_compute_checkout_summary`, and invoice/COD/payment RPCs)
- [x] Created Razorpay, Invoice PDF, and shared Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `refund-razorpay-payment`, `reconcile-razorpay-payment`, `generate-invoice-pdf`)
- [x] Integrated Razorpay Standard Checkout, retry/cancel/failure handling, and PDF invoice downloads into `CheckoutPage.jsx` and `CustomerOrdersPages.jsx`
- [x] Built `/admin/payments` (`PaymentsPage.jsx`), `/admin/payment-settings` (`PaymentSettingsPage.jsx`), COD collection flows (`OrderDetailPage.jsx`, `StaffOrdersPages.jsx`), extended GST/Invoice & PIN Shipping settings, and variant tax overrides
- [x] Added centralized `src/config/appConfig.js` and updated `AuthContext.jsx` redirects + `.env.example`
- [x] Verified `npm test` (8/8 passed), `npm run lint` (0 errors), `npm run build` (`dist/` built cleanly, 0 secrets bundled)
- [!] Owner executes `phase4_payments_gst_invoices.sql`, sets Supabase Edge Function secrets, deploys Edge Functions, enters legal GST/shipping business data, and runs live Razorpay test-mode smoke tests
