# TASKS.md — Phase & Step-Wise Task Tracker

> **Last Updated:** 2026-12-04
> **Legend:** `[ ]` Pending | `[/]` In Progress | `[x]` Completed | `[!]` Blocked / Needs Owner Action

---

## Phase 1 — Admin Panel & Core Database
- [x] `database_setup.sql` executed in Supabase SQL Editor (`categories`, `books` verified live)
- [x] Complete Admin Panel built and routed cleanly under `/admin/*`

## Phase 2 — Customer Website Development
- [x] Built complete storefront, customer account, wishlist, cart, reviews, offers, and `phase2_customer_setup.sql`
- [!] Owner executes `phase2_customer_setup.sql` in Supabase SQL Editor and verifies live customer flows

## Phase 3 — Staff Panel & Management System
- [x] Step Zero inspection report and least-privilege permission matrix confirmed by owner
- [x] Created `c:\Project\phase3_staff_setup.sql` (9 tables, `orders` assignment columns, hardened RLS, state-machine validation, per-user override resolution, 12 new RPCs, role permission seeds)
- [x] Created `c:\Project\supabase\functions\admin-staff-manage\index.ts` (Admin-verified staff user provisioning & status ban sync)
- [x] Updated `AuthContext.jsx`, `ProtectedRoute.jsx` (`ProtectedRoute` admin-only + `StaffProtectedRoute`), `LoginPage.jsx`, `CustomerAuthPages.jsx`, and `AccessDeniedPage.jsx`
- [x] Built `StaffLayout.jsx`, `StaffAuthPages.jsx`, `StaffProfilePage.jsx`, `StaffDashboardPage.jsx`, `StaffOrdersPages.jsx`, `StaffInventoryPages.jsx`, `StaffFulfilmentPages.jsx`, and `StaffWorkspacePages.jsx`
- [x] Enhanced `/admin/staff-access` (`StaffAccessPage.jsx` & `adminService.js`) with provisioning modal, HR metadata modal, and per-user permission overrides
- [x] Verified `npm run lint`, `npm run build`, and SQL-to-frontend schema cross-check (0 missing tables/RPCs)
- [!] Owner executes `phase3_staff_setup.sql` in Supabase SQL Editor and configures Redirect URLs
- [!] Owner deploys `admin-staff-manage` Edge Function (optional, for in-app Auth user provisioning)
- [!] Live E2E & negative RLS tests for `manager`, `inventory_staff`, `order_staff`, deactivated staff, and `customer`
