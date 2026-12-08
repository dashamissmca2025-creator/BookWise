# FILE_MAP.md — Project Files & Responsibilities

> **Last Updated:** 2026-12-07

---

## 1. Root, SQL Migrations, Edge Functions & Tests
| File | Responsibility |
| :--- | :--- |
| `database_setup.sql` | Phase 1 core Supabase schema (35 tables, RLS, Storage, seeds) |
| `phase2_customer_setup.sql` | Phase 2 additive migration (carts, wishlists, reviews, newsletter, checkout RPCs) |
| `phase3_staff_setup.sql` | Phase 3 additive migration (9 staff tables, hardened RLS, state-machine RPCs, role permission seeds) |
| `phase4_payments_gst_invoices.sql` | Phase 4 additive migration (Razorpay payments, refunds, webhooks, credit notes, PIN rules, `service_role` grants, paise GST/invoice engine) |
| `phase5_payment_retry_fixes.sql` | Phase 5 additive migration (`expired` payment status, safe `prepare_order_for_payment_retry`, `cancelled`/`expired` stock re-reservation) |
| `supabase/config.toml` | Project ID & `verify_jwt = false` config for all Deno Edge Functions |
| `supabase/functions/_shared/common.ts` | CORS, `verifyCallerUser`, `requireAdminCaller`, WebCrypto HMAC-SHA256, Razorpay API fetch, masked details, email dispatcher |
| `supabase/functions/admin-staff-manage/index.ts` | Admin-only Auth staff creation & ban sync (updated `42501` diagnostic hint) |
| `supabase/functions/create-razorpay-order/index.ts` | Backend order reservation + Razorpay Order creation (`amount` in paise) |
| `supabase/functions/verify-razorpay-payment/index.ts` | Signature verification + Razorpay API check + atomic payment confirmation & cancel/fail reporting |
| `supabase/functions/razorpay-webhook/index.ts` | Raw-body HMAC webhook verifier + idempotent `webhook_events` & payment/refund processor |
| `supabase/functions/refund-razorpay-payment/index.ts` | Admin-only full/partial Razorpay refund initiation & credit note issuance |
| `supabase/functions/reconcile-razorpay-payment/index.ts` | Admin-only Razorpay API connection verification & order reconciliation/recovery |
| `supabase/functions/generate-invoice-pdf/index.ts` | Server-side printable A4 GST invoice PDF generator (`pdf-lib`) with owner/staff access control |
| `tests/gstCalculator.test.js` | Automated Node unit tests covering GST, discounts, shipping tax, rounding & partial refunds |
| `.env.example`, `vercel.json`, `package.json` | Public env template, Vercel `dist` + SPA rewrite config, scripts (`test`, `lint`, `build`) |

## 2. Config, Libs, Contexts & Services (`src/`)
| File | Responsibility |
| :--- | :--- |
| `src/config/appConfig.js` | Centralized `VITE_APP_URL` normalization, Edge Function & webhook URL derivation (zero secrets) |
| `src/lib/gstCalculator.js`, `src/lib/razorpayOptions.js`, `src/lib/authRecovery.js` | Decimal-safe paise GST calculator + Razorpay Standard Checkout options + Password recovery URL/AMR/validation helpers |
| `src/components/ErrorBoundary.jsx`, `src/components/ResetPasswordPanel.jsx` | Global React ErrorBoundary + shared Reset Password UI (Show/Hide, validation, recovery session guard, sign-out on update) |
| `src/context/AuthContext.jsx` | Supabase Auth, `PASSWORD_RECOVERY` session isolation, `profiles`, `staff_profiles`, `get_my_effective_permissions()`, canonical URL redirects via `appConfig.js` |
| `src/context/StoreConfigContext.jsx` | Public `website`, `gst`, `shipping`, `payment` (non-secret public Razorpay config), zones & methods |
| `src/services/paymentService.js` | Razorpay Checkout loader, Edge Function invocations, transactions, refunds, reconciliation, COD collection, PIN rules, PDF downloads |
| `src/services/adminService.js`, `staffService.js`, `commerceService.js`, `catalogueService.js`, `settingsService.js`, `customerAccountService.js` | Domain services |

## 3. Key Pages Added / Updated in Phase 4 (`src/pages/`)
| File | Responsibility |
| :--- | :--- |
| `src/pages/customer/CheckoutPage.jsx` | Razorpay Checkout modal (UPI, Card, NetBanking) + COD, optional B2B GSTIN, retry/failure/cancel handling |
| `src/pages/customer/CustomerOrdersPages.jsx` | Customer payment retry button, refund history & PDF tax invoice download |
| `src/pages/commerce/PaymentsPage.jsx` | `/admin/payments` transactions, attempts, refunds, webhook logs, reconciliation & refund UI |
| `src/pages/settings/PaymentSettingsPage.jsx` | `/admin/payment-settings` Razorpay mode/status/webhook URL, connection verify & email settings/logs |
| `src/pages/settings/TaxSettingsPage.jsx` | GST business profile, GST treatments (`taxable`/`exempt`/`nil_rated`/`zero_rated`), 0/5/12/18/28% slabs, shipping GST & COD invoice triggers |
| `src/pages/settings/ShippingSettingsPage.jsx` | Default flat charge, Pan-India PIN mode & PIN code serviceability/COD rules |
| `src/pages/commerce/OrderDetailPage.jsx`, `src/pages/staff/StaffOrdersPages.jsx` | Admin invoice issuance/PDF download + Admin/Staff COD collection recording |
| `src/pages/catalogue/BookFormPage.jsx` | Variant-level `tax_category_id` & `hsn_code` override fields |
