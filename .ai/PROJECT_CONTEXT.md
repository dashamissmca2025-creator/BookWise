# PROJECT_CONTEXT.md — BookWise E-Commerce Website

> **Last Updated:** 2026-12-07 (Phase 4 / Step 9 Payment Gateway, GST, Invoices & Production Config Implemented)
> **Source of Truth:** `ref/PROJECT_OVERVIEW.md`, `ref/DESIGN.md`, Step 5, Phase 2, Phase 3 & Step 9 Master Prompts
> **Project Status:** Phases 1–4 Implemented Locally (SQL migrations `phase2`/`phase3`/`phase4` + Edge Function secrets/deploy pending owner execution)

---

## 1. Project Overview

**BookWise** is a **Direct online bookstore** serving general customers across **India (Pan-India delivery)** (`INR`, `Asia/Kolkata`):
- **Phase 1:** Admin Panel (`/admin/*`) + `database_setup.sql` (35 tables).
- **Phase 2:** Customer Website (`/`) + `phase2_customer_setup.sql` (5 tables, 7 RPCs).
- **Phase 3:** Staff Operational Portal (`/staff/*`) + `phase3_staff_setup.sql` (9 tables, 12 RPCs) + `admin-staff-manage` Edge Function.
- **Phase 4 (Step 9):** Razorpay Payment Gateway (UPI, Cards, NetBanking + retained COD), Decimal-safe GST engine, Server-side A4 PDF Invoices & Credit Notes, PIN Shipping rules, `/admin/payments` Transactions & Reconciliation, `/admin/payment-settings`, and Canonical URL / Env hardening + `phase4_payments_gst_invoices.sql` (10 tables) + 6 Razorpay/PDF Edge Functions.

Out of scope: Third-party marketplace/seller commissions/payouts, live external courier APIs (until partner selected), and AI recommendation engine.

---

## 2. Confirmed Decisions Summary
- **Brand:** BookWise (`src/assets/bookwise-logo.png`, tagline `READ • SHOP • EXPLORE`)
- **Business Model:** Direct online store (BookWise only)
- **Region & Currency:** India (Pan-India), INR (`₹`), timezone `Asia/Kolkata`
- **Tech Stack:** React + Vite + JavaScript + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage, RLS, Deno Edge Functions) + Razorpay Standard Checkout + Vercel
- **Design Identity:** Warm Editorial Commerce (`#24382D` forest green, `#F7F4EE` ivory, `#EFE8DE` warm cream, `#B79A62` muted gold, `#20251F` primary text, `Cormorant Garamond` + `DM Sans`)
