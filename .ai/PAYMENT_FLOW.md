# PAYMENT_FLOW.md — End-to-End Order, Payment, Retry & Verification Lifecycle

> **Last Updated:** 2026-12-07

---

## 1. Happy Path (Online Razorpay Checkout)
1. Authenticated customer chooses delivery address, shipping method, optional coupon/B2B GSTIN, and payment method (`upi` / `card` / `netbanking`) on `/checkout`.
2. Frontend calls `openOrderRazorpayCheckout()` -> Edge Function `create-razorpay-order`:
   - Runs `reserve_order_for_online_checkout` (`orders.payment_status = 'created'`, `orders.order_status = 'pending'`, `orders.stock_state = 'reserved'`, `inventory.reserved_quantity += qty`; **cart is preserved until payment is verified**).
   - Creates Razorpay Order in INR paise and inserts `payment_attempts` row (`attempt_number`, `expires_at`, `status = 'created'`).
3. Razorpay Standard Checkout modal opens (UPI Intent prioritized on mobile web, Dynamic QR on desktop web, `timeout = 600s`).
4. On customer payment completion (`handler` callback):
   - UI shows `"Verifying payment securely..."`.
   - Frontend calls `verify-razorpay-payment`.
   - Backend verifies HMAC-SHA256 signature + fetches `GET /v1/payments/:id` from Razorpay API.
   - Calls `confirm_razorpay_payment_tx`: sets `orders.payment_status = 'paid'`, transitions `orders.order_status = 'confirmed'`, decrements `inventory.stock_quantity` & `reserved_quantity` (`stock_state = 'committed'`), inserts `payments`, clears `cart_items`, issues immutable `invoices` snapshot, logs notifications, and dispatches confirmation email if configured.
5. Razorpay also delivers `payment.captured` / `order.paid` to `razorpay-webhook`, which is deduplicated idempotently in `webhook_events`.

---

## 2. Failed, Cancelled & Expired Attempts + Safe Retry
- **Close / Cancel (`modal.ondismiss`):** Calls `verify-razorpay-payment` (`action: 'mark_cancelled'`) -> sets `payment_attempts.status = 'cancelled'`, calls `release_order_stock_reservation(..., 'cancelled')` so inventory hold is released immediately without deleting the BookWise order.
- **Payment Failed / Timeout (`payment.failed`):** Marks `payment_attempts.status = 'failed'` (or `'expired'`) with failure description, releases reserved inventory (`payment_status = 'failed' | 'expired'`).
- **Safe Retry (Checkout & `/account/orders/:orderId`):**
  - Sends `retry_order_id` + `force_new_attempt: true` to `create-razorpay-order`.
  - Backend checks Razorpay `/orders/:id/payments` on previous attempts first: if a delayed capture actually succeeded, reconciles and confirms the **existing** order (`already_paid: true`) without charging again.
  - Otherwise calls `prepare_order_for_payment_retry` (re-reserves stock atomically on the **same `order_id`**, marks stale open attempts `'expired'`, and creates a fresh Razorpay Order & new `payment_attempts` row with fresh QR / Intent session).
  - Cancelled, returned, refunded, and already-paid orders are blocked from retry.

---

## 3. Cash on Delivery (COD) Lifecycle
- Places order directly via `place_customer_order` (`payment_method = 'cod'`, `payment_status = 'pending'`, `cod_collection_status = 'pending'`, `stock_state = 'committed'`).
- Authorized Staff (`/staff/orders/:orderId`) or Admin (`/admin/orders/:id`) records actual collection via `record_cod_collection`, which marks `payment_status = 'paid'`, inserts a COD row in `payments`, and issues the invoice per `gst_settings.cod_invoice_trigger`.
