-- ============================================================================
-- BOOKWISE — COMPLETE DEVELOPMENT & TESTING SEED DATA (20 DUMMY BOOKS)
-- ============================================================================
-- Prerequisites:
--   1. database_setup.sql and phase2_customer_setup.sql must be executed.
--   2. Run `node supabase/seed-data/upload-assets.js` to upload all 20 book
--      covers, 15 author portraits, and 6 publisher logos to Supabase Storage.
-- Safety & Schema Alignment:
--   - Non-destructive & idempotent (safe to run repeatedly).
--   - Verified against database_setup.sql & phase2_customer_setup.sql:
--       * book_variants has only partial unique indexes on (sku), (isbn_10),
--         and (isbn_13), so it uses WHERE NOT EXISTS instead of ON CONFLICT.
--       * books, authors, publishers, homepage_sections, coupons,
--         stock_movements, and book_images also use WHERE NOT EXISTS guards to
--         avoid primary-key or partial-index collisions on existing data.
--       * ON CONFLICT is used only where a full PK/UNIQUE constraint exists
--         (categories.slug, book_authors(book_id, author_id),
--         inventory.variant_id, homepage_section_books(section_id, book_id),
--         coupon_categories(coupon_id, category_id)).
--   - Uses clearly synthetic sample titles, ISBNs, SKUs, and .example emails.
--   - Does NOT modify auth.users, orders, payments, or fabricate GST rates.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. CATEGORIES & SUBCATEGORIES
-- ============================================================================
-- public.categories has: slug TEXT NOT NULL UNIQUE
INSERT INTO public.categories (name, slug, description, display_order, is_active)
VALUES
  ('Fiction', 'fiction', 'Contemporary fiction, mystery, romance, fantasy, and storytelling.', 1, true),
  ('Non-Fiction', 'non-fiction', 'Biographies, history, essays, science, and real-world insights.', 2, true),
  ('Academic & Learning', 'academic-learning', 'School, university, competitive exam, grammar, and study resources.', 3, true),
  ('Self-Help & Personal Growth', 'self-help-personal-growth', 'Mindfulness, productivity, communication, and personal mastery.', 4, true),
  ('Children & Young Readers', 'children-young-readers', 'Picture books, early readers, middle grade, and young adult.', 5, true),
  ('Literature & Classics', 'literature-classics', 'Timeless classics, Indian literature, poetry, and world literature.', 6, true),
  ('Professional & Technology', 'professional-technology', 'Software engineering, business, finance, design, and leadership.', 7, true),
  ('Religion & Spirituality', 'religion-spirituality', 'Philosophy, sacred texts, spiritual traditions, and meditation.', 8, true),
  ('Art, Culture & Lifestyle', 'art-culture-lifestyle', 'Art, architecture, cooking, travel, cinema, and cultural heritage.', 9, true)
ON CONFLICT (slug) DO NOTHING;

WITH parents AS (
  SELECT id, slug FROM public.categories WHERE parent_id IS NULL
)
INSERT INTO public.categories (parent_id, name, slug, description, display_order, is_active)
SELECT p.id, sub.name, sub.slug, sub.descr, sub.ord, true
FROM parents p
JOIN (VALUES
  ('fiction', 'Literary Fiction', 'literary-fiction', 'Character-driven contemporary and regional Indian fiction.', 1),
  ('fiction', 'Mystery & Thriller', 'mystery-thriller', 'Atmospheric mysteries, crime fiction, and suspense.', 2),
  ('non-fiction', 'History & Politics', 'history-politics', 'Historical narratives, heritage, and public policy.', 2),
  ('self-help-personal-growth', 'Productivity & Habits', 'productivity-habits', 'Practical routines, focus, and personal clarity.', 1),
  ('children-young-readers', 'Picture Books', 'picture-books', 'Illustrated storybooks for young readers.', 1),
  ('literature-classics', 'Indian Literature', 'indian-literature', 'Classic Indian essays, letters, and translated works.', 1),
  ('professional-technology', 'Programming & AI', 'programming-ai', 'Software systems, cloud engineering, and computing.', 1),
  ('religion-spirituality', 'Indian Philosophy', 'indian-philosophy', 'Introductory guides to classical Indian philosophical thought.', 1),
  ('art-culture-lifestyle', 'Design & Architecture', 'design-architecture', 'Craft, architecture, and visual design traditions.', 1),
  ('art-culture-lifestyle', 'Food & Travel', 'food-travel', 'Regional culinary heritage and cultural travelogues.', 2),
  ('academic-learning', 'UPSC / IAS', 'upsc-ias', 'Prelims, Mains, and General Studies preparation books.', 4),
  ('academic-learning', 'NEET', 'neet', 'Medical entrance Biology, Physics, and Chemistry preparation.', 5),
  ('academic-learning', 'Banking Exams', 'banking-exams', 'IBPS, SBI, RBI, and insurance recruitment preparation.', 6),
  ('academic-learning', 'SSC', 'ssc', 'SSC CGL, CHSL, and multi-tasking exam guides.', 7),
  ('academic-learning', 'KPSC / KAS', 'kpsc-kas', 'Karnataka administrative service and state PSC preparation.', 8),
  ('academic-learning', 'Railway Exams', 'railway-exams', 'RRB NTPC, Group D, and railway technical recruitment guides.', 9),
  ('academic-learning', 'English Grammar', 'english-grammar', 'English grammar, composition, and usage manuals.', 10),
  ('academic-learning', 'Kannada Grammar', 'kannada-grammar', 'Kannada vyakarana, composition, and exam language guides.', 11),
  ('academic-learning', 'Hindi Grammar', 'hindi-grammar', 'Hindi vyakarana, rachana, and competitive language guides.', 12),
  ('academic-learning', 'Computer Knowledge', 'computer-knowledge', 'Computer fundamentals, digital literacy, and exam IT guides.', 13)
) AS sub(parent_slug, name, slug, descr, ord)
  ON p.slug = sub.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. AUTHORS (15 SAMPLE AUTHORS)
-- ============================================================================
WITH seed_authors(id, name, slug, biography, image_path, website_url, is_active) AS (
  VALUES
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'Meera Deshpande', 'meera-deshpande', 'Sample author profile: writes literary fiction and English composition guides from Bengaluru.', 'seed/meera-deshpande.jpg', 'https://example.com/authors/meera-deshpande', true),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'Raghavendra Nair', 'raghavendra-nair', 'Sample author profile: coastal mystery writer inspired by Kerala and Konkan towns.', 'seed/raghavendra-nair.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'Dr. Kavitha Rao', 'dr-kavitha-rao', 'Sample author profile: literary historian and science educator based in Mysuru.', 'seed/dr-kavitha-rao.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000004'::uuid, 'Siddharth Menon', 'siddharth-menon', 'Sample author profile: researches South Indian temple architecture and Vijayanagara history.', 'seed/siddharth-menon.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000005'::uuid, 'Ananya Kulkarni', 'ananya-kulkarni', 'Sample author profile: writes on mindful productivity and bilingual Hindi pedagogy.', 'seed/ananya-kulkarni.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000006'::uuid, 'Nandini Iyer', 'nandini-iyer', 'Sample author profile: children''s storyteller and picture-book creator.', 'seed/nandini-iyer.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000007'::uuid, 'Vikramaditya Joshi', 'vikramaditya-joshi', 'Sample author profile: systems engineer and technical educator specializing in distributed software.', 'seed/vikramaditya-joshi.jpg', 'https://example.com/authors/vikramaditya-joshi', true),
    ('a0000000-0000-4000-8000-000000000008'::uuid, 'Swami Pranananda', 'swami-pranananda', 'Sample author profile: teacher of classical Vedanta and contemplative philosophy.', 'seed/swami-pranananda.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000009'::uuid, 'Arjun Verma', 'arjun-verma', 'Sample author profile: architect documenting Indian timber, stone, and mud-brick crafts.', 'seed/arjun-verma.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000010'::uuid, 'Farah Siddiqui', 'farah-siddiqui', 'Sample author profile: food historian exploring Deccan and Hyderabadi culinary traditions.', 'seed/farah-siddiqui.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000011'::uuid, 'Dr. Arvind Subramanian', 'dr-arvind-subramanian', 'Sample author profile: civil services mentor and public administration author.', 'seed/dr-arvind-subramanian.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000012'::uuid, 'Prof. Harish Bhat', 'prof-harish-bhat', 'Sample author profile: senior biology and NEET curriculum specialist.', 'seed/prof-harish-bhat.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000013'::uuid, 'Rajeshwari Hegde', 'rajeshwari-hegde', 'Sample author profile: quantitative aptitude trainer for banking and insurance exams.', 'seed/rajeshwari-hegde.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000014'::uuid, 'Prashant Deshmukh', 'prashant-deshmukh', 'Sample author profile: competitive exam author for SSC and Railway recruitment.', 'seed/prashant-deshmukh.jpg', NULL::text, true),
    ('a0000000-0000-4000-8000-000000000015'::uuid, 'Dr. Basavaraj Patil', 'dr-basavaraj-patil', 'Sample author profile: Kannada linguist and KPSC/KAS faculty.', 'seed/dr-basavaraj-patil.jpg', NULL::text, true)
)
INSERT INTO public.authors (id, name, slug, biography, image_path, website_url, is_active)
SELECT sa.id, sa.name, sa.slug, sa.biography, sa.image_path, sa.website_url, sa.is_active
FROM seed_authors sa
WHERE NOT EXISTS (
  SELECT 1 FROM public.authors existing
  WHERE existing.id = sa.id OR existing.slug = sa.slug
);

