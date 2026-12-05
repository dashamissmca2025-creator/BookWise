# DECISIONS.md — Project Decisions & Architecture Decision Records (ADRs)

> **Last Updated:** 2026-12-04 (Phase 3 Staff Panel Confirmed)

---

## 1. Confirmed Decisions

| ID | Decision | Source |
| :--- | :--- | :--- |
| **D-01** | Brand name is **BookWise**. | `PROJECT_OVERVIEW.md` §2 |
| **D-02** | Product focus is **Books** for **General customers** in **India (Pan-India delivery)**. | `PROJECT_OVERVIEW.md` §2–6 |
| **D-03** | Visual design direction is **Warm Editorial Commerce**. | `DESIGN.md` §1–3 |
| **D-04** | **Business Model:** **Direct online store** (no third-party marketplace/sellers). | Step 5 §2 |
| **D-05** | **Frontend Stack:** **React + Vite + JavaScript + Tailwind CSS**. | Step 5 §2, §28 |
| **D-06** | **Backend & Database:** **Supabase (PostgreSQL, Auth, Storage, RLS, Edge Functions)**. | Step 5 & Phase 3 |
| **D-07** | **SQL Execution Model:** Consolidated additive SQL files executed manually by owner (`database_setup.sql`, `phase2_customer_setup.sql`, `phase3_staff_setup.sql`). | Owner workflow |
| **D-08** | **Admin/Staff Isolation:** `/admin/*` strictly requires `isAdmin`; operational roles (`manager`, `inventory_staff`, `order_staff`) operate under `/staff/*`. | Phase 3 Confirmation |
| **D-09** | **Approved Least-Privilege Matrix & Precedence:** `Inactive -> None` \| `Admin -> All` \| `Explicit Deny > Explicit Grant > Role Permissions`. Operational defaults exclude GST/tax, shipping config, payment status, refunds, role/staff management, and book pricing/publishing changes. | Phase 3 Confirmation |

---

## 2. Deferred / Pending Owner Input
- **OD-01:** Suppliers & procurement workflow remain deferred.
- **OD-02:** Resolved in Phase 3 via owner-confirmed permission matrix (`phase3_staff_setup.sql`), configurable in `/admin/staff-access`.
- **OD-03–06:** GSTIN, HSN codes, tax rates, shipping charges, contact info, and legal policies remain configurable in Admin Settings without fabricated defaults.
- **OD-07:** Order transition state machine codified in `phase3_staff_setup.sql` (`update_order_status_with_history`), keeping refunds Admin-only.

---

## 3. Architecture Decision Records (ADRs)

### ADR-004: Phase 3 Staff Portal Isolation, Hardened Orders RLS & Per-User Overrides
- **Date:** 2026-12-04
- **Status:** Accepted (Owner Confirmed)
- **Context:** Non-admin staff needed a dedicated `/staff/*` portal without gaining `/admin/*` access or client-side direct write privileges on `public.orders`.
- **Decision:**
  1. Restrict `ProtectedRoute` (`/admin/*`) strictly to `isAdmin`; introduce `StaffProtectedRoute` (`/staff/*`) + `StaffLayout`.
  2. Tighten `orders_admin_write` RLS so only `is_admin()` performs raw `orders` writes, requiring staff to use `update_order_status_with_history`, `assign_order_to_staff`, and `upsert_shipment_update` RPCs.
  3. Add `staff_profiles`, `user_permissions`, `staff_tasks`, `staff_task_history`, `shipments`, `shipment_events`, `notification_reads`, `support_tickets`, `support_ticket_messages`, and Edge Function `admin-staff-manage`.
