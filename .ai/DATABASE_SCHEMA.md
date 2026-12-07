# DATABASE_SCHEMA.md — Database Architecture & Migrations

> **Last Updated:** 2026-12-07
> **Files:**
> 1. `c:\Project\database_setup.sql` (35 tables, 10 functions — Executed in Supabase)
> 2. `c:\Project\phase2_customer_setup.sql` (5 new tables, 1 column, 7 functions — Pending Owner Verification)
> 3. `c:\Project\phase3_staff_setup.sql` (9 new tables, 3 `orders` columns, 12 new RPCs — Pending Owner Execution)
> 4. `c:\Project\phase4_payments_gst_invoices.sql` (10 new tables, enum & additive column extensions, paise GST checkout engine, invoice/payment/COD/credit-note RPCs, `service_role` grants & default privileges — Pending Owner Execution)

---

## 1. Phase 1–3 Summary
- **Phase 1 (`database_setup.sql`):** Core RBAC (`roles`, `permissions`, `role_permissions`, `profiles`, `customer_addresses`), Catalogue (`authors`, `publishers`, `categories`, `books`, `book_authors`, `book_variants`, `book_images`), Inventory (`inventory`, `stock_movements`), Tax/Promos (`tax_categories`, `gst_settings`, `coupons*`), Orders/Invoices (`orders`, `order_items`, `order_status_history`, `invoices`, `invoice_items`), Shipping/Settings/Ops (`shipping_*`, `banners`, `homepage_*`, `website_settings`, `notifications`, `activity_logs`).
- **Phase 2 (`phase2_customer_setup.sql`):** `carts`, `cart_items`, `wishlists`, `reviews`, `newsletter_subscribers`, `orders.idempotency_key`, storefront & checkout RPCs.
- **Phase 3 (`phase3_staff_setup.sql`):** `staff_profiles`, `user_permissions`, `staff_tasks`, `staff_task_history`, `shipments`, `shipment_events`, `notification_reads`, `support_tickets`, `support_ticket_messages`, `orders` assignment columns.

---

## 2. Phase 4 Additive Schema (`phase4_payments_gst_invoices.sql`)

### Privilege & Enum Extensions
- Grants `USAGE`/`ALL PRIVILEGES` + `ALTER DEFAULT PRIVILEGES` in schema `public` to `service_role` (fixes Edge Function `42501` `profiles` lookup error).
- Extends `public.payment_status` with `'created'`, `'authorized'`, `'cancelled'`.

### Additive Column Extensions
- `tax_categories`: `tax_treatment`, `gst_rate`, `pricing_tax_mode_override`, `effective_from`, `effective_to`.
- `book_variants`: `tax_category_id`, `hsn_code` (variant-level tax override).
- `gst_settings`: `seller_contact_email`, `seller_contact_phone`, `business_logo_path`, `shipping_tax_treatment`, `shipping_sac_code`, `shipping_gst_rate`, `cod_invoice_trigger`, `invoice_number_pattern`, `invoice_fy_label`, `email_notifications_enabled`, `email_provider`, `email_from_name`, `email_from_address`.
- `shipping_settings`: `default_flat_shipping_charge`, `pincode_serviceability_mode`.
- `orders` & `order_items`: `cod_fee`, `shipping_tax_total`, `shipping_cgst_total`, `shipping_sgst_total`, `shipping_igst_total`, `rounding_adjustment`, `razorpay_order_id`, `razorpay_payment_id`, `payment_authorized_at`, `payment_captured_at`, `cod_collection_status`, `cod_collected_amount`, `cod_collected_at`, `cod_collected_by`, `cod_collection_reference`, `cod_collection_notes`, `stock_state`, `reservation_expires_at`, `customer_gstin`, plus item `tax_treatment_snapshot` & `pricing_tax_mode_snapshot`.
- `invoices` & `invoice_items`: `invoice_type`, seller/customer GSTIN & state code snapshots, `shipping_tax_total`, `rounding_adjustment`, `payment_method_snapshot`, `payment_reference_snapshot`, `invoice_terms_snapshot`, `financial_year`, `sequence_number`.

### New Tables (10 Tables, All RLS-Enabled)
1. `shipping_pincode_rules`: PAN-India serviceability whitelist/blacklist & PIN COD overrides.
2. `payment_settings`: Non-secret Razorpay status metadata (`id = 1` singleton).
3. `payment_attempts`: Per-order Razorpay attempt tracking with `(order_id, attempt_number)` uniqueness.
4. `payments`: Verified payment records with masked `method_details` & reconciliation status.
5. `payment_refunds`: Full/partial Razorpay refund tracking with `idempotency_key` & `razorpay_refund_id` uniqueness.
6. `webhook_events`: Raw webhook log with unique `event_id` deduplication & replay status.
7. `reconciliation_logs`: Audit log for Razorpay gateway comparisons and recovery actions.
8. `credit_notes` & `credit_note_items`: Immutable GST credit-note documents linked to refunded orders/invoices.
9. `email_logs`: Idempotent transactional email dispatch log.

### Phase 4 Functions & Triggers
- Triggers: `protect_issued_invoice`, `protect_issued_invoice_items`, `auto_issue_cod_invoice_on_status`.
- RPCs: `get_indian_fy_label`, updated `_compute_checkout_summary`, `issue_invoice_for_order`, `reserve_order_for_online_checkout`, `confirm_razorpay_payment_tx`, `release_order_stock_reservation`, updated `place_customer_order`, `record_cod_collection`, `issue_credit_note_for_refund`, updated `get_public_store_config`.
