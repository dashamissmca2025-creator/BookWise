# RAZORPAY_INTEGRATION.md — BookWise Razorpay Standard Checkout Architecture

> **Last Updated:** 2026-12-07
> **Gateway:** Razorpay Standard Web Checkout (`https://checkout.razorpay.com/v1/checkout.js`)
> **Supported Methods:** UPI (Intent on Mobile Web, Dynamic QR on Desktop Web), Credit/Debit Cards, Net Banking, plus Cash on Delivery (COD)

---

## 1. Security Boundaries
- **Frontend (`CheckoutPage.jsx`, `CustomerOrdersPages.jsx`, `paymentService.js`):** Never calculates authoritative payable totals, never sees `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET`, and never marks an order `paid` from client callbacks alone.
- **Trusted Backend (Supabase Edge Functions with `SUPABASE_SERVICE_ROLE_KEY`):**
  - `create-razorpay-order`: Computes totals via PostgreSQL `_compute_checkout_summary`, reserves inventory (`reserve_order_for_online_checkout` / `prepare_order_for_payment_retry`), reconciles any previously captured Razorpay order before creating a new attempt, and calls Razorpay `POST /v1/orders` in INR **paise**.
  - `verify-razorpay-payment`: Validates HMAC-SHA256(`${razorpay_order_id}|${razorpay_payment_id}`, `RAZORPAY_KEY_SECRET`), fetches authoritative payment state via `GET /v1/payments/:id`, captures authorized payments when needed, and executes `confirm_razorpay_payment_tx`.
  - `razorpay-webhook`: Validates raw request body HMAC-SHA256 (`X-Razorpay-Signature`) using `RAZORPAY_WEBHOOK_SECRET`, records/deduplicates `webhook_events.event_id`, and reconciles `payment.authorized`, `payment.captured`, `order.paid`, `payment.failed`, and `refund.*`.
  - `refund-razorpay-payment`: Admin-only full/partial refund API handler + credit note issuance.
  - `reconcile-razorpay-payment`: Admin-only gateway connection verifier and missed-callback recovery tool.

---

## 2. Mobile UPI Intent vs Desktop Dynamic QR
Configured centrally in `buildRazorpayCheckoutOptions()` inside [src/services/paymentService.js](file:///c:/Project/src/services/paymentService.js):
- **Mobile Web (`isMobileBrowser() === true`):** Uses `config.display.payment_methods.upi.flows: ['intent', 'qr']` with `apps: ['google_pay', 'phonepe', 'paytm']` so mobile shoppers select installed UPI apps natively without scanning a QR on the same screen.
- **Desktop Web (`isMobileBrowser() === false`):** Uses `flows: ['qr']` to display Razorpay's official Dynamic QR Code.
- **Deprecated Flows:** Manual UPI Collect-only checkouts and custom VPA/manual QR URLs are intentionally excluded.

---

## 3. Razorpay Webhook Setup
- **Webhook URL:** `https://bbiniaeadnwmocmwmirz.supabase.co/functions/v1/razorpay-webhook`
- **JWT Setting:** `verify_jwt = false` in `supabase/config.toml` (authenticity is enforced cryptographically via `X-Razorpay-Signature`).
- **Required Webhook Events:** `payment.authorized`, `payment.captured`, `order.paid`, `payment.failed`, `refund.created`, `refund.processed`, `refund.failed`.

---

## 4. Test Mode vs Live Mode Rules
- Do **NOT** switch `payment_settings.razorpay_mode` to `'live'` or deploy live keys (`rzp_live_...`) without explicit owner approval.
- **Important Test Mode Limitation:** Real phone UPI apps (Google Pay, PhonePe, Paytm) **cannot** scan Razorpay Test Mode QR codes (live NPCI banking servers reject sandbox VPAs with **"Invalid UPI ID"**). In Test Mode, test UPI via Razorpay Checkout's `success@razorpay` / `failure@razorpay` test handles or test Cards/NetBanking.
