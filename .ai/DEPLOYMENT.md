# DEPLOYMENT.md — GitHub, Vercel & Supabase Deployment Guide

> **Last Updated:** 2026-12-04
> **Supabase Project URL:** `https://bbiniaeadnwmocmwmirz.supabase.co`
> **Local `.env` Status:** Configured (`.env` created and gitignored)

---

## 1. Environment Variables (Frontend — Vite)
- `VITE_SUPABASE_URL` — Supabase Project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase public publishable key (`VITE_SUPABASE_ANON_KEY` fallback supported)

*(Never expose `SUPABASE_SERVICE_ROLE_KEY` in Vite or `VITE_*` env vars.)*

---

## 2. Manual Supabase Setup Steps (Owner)
1. **Run SQL Migrations in Order (SQL Editor → New Query):**
   - `c:\Project\database_setup.sql` (Phase 1 — already executed)
   - `c:\Project\phase2_customer_setup.sql` (Phase 2 — execute if pending)
   - `c:\Project\phase3_staff_setup.sql` (Phase 3 — Staff Panel tables, RBAC overrides, state-machine RPCs & role permission seeds)
2. **Authentication → URL Configuration → Redirect URLs:**
   Add:
   - `<ORIGIN>/login`
   - `<ORIGIN>/reset-password`
   - `<ORIGIN>/admin/reset-password`
   - `<ORIGIN>/staff/login`
   - `<ORIGIN>/staff/reset-password`
3. **Deploy Optional Edge Function (for Admin-led in-app Staff User Provisioning):**
   ```bash
   supabase functions deploy admin-staff-manage
   ```
   (If not deployed yet, Admins can still create Auth accounts in Supabase Dashboard → Authentication → Users and assign staff roles/HR profiles/overrides in `/admin/staff-access`.)

---

## 3. Vercel Deployment
- Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.
- Ensure SPA fallback rewrite (`/(.*) -> /index.html`) is configured in `vercel.json` before deploying so refreshes on `/staff/*`, `/admin/*`, and `/books` work cleanly.