-- ============================================================================
-- 3. PUBLISHERS (6 SAMPLE PUBLISHERS)
-- ============================================================================
WITH seed_publishers(id, name, slug, imprint_name, description, logo_path, contact_email, contact_phone, website_url, is_active) AS (
  VALUES
    ('20000000-0000-4000-8000-000000000001'::uuid, 'Banyan Press India', 'banyan-press-india', 'Banyan Heritage', 'Sample publisher record: independent Indian trade fiction and literary essays.', 'seed/banyan-press-india.png', 'editorial@banyanpress.example', '+91-80-0000-0101', 'https://example.com/publishers/banyan-press', true),
    ('20000000-0000-4000-8000-000000000002'::uuid, 'Deccan Literary House', 'deccan-chronicle-books', 'Deccan Classics', 'Sample publisher record: history, regional literature, philosophy, and lifestyle titles.', 'seed/deccan-chronicle-books.png', 'hello@deccanliterary.example', '+91-40-0000-0102', 'https://example.com/publishers/deccan-literary', true),
    ('20000000-0000-4000-8000-000000000003'::uuid, 'Vidyasagar Academic Press', 'vidyasagar-academic-press', 'Vidyasagar Scholar', 'Sample publisher record: national competitive exams and university reference books.', 'seed/vidyasagar-academic-press.png', 'desk@vidyasagarpress.example', '+91-11-0000-0103', 'https://example.com/publishers/vidyasagar', true),
    ('20000000-0000-4000-8000-000000000004'::uuid, 'Malnad Exam Publications', 'malnad-exam-publications', 'Malnad Study Circle', 'Sample publisher record: state PSC, banking, SSC, railway, and grammar guides.', 'seed/malnad-exam-publications.png', 'support@malnadexams.example', '+91-821-000-0104', 'https://example.com/publishers/malnad-exams', true),
    ('20000000-0000-4000-8000-000000000005'::uuid, 'Little Sparrow Books', 'little-sparrow-imprint', 'Sparrow Picture Books', 'Sample publisher record: illustrated children''s fiction and early learning.', 'seed/little-sparrow-imprint.png', 'stories@littlesparrow.example', '+91-22-0000-0105', 'https://example.com/publishers/little-sparrow', true),
    ('20000000-0000-4000-8000-000000000006'::uuid, 'Indus Tech Editions', 'indus-tech-editions', 'Indus Computing', 'Sample publisher record: software engineering, cloud systems, and computer literacy.', 'seed/indus-tech-editions.png', 'books@industech.example', '+91-20-0000-0106', 'https://example.com/publishers/indus-tech', true)
)
INSERT INTO public.publishers (id, name, slug, imprint_name, description, logo_path, contact_email, contact_phone, website_url, is_active)
SELECT sp.id, sp.name, sp.slug, sp.imprint_name, sp.description, sp.logo_path, sp.contact_email, sp.contact_phone, sp.website_url, sp.is_active
FROM seed_publishers sp
WHERE NOT EXISTS (
  SELECT 1 FROM public.publishers existing
  WHERE existing.id = sp.id OR existing.slug = sp.slug
);

