import { requireSupabase, supabase } from '@/lib/supabaseClient';

export const BOOK_CARD_SELECT = `
  id, title, slug, subtitle, language, format, edition, isbn_13, isbn_10,
  mrp, selling_price, discount_amount, discount_percentage, discount_valid_from, discount_valid_until,
  is_featured, is_bestseller, is_new_arrival, status, created_at,
  category_id, subcategory_id, publisher_id,
  category:categories!books_category_id_fkey(id, name, slug),
  subcategory:categories!books_subcategory_id_fkey(id, name, slug),
  publisher:publishers(id, name, slug, imprint_name),
  book_authors(author_role, display_order, author:authors(id, name, slug)),
  book_variants(
    id, variant_title, format, edition, language, isbn_13, isbn_10, sku,
    mrp, selling_price, discount_amount, discount_percentage, discount_valid_from, discount_valid_until,
    is_default, is_active,
    inventory(stock_quantity, reserved_quantity)
  ),
  book_images(id, bucket_name, storage_path, alt_text, sort_order, is_primary)
`;

export function isDiscountCurrentlyValid(item) {
  if (!item) return false;
  const now = Date.now();
  if (item.discount_valid_from && new Date(item.discount_valid_from).getTime() > now) return false;
  if (item.discount_valid_until && new Date(item.discount_valid_until).getTime() < now) return false;
  return true;
}

export function getEffectivePriceInfo(source) {
  const mrp = Number(source?.mrp || 0);
  const selling = Number(source?.selling_price || 0);
  const validDiscount = isDiscountCurrentlyValid(source);
  const effectivePrice = validDiscount ? selling : mrp > 0 ? mrp : selling;
  const hasDiscount = mrp > effectivePrice && effectivePrice >= 0;
  const discountPct = hasDiscount ? Math.round(((mrp - effectivePrice) / mrp) * 100) : 0;
  return { mrp, effectivePrice, hasDiscount, discountPct };
}

export function getVariantAvailableStock(variant) {
  const inv = Array.isArray(variant?.inventory) ? variant.inventory[0] : variant?.inventory;
  if (!inv) return 0;
  return Math.max(0, Number(inv.stock_quantity || 0) - Number(inv.reserved_quantity || 0));
}

