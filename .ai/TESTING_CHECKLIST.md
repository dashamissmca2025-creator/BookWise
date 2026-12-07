# TESTING_CHECKLIST.md — Razorpay UPI, Orders, Auth & Responsive Verification

> **Last Updated:** 2026-12-07

---

## 1. Automated Local Checks (Executed)
- [x] `npm test` (`node --test tests/*.test.js`) — GST inclusive/exclusive, CGST/SGST vs IGST, mixed rates, coupon discounts, shipping GST, odd-paisa rounding, partial refunds, Desktop QR vs Mobile UPI Intent config (`10/10` tests passing).
- [x] `npm run lint` — ESLint (`0` errors, `0` warnings).
- [x] `npm run build` — Vite production build (`dist/` generated cleanly, zero backend secrets in JS bundles).

---

## 2. Manual Test-Mode Smoke Tests (Owner Execution Before Going Live)

### A. Database & Edge Function Prerequisites
- [ ] Run [phase5_payment_retry_fixes.sql](file:///c:/Project/phase5_payment_retry_fixes.sql) in Supabase SQL Editor.
- [ ] Deploy updated `create-razorpay-order` & `verify-razorpay-payment` Edge Functions (`npx supabase functions deploy create-razorpay-order verify-razorpay-payment --remote=bbiniaeadnwmocmwmirz --use-api --yes`).
- [ ] Confirm `RAZORPAY_KEY_ID` (`rzp_test_...`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` are saved in Supabase Edge Functions → Secrets.
- [ ] In `/admin/payment-settings`: click **Verify Backend Credentials** (`API: connected`) and confirm **Enable Razorpay Online Checkout** + **Test Mode** are saved.

### B. UPI & Gateway Scenarios (Test Mode Only — Zero Real Money)
- [ ] **UPI Success (Test Mode):** Select UPI -> Checkout -> enter `success@razorpay` -> confirm `payment_status = paid`, `order_status = confirmed`, inventory deducted, cart cleared, PDF invoice generated.
- [ ] **UPI Failure (Test Mode):** Enter `failure@razorpay` -> confirm `payment_attempts.status = failed`, inventory reservation released, clear retry button shown without creating a duplicate BookWise order.
- [ ] **Checkout Closed / Cancelled:** Click Pay with Razorpay -> close modal (`X`) -> confirm `payment_status = cancelled`, stock hold released, retry works cleanly.
- [ ] **Payment Retry Flow:** Click **Retry Payment** on `/checkout` AND from `/account/orders/:orderId` -> verify fresh Razorpay attempt (`attempt_number = 2`) succeeds and marks the **original** order paid.
- [ ] **Already-Paid Guard:** Verify `/account/orders/:orderId` hides Retry once paid and `create-razorpay-order` returns `already_paid: true` if called again.
- [ ] **Webhook Verification & Idempotency:** Check `/admin/payments` → **Webhook Logs** shows `Signature: Valid` and duplicate webhook deliveries marked `ignored_duplicate`.
- [ ] **Mobile vs Desktop:** Confirm on Mobile Chrome/Safari UPI Intent configuration activates cleanly (in Live Mode, installed GPay/PhonePe/Paytm apps open cleanly); on Desktop, Dynamic QR displays cleanly.

### C. Authentication & Admin Visibility
- [ ] **Invalid Login:** Wrong password on `/login`, `/admin/login`, `/staff/login` displays clear friendly message without crashing or duplicate requests.
- [ ] **Role Separation:** Customer login works on `/login`, Admin on `/admin/login`, Staff on `/staff/login`.
- [ ] **Admin Order & Payment Inspection:** Open `/admin/orders/:id` and `/admin/payments` -> verify order number, Razorpay Order/Payment IDs, attempts, failure reason, and refund actions appear accurately.
