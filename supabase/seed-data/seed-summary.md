# BookWise Development Seed Package Summary

This seed package populates the existing BookWise Supabase schema with sample catalogue data, inventory records, promotional offers, and matching placeholder artwork without altering the application source code or existing schema files (`database_setup.sql`, `phase2_customer_setup.sql`).

---

## 1. Seed Package Contents

- **`supabase/seed-data/seed.sql`** — Idempotent PostgreSQL seed script wrapped in a transaction (`BEGIN; ... COMMIT;`), plus verification `SELECT` queries at the bottom.
- **`supabase/seed-data/upload-assets.js`** — ESM upload script using `@supabase/supabase-js` to upload all generated image assets to Supabase Storage buckets (`upsert: true`). Supports `--dry-run`.
- **`supabase/seed-data/seed-assets/`** — 41 locally generated placeholder image files:
  - `book-covers/` — **20** unique `800 × 1200` JPEG covers (1 per seeded book, filename matches book slug)
  - `author-portraits/` — **15** `400 × 400` JPEG placeholder author portraits
  - `publisher-logos/` — **6** `400 × 400` PNG placeholder publisher logos

---

## 2. Database Tables Populated & Record Counts

| Table | Seeded Rows | Notes |
| --- | ---: | --- |
| `public.categories` (primary) | 9 | Uses `ON CONFLICT (slug) DO NOTHING` to preserve any pre-seeded Phase 1 categories |
| `public.categories` (subcategories) | 20 | Includes all 10 requested exam/grammar/computer collections plus category-specific subcategories |
| `public.authors` | 15 | Sample authors (`image_path = 'seed/<slug>.jpg'`) |
| `public.publishers` | 6 | Sample publishers (`logo_path = 'seed/<slug>.png'`, `.example` emails) |
| `public.books` | 20 | Balanced across all 9 categories + 10 exam/grammar collections (`status = 'published'`, synthetic SKUs `BW-SAM-001`–`BW-SAM-020`, `tax_category_id = NULL`, `hsn_code = NULL`) |
| `public.book_authors` | 22 | Author links (`primary` and `co_author` where applicable) |
| `public.book_variants` | 30 | 20 default editions + 10 secondary editions (Hardcover, Paperback, Spiral Bound, Boxed Set) |
| `public.inventory` | 30 | Matches all 30 variants (includes low-stock and out-of-stock test cases) |
| `public.stock_movements` | 29 | `'opening'` stock movements for every variant with `stock_quantity > 0` |
| `public.book_images` | 20 | Primary cover image records pointing to `bucket_name = 'book-covers'`, `storage_path = 'seed/<slug>.jpg'` |
| `public.homepage_sections` | 2 | Curated sections (`exam-essentials-2026`, `editorial-highlights`) |
| `public.homepage_section_books` | 12 | 6 books linked to each homepage section |
| `public.coupons` | 2 | Sample dev coupons (`BOOKWISE10`, `STUDY50`) |
| `public.coupon_categories` | 1 | Links `STUDY50` to `academic-learning` |

> **Intentionally omitted:** `auth.users`, `public.profiles`, `public.addresses`, `public.orders`, `public.payments`, `public.reviews`, `public.wishlists`, `public.cart_items`, `public.tax_categories`, and `public.site_settings`. Customer/order/review records depend on real `auth.users` accounts, and tax rates/HSN settings are left clean for Admin Panel configuration.

---

## 3. Book Category & Collection Coverage (20 Books)

All 9 primary categories and all 10 competitive examination / grammar / computer collections have direct book coverage:

- **Fiction (2):** Literary Fiction (`BW-SAM-001`), Mystery & Thriller (`BW-SAM-002`)
- **Literature & Classics (1):** Indian Literature (`BW-SAM-003`)
- **Non-Fiction (1):** History & Politics (`BW-SAM-004`)
- **Self-Help & Personal Growth (1):** Productivity & Habits (`BW-SAM-005`)
- **Children & Young Readers (1):** Picture Books (`BW-SAM-006`)
- **Professional & Technology (1):** Programming & AI (`BW-SAM-007`)
- **Religion & Spirituality (1):** Indian Philosophy (`BW-SAM-008`)
- **Art, Culture & Lifestyle (2):** Design & Architecture (`BW-SAM-009`), Food & Travel (`BW-SAM-010`)
- **Academic & Learning (10):**
  - `upsc-ias` (`BW-SAM-011`)
  - `neet` (`BW-SAM-012`)
  - `banking-exams` (`BW-SAM-013`)
  - `ssc` (`BW-SAM-014`)
  - `kpsc-kas` (`BW-SAM-015`)
  - `railway-exams` (`BW-SAM-016`)
  - `english-grammar` (`BW-SAM-017`)
  - `kannada-grammar` (`BW-SAM-018`)
  - `hindi-grammar` (`BW-SAM-019`)
  - `computer-knowledge` (`BW-SAM-020`)

---

## 4. Storage Buckets Used

These already exist in `database_setup.sql`:

1. `book-covers` (public read, 5 MB limit) ← `seed-assets/book-covers/*.jpg` uploaded to `seed/<filename>`
2. `author-images` (public read, 5 MB limit) ← `seed-assets/author-portraits/*.jpg` uploaded to `seed/<filename>`
3. `publisher-logos` (public read, 5 MB limit) ← `seed-assets/publisher-logos/*.png` uploaded to `seed/<filename>`

---

## 5. How to Import Data & Upload Assets

> Do not run `seed.sql` until you have reviewed it and confirmed you are targeting a development/staging Supabase project.

### Step 1: Preview the asset upload locally (optional, no network)

```bash
node supabase/seed-data/upload-assets.js --dry-run
```

### Step 2: Upload assets to Supabase Storage

Option A — Using your **Service Role Key** (recommended for CLI seeding; never commit this key):

```powershell
$env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
node supabase/seed-data/upload-assets.js
```

Option B — Signing in as your **Admin user** (satisfies Storage RLS `public.is_admin()` using `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` from `.env`):

```powershell
$env:ADMIN_EMAIL="your-admin-email@example.com"
$env:ADMIN_PASSWORD="your-admin-password"
node supabase/seed-data/upload-assets.js
```

### Step 3: Execute `seed.sql` in Supabase

1. Open your Supabase Dashboard → **SQL Editor**.
2. Paste the contents of `supabase/seed-data/seed.sql` (or run it via `psql` against your dev database).
3. Run the script.
4. Check the output of the verification `SELECT` block at the bottom of `seed.sql`.

### Step 4: Verify in the App

1. Run `npm run dev`.
2. Open the Customer Storefront (`/`) and Shop (`/shop`) to verify book covers, prices, formats, categories, and search filters.
3. Open the Admin Panel (`/admin`) to verify catalogue items, variants, opening inventory, low-stock indicators, and coupons.