-- ============================================================================
-- 4. 20 SAMPLE BOOK PRODUCTS (SYNTHETIC ISBNs & SKUs; NO INVENTED TAX RATES)
-- ============================================================================
-- public.books has UNIQUE (slug) and partial unique indexes on (isbn_10),
-- (isbn_13), and (sku); WHERE NOT EXISTS checks all of them safely and
-- resolves category, subcategory, and publisher FKs dynamically by slug.
WITH seed_books(
  id, title, slug, subtitle, description,
  isbn_10, isbn_13, sku, publisher_slug, imprint, edition, language, format,
  publication_date, publication_year, page_count,
  category_slug, subcategory_slug,
  mrp, selling_price, discount_amount, discount_percentage, weight_grams,
  status, is_featured, is_bestseller, is_new_arrival
) AS (
  VALUES
    -- 1. Fiction -> Literary Fiction
    (
      '10000000-0000-4000-8000-000000000001'::uuid,
      'The Banyan Courtyards', 'the-banyan-courtyards', 'A Novel of Coastal Karnataka',
      '[Sample Record] Spanning three generations in a rain-washed coastal town, The Banyan Courtyards follows an ancestral home as letters, recipes, and long-kept family promises resurface.',
      '0000000011', '978-93-0000-001-1', 'BW-SAM-001',
      'banyan-press-india', 'Banyan Heritage', '1st Edition', 'English', 'paperback'::public.book_format,
      '2024-08-15'::date, 2024, 348,
      'fiction', 'literary-fiction',
      499.00::numeric(12,2), 399.00::numeric(12,2), 100.00::numeric(12,2), 20.04::numeric(5,2), 380,
      'published'::public.book_status, true, true, false
    ),
    -- 2. Fiction -> Mystery & Thriller
    (
      '10000000-0000-4000-8000-000000000002'::uuid,
      'Monsoon Over Malabar', 'monsoon-over-malabar', 'A Coastal Mystery',
      '[Sample Record] When a rare maritime ledger vanishes from an old port archive during the July squalls, a retired archivist pieces together clues hidden across five coastal towns.',
      '000000002X', '978-93-0000-002-8', 'BW-SAM-002',
      'banyan-press-india', 'Banyan Heritage', '1st Edition', 'English', 'paperback'::public.book_format,
      '2025-01-10'::date, 2025, 312,
      'fiction', 'mystery-thriller',
      450.00::numeric(12,2), 360.00::numeric(12,2), 90.00::numeric(12,2), 20.00::numeric(5,2), 340,
      'published'::public.book_status, false, true, true
    ),
    -- 3. Literature & Classics -> Indian Literature
    (
      '10000000-0000-4000-8000-000000000003'::uuid,
      'Letters From Old Mysore', 'letters-from-old-mysore', 'Collected Heritage Essays',
      '[Sample Record] A curated anthology of literary correspondence, civic chronicles, and cultural reflections celebrating early twentieth-century southern India.',
      '0000000038', '978-93-0000-003-5', 'BW-SAM-003',
      'deccan-chronicle-books', 'Deccan Classics', 'Collector Edition', 'English', 'hardcover'::public.book_format,
      '2023-11-20'::date, 2023, 276,
      'literature-classics', 'indian-literature',
      695.00::numeric(12,2), 595.00::numeric(12,2), 100.00::numeric(12,2), 14.39::numeric(5,2), 510,
      'published'::public.book_status, true, false, false
    ),
    -- 4. Non-Fiction -> History & Politics
    (
      '10000000-0000-4000-8000-000000000004'::uuid,
      'The Quiet Architect of Hampi', 'the-quiet-architect-of-hampi', 'Stone, River & Empire',
      '[Sample Record] An accessible narrative history examining waterworks, stone engineering, and urban planning along the Tungabhadra river.',
      '0000000046', '978-93-0000-004-2', 'BW-SAM-004',
      'deccan-chronicle-books', 'Deccan Classics', '2nd Edition', 'English', 'hardcover'::public.book_format,
      '2024-03-05'::date, 2024, 410,
      'non-fiction', 'history-politics',
      799.00::numeric(12,2), 649.00::numeric(12,2), 150.00::numeric(12,2), 18.77::numeric(5,2), 620,
      'published'::public.book_status, true, true, false
    ),
    -- 5. Self-Help & Personal Growth -> Productivity & Habits
    (
      '10000000-0000-4000-8000-000000000005'::uuid,
      'Deep Work in Busy Cities', 'deep-work-in-busy-cities', 'Calm Focus for Modern Minds',
      '[Sample Record] Practical frameworks for protecting attention, building sustainable study and reading habits, and doing meaningful work in high-noise environments.',
      '0000000054', '978-93-0000-005-9', 'BW-SAM-005',
      'banyan-press-india', 'Banyan Heritage', 'Revised Edition', 'English', 'paperback'::public.book_format,
      '2025-02-14'::date, 2025, 240,
      'self-help-personal-growth', 'productivity-habits',
      399.00::numeric(12,2), 319.00::numeric(12,2), 80.00::numeric(12,2), 20.05::numeric(5,2), 280,
      'published'::public.book_status, false, true, true
    ),
    -- 6. Children & Young Readers -> Picture Books
    (
      '10000000-0000-4000-8000-000000000006'::uuid,
      'Adventures of Tinku the Sparrow', 'adventures-of-tinku-the-sparrow', 'Illustrated Tales for Young Readers',
      '[Sample Record] Follow Tinku across mango orchards, rooftop gardens, and monsoon puddles in a heartwarming read-aloud storybook for ages 5–9.',
      '0000000062', '978-93-0000-006-6', 'BW-SAM-006',
      'little-sparrow-imprint', 'Sparrow Picture Books', '1st Edition', 'English', 'board_book'::public.book_format,
      '2024-10-01'::date, 2024, 48,
      'children-young-readers', 'picture-books',
      299.00::numeric(12,2), 249.00::numeric(12,2), 50.00::numeric(12,2), 16.72::numeric(5,2), 260,
      'published'::public.book_status, true, false, true
    ),
    -- 7. Professional & Technology -> Programming & AI
    (
      '10000000-0000-4000-8000-000000000007'::uuid,
      'Practical Systems in Modern Cloud', 'practical-systems-in-modern-cloud', 'Resilient Architecture Patterns',
      '[Sample Record] A hands-on engineering guide covering PostgreSQL indexing, API idempotency, distributed queues, observability, and cloud deployment.',
      '0000000070', '978-93-0000-007-3', 'BW-SAM-007',
      'indus-tech-editions', 'Indus Computing', '2nd Edition', 'English', 'paperback'::public.book_format,
      '2025-01-25'::date, 2025, 464,
      'professional-technology', 'programming-ai',
      999.00::numeric(12,2), 849.00::numeric(12,2), 150.00::numeric(12,2), 15.02::numeric(5,2), 680,
      'published'::public.book_status, true, false, true
    ),
    -- 8. Religion & Spirituality -> Indian Philosophy
    (
      '10000000-0000-4000-8000-000000000008'::uuid,
      'Upanishadic Reflections for Daily Calm', 'upanishadic-reflections-for-daily-calm', 'Timeless Insights for Everyday Living',
      '[Sample Record] Clear, non-sectarian commentary introducing foundational ideas of inquiry, equanimity, and mindful reflection from classical Indian philosophy.',
      '0000000089', '978-93-0000-008-0', 'BW-SAM-008',
      'deccan-chronicle-books', 'Deccan Classics', '1st Edition', 'English', 'hardcover'::public.book_format,
      '2024-05-12'::date, 2024, 224,
      'religion-spirituality', 'indian-philosophy',
      450.00::numeric(12,2), 380.00::numeric(12,2), 70.00::numeric(12,2), 15.56::numeric(5,2), 360,
      'published'::public.book_status, false, false, false
    ),
    -- 9. Art, Culture & Lifestyle -> Design & Architecture
    (
      '10000000-0000-4000-8000-000000000009'::uuid,
      'The Clay & Timber Sketchbook', 'the-clay-and-timber-sketchbook', 'Vernacular Craft & Space',
      '[Sample Record] Measured drawings, material notes, and essays on climate-responsive Indian homes, courtyards, laterite walls, and hand-crafted timber joinery.',
      '0000000097', '978-93-0000-009-7', 'BW-SAM-009',
      'deccan-chronicle-books', 'Deccan Classics', 'Illustrated Edition', 'English', 'hardcover'::public.book_format,
      '2024-09-18'::date, 2024, 196,
      'art-culture-lifestyle', 'design-architecture',
      1299.00::numeric(12,2), 1099.00::numeric(12,2), 200.00::numeric(12,2), 15.40::numeric(5,2), 820,
      'published'::public.book_status, true, false, false
    ),
    -- 10. Art, Culture & Lifestyle -> Food & Travel
    (
      '10000000-0000-4000-8000-000000000010'::uuid,
      'Spice Routes of the Deccan', 'spice-routes-of-the-deccan', 'Kitchens, Markets & Journeys',
      '[Sample Record] A culinary travelogue tracing heirloom grains, spice bazaars, and regional home kitchens from Bidar to Vijayapura.',
      '0000000100', '978-93-0000-010-3', 'BW-SAM-010',
      'banyan-press-india', 'Banyan Heritage', '1st Edition', 'English', 'hardcover'::public.book_format,
      '2025-01-04'::date, 2025, 288,
      'art-culture-lifestyle', 'food-travel',
      899.00::numeric(12,2), 749.00::numeric(12,2), 150.00::numeric(12,2), 16.69::numeric(5,2), 640,
      'published'::public.book_status, false, false, true
    ),
    -- 11. Academic & Learning -> UPSC / IAS
    (
      '10000000-0000-4000-8000-000000000011'::uuid,
      'UPSC Civil Services Prelims & Mains Companion', 'upsc-civil-services-prelims-mains-companion', 'Integrated General Studies & CSAT Reference',
      '[Sample Record] Comprehensive structured notes covering Indian Polity, Economy, Geography, Environment, Modern History, and Mains answer-writing frameworks for UPSC / IAS aspirants.',
      '0000000119', '978-93-0000-011-0', 'BW-SAM-011',
      'vidyasagar-academic-press', 'Vidyasagar Scholar', '2026 Revised Edition', 'English', 'paperback'::public.book_format,
      '2025-11-01'::date, 2025, 860,
      'academic-learning', 'upsc-ias',
      895.00::numeric(12,2), 695.00::numeric(12,2), 200.00::numeric(12,2), 22.35::numeric(5,2), 1120,
      'published'::public.book_status, true, true, true
    ),
    -- 12. Academic & Learning -> NEET
    (
      '10000000-0000-4000-8000-000000000012'::uuid,
      'NEET UG Biology, Physics & Chemistry Mastery', 'neet-ug-biology-physics-chemistry-mastery', 'Chapter-wise Concepts & Objective Practice',
      '[Sample Record] NCERT-aligned concept summaries, formula sheets, diagrams, and topic-wise MCQs designed for NEET UG medical entrance preparation.',
      '0000000127', '978-93-0000-012-7', 'BW-SAM-012',
      'vidyasagar-academic-press', 'Vidyasagar Scholar', '2026 Edition', 'English', 'paperback'::public.book_format,
      '2025-10-15'::date, 2025, 920,
      'academic-learning', 'neet',
      950.00::numeric(12,2), 740.00::numeric(12,2), 210.00::numeric(12,2), 22.11::numeric(5,2), 1180,
      'published'::public.book_status, false, true, false
    ),
    -- 13. Academic & Learning -> Banking Exams
    (
      '10000000-0000-4000-8000-000000000013'::uuid,
      'Banking & Insurance Quantitative Aptitude Guide', 'banking-insurance-quantitative-aptitude-guide', 'IBPS PO, Clerk, SBI & RBI Practice Book',
      '[Sample Record] Speed-math techniques, data interpretation sets, reasoning drills, and banking awareness capsules tailored for IBPS, SBI, and insurance exams.',
      '0000000135', '978-93-0000-013-4', 'BW-SAM-013',
      'malnad-exam-publications', 'Malnad Study Circle', '4th Edition', 'English', 'paperback'::public.book_format,
      '2025-07-10'::date, 2025, 640,
      'academic-learning', 'banking-exams',
      595.00::numeric(12,2), 449.00::numeric(12,2), 146.00::numeric(12,2), 24.54::numeric(5,2), 780,
      'published'::public.book_status, false, true, false
    ),
    -- 14. Academic & Learning -> SSC
    (
      '10000000-0000-4000-8000-000000000014'::uuid,
      'SSC CGL & CHSL Complete Practice Manual', 'ssc-cgl-chsl-complete-practice-manual', 'Tier I & Tier II Quantitative, Reasoning & GA',
      '[Sample Record] Graded practice sets covering Quantitative Abilities, General Intelligence, English Comprehension, and General Awareness for SSC CGL, CHSL, and MTS.',
      '0000000143', '978-93-0000-014-1', 'BW-SAM-014',
      'malnad-exam-publications', 'Malnad Study Circle', '3rd Edition', 'English', 'paperback'::public.book_format,
      '2025-08-01'::date, 2025, 580,
      'academic-learning', 'ssc',
      540.00::numeric(12,2), 415.00::numeric(12,2), 125.00::numeric(12,2), 23.15::numeric(5,2), 710,
      'published'::public.book_status, false, false, false
    ),
    -- 15. Academic & Learning -> KPSC / KAS
    (
      '10000000-0000-4000-8000-000000000015'::uuid,
      'KPSC & KAS General Studies & Karnataka Profile', 'kpsc-kas-general-studies-karnataka-profile', 'Gazetted Probationers & FDA/SDA Compendium',
      '[Sample Record] Dedicated preparation guide covering Karnataka history, geography, economy, governance schemes, and KPSC / KAS Prelims & Mains model papers.',
      '0000000151', '978-93-0000-015-8', 'BW-SAM-015',
      'malnad-exam-publications', 'Malnad Study Circle', '2026 Edition', 'English', 'paperback'::public.book_format,
      '2025-09-12'::date, 2025, 520,
      'academic-learning', 'kpsc-kas',
      620.00::numeric(12,2), 490.00::numeric(12,2), 130.00::numeric(12,2), 20.97::numeric(5,2), 650,
      'published'::public.book_status, true, false, true
    ),
    -- 16. Academic & Learning -> Railway Exams
    (
      '10000000-0000-4000-8000-000000000016'::uuid,
      'RRB Railway Recruitment Exam Comprehensive Guide', 'rrb-railway-recruitment-comprehensive-guide', 'NTPC, Group D & Technical CBT Preparation',
      '[Sample Record] Complete CBT preparation manual with arithmetic, general science, reasoning, and railway GK practice papers for RRB NTPC and Group D.',
      '000000016X', '978-93-0000-016-5', 'BW-SAM-016',
      'malnad-exam-publications', 'Malnad Study Circle', '2nd Edition', 'English', 'paperback'::public.book_format,
      '2025-06-22'::date, 2025, 490,
      'academic-learning', 'railway-exams',
      480.00::numeric(12,2), 365.00::numeric(12,2), 115.00::numeric(12,2), 23.96::numeric(5,2), 610,
      'published'::public.book_status, false, false, false
    ),
    -- 17. Academic & Learning -> English Grammar
    (
      '10000000-0000-4000-8000-000000000017'::uuid,
      'Essential English Grammar & Composition', 'essential-english-grammar-composition', 'Rules, Usage, Comprehension & Précis',
      '[Sample Record] Clear explanations of tenses, clauses, voice, narration, idioms, error spotting, and formal essay writing for students and competitive exam candidates.',
      '0000000178', '978-93-0000-017-2', 'BW-SAM-017',
      'vidyasagar-academic-press', 'Vidyasagar Scholar', '5th Edition', 'English', 'paperback'::public.book_format,
      '2024-07-01'::date, 2024, 384,
      'academic-learning', 'english-grammar',
      360.00::numeric(12,2), 290.00::numeric(12,2), 70.00::numeric(12,2), 19.44::numeric(5,2), 440,
      'published'::public.book_status, false, true, false
    ),
    -- 18. Academic & Learning -> Kannada Grammar
    (
      '10000000-0000-4000-8000-000000000018'::uuid,
      'Samagra Kannada Vyakarana (Kannada Grammar)', 'samagra-kannada-vyakarana-grammar', 'Sandhi, Samasa, Alankara & Exam Practice',
      '[Sample Record] Structured guide to Kannada grammar covering Varnamale, Sandhi, Samasa, Vibhakti, Tatsama-Tadbhava, Chandas, and KPSC/FDA/SDA compulsory Kannada papers.',
      '0000000186', '978-93-0000-018-9', 'BW-SAM-018',
      'malnad-exam-publications', 'Malnad Study Circle', '3rd Edition', 'Kannada', 'paperback'::public.book_format,
      '2025-04-05'::date, 2025, 328,
      'academic-learning', 'kannada-grammar',
      340.00::numeric(12,2), 275.00::numeric(12,2), 65.00::numeric(12,2), 19.12::numeric(5,2), 390,
      'published'::public.book_status, true, false, false
    ),
    -- 19. Academic & Learning -> Hindi Grammar
    (
      '10000000-0000-4000-8000-000000000019'::uuid,
      'Saral Hindi Vyakarana Evam Rachana (Hindi Grammar)', 'saral-hindi-vyakarana-evam-rachana', 'Vyakarana, Muhavare, Patra Lekhan & Nibandh',
      '[Sample Record] Accessible guide to Hindi grammar covering Sandhi, Samas, Ras, Chhand, Alankar, vocabulary drills, and competitive exam Hindi comprehension.',
      '0000000194', '978-93-0000-019-6', 'BW-SAM-019',
      'vidyasagar-academic-press', 'Vidyasagar Scholar', '2nd Edition', 'Hindi', 'paperback'::public.book_format,
      '2025-03-18'::date, 2025, 310,
      'academic-learning', 'hindi-grammar',
      320.00::numeric(12,2), 260.00::numeric(12,2), 60.00::numeric(12,2), 18.75::numeric(5,2), 370,
      'published'::public.book_status, false, false, false
    ),
    -- 20. Academic & Learning -> Computer Knowledge
    (
      '10000000-0000-4000-8000-000000000020'::uuid,
      'Fundamentals of Computer Knowledge & Digital Literacy', 'fundamentals-of-computer-knowledge-digital-literacy', 'Hardware, OS, Networking, MS Office & Cyber Safety',
      '[Sample Record] Concise coverage of computer architecture, operating systems, spreadsheets, internet protocols, databases, and objective questions for banking, SSC, and state exams.',
      '0000000208', '978-93-0000-020-2', 'BW-SAM-020',
      'indus-tech-editions', 'Indus Computing', '3rd Edition', 'English', 'paperback'::public.book_format,
      '2025-05-09'::date, 2025, 296,
      'academic-learning', 'computer-knowledge',
      350.00::numeric(12,2), 280.00::numeric(12,2), 70.00::numeric(12,2), 20.00::numeric(5,2), 350,
      'published'::public.book_status, false, false, true
    )
)
INSERT INTO public.books (
  id, title, slug, subtitle, description,
  isbn_10, isbn_13, sku, publisher_id, imprint, edition, language, format,
  publication_date, publication_year, page_count,
  category_id, subcategory_id, tax_category_id, hsn_code,
  mrp, selling_price, discount_amount, discount_percentage, weight_grams,
  status, is_featured, is_bestseller, is_new_arrival
)
SELECT
  sb.id, sb.title, sb.slug, sb.subtitle, sb.description,
  sb.isbn_10, sb.isbn_13, sb.sku, pub.id, sb.imprint, sb.edition, sb.language, sb.format,
  sb.publication_date, sb.publication_year, sb.page_count,
  cat.id, subcat.id, NULL::uuid, NULL::text,
  sb.mrp, sb.selling_price, sb.discount_amount, sb.discount_percentage, sb.weight_grams,
  sb.status, sb.is_featured, sb.is_bestseller, sb.is_new_arrival
