# ARCHITECTURE.md — System Architecture & Technical Decisions

> **Last Updated:** 2026-12-04 (Phase 3 Staff Panel Integrated)

---

## 1. Confirmed Technology Stack
- **Frontend:** React 19 + Vite (JavaScript ESM) + `react-router-dom` + Tailwind CSS + `lucide-react`
- **Backend & Database:** Supabase (PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security, `SECURITY DEFINER` RPCs, optional Deno Edge Function `admin-staff-manage`)
- **Execution Model:** Additive SQL migrations executed manually by owner (`database_setup.sql` + `phase2_customer_setup.sql` + `phase3_staff_setup.sql`)

---

## 2. Route Boundaries (Storefront vs. Staff Portal vs. Admin Panel)
- **Customer Storefront (`StorefrontLayout` at `/`):**
  - Public discovery, cart, wishlist, offers, informational pages, customer auth (`/login`, `/register`, `/forgot-password`, `/reset-password`), and `CustomerProtectedRoute` (`/checkout`, `/account/*`).
- **Staff Operational Portal (`StaffLayout` at `/staff/*`):**
  - Staff auth: `/staff/login`, `/staff/forgot-password`, `/staff/reset-password` (public registration disabled).
  - Protected staff routes (`StaffProtectedRoute` requiring active staff account + permission checks): `/staff/dashboard`, `/staff/profile`, `/staff/tasks`, `/staff/notifications`, `/staff/orders`, `/staff/orders/:orderId`, `/staff/inventory`, `/staff/inventory/stock-adjustments`, `/staff/products`, `/staff/products/:productId`, `/staff/customers`, `/staff/customers/:customerId`, `/staff/shipments`, `/staff/support`, `/staff/reports`, `/staff/activity`.
- **Admin Panel (`AdminLayout` at `/admin/*`):**
  - Admin auth: `/admin/login`, `/admin/forgot-password`, `/admin/reset-password`.
  - Protected strictly by `ProtectedRoute` (`isAdmin === true` + permission checks), preventing non-admin operational staff from entering `/admin/*`.

---

## 3. Data Flow & Security Architecture
1. **Zero Client-Side Secrets:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` exist in Vite bundles; service-role key stays strictly in `supabase/functions/admin-staff-manage/index.ts`.
2. **RBAC Resolution & Precedence (`has_permission` & `get_my_effective_permissions`):**
   - `profiles.is_active = false` OR `roles.is_staff = false` → zero permissions.
   - `roles.code = 'admin'` → full permissions.
   - Non-admin staff: **Explicit `user_permissions` Deny > Explicit `user_permissions` Grant > `role_permissions` Grant**.
3. **Hardened Operational Writes:**
   - Direct REST writes to `public.orders` restricted strictly to `is_admin()`; staff status changes, assignments, shipments, tasks, support tickets, and own profile updates execute exclusively through validated `SECURITY DEFINER` RPCs with audit logging (`log_admin_activity`).
   - `update_order_status_with_history` enforces the order state-transition matrix and restricts `cancelled`/`returned` (`orders.cancel`) and `refunded` (`is_admin()`).
