# ENVIRONMENT_VARIABLES.md — Vercel & Supabase Environment Matrix

> **Last Updated:** 2026-12-07
> **Rule:** Never place secrets in `VITE_*` variables, `.env` committed to Git, `.ai/` docs, or browser responses.

---

## 1. Frontend Public Variables (Vercel Dashboard & Local `.env`)

| Variable | Visibility | Used By | Example / Notes |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Public | `src/lib/supabaseClient.js`, `src/config/appConfig.js` | `https://bbiniaeadnwmocmwmirz.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public | `src/lib/supabaseClient.js`, `src/services/paymentService.js` | Supabase Publishable / Anon key only (`VITE_SUPABASE_ANON_KEY` fallback) |
| `VITE_APP_URL` | Public | `src/config/appConfig.js`, `AuthContext.jsx` | Canonical production URL without trailing `/` (e.g. `https://your-bookwise.vercel.app`) |
| `VITE_RAZORPAY_KEY_ID` | Public (Optional) | `src/config/appConfig.js` | Public `rzp_test_...` or `rzp_live_...` (`create-razorpay-order` also supplies public key from backend) |

---

## 2. Backend Secrets (Supabase Dashboard → Edge Functions → Secrets Only)

| Secret Name | Used By | Notes |
| :--- | :--- | :--- |
| `RAZORPAY_KEY_ID` | `create-razorpay-order`, `verify-razorpay-payment`, `refund-razorpay-payment`, `reconcile-razorpay-payment` | `rzp_test_...` during testing; `rzp_live_...` only after owner live approval |
| `RAZORPAY_KEY_SECRET` | Signature verification, Razorpay Orders/Payments/Refunds APIs | Never exposed to browser or stored in DB tables |
| `RAZORPAY_WEBHOOK_SECRET` | `razorpay-webhook` | Must exactly match the secret configured in Razorpay Dashboard → Webhooks |
| `RESEND_API_KEY` *(optional)* | `_shared/common.ts` (`dispatchTransactionalEmail`) | Needed only when enabling transactional emails via Resend |
| `EMAIL_FROM_ADDRESS` *(optional)* | `_shared/common.ts` | Verified sender email fallback |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | All Edge Functions | Automatically injected by Supabase Edge runtime |

---

## 3. Test Mode vs Live Mode Separation
- Keep **Vercel Preview / Local Dev** using Test Mode secrets (`rzp_test_...`) on your test/dev Supabase Edge Functions.
- Switch to `rzp_live_...` + `RAZORPAY_MODE = live` only after completing all items in `.ai/TESTING_CHECKLIST.md` and confirming explicit owner approval.