FROM seed_books sb
JOIN public.categories cat ON cat.slug = sb.category_slug
LEFT JOIN public.categories subcat ON subcat.slug = sb.subcategory_slug
LEFT JOIN public.publishers pub ON pub.slug = sb.publisher_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.books existing
  WHERE existing.id = sb.id
     OR existing.slug = sb.slug
     OR (sb.sku IS NOT NULL AND existing.sku = sb.sku)
     OR (sb.isbn_10 IS NOT NULL AND existing.isbn_10 = sb.isbn_10)
     OR (sb.isbn_13 IS NOT NULL AND existing.isbn_13 = sb.isbn_13)
);

-- ============================================================================
-- 5. BOOK <-> AUTHOR RELATIONSHIPS
-- ============================================================================
-- public.book_authors has: UNIQUE (book_id, author_id)
WITH seed_book_authors(book_slug, author_slug, author_role, display_order) AS (
  VALUES
    ('the-banyan-courtyards', 'meera-deshpande', 'Author', 0),
    ('monsoon-over-malabar', 'raghavendra-nair', 'Author', 0),
    ('letters-from-old-mysore', 'dr-kavitha-rao', 'Editor', 0),
    ('the-quiet-architect-of-hampi', 'siddharth-menon', 'Author', 0),
    ('deep-work-in-busy-cities', 'ananya-kulkarni', 'Author', 0),
    ('adventures-of-tinku-the-sparrow', 'nandini-iyer', 'Author', 0),
    ('practical-systems-in-modern-cloud', 'vikramaditya-joshi', 'Author', 0),
    ('upanishadic-reflections-for-daily-calm', 'swami-pranananda', 'Author', 0),
    ('the-clay-and-timber-sketchbook', 'arjun-verma', 'Author', 0),
    ('spice-routes-of-the-deccan', 'farah-siddiqui', 'Author', 0),
    ('upsc-civil-services-prelims-mains-companion', 'dr-arvind-subramanian', 'Lead Author', 0),
    ('upsc-civil-services-prelims-mains-companion', 'meera-deshpande', 'Co-Author', 1),
    ('neet-ug-biology-physics-chemistry-mastery', 'prof-harish-bhat', 'Lead Author', 0),
    ('neet-ug-biology-physics-chemistry-mastery', 'dr-kavitha-rao', 'Co-Author', 1),
    ('banking-insurance-quantitative-aptitude-guide', 'rajeshwari-hegde', 'Author', 0),
    ('ssc-cgl-chsl-complete-practice-manual', 'prashant-deshmukh', 'Author', 0),
    ('kpsc-kas-general-studies-karnataka-profile', 'dr-basavaraj-patil', 'Author', 0),
    ('rrb-railway-recruitment-comprehensive-guide', 'prashant-deshmukh', 'Author', 0),
    ('essential-english-grammar-composition', 'meera-deshpande', 'Author', 0),
    ('samagra-kannada-vyakarana-grammar', 'dr-basavaraj-patil', 'Author', 0),
    ('saral-hindi-vyakarana-evam-rachana', 'ananya-kulkarni', 'Author', 0),
    ('fundamentals-of-computer-knowledge-digital-literacy', 'vikramaditya-joshi', 'Author', 0)
)
INSERT INTO public.book_authors (book_id, author_id, author_role, display_order)
SELECT b.id, a.id, sba.author_role, sba.display_order
FROM seed_book_authors sba
JOIN public.books b ON b.slug = sba.book_slug
JOIN public.authors a ON a.slug = sba.author_slug
ON CONFLICT (book_id, author_id) DO NOTHING;

