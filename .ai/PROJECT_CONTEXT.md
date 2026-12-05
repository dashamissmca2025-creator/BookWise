# PROJECT_CONTEXT.md — BookWise E-Commerce Website

> **Last Updated:** 2026-12-04 (Phase 3 Staff Panel & Management System Implemented)
> **Source of Truth:** `ref/PROJECT_OVERVIEW.md`, `ref/DESIGN.md`, `ref/BookWise Books and Beyond.png`, Step 5, Phase 2 & Phase 3 Master Prompts
> **Project Status:** Phase 1 (Admin Panel + `database_setup.sql`), Phase 2 (Customer Website + `phase2_customer_setup.sql`), and Phase 3 (Staff Panel + `phase3_staff_setup.sql`) Implemented

---

## 1. Project Overview

**BookWise** is a **Direct online bookstore** serving general customers across **India (Pan-India delivery)**.
- **Phase 1 (Admin Panel & Core Database):** Complete Admin portal mounted under `/admin/*` backed by `database_setup.sql` (35 tables).
- **Phase 2 (Customer Website):** Complete warm editorial storefront mounted at `/`, backed by additive `phase2_customer_setup.sql` (5 tables, 7 RPCs).
- **Phase 3 (Staff Panel & Management System):** Dedicated operational Staff Portal under `/staff/*` for `manager`, `inventory_staff`, and `order_staff` roles (strictly isolated from Admin-only `/admin/*` configuration and Customer `/account` portals), backed by additive `phase3_staff_setup.sql` (9 tables, 12 RPCs) and optional Edge Function `supabase/functions/admin-staff-manage/index.ts`.

Explicitly **excluded** (deferred or permanently out of scope): Third-party marketplace/seller features, live online payment gateway integration (Razorpay/Stripe/Cashfree/PayU), live courier API integration, and AI recommendation engine.

---

## 2. Confirmed Decisions Summary
- **Brand:** BookWise (`src/assets/bookwise-logo.png`, tagline `READ • SHOP • EXPLORE`)
- **Business Model:** Direct online store (BookWise only)
- **Region & Currency:** India (Pan-India), INR (`₹`), timezone `Asia/Kolkata`
- **Tech Stack:** React + Vite + JavaScript + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage, RLS, Edge Functions)
- **Design Identity:** Warm Editorial Commerce (`#24382D` forest green, `#F7F4EE` ivory, `#EFE8DE` warm cream, `#B79A62` muted gold, `#20251F` primary text, `Cormorant Garamond` serif headings + `DM Sans` UI sans-serif, WCAG 2.2 AA, `prefers-reduced-motion`)
- **Database Execution:** Consolidated additive SQL files executed manually by owner in Supabase SQL Editor (`database_setup.sql` executed; `phase2_customer_setup.sql` and `phase3_staff_setup.sql` ready for manual execution)
