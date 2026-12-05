# BUGS_AND_ISSUES.md — Known Conflicts, Gaps, Errors & Resolutions

> **Last Updated:** 2026-12-04

---

## 1. Resolved Conflicts & Gaps
- **ISS-001 (Store Model):** Direct online store (no third-party marketplace).
- **ISS-002 (Frontend Stack):** React + Vite + JavaScript + Tailwind CSS.
- **GAP-002 (Staff Permission Matrix):** Addressed in `phase3_staff_setup.sql` with least-privilege role defaults and per-user grant/deny overrides, configurable in `/admin/staff-access`.
- **SEC-001 (Phase 1 `orders_admin_write` & Unconstrained Status Transitions):** Hardened in `phase3_staff_setup.sql` by restricting direct `orders` table writes to `is_admin()` and validating state transitions inside `update_order_status_with_history`.

## 2. Active Gaps / Pending Operational Actions
- **GAP-001:** Missing "Page & Pine Bookshop" reference screenshot in `ref/` (using `ref/DESIGN.md` tokens).
- **GAP-003:** GSTIN, legal business details, HSN codes, tax rates, shipping charges, contact info, and legal pages await owner input in Admin Settings.
- **GAP-004:** Suppliers & procurement workflow remain deferred.
- **GAP-005:** No automated test runner (Vitest / Playwright) is installed in `package.json`; Phase 3 runtime/RLS checks require live verification after executing `phase2_customer_setup.sql` and `phase3_staff_setup.sql`.
- **GAP-006:** `support_tickets` provides persistent staff/admin ticket management in `/staff/support`; customer-facing `/contact` currently displays static store contact info unless a customer ticket form is added in a future phase.

## 3. Build / Runtime Issues
- **BUG-001 (`vite build` OS Policy block):** Resolved/Verified (`vite build` succeeds: `✓ 1726 modules transformed`, `6.06s`).
- **BUG-002 (`42501` missing schema grants in Phase 1):** Fixed in `database_setup.sql` Section 29.
