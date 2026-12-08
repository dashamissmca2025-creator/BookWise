# DEPLOYMENT.md — GitHub, Vercel, Supabase & Razorpay Deployment Guide

> **Last Updated:** 2026-12-07
> **Supabase Project Ref:** `bbiniaeadnwmocmwmirz`
> **Supabase Project URL:** `https://bbiniaeadnwmocmwmirz.supabase.co`
> **Configured `VITE_APP_URL` (in local `.env`):** `https://bookwise-g2qzgdhis-dashami.vercel.app/` *(confirm canonical domain before live payments)*

---

## 1. Environment Variables

### Frontend (Vercel Dashboard & Local `.env` — Public Only)
- `VITE_SUPABASE_URL` — `https://bbiniaeadnwmocmwmirz.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase public publishable key (`VITE_SUPABASE_ANON_KEY` fallback supported)
- `VITE_APP_URL` — Canonical public website origin without trailing slash (used by `src/config/appConfig.js` for production Auth redirects)
- `VITE_RAZORPAY_KEY_ID` — *(Optional public `rzp_test_...` / `rzp_live_...`; Checkout also fetches public Key ID safely from `create-razorpay-order`)*

*(NEVER set `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or `RESEND_API_KEY` in `VITE_*` or Vercel frontend env vars.)*

### Backend (Supabase Edge Function Secrets)
Set via Supabase Dashboard (**Edge Functions → Manage Secrets**) or CLI (`supabase secrets set`):
- `RAZORPAY_KEY_ID` — Razorpay Key ID (`rzp_test_...` first; live only after explicit approval)
- `RAZORPAY_KEY_SECRET` — Razorpay Key Secret (used for order creation, API fetch, signature HMAC, refunds)
- `RAZORPAY_WEBHOOK_SECRET` — Razorpay Webhook Secret (used by `razorpay-webhook`)
- `RESEND_API_KEY` — *(Optional transactional email provider key)*
- `EMAIL_FROM_ADDRESS` — *(Optional verified sender address fallback)*
*(Note: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically by the Supabase Edge runtime.)*

---

## 2. Manual Supabase Setup Steps (Owner)

### 2.1 Run SQL Migrations in Order (SQL Editor → New Query)
1. `c:\Project\database_setup.sql` (Phase 1 — already executed)
2. `c:\Project\phase2_customer_setup.sql` (Phase 2 — execute if pending)
3. `c:\Project\phase3_staff_setup.sql` (Phase 3 — execute if pending)
4. `c:\Project\phase4_payments_gst_invoices.sql` (Phase 4 — Razorpay, GST, Invoices, PIN rules & `service_role` SQL grants fix)

### 2.2 Deploy Edge Functions
`supabase/config.toml` sets `verify_jwt = false` so the Supabase gateway permits custom/public verification cleanly (every user endpoint verifies `adminClient.auth.getUser(jwt)` inside the function, and `razorpay-webhook` verifies `X-Razorpay-Signature`):
```bash
npx supabase functions deploy admin-staff-manage --project-ref bbiniaeadnwmocmwmirz
npx supabase functions deploy create-razorpay-order --project-ref bbiniaeadnwmocmwmirz
npx supabase functions deploy verify-razorpay-payment --project-ref bbiniaeadnwmocmwmirz
npx supabase functions deploy razorpay-webhook --project-ref bbiniaeadnwmocmwmirz
npx supabase functions deploy refund-razorpay-payment --project-ref bbiniaeadnwmocmwmirz
npx supabase functions deploy reconcile-razorpay-payment --project-ref bbiniaeadnwmocmwmirz
npx supabase functions deploy generate-invoice-pdf --project-ref bbiniaeadnwmocmwmirz
```

### 2.3 Supabase Auth URL Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://bookwise-g2qzgdhis-dashami.vercel.app` *(or your active canonical `VITE_APP_URL`)*
- **Redirect URLs** (must allow both production `VITE_APP_URL` and local dev):
  - `https://bookwise-g2qzgdhis-dashami.vercel.app/**` *(or explicit routes below)*
  - `https://bookwise-g2qzgdhis-dashami.vercel.app/login`
  - `https://bookwise-g2qzgdhis-dashami.vercel.app/reset-password`
  - `https://bookwise-g2qzgdhis-dashami.vercel.app/admin/reset-password`
  - `https://bookwise-g2qzgdhis-dashami.vercel.app/staff/login`
  - `https://bookwise-g2qzgdhis-dashami.vercel.app/staff/reset-password`
  - `http://localhost:5173/reset-password`
  - `http://localhost:5173/admin/reset-password`
  - `http://localhost:5173/staff/reset-password`

---

## 3. Razorpay Webhook Setup
In **Razorpay Dashboard → Developers → Webhooks**:
- **Webhook URL:** `https://bbiniaeadnwmocmwmirz.supabase.co/functions/v1/razorpay-webhook`
- **Secret:** Same value stored in Supabase Edge Function Secret `RAZORPAY_WEBHOOK_SECRET`
- **Active Events:** `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`

---

## 4. Vercel Deployment Configuration & Rollback
- **Repository:** `dashamissmca2025-creator/BookWise` (`main` branch)
- **Framework Preset:** `Vite` | **Build Command:** `npm run build` | **Output Directory:** `dist` | **Install Command:** `npm install` | **Root Directory:** `.` / blank
- **SPA Fallback (`vercel.json`):** Rewrites `/(.*) -> /index.html` cleanly without breaking `/assets/*` or Supabase Auth redirects.
- **Rollback Plan:**
  - Frontend rollback: Promote the previous healthy deployment in **Vercel Dashboard → Deployments**.
  - Payment kill-switch: Toggle **Enable Razorpay Online Checkout** off in `/admin/payment-settings` (falls back immediately to approved COD rules without redeploying).
