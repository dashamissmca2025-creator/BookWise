# DATABASE_SCHEMA.md — Database Architecture & Migrations

> **Last Updated:** 2026-12-04
> **Files:**
> 1. `c:\Project\database_setup.sql` (35 tables, 10 functions — **Executed in Supabase**)
> 2. `c:\Project\phase2_customer_setup.sql` (5 new tables, 1 column, 7 functions — **Pending Owner Execution**)
> 3. `c:\Project\phase3_staff_setup.sql` (9 new tables, 3 `orders` columns, 12 new functions + updated `has_permission` & `update_order_status_with_history` — **Pending Owner Execution**)

---

## 1. Phase 1 Core Schema (`database_setup.sql` — 35 Tables)
- **RBAC & Identity:** `roles`, `permissions`, `role_permissions`, `profiles`, `customer_addresses`
- **Catalogue:** `authors`, `publishers`, `categories`, `books`, `book_authors`, `book_variants`, `book_images`
- **Inventory:** `inventory`, `stock_movements`
- **Promotions & Tax:** `coupons`, `coupon_categories`, `coupon_books`, `coupon_excluded_books`, `tax_categories`, `gst_settings`
- **Orders & Invoices:** `orders`, `order_items`, `order_status_history`, `invoices`, `invoice_items`
- **Shipping & Content & Settings:** `shipping_settings`, `shipping_zones`, `shipping_methods`, `banners`, `homepage_sections`, `homepage_section_books`, `homepage_section_categories`, `website_settings`
- **Operations:** `notifications`, `activity_logs`

---

## 2. Phase 2 Additive Migration (`phase2_customer_setup.sql` — 5 Tables, 7 RPCs)
- **Tables:** `carts`, `cart_items`, `wishlists`, `reviews`, `newsletter_subscribers`, plus `orders.idempotency_key`.
- **RPCs:** `get_public_store_config`, `get_public_active_offers`, `subscribe_newsletter`, `submit_book_review`, `_compute_checkout_summary`, `preview_customer_checkout`, `place_customer_order`.

---

## 3. Phase 3 Additive Staff & Operations Migration (`phase3_staff_setup.sql` — 9 Tables, 12 New RPCs)

### New Tables
1. **`staff_profiles`:** `user_id (PK FK profiles)`, `staff_code (partial UNIQUE)`, `department`, `designation`, `joining_date`, `notes`, timestamps.
2. **`user_permissions`:** `id`, `user_id (FK profiles)`, `permission_id (FK permissions)`, `effect ('grant'|'deny')`, `reason`, `granted_by`, `UNIQUE (user_id, permission_id)`.
3. **`staff_tasks`:** `id`, `title`, `description`, `assigned_to`, `created_by`, `priority`, `status`, `due_date`, `entity_type`, `entity_id`, `completed_at`, timestamps.
4. **`staff_task_history`:** `id`, `task_id`, `from_status`, `to_status`, `note`, `changed_by`, `created_at`.
5. **`shipments`:** `id`, `order_id (UNIQUE FK orders)`, `courier_name`, `tracking_number`, `status`, `dispatched_at`, `delivered_at`, `notes`, `updated_by`, timestamps.
6. **`shipment_events`:** `id`, `shipment_id (FK shipments)`, `status`, `location`, `description`, `recorded_by`, `created_at`.
7. **`notification_reads`:** `notification_id (FK notifications)`, `user_id (FK profiles)`, `read_at`, `PRIMARY KEY (notification_id, user_id)`.
8. **`support_tickets`:** `id`, `ticket_number (UNIQUE)`, `customer_id`, `order_id`, `subject`, `priority`, `status`, `assigned_to`, `created_by`, timestamps.
9. **`support_ticket_messages`:** `id`, `ticket_id (FK support_tickets)`, `sender_id`, `message`, `is_internal`, `created_at`.

### Additive Columns on `public.orders`
- `assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL`, `assigned_at TIMESTAMPTZ`, `assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL`.

### Updated & New Phase 3 Functions (`SECURITY DEFINER`)
- Updated: `has_permission(key)` (checks active staff, admin bypass, explicit deny > explicit grant > role permissions), `update_order_status_with_history(...)` (enforces state-machine transitions & cancel/refund permissions).
- New: `get_my_effective_permissions()`, `update_own_staff_profile(...)`, `upsert_staff_profile_admin(...)`, `set_user_permission_override(...)`, `assign_order_to_staff(...)`, `upsert_shipment_update(...)`, `create_staff_task(...)`, `update_staff_task_status(...)`, `mark_staff_notification_read(...)`, `mark_all_staff_notifications_read()`, `create_support_ticket(...)`, `update_support_ticket_and_reply(...)`.
