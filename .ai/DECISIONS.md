# DECISIONS.md — Project Decisions & Architecture Decision Records (ADRs)

> **Last Updated:** 2026-12-07 (Phase 4 / Step 9 Approved & Implemented)

---

## 1. Confirmed Decisions

| ID | Decision | Source |
| :--- | :--- | :--- |
| **D-01** | Brand name is **BookWise** (`Direct online bookstore`, India / Pan-India delivery). | `PROJECT_OVERVIEW.md` & Step 9 §1 |
| **D-02** | **Tech Stack:** React + Vite + JavaScript + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage, RLS, Deno Edge Functions) hosted on Vercel. | Step 5, Phase 3 & Step 9 |
| **D-03** | **SQL Execution Model:** Additive SQL migrations executed manually by owner (`database_setup.sql`, `phase2_customer_setup.sql`, `phase3_staff_setup.sql`, `phase4_payments_gst_invoices.sql`). | Owner workflow |
| **D-04** | **Admin/Staff Isolation:** `/admin/*` strictly requires `isAdmin`; operational roles operate under `/staff/*`; financial refunds & payment settings restricted to Admin. | Phase 3 & Step 9 |
| **D-05** | **Payment Gateway Architecture:** Razorpay Standard Checkout + Supabase Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `refund-razorpay-payment`, `reconcile-razorpay-payment`), preserving COD. | Step 9 §6–16 |
| **D-06** | **GST & Invoice Immutability:** Configurable GST treatments (`taxable`, `exempt`, `nil_rated`, `zero_rated`, `non_gst`) & slabs (`0/5/12/18/28%`) with zero fabricated rates/GSTIN; issued invoices immutable via DB triggers, adjustments via `credit_notes`. | Step 9 §17–25 |

---

## 2. Pending Owner Business Inputs
- **OD-01:** Suppliers & procurement remain deferred.
- **OD-02:** Legal business name, address, GSTIN, state/code, approved HSN & tax slabs, shipping/COD rules, courier choice, email provider, and Razorpay Test/Live credentials.

---

## 3. Architecture Decision Records (ADRs)

### ADR-005: Phase 4 Razorpay Edge Functions, Paise Arithmetic, Invoice PDF & Credit Notes
- **Date:** 2026-12-07
- **Status:** Accepted (Owner Approved)
- **Decision:**
  1. Keep Razorpay secrets strictly in Supabase Edge Function Secrets; store only non-secret gateway mode/status metadata in `payment_settings`.
  2. Reserve `inventory.reserved_quantity` at online checkout creation (`create-razorpay-order`) and deduct `stock_quantity`, clear `cart_items`, transition `order_status` to `confirmed`, and issue `invoices` atomically inside `confirm_razorpay_payment_tx` after HMAC-SHA256 verification.
  3. Generate printable A4 GST invoices server-side (`generate-invoice-pdf` using `pdf-lib`) and enforce invoice immutability with dedicated `credit_notes` for refunds.
  4. Resolve `service_role` `42501` permissions via explicit `GRANT`s + `ALTER DEFAULT PRIVILEGES` without weakening `profiles` RLS.