-- ============================================================================
-- 6. BOOK VARIANTS / EDITIONS (30 VARIANTS: 20 DEFAULT + 10 HARDCOVER/ALT)
-- ============================================================================
-- IMPORTANT: In database_setup.sql, book_variants has NO full UNIQUE(sku)
-- constraint — only partial unique indexes (book_variants_sku_unique_idx,
-- book_variants_isbn10_unique_idx, book_variants_isbn13_unique_idx).
-- Therefore we use WHERE NOT EXISTS instead of ON CONFLICT (sku) to avoid 42P10.
WITH seed_variants(
  id, book_slug, variant_title, format, edition, language, isbn_10, isbn_13, sku,
  mrp, selling_price, discount_amount, discount_percentage, weight_grams, is_default, is_active
) AS (
  VALUES
    -- Default variants for all 20 books
    ('30000000-0000-4000-8000-000000000001'::uuid, 'the-banyan-courtyards', 'Paperback — 1st Edition', 'paperback'::public.book_format, '1st Edition', 'English', '0001000011', '978-93-0001-001-8', 'BW-SAM-001-PB', 499.00::numeric(12,2), 399.00::numeric(12,2), 100.00::numeric(12,2), 20.04::numeric(5,2), 380, true, true),
    ('30000000-0000-4000-8000-000000000002'::uuid, 'monsoon-over-malabar', 'Paperback — 1st Edition', 'paperback'::public.book_format, '1st Edition', 'English', '000100002X', '978-93-0001-002-5', 'BW-SAM-002-PB', 450.00::numeric(12,2), 360.00::numeric(12,2), 90.00::numeric(12,2), 20.00::numeric(5,2), 340, true, true),
    ('30000000-0000-4000-8000-000000000003'::uuid, 'letters-from-old-mysore', 'Hardcover — Collector Edition', 'hardcover'::public.book_format, 'Collector Edition', 'English', '0001000038', '978-93-0001-003-2', 'BW-SAM-003-HC', 695.00::numeric(12,2), 595.00::numeric(12,2), 100.00::numeric(12,2), 14.39::numeric(5,2), 510, true, true),
    ('30000000-0000-4000-8000-000000000004'::uuid, 'the-quiet-architect-of-hampi', 'Hardcover — 2nd Edition', 'hardcover'::public.book_format, '2nd Edition', 'English', '0001000046', '978-93-0001-004-9', 'BW-SAM-004-HC', 799.00::numeric(12,2), 649.00::numeric(12,2), 150.00::numeric(12,2), 18.77::numeric(5,2), 620, true, true),
    ('30000000-0000-4000-8000-000000000005'::uuid, 'deep-work-in-busy-cities', 'Paperback — Revised Edition', 'paperback'::public.book_format, 'Revised Edition', 'English', '0001000054', '978-93-0001-005-6', 'BW-SAM-005-PB', 399.00::numeric(12,2), 319.00::numeric(12,2), 80.00::numeric(12,2), 20.05::numeric(5,2), 280, true, true),
    ('30000000-0000-4000-8000-000000000006'::uuid, 'adventures-of-tinku-the-sparrow', 'Board Book — 1st Edition', 'board_book'::public.book_format, '1st Edition', 'English', '0001000062', '978-93-0001-006-3', 'BW-SAM-006-BB', 299.00::numeric(12,2), 249.00::numeric(12,2), 50.00::numeric(12,2), 16.72::numeric(5,2), 260, true, true),
    ('30000000-0000-4000-8000-000000000007'::uuid, 'practical-systems-in-modern-cloud', 'Paperback — 2nd Edition', 'paperback'::public.book_format, '2nd Edition', 'English', '0001000070', '978-93-0001-007-0', 'BW-SAM-007-PB', 999.00::numeric(12,2), 849.00::numeric(12,2), 150.00::numeric(12,2), 15.02::numeric(5,2), 680, true, true),
    ('30000000-0000-4000-8000-000000000008'::uuid, 'upanishadic-reflections-for-daily-calm', 'Hardcover — 1st Edition', 'hardcover'::public.book_format, '1st Edition', 'English', '0001000089', '978-93-0001-008-7', 'BW-SAM-008-HC', 450.00::numeric(12,2), 380.00::numeric(12,2), 70.00::numeric(12,2), 15.56::numeric(5,2), 360, true, true),
    ('30000000-0000-4000-8000-000000000009'::uuid, 'the-clay-and-timber-sketchbook', 'Hardcover — Illustrated Edition', 'hardcover'::public.book_format, 'Illustrated Edition', 'English', '0001000097', '978-93-0001-009-4', 'BW-SAM-009-HC', 1299.00::numeric(12,2), 1099.00::numeric(12,2), 200.00::numeric(12,2), 15.40::numeric(5,2), 820, true, true),
    ('30000000-0000-4000-8000-000000000010'::uuid, 'spice-routes-of-the-deccan', 'Hardcover — 1st Edition', 'hardcover'::public.book_format, '1st Edition', 'English', '0001000100', '978-93-0001-010-0', 'BW-SAM-010-HC', 899.00::numeric(12,2), 749.00::numeric(12,2), 150.00::numeric(12,2), 16.69::numeric(5,2), 640, true, true),
    ('30000000-0000-4000-8000-000000000011'::uuid, 'upsc-civil-services-prelims-mains-companion', 'Paperback — 2026 Revised Edition', 'paperback'::public.book_format, '2026 Revised Edition', 'English', '0001000119', '978-93-0001-011-7', 'BW-SAM-011-PB', 895.00::numeric(12,2), 695.00::numeric(12,2), 200.00::numeric(12,2), 22.35::numeric(5,2), 1120, true, true),
    ('30000000-0000-4000-8000-000000000012'::uuid, 'neet-ug-biology-physics-chemistry-mastery', 'Paperback — 2026 Edition', 'paperback'::public.book_format, '2026 Edition', 'English', '0001000127', '978-93-0001-012-4', 'BW-SAM-012-PB', 950.00::numeric(12,2), 740.00::numeric(12,2), 210.00::numeric(12,2), 22.11::numeric(5,2), 1180, true, true),
    ('30000000-0000-4000-8000-000000000013'::uuid, 'banking-insurance-quantitative-aptitude-guide', 'Paperback — 4th Edition', 'paperback'::public.book_format, '4th Edition', 'English', '0001000135', '978-93-0001-013-1', 'BW-SAM-013-PB', 595.00::numeric(12,2), 449.00::numeric(12,2), 146.00::numeric(12,2), 24.54::numeric(5,2), 780, true, true),
    ('30000000-0000-4000-8000-000000000014'::uuid, 'ssc-cgl-chsl-complete-practice-manual', 'Paperback — 3rd Edition', 'paperback'::public.book_format, '3rd Edition', 'English', '0001000143', '978-93-0001-014-8', 'BW-SAM-014-PB', 540.00::numeric(12,2), 415.00::numeric(12,2), 125.00::numeric(12,2), 23.15::numeric(5,2), 710, true, true),
    ('30000000-0000-4000-8000-000000000015'::uuid, 'kpsc-kas-general-studies-karnataka-profile', 'Paperback — 2026 Edition', 'paperback'::public.book_format, '2026 Edition', 'English', '0001000151', '978-93-0001-015-5', 'BW-SAM-015-PB', 620.00::numeric(12,2), 490.00::numeric(12,2), 130.00::numeric(12,2), 20.97::numeric(5,2), 650, true, true),
    ('30000000-0000-4000-8000-000000000016'::uuid, 'rrb-railway-recruitment-comprehensive-guide', 'Paperback — 2nd Edition', 'paperback'::public.book_format, '2nd Edition', 'English', '000100016X', '978-93-0001-016-2', 'BW-SAM-016-PB', 480.00::numeric(12,2), 365.00::numeric(12,2), 115.00::numeric(12,2), 23.96::numeric(5,2), 610, true, true),
    ('30000000-0000-4000-8000-000000000017'::uuid, 'essential-english-grammar-composition', 'Paperback — 5th Edition', 'paperback'::public.book_format, '5th Edition', 'English', '0001000178', '978-93-0001-017-9', 'BW-SAM-017-PB', 360.00::numeric(12,2), 290.00::numeric(12,2), 70.00::numeric(12,2), 19.44::numeric(5,2), 440, true, true),
    ('30000000-0000-4000-8000-000000000018'::uuid, 'samagra-kannada-vyakarana-grammar', 'Paperback — 3rd Edition', 'paperback'::public.book_format, '3rd Edition', 'Kannada', '0001000186', '978-93-0001-018-6', 'BW-SAM-018-PB', 340.00::numeric(12,2), 275.00::numeric(12,2), 65.00::numeric(12,2), 19.12::numeric(5,2), 390, true, true),
    ('30000000-0000-4000-8000-000000000019'::uuid, 'saral-hindi-vyakarana-evam-rachana', 'Paperback — 2nd Edition', 'paperback'::public.book_format, '2nd Edition', 'Hindi', '0001000194', '978-93-0001-019-3', 'BW-SAM-019-PB', 320.00::numeric(12,2), 260.00::numeric(12,2), 60.00::numeric(12,2), 18.75::numeric(5,2), 370, true, true),
    ('30000000-0000-4000-8000-000000000020'::uuid, 'fundamentals-of-computer-knowledge-digital-literacy', 'Paperback — 3rd Edition', 'paperback'::public.book_format, '3rd Edition', 'English', '0001000208', '978-93-0001-020-9', 'BW-SAM-020-PB', 350.00::numeric(12,2), 280.00::numeric(12,2), 70.00::numeric(12,2), 20.00::numeric(5,2), 350, true, true),

    -- Additional Hardcover / Spiral / Box Set Editions (10 books)
    ('30000000-0000-4000-8000-000000000101'::uuid, 'the-banyan-courtyards', 'Hardcover — Collector Edition', 'hardcover'::public.book_format, 'Collector Edition', 'English', '0002000018', '978-93-0002-001-5', 'BW-SAM-001-HC', 750.00::numeric(12,2), 625.00::numeric(12,2), 125.00::numeric(12,2), 16.67::numeric(5,2), 560, false, true),
    ('30000000-0000-4000-8000-000000000102'::uuid, 'monsoon-over-malabar', 'Hardcover — 1st Edition', 'hardcover'::public.book_format, '1st Edition', 'English', '0002000026', '978-93-0002-002-2', 'BW-SAM-002-HC', 690.00::numeric(12,2), 580.00::numeric(12,2), 110.00::numeric(12,2), 15.94::numeric(5,2), 520, false, true),
    ('30000000-0000-4000-8000-000000000103'::uuid, 'letters-from-old-mysore', 'Paperback — Trade Edition', 'paperback'::public.book_format, 'Trade Edition', 'English', '0002000034', '978-93-0002-003-9', 'BW-SAM-003-PB', 495.00::numeric(12,2), 420.00::numeric(12,2), 75.00::numeric(12,2), 15.15::numeric(5,2), 350, false, true),
    ('30000000-0000-4000-8000-000000000104'::uuid, 'the-quiet-architect-of-hampi', 'Paperback — Student Edition', 'paperback'::public.book_format, 'Student Edition', 'English', '0002000042', '978-93-0002-004-6', 'BW-SAM-004-PB', 550.00::numeric(12,2), 460.00::numeric(12,2), 90.00::numeric(12,2), 16.36::numeric(5,2), 450, false, true),
    ('30000000-0000-4000-8000-000000000105'::uuid, 'deep-work-in-busy-cities', 'Hardcover — Gift Edition', 'hardcover'::public.book_format, 'Gift Edition', 'English', '0002000050', '978-93-0002-005-3', 'BW-SAM-005-HC', 599.00::numeric(12,2), 499.00::numeric(12,2), 100.00::numeric(12,2), 16.69::numeric(5,2), 430, false, true),
    ('30000000-0000-4000-8000-000000000107'::uuid, 'practical-systems-in-modern-cloud', 'Hardcover — Reference Edition', 'hardcover'::public.book_format, '2nd Edition', 'English', '0002000077', '978-93-0002-007-7', 'BW-SAM-007-HC', 1399.00::numeric(12,2), 1199.00::numeric(12,2), 200.00::numeric(12,2), 14.30::numeric(5,2), 890, false, true),
    ('30000000-0000-4000-8000-000000000111'::uuid, 'upsc-civil-services-prelims-mains-companion', 'Box Set — Prelims + Mains Vol 1 & 2', 'box_set'::public.book_format, '2026 Box Set', 'English', '0002000115', '978-93-0002-011-4', 'BW-SAM-011-BOX', 1490.00::numeric(12,2), 1190.00::numeric(12,2), 300.00::numeric(12,2), 20.13::numeric(5,2), 1850, false, true),
    ('30000000-0000-4000-8000-000000000112'::uuid, 'neet-ug-biology-physics-chemistry-mastery', 'Spiral Bound — Workbook Edition', 'spiral_bound'::public.book_format, '2026 Workbook', 'English', '0002000123', '978-93-0002-012-1', 'BW-SAM-012-SP', 1150.00::numeric(12,2), 920.00::numeric(12,2), 230.00::numeric(12,2), 20.00::numeric(5,2), 1320, false, true),
    ('30000000-0000-4000-8000-000000000117'::uuid, 'essential-english-grammar-composition', 'Hardcover — Library Edition', 'hardcover'::public.book_format, '5th Edition', 'English', '0002000174', '978-93-0002-017-6', 'BW-SAM-017-HC', 560.00::numeric(12,2), 470.00::numeric(12,2), 90.00::numeric(12,2), 16.07::numeric(5,2), 610, false, true),
    ('30000000-0000-4000-8000-000000000118'::uuid, 'samagra-kannada-vyakarana-grammar', 'Hardcover — Desk Reference', 'hardcover'::public.book_format, '3rd Edition', 'Kannada', '0002000182', '978-93-0002-018-3', 'BW-SAM-018-HC', 520.00::numeric(12,2), 430.00::numeric(12,2), 90.00::numeric(12,2), 17.31::numeric(5,2), 560, false, true)
)
INSERT INTO public.book_variants (
  id, book_id, variant_title, format, edition, language, isbn_10, isbn_13, sku,
  mrp, selling_price, discount_amount, discount_percentage, weight_grams, is_default, is_active
)
SELECT
  sv.id, b.id, sv.variant_title, sv.format, sv.edition, sv.language, sv.isbn_10, sv.isbn_13, sv.sku,
  sv.mrp, sv.selling_price, sv.discount_amount, sv.discount_percentage, sv.weight_grams, sv.is_default, sv.is_active
