# TESTING.md — Testing Strategy, Status & Results

> **Last Updated:** 2026-12-07

---

## 1. Test Execution Log

| Date | Check / Command | Scope | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-03 | Live Supabase REST check (`/rest/v1/categories`) | Phase 1 `categories` read + `GRANT`s | **PASSED (200 OK)** | Verified Phase 1 schema & category seeds live. |
| 2026-12-07 | `npm test` (`node --test tests/*.test.js`) | GST inclusive/exclusive, intra/inter-state, mixed rates, coupon splits, shipping tax, odd-paisa rounding, exempt/nil/zero-rated, partial refund GST split (`tests/gstCalculator.test.js`) | **PASSED (8/8 passed, 0 failed)** | Automated paise engine verification. |
| 2026-12-07 | `npm run lint` (`eslint .`) | All `.js` and `.jsx` files across Admin, Customer, Staff & Tests | **PASSED (0 errors, 0 warnings)** | Run after final Step 9 edits. |
| 2026-12-07 | `npm run build` (`vite build`) | Full production Vite bundle | **PASSED (`6.37s`)** | `✓ 1730 modules transformed`; `dist/index.html` (`0.86 kB`), CSS (`28.23 kB`), JS (`1,027.99 kB`). |
| 2026-12-07 | Bundle secret check (`Select-String` on `dist/assets/*.js`) | Verify zero backend secret values in frontend bundle | **PASSED** | Only static UI warning labels naming env var docs appeared; zero secrets in bundle. |
| — | Live Razorpay Test-Mode E2E & Webhook Smoke Tests | UPI/Card/NetBanking success, fail, cancel, retry, duplicate webhook, refund, PDF invoice, `admin-staff-manage` | **PENDING OWNER EXECUTION** | Requires SQL execution (`phase2`/`phase3`/`phase4`), Edge Function deploy, and Supabase Secrets setup. |

---

## 2. Post-Deployment Verification Checklist (Owner)
1. Execute `phase2_customer_setup.sql`, `phase3_staff_setup.sql`, and `phase4_payments_gst_invoices.sql` in **Supabase Dashboard → SQL Editor**; confirm Section 9 verification shows `rls_enabled = true` on all 10 new tables and all 6 new functions present.
2. Deploy all 7 Edge Functions and set Supabase Edge Function Secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, optional `RESEND_API_KEY`).
3. Verify `admin-staff-manage` Edge Function succeeds without `Caller profile lookup failed: permission denied for table profiles`.
4. Configure `/admin/tax-settings`, `/admin/shipping-settings`, and `/admin/payment-settings` → click **Verify Backend Credentials**.
5. Place a Razorpay Test-Mode order (UPI/Card/NetBanking), close/fail/retry once, confirm `payments`, `orders`, `invoices`, `webhook_events`, PDF download, and partial/full refund in `/admin/payments`.