export function enrichPublishedBook(book, ratingMap = {}) {
  const activeVariants = (book.book_variants || []).filter((v) => v.is_active !== false);
  const defaultVariant = activeVariants.find((v) => v.is_default) || activeVariants[0] || null;
  const totalAvailableStock = activeVariants.reduce((sum, v) => sum + getVariantAvailableStock(v), 0);
  const images = [...(book.book_images || [])].sort((a, b) => a.sort_order - b.sort_order);
  const primaryImage = images.find((i) => i.is_primary) || images[0] || null;
  const authors = [...(book.book_authors || [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((ba) => ba.author)
    .filter(Boolean);
  const priceSource = defaultVariant || book;
  const pricing = getEffectivePriceInfo(priceSource);
  const ratingStats = ratingMap[book.id] || { average: 0, count: 0 };

  return {
    ...book,
    activeVariants,
    defaultVariant,
    totalAvailableStock,
    images,
    primaryImage,
    authors,
    authorNames: authors.map((a) => a.name).join(', '),
    pricing,
    ratingAverage: ratingStats.average,
    ratingCount: ratingStats.count,
  };
}

export async function fetchRatingMapForBooks(bookIds) {
  if (!supabase || !bookIds?.length) return {};
  const { data, error } = await supabase
    .from('reviews')
    .select('book_id, rating')
    .eq('status', 'approved')
    .in('book_id', bookIds);
  if (error || !data) return {};

  const acc = {};
  for (const row of data) {
    if (!acc[row.book_id]) acc[row.book_id] = { sum: 0, count: 0 };
    acc[row.book_id].sum += Number(row.rating || 0);
    acc[row.book_id].count += 1;
  }

  const out = {};
  for (const [bookId, stats] of Object.entries(acc)) {
    out[bookId] = {
      average: stats.count ? Number((stats.sum / stats.count).toFixed(1)) : 0,
      count: stats.count,
    };
  }
  return out;
}

export async function fetchPublicStoreConfig() {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_public_store_config');
  if (error) throw error;
  return data;
}

export async function fetchPublicCategories() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchHomepageData() {
  const client = requireSupabase();
  const nowIso = new Date().toISOString();

  const [
    { data: banners, error: bErr },
    { data: sections, error: sErr },
    { data: categories, error: cErr },
    { data: featuredBooks, error: fbErr },
    { data: bestsellerBooks, error: bsErr },
    { data: newArrivalBooks, error: naErr },
    { data: latestBooks, error: lbErr },
  ] = await Promise.all([
    client
      .from('banners')
      .select('*')
      .eq('is_active', true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gte.${nowIso}`)
      .order('display_order', { ascending: true }),
    client
      .from('homepage_sections')
      .select(
        `
        *,
        homepage_section_books(display_order, book:books(${BOOK_CARD_SELECT})),
        homepage_section_categories(display_order, category:categories(*))
      `
      )
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    client
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .is('parent_id', null)
      .order('display_order', { ascending: true })
      .limit(12),
    client
      .from('books')
      .select(BOOK_CARD_SELECT)
      .eq('status', 'published')
      .eq('is_featured', true)
      .order('created_at', { ascending: false })
      .limit(6),
    client
      .from('books')
      .select(BOOK_CARD_SELECT)
      .eq('status', 'published')
      .eq('is_bestseller', true)
      .order('created_at', { ascending: false })
      .limit(6),
    client
      .from('books')
      .select(BOOK_CARD_SELECT)
      .eq('status', 'published')
      .eq('is_new_arrival', true)
      .order('created_at', { ascending: false })
      .limit(6),
    client
      .from('books')
      .select(BOOK_CARD_SELECT)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(12),
  ]);

  if (bErr) throw bErr;
  if (sErr) throw sErr;
  if (cErr) throw cErr;
  if (fbErr) throw fbErr;
  if (bsErr) throw bsErr;
  if (naErr) throw naErr;
  if (lbErr) throw lbErr;

  const allBooks = [
    ...(featuredBooks || []),
    ...(bestsellerBooks || []),
    ...(newArrivalBooks || []),
    ...(latestBooks || []),
  ];
  for (const sec of sections || []) {
    for (const sb of sec.homepage_section_books || []) {
      if (sb.book) allBooks.push(sb.book);
    }
  }
  const uniqueIds = [...new Set(allBooks.map((b) => b.id))];
  const ratingMap = await fetchRatingMapForBooks(uniqueIds);

  return {
    banners: banners || [],
    sections: (sections || []).map((s) => ({
      ...s,
      books: (s.homepage_section_books || [])
        .sort((a, b) => a.display_order - b.display_order)
        .map((x) => x.book)
        .filter((b) => b && b.status === 'published')
        .map((b) => enrichPublishedBook(b, ratingMap)),
      categories: (s.homepage_section_categories || [])
        .sort((a, b) => a.display_order - b.display_order)
        .map((x) => x.category)
        .filter((c) => c && c.is_active),
    })),
    categories: categories || [],
    featuredBooks: (featuredBooks || []).map((b) => enrichPublishedBook(b, ratingMap)),
    bestsellerBooks: (bestsellerBooks || []).map((b) => enrichPublishedBook(b, ratingMap)),
    newArrivalBooks: (newArrivalBooks || []).map((b) => enrichPublishedBook(b, ratingMap)),
    latestBooks: (latestBooks || []).map((b) => enrichPublishedBook(b, ratingMap)),
  };
}

export async function fetchPublishedBooksList({
  categoryId,
  subcategoryId,
  authorId,
  publisherId,
  search,
  language,
  format,
  edition,
  minPrice,
  maxPrice,
  availability,
  minRating,
  sort = 'newest',
  page = 1,
  pageSize = 24,
} = {}) {
  const client = requireSupabase();

  let query = client
    .from('books')
    .select(BOOK_CARD_SELECT)
    .eq('status', 'published')
    .order('created_at', { ascending: false });

  if (categoryId) query = query.or(`category_id.eq.${categoryId},subcategory_id.eq.${categoryId}`);
  if (subcategoryId) query = query.eq('subcategory_id', subcategoryId);
  if (publisherId) query = query.eq('publisher_id', publisherId);
  if (language) query = query.ilike('language', language);
  if (format) query = query.eq('format', format);

  const { data, error } = await query;
  if (error) throw error;

  const ids = (data || []).map((b) => b.id);
  const ratingMap = await fetchRatingMapForBooks(ids);
  let enriched = (data || []).map((b) => enrichPublishedBook(b, ratingMap));

  if (authorId) {
    enriched = enriched.filter((b) => b.authors.some((a) => a.id === authorId));
  }

  if (edition) {
    const ed = edition.trim().toLowerCase();
    enriched = enriched.filter(
      (b) =>
        b.edition?.toLowerCase().includes(ed) ||
        b.activeVariants.some((v) => v.edition?.toLowerCase().includes(ed))
    );
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    enriched = enriched.filter(
      (b) =>
        b.title?.toLowerCase().includes(q) ||
        b.subtitle?.toLowerCase().includes(q) ||
        b.description?.toLowerCase().includes(q) ||
        b.authorNames?.toLowerCase().includes(q) ||
        b.publisher?.name?.toLowerCase().includes(q) ||
        b.category?.name?.toLowerCase().includes(q) ||
        b.isbn_13?.toLowerCase().includes(q) ||
        b.isbn_10?.toLowerCase().includes(q) ||
        b.activeVariants.some(
          (v) => v.isbn_13?.toLowerCase().includes(q) || v.isbn_10?.toLowerCase().includes(q)
        )
    );
  }

  if (minPrice !== undefined && minPrice !== '') {
    enriched = enriched.filter((b) => b.pricing.effectivePrice >= Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    enriched = enriched.filter((b) => b.pricing.effectivePrice <= Number(maxPrice));
  }
  if (availability === 'in_stock') {
    enriched = enriched.filter((b) => b.totalAvailableStock > 0);
  } else if (availability === 'out_of_stock') {
    enriched = enriched.filter((b) => b.totalAvailableStock <= 0);
  }
  if (minRating) {
    enriched = enriched.filter((b) => b.ratingAverage >= Number(minRating));
  }

  if (sort === 'title_asc') {
    enriched.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sort === 'price_asc') {
    enriched.sort((a, b) => a.pricing.effectivePrice - b.pricing.effectivePrice);
  } else if (sort === 'price_desc') {
    enriched.sort((a, b) => b.pricing.effectivePrice - a.pricing.effectivePrice);
  } else if (sort === 'rating_desc') {
    enriched.sort((a, b) => b.ratingAverage - a.ratingAverage || b.ratingCount - a.ratingCount);
  }

  const totalCount = enriched.length;
  const start = (page - 1) * pageSize;
  const items = enriched.slice(start, start + pageSize);

  return { items, totalCount, allFilteredFacets: enriched };
}

export async function fetchBookDetailBySlug(slug) {
  const client = requireSupabase();
  const { data: book, error } = await client
    .from('books')
    .select(
      `
      *,
      category:categories!books_category_id_fkey(id, name, slug),
      subcategory:categories!books_subcategory_id_fkey(id, name, slug),
      publisher:publishers(id, name, slug, imprint_name, logo_path),
      tax_category:tax_categories(id, name, hsn_code, cgst_rate, sgst_rate, igst_rate),
      book_authors(author_role, display_order, author:authors(id, name, slug, biography, image_path)),
      book_variants(*, inventory(stock_quantity, reserved_quantity)),
      book_images(*)
    `
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (error) throw error;
  if (!book) return null;

  const { data: reviews, error: revErr } = await client
    .from('reviews')
    .select('*')
    .eq('book_id', book.id)
    .eq('status', 'approved')
    .order('created_at', { ascending: false });
  if (revErr) throw revErr;

  const ratingCount = (reviews || []).length;
  const ratingAverage = ratingCount
    ? Number(((reviews || []).reduce((s, r) => s + Number(r.rating), 0) / ratingCount).toFixed(1))
    : 0;

  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews || []) {
    if (distribution[r.rating] !== undefined) distribution[r.rating] += 1;
  }

  const enriched = enrichPublishedBook(book, { [book.id]: { average: ratingAverage, count: ratingCount } });

  // Fetch up to 4 related published books in the same category
  const { data: relatedRaw } = await client
    .from('books')
    .select(BOOK_CARD_SELECT)
    .eq('status', 'published')
    .eq('category_id', book.category_id)
    .neq('id', book.id)
    .limit(4);

  const relRatingMap = await fetchRatingMapForBooks((relatedRaw || []).map((b) => b.id));
  const relatedBooks = (relatedRaw || []).map((b) => enrichPublishedBook(b, relRatingMap));

  return {
    book: enriched,
    reviews: reviews || [],
    distribution,
    relatedBooks,
  };
}

export async function fetchPublicAuthors() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('authors')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchAuthorDetailBySlug(slug) {
  const client = requireSupabase();
  const { data: author, error } = await client
    .from('authors')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  if (!author) return null;

  const { items } = await fetchPublishedBooksList({ authorId: author.id, pageSize: 60 });
  return { author, books: items };
}

export async function fetchPublicPublishers() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('publishers')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchPublisherDetailBySlug(slug) {
  const client = requireSupabase();
  const { data: publisher, error } = await client
    .from('publishers')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  if (!publisher) return null;

  const { items } = await fetchPublishedBooksList({ publisherId: publisher.id, pageSize: 60 });
  return { publisher, books: items };
}

export async function fetchPublicActiveOffers() {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_public_active_offers');
  if (error) throw error;
  return data || [];
}

export async function subscribeNewsletter({ email, consent }) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('subscribe_newsletter', {
    p_email: email,
    p_consent: Boolean(consent),
  });
  if (error) throw error;
  return data;
}

export async function submitBookReview({ bookId, rating, title, comment }) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_book_review', {
    p_book_id: bookId,
    p_rating: Number(rating),
    p_title: title || null,
    p_comment: comment || null,
  });
  if (error) throw error;
  return data;
}
