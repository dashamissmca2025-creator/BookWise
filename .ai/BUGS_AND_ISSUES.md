# BUGS_AND_ISSUES.md — Known Conflicts, Gaps, Errors & Resolutions

> **Last Updated:** 2026-12-07

---

## 1. Resolved Conflicts & Issues
- **ISS-001 (Store Model):** Direct online store (no third-party marketplace).
- **ISS-002 (Frontend Stack):** React + Vite + JavaScript + Tailwind CSS.
- **BUG-003 (`Caller profile lookup failed: permission denied for table profiles` in `admin-staff-manage`):** Diagnosed as missing PostgreSQL `GRANT` privileges for `service_role` on `public.profiles` (`phase3_staff_setup.sql` pending execution + lack of `ALTER DEFAULT PRIVILEGES IN SCHEMA public ... TO service_role`). Resolved in `phase4_payments_gst_invoices.sql` Section 1 (`GRANT` + `ALTER DEFAULT PRIVILEGES`) without loosening customer `profiles` RLS, and enhanced error diagnostic hint in `supabase/functions/admin-staff-manage/index.ts`.
- **SEC-001 (Phase 1 `orders_admin_write` & Unconstrained Status Transitions):** Hardened in `phase3_staff_setup.sql`.
- **SEC-002 (Issued Invoice Immutability):** Enforced in `phase4_payments_gst_invoices.sql` via `protect_issued_invoice` / `protect_issued_invoice_items` triggers and `credit_notes` workflow.
- **GAP-005 (Automated Unit Tests Missing):** Added Node native test runner (`npm test` -> `node --test tests/*.test.js`) with 8 passing GST/discount/shipping/refund/rounding tests.

## 2. Active Gaps / Pending Operational Actions
- **GAP-001:** Missing "Page & Pine Bookshop" reference screenshot in `ref/` (using `ref/DESIGN.md` tokens).
- **GAP-003:** Legal Business Profile, GSTIN, approved HSN codes/tax rates, shipping charges, Razorpay credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), and optional `RESEND_API_KEY` await owner input/configuration in Supabase Secrets & Admin Settings.
- **GAP-004:** Suppliers & procurement workflow remain deferred.
- **GAP-007:** Canonical production URL confirmation (`VITE_APP_URL` in `.env` currently uses `https://bookwise-g2qzgdhis-dashami.vercel.app/`).
- **GAP-008:** Live Supabase SQL execution (`phase2`, `phase3`, `phase4`), Edge Function deployment, and Razorpay Test-Mode E2E smoke tests pending owner action.

## 3. Build / Runtime Issues
- **BUG-001 (`vite build` OS Policy block):** Resolved/Verified (`vite build` succeeds: `✓ 1730 modules transformed`, `6.37s`).
- **BUG-002 (`42501` missing schema grants in Phase 1):** Fixed in `database_setup.sql` Section 29.
