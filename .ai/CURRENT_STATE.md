# CURRENT_STATE.md — Exact Development Status & Next Action

> **Last Updated:** 2026-12-08 (Password Reset `PASSWORD_RECOVERY` isolation, COD retry guard, and Razorpay Standard Checkout alignment completed locally)

---

## 1. Current Phase
**Phase 4 (Step 9) — Razorpay Payment Gateway, GST, Invoices, Shipping & Production Configuration** (Code, Edge Functions, Additive SQL Migration, Unit Tests, Lint & Build Complete; Live Supabase SQL/Secrets & Owner Business Details Pending Execution)

---

## 2. Completed and Verified Work
- [x] **Mandatory Step 9 Audit & Owner Approval:** Inspected full codebase, SQL migrations, RLS, Edge Functions, `.env`, `vercel.json`, and `AuthContext` redirects; diagnosed `Caller profile lookup failed: permission denied for table profiles` in `admin-staff-manage`; received owner approval.
- [x] **Additive Phase 4 SQL Migration (`c:\Project\phase4_payments_gst_invoices.sql`):**
  - Grants schema/table/sequence/function privileges + `ALTER DEFAULT PRIVILEGES` to `service_role` (resolving `42501` in Edge Functions).
  - Extends `payment_status` enum (`created`, `authorized`, `cancelled`), `tax_categories` (`tax_treatment`, `gst_rate`, `pricing_tax_mode_override`, effective dates), `book_variants` (`tax_category_id`, `hsn_code`), `gst_settings` (shipping tax, COD invoice trigger, email settings, FY/pattern), `shipping_settings`, `orders`, `order_items`, and `invoices`/`invoice_items`.
  - Adds `shipping_pincode_rules`, `payment_settings`, `payment_attempts`, `payments`, `payment_refunds`, `webhook_events`, `reconciliation_logs`, `credit_notes`, `credit_note_items`, `email_logs`, and immutability triggers on issued invoices.
  - Updates `_compute_checkout_summary` (integer-paise decimal-safe arithmetic, shipping GST, pincode serviceability) and adds atomic RPCs (`issue_invoice_for_order`, `reserve_order_for_online_checkout`, `confirm_razorpay_payment_tx`, `release_order_stock_reservation`, `record_cod_collection`, `issue_credit_note_for_refund`, `auto_issue_cod_invoice_on_status`).
- [x] **Trusted Supabase Edge Functions (`supabase/functions/`):**
  - `_shared/common.ts`, `create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `refund-razorpay-payment`, `reconcile-razorpay-payment`, `generate-invoice-pdf` (A4 printable PDF using `pdf-lib`), plus improved `42501` hint in `admin-staff-manage`.
- [x] **Frontend Payment, GST, Invoice & Production Config (`src/`):**
  - `src/config/appConfig.js` + updated `AuthContext.jsx` canonical URL handling via `VITE_APP_URL` (`getCanonicalAppOrigin`, `buildAppUrl`, `getRazorpayWebhookUrl`).
  - `src/lib/gstCalculator.js` (decimal-safe paise GST & proportional coupon/refund engine).
  - `src/services/paymentService.js`, `CheckoutPage.jsx` (Razorpay Checkout modal + retry/failure/cancel handling + COD), `CustomerOrdersPages.jsx` (retry payment + PDF invoice download + refund status), `OrderDetailPage.jsx`, `StaffOrdersPages.jsx` (COD collection), `TaxSettingsPage.jsx`, `ShippingSettingsPage.jsx` (PIN rules), `PaymentsPage.jsx` (`/admin/payments`), `PaymentSettingsPage.jsx` (`/admin/payment-settings`), and `BookFormPage.jsx` (variant tax/HSN overrides).
- [x] **Automated Tests, Lint & Production Build:** `npm test` (8/8 GST & refund unit tests passed), `npm run lint` (0 errors), `npm run build` (`✓ 1730 modules transformed`, `6.37s`, zero secret keys in `dist`).

---

## 3. Pending Work / Next Actions (Owner)
- **Owner Manual Action 1:** Execute `c:\Project\phase2_customer_setup.sql` (if pending), `c:\Project\phase3_staff_setup.sql` (if pending), and `c:\Project\phase4_payments_gst_invoices.sql` in **Supabase Dashboard → SQL Editor**.
- **Owner Manual Action 2:** Configure Supabase Edge Function Secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and optional `RESEND_API_KEY`) and deploy Edge Functions (`admin-staff-manage`, `create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `refund-razorpay-payment`, `reconcile-razorpay-payment`, `generate-invoice-pdf`).
- **Owner Manual Action 3:** Configure official Legal Business Profile, GSTIN, approved HSNs/tax slabs, shipping charges, and Razorpay Test Mode settings in `/admin/tax-settings`, `/admin/shipping-settings`, and `/admin/payment-settings`, plus verify Supabase Auth Redirect URLs and Razorpay Webhook URL (`https://bbiniaeadnwmocmwmirz.supabase.co/functions/v1/razorpay-webhook`).
- **Live Verification:** Execute Razorpay test-mode E2E & webhook smoke tests against the deployed domain.

---

## 4. Database Execution Status
- **`database_setup.sql` (Phase 1):** Executed (`categories`, `books` verified earlier).
- **`phase2_customer_setup.sql` (Phase 2):** **PENDING OWNER VERIFICATION**.
- **`phase3_staff_setup.sql` (Phase 3):** **PENDING OWNER EXECUTION**.
- **`phase4_payments_gst_invoices.sql` (Phase 4):** **PENDING OWNER EXECUTION** (Generated and verified locally).
