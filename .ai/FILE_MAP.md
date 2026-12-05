# FILE_MAP.md — Project Files & Responsibilities

> **Last Updated:** 2026-12-04

---

## 1. Root, SQL Migrations & Edge Functions
| File | Responsibility |
| :--- | :--- |
| `database_setup.sql` | Phase 1 consolidated Supabase PostgreSQL setup (35 tables, RLS, Storage, seeds) |
| `phase2_customer_setup.sql` | Phase 2 additive migration (carts, wishlists, reviews, newsletter, checkout RPCs, RLS) |
| `phase3_staff_setup.sql` | Phase 3 additive migration (9 staff/operations tables, `orders` assignment, hardened RLS, state-machine RPCs, permission seeds) |
| `supabase/functions/admin-staff-manage/index.ts` | Admin-only Deno Edge Function for Auth staff creation & Auth ban/unban synchronization |
| `supabase/seed-data/` | Development seed package (`seed.sql`, `upload-assets.js`, `seed-summary.md`, 41 generated assets) |
| `package.json`, `vite.config.js`, `tailwind.config.js`, `eslint.config.js` | React 19, Vite, Router, Tailwind CSS tokens, `@supabase/supabase-js`, ESLint |
| `vercel.json` | Vercel deployment settings (`vite`, `dist` output, React Router SPA rewrite) |

## 2. Contexts, Layouts, Services & Shared Components (`src/`)
| File | Responsibility |
| :--- | :--- |
| `src/context/AuthContext.jsx` | Supabase Auth, `profiles`, `staff_profiles`, `get_my_effective_permissions()`, focus re-validation |
| `src/context/StoreConfigContext.jsx`, `CartContext.jsx`, `WishlistContext.jsx` | Public store config, persistent cart, and customer wishlist |
| `src/layouts/StorefrontLayout.jsx` | Customer Storefront shell (`/`) |
| `src/layouts/AdminLayout.jsx` | Admin Portal shell (`/admin/*`) |
| `src/layouts/StaffLayout.jsx` | Permission-driven Staff Operations Portal shell (`/staff/*`) |
| `src/components/ProtectedRoute.jsx` | `ProtectedRoute` (strict `isAdmin`), `StaffProtectedRoute` (`isAuthorizedStaff` + `permission`/`anyPermission`), `CustomerProtectedRoute` |
| `src/services/adminService.js` | Admin dashboard metrics, RBAC matrix, staff metadata/overrides & Edge Function provisioning |
| `src/services/staffService.js` | Permission-scoped Staff dashboard, profile update, order assignment, shipments, tasks, notifications, activity & support |
| `src/services/commerceService.js`, `inventoryService.js`, `catalogueService.js`, `auditService.js` | Shared commerce, inventory, catalogue & audit helpers |
| `src/services/storefrontService.js`, `customerAccountService.js` | Customer discovery & checkout/account services |

## 3. Staff Portal Pages (`src/pages/staff/`)
| File | Responsibility |
| :--- | :--- |
| `src/pages/staff/StaffAuthPages.jsx` | `/staff/login` (show/hide password, customer rejection), `/staff/forgot-password`, `/staff/reset-password` |
| `src/pages/staff/StaffProfilePage.jsx` | `/staff/profile` contact profile editor & effective permission viewer |
| `src/pages/staff/StaffDashboardPage.jsx` | `/staff/dashboard` role-tailored live operational metrics, tasks, alerts & quick actions |
| `src/pages/staff/StaffOrdersPages.jsx` | `/staff/orders` & `/staff/orders/:orderId` queue filtering, assignment, validated status updates & shipment log |
| `src/pages/staff/StaffInventoryPages.jsx` | `/staff/inventory`, `/staff/inventory/stock-adjustments`, `/staff/products`, `/staff/products/:productId` |
| `src/pages/staff/StaffFulfilmentPages.jsx` | `/staff/customers`, `/staff/customers/:customerId`, `/staff/shipments`, `/staff/support` |
| `src/pages/staff/StaffWorkspacePages.jsx` | `/staff/tasks`, `/staff/notifications`, `/staff/reports`, `/staff/activity` |
