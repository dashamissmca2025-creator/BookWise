# TESTING.md — Testing Strategy, Status & Results

> **Last Updated:** 2026-12-04

---

## 1. Test Execution Log

| Date | Check / Command | Scope | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-03 | Live Supabase REST check (`/rest/v1/categories`) | Phase 1 `categories` read + `GRANT`s | **PASSED (200 OK)** | Verified Phase 1 schema & category seeds live. |
| 2026-12-04 | `npm run lint` (`eslint .`) | All `.js` and `.jsx` files (Admin + Customer + Staff) | **PASSED (0 errors, 0 warnings)** | Run after final Phase 3 edits. |
| 2026-12-04 | `npm run build` (`vite build`) | Full production bundle | **PASSED (`6.06s`)** | `✓ 1726 modules transformed`; emitted `dist/index.html`, CSS (`28.23 kB`), JS (`969.58 kB`). |
| 2026-12-04 | SQL-to-Frontend schema cross-check | `src/` vs `database_setup.sql` + `phase2_customer_setup.sql` + `phase3_staff_setup.sql` | **PASSED** | `49` SQL tables / `42` frontend `.from()` calls / `0` missing; `29` SQL RPCs / `21` frontend `.rpc()` calls / `0` missing. |
| — | Automated unit/E2E test suite | Auth, RBAC overrides, order transitions, stock guards, RLS negative tests | **NOT RUN (No test runner installed)** | No Vitest/Playwright runner configured in `package.json`; live verification pending SQL migration execution. |

---

## 2. Phase 3 Post-SQL Manual & Security Verification Checklist
1. Execute `c:\Project\phase2_customer_setup.sql` (if pending) and `c:\Project\phase3_staff_setup.sql` in **Supabase Dashboard → SQL Editor**; verify Section 8 reports `rls_enabled = true` on all 9 Phase 3 tables and permission counts for `admin`, `manager`, `inventory_staff`, and `order_staff`.
2. Add `<ORIGIN>/staff/login` and `<ORIGIN>/staff/reset-password` to Supabase **Authentication → URL Configuration → Redirect URLs**.
3. Sign in at `/staff/login` as:
   - Customer account → verify error & rejection from `/staff/dashboard`.
   - Inactive staff account → verify access denied.
   - `inventory_staff` → verify access to `/staff/inventory`, `/staff/inventory/stock-adjustments`, `/staff/products`, `/staff/tasks`, `/staff/notifications`; verify `/staff/orders`, `/staff/customers`, and `/admin` are denied.
   - `order_staff` → verify access to `/staff/orders`, `/staff/shipments`, `/staff/customers`, `/staff/support`, `/staff/tasks`; verify `/staff/inventory/stock-adjustments` and `/admin` are denied, and `refunded` / unauthorized transitions are rejected by DB RPC.
   - `manager` → verify order assignment, task creation/assignment, operational reports; verify `/admin/staff-access` and `/admin/*` are denied.
4. Test Admin per-user `deny` override and staff deactivation in `/admin/staff-access` → confirm immediate rejection of protected operations.
5. Regression-check Admin Panel (`/admin`) and Customer Storefront (`/`).