FROM seed_variants sv
JOIN public.books b ON b.slug = sv.book_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.book_variants existing
  WHERE existing.id = sv.id
     OR existing.sku = sv.sku
     OR (sv.isbn_10 IS NOT NULL AND existing.isbn_10 = sv.isbn_10)
     OR (sv.isbn_13 IS NOT NULL AND existing.isbn_13 = sv.isbn_13)
);

-- ============================================================================
-- 7. INVENTORY & OPENING STOCK MOVEMENTS (30 INVENTORY ROWS, 29 MOVEMENTS)
-- ============================================================================
-- public.inventory has: variant_id UUID NOT NULL UNIQUE
WITH seed_inv(variant_sku, qty, threshold) AS (
  VALUES
    ('BW-SAM-001-PB', 45, 5),
    ('BW-SAM-002-PB', 36, 5),
    ('BW-SAM-003-HC', 22, 5),
    ('BW-SAM-004-HC', 18, 5),
    ('BW-SAM-005-PB', 54, 8),
    ('BW-SAM-006-BB', 40, 5),
    ('BW-SAM-007-PB', 28, 5),
    ('BW-SAM-008-HC', 24, 5),
    ('BW-SAM-009-HC', 3, 5),   -- Low-stock test item
    ('BW-SAM-010-HC', 19, 5),
    ('BW-SAM-011-PB', 80, 10),
    ('BW-SAM-012-PB', 65, 10),
    ('BW-SAM-013-PB', 52, 8),
    ('BW-SAM-014-PB', 48, 8),
    ('BW-SAM-015-PB', 42, 6),
    ('BW-SAM-016-PB', 39, 6),
    ('BW-SAM-017-PB', 70, 10),
    ('BW-SAM-018-PB', 44, 6),
    ('BW-SAM-019-PB', 35, 6),
    ('BW-SAM-020-PB', 58, 8),
    ('BW-SAM-001-HC', 12, 4),
    ('BW-SAM-002-HC', 10, 4),
    ('BW-SAM-003-PB', 25, 5),
    ('BW-SAM-004-PB', 30, 5),
    ('BW-SAM-005-HC', 0, 5),   -- Out-of-stock variant test
    ('BW-SAM-007-HC', 14, 4),
    ('BW-SAM-011-BOX', 20, 5),
    ('BW-SAM-012-SP', 4, 5),   -- Low-stock variant test
    ('BW-SAM-017-HC', 16, 4),
    ('BW-SAM-018-HC', 15, 4)
)
INSERT INTO public.inventory (book_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
SELECT bv.book_id, bv.id, si.qty, 0, si.threshold
FROM seed_inv si
JOIN public.book_variants bv ON bv.sku = si.variant_sku
ON CONFLICT (variant_id) DO NOTHING;

INSERT INTO public.stock_movements (
  book_id, variant_id, previous_quantity, quantity_changed, new_quantity,
  movement_type, reason, reference_type
)
SELECT
  i.book_id, i.variant_id, 0, i.stock_quantity, i.stock_quantity,
  'opening'::public.stock_movement_type, 'Initial development seed opening stock', 'seed_data'
FROM public.inventory i
JOIN public.book_variants bv ON bv.id = i.variant_id
WHERE bv.sku LIKE 'BW-SAM-%'
  AND i.stock_quantity > 0
  AND NOT EXISTS (
    SELECT 1 FROM public.stock_movements sm
    WHERE sm.variant_id = i.variant_id AND sm.movement_type = 'opening'
  );

-- ============================================================================
-- 8. BOOK IMAGES (20 UNIQUE COVER IMAGES IN `book-covers` BUCKET)
-- ============================================================================
WITH seed_imgs(book_slug, storage_path, alt_text) AS (
  VALUES
    ('the-banyan-courtyards', 'seed/the-banyan-courtyards.jpg', 'The Banyan Courtyards — Sample Book Cover'),
    ('monsoon-over-malabar', 'seed/monsoon-over-malabar.jpg', 'Monsoon Over Malabar — Sample Book Cover'),
    ('letters-from-old-mysore', 'seed/letters-from-old-mysore.jpg', 'Letters From Old Mysore — Sample Book Cover'),
    ('the-quiet-architect-of-hampi', 'seed/the-quiet-architect-of-hampi.jpg', 'The Quiet Architect of Hampi — Sample Book Cover'),
    ('deep-work-in-busy-cities', 'seed/deep-work-in-busy-cities.jpg', 'Deep Work in Busy Cities — Sample Book Cover'),
    ('adventures-of-tinku-the-sparrow', 'seed/adventures-of-tinku-the-sparrow.jpg', 'Adventures of Tinku the Sparrow — Sample Book Cover'),
    ('practical-systems-in-modern-cloud', 'seed/practical-systems-in-modern-cloud.jpg', 'Practical Systems in Modern Cloud — Sample Book Cover'),
    ('upanishadic-reflections-for-daily-calm', 'seed/upanishadic-reflections-for-daily-calm.jpg', 'Upanishadic Reflections for Daily Calm — Sample Book Cover'),
    ('the-clay-and-timber-sketchbook', 'seed/the-clay-and-timber-sketchbook.jpg', 'The Clay & Timber Sketchbook — Sample Book Cover'),
    ('spice-routes-of-the-deccan', 'seed/spice-routes-of-the-deccan.jpg', 'Spice Routes of the Deccan — Sample Book Cover'),
    ('upsc-civil-services-prelims-mains-companion', 'seed/upsc-civil-services-prelims-mains-companion.jpg', 'UPSC Civil Services Prelims & Mains Companion — Sample Book Cover'),
    ('neet-ug-biology-physics-chemistry-mastery', 'seed/neet-ug-biology-physics-chemistry-mastery.jpg', 'NEET UG Biology, Physics & Chemistry Mastery — Sample Book Cover'),
    ('banking-insurance-quantitative-aptitude-guide', 'seed/banking-insurance-quantitative-aptitude-guide.jpg', 'Banking & Insurance Quantitative Aptitude Guide — Sample Book Cover'),
    ('ssc-cgl-chsl-complete-practice-manual', 'seed/ssc-cgl-chsl-complete-practice-manual.jpg', 'SSC CGL & CHSL Complete Practice Manual — Sample Book Cover'),
    ('kpsc-kas-general-studies-karnataka-profile', 'seed/kpsc-kas-general-studies-karnataka-profile.jpg', 'KPSC & KAS General Studies & Karnataka Profile — Sample Book Cover'),
    ('rrb-railway-recruitment-comprehensive-guide', 'seed/rrb-railway-recruitment-comprehensive-guide.jpg', 'RRB Railway Recruitment Exam Comprehensive Guide — Sample Book Cover'),
    ('essential-english-grammar-composition', 'seed/essential-english-grammar-composition.jpg', 'Essential English Grammar & Composition — Sample Book Cover'),
    ('samagra-kannada-vyakarana-grammar', 'seed/samagra-kannada-vyakarana-grammar.jpg', 'Samagra Kannada Vyakarana (Kannada Grammar) — Sample Book Cover'),
    ('saral-hindi-vyakarana-evam-rachana', 'seed/saral-hindi-vyakarana-evam-rachana.jpg', 'Saral Hindi Vyakarana Evam Rachana (Hindi Grammar) — Sample Book Cover'),
    ('fundamentals-of-computer-knowledge-digital-literacy', 'seed/fundamentals-of-computer-knowledge-digital-literacy.jpg', 'Fundamentals of Computer Knowledge & Digital Literacy — Sample Book Cover')
)
INSERT INTO public.book_images (book_id, bucket_name, storage_path, alt_text, sort_order, is_primary)
SELECT b.id, 'book-covers', s.storage_path, s.alt_text, 0, true
FROM seed_imgs s
JOIN public.books b ON b.slug = s.book_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.book_images bi
  WHERE bi.book_id = b.id AND bi.storage_path = s.storage_path
);

-- ============================================================================
-- 9. HOMEPAGE CURATED SECTIONS & SAMPLE PROMO COUPONS
-- ============================================================================
WITH seed_sections(id, section_type, title, subtitle, eyebrow, display_order, max_items, is_active) AS (
  VALUES
    ('40000000-0000-4000-8000-000000000001'::uuid, 'featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'UPSC, NEET, KPSC/KAS, Banking, SSC, Railway, Language Grammar & Computer Knowledge.', 'Study & Exam Prep', 1, 6, true),
    ('40000000-0000-4000-8000-000000000002'::uuid, 'editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'Thoughtful fiction, history, design, and classics curated for Indian readers.', 'Curated Shelf', 2, 6, true)
)
INSERT INTO public.homepage_sections (id, section_type, title, subtitle, eyebrow, display_order, max_items, is_active)
SELECT ss.id, ss.section_type, ss.title, ss.subtitle, ss.eyebrow, ss.display_order, ss.max_items, ss.is_active
FROM seed_sections ss
WHERE NOT EXISTS (
  SELECT 1 FROM public.homepage_sections existing
  WHERE existing.id = ss.id
     OR (existing.section_type = ss.section_type AND existing.title = ss.title)
);

-- public.homepage_section_books has: PRIMARY KEY (section_id, book_id)
WITH seed_section_books(section_type, section_title, book_slug, display_order) AS (
  VALUES
    ('featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'upsc-civil-services-prelims-mains-companion', 0),
    ('featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'neet-ug-biology-physics-chemistry-mastery', 1),
    ('featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'kpsc-kas-general-studies-karnataka-profile', 2),
    ('featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'banking-insurance-quantitative-aptitude-guide', 3),
    ('featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'samagra-kannada-vyakarana-grammar', 4),
    ('featured_books'::public.homepage_section_type, 'Competitive Examination & Grammar Essentials', 'fundamentals-of-computer-knowledge-digital-literacy', 5),
    ('editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'the-banyan-courtyards', 0),
    ('editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'letters-from-old-mysore', 1),
    ('editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'the-quiet-architect-of-hampi', 2),
    ('editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'adventures-of-tinku-the-sparrow', 3),
    ('editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'practical-systems-in-modern-cloud', 4),
    ('editorial_story'::public.homepage_section_type, 'Editor''s Literary & Heritage Picks', 'the-clay-and-timber-sketchbook', 5)
)
INSERT INTO public.homepage_section_books (section_id, book_id, display_order)
SELECT hs.id, b.id, ssb.display_order
FROM seed_section_books ssb
JOIN public.homepage_sections hs ON hs.section_type = ssb.section_type AND hs.title = ssb.section_title
JOIN public.books b ON b.slug = ssb.book_slug
ON CONFLICT (section_id, book_id) DO NOTHING;

WITH seed_coupons(
  id, code, description, discount_type, discount_value, min_order_value, max_discount_amount,
  usage_limit, per_customer_limit, applies_to_all, is_active
) AS (
  VALUES
    ('50000000-0000-4000-8000-000000000001'::uuid, 'BOOKWISE10', '[Sample Dev Promo] 10% off orders ₹499 and above (max ₹150).', 'percentage'::public.discount_type, 10.00::numeric(12,2), 499.00::numeric(12,2), 150.00::numeric(12,2), 500, 3, true, true),
    ('50000000-0000-4000-8000-000000000002'::uuid, 'STUDY50', '[Sample Dev Promo] Flat ₹50 off Academic & Learning books on orders ₹399+.', 'fixed'::public.discount_type, 50.00::numeric(12,2), 399.00::numeric(12,2), NULL::numeric(12,2), 500, 3, false, true)
)
INSERT INTO public.coupons (
  id, code, description, discount_type, discount_value, min_order_value, max_discount_amount,
  usage_limit, per_customer_limit, applies_to_all, is_active
)
SELECT
  sc.id, sc.code, sc.description, sc.discount_type, sc.discount_value, sc.min_order_value,
  sc.max_discount_amount, sc.usage_limit, sc.per_customer_limit, sc.applies_to_all, sc.is_active
FROM seed_coupons sc
WHERE NOT EXISTS (
  SELECT 1 FROM public.coupons existing
  WHERE existing.id = sc.id OR existing.code = sc.code
);

-- public.coupon_categories has: PRIMARY KEY (coupon_id, category_id)
INSERT INTO public.coupon_categories (coupon_id, category_id)
SELECT c.id, cat.id
FROM public.coupons c
JOIN public.categories cat ON cat.slug = 'academic-learning'
WHERE c.code = 'STUDY50'
ON CONFLICT (coupon_id, category_id) DO NOTHING;

COMMIT;

-- ============================================================================
-- 10. POST-SEED VERIFICATION QUERIES
-- ============================================================================
SELECT COUNT(*) AS seeded_books FROM public.books WHERE sku LIKE 'BW-SAM-%';
SELECT COUNT(*) AS seeded_variants FROM public.book_variants WHERE sku LIKE 'BW-SAM-%';
SELECT COUNT(*) AS seeded_inventory FROM public.inventory i JOIN public.book_variants bv ON bv.id = i.variant_id WHERE bv.sku LIKE 'BW-SAM-%';
SELECT COUNT(*) AS seeded_book_images FROM public.book_images WHERE storage_path LIKE 'seed/%';
SELECT COUNT(*) AS seeded_authors FROM public.authors WHERE image_path LIKE 'seed/%';
SELECT COUNT(*) AS seeded_publishers FROM public.publishers WHERE logo_path LIKE 'seed/%';
