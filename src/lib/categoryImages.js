// Resolves storefront category card images.
// Explicit admin-uploaded images (`categories.image_path` in Supabase Storage) take priority;
// curated category-themed artwork in `/images/categories/*.jpg` serves as the automatic fallback
// so Home Page and Browse Categories cards are never blank.

export const CATEGORY_IMAGE_BY_SLUG = {
  fiction: '/images/categories/fiction.jpg',
  'non-fiction': '/images/categories/non-fiction.jpg',
  'academic-learning': '/images/categories/academic-learning.jpg',
  'self-help-personal-growth': '/images/categories/self-help-personal-growth.svg',
  'children-young-readers': '/images/categories/children-young-readers.jpg',
  'literature-classics': '/images/categories/literature-classics.svg',
  'professional-technology': '/images/categories/professional-technology.jpg',
  'religion-spirituality': '/images/categories/religion-spirituality.jpg',
  'art-culture-lifestyle': '/images/categories/art-culture-lifestyle.svg',
};

const KEYWORD_TO_SLUG = [
  [/child|kid|young|picture|juvenile|teen|ya\b/, 'children-young-readers'],
  [/academic|learn|exam|upsc|neet|ssc|bank|kpsc|railway|grammar|textbook|study|school|college|computer knowledge/, 'academic-learning'],
  [/self-help|personal|growth|habit|productiv|mindful|psycholog|motiv/, 'self-help-personal-growth'],
  [/classic|literature|poetry|poet|translated|indian literature|antholog/, 'literature-classics'],
  [/tech|program|software|coding|\bai\b|business|finance|management|professional|startup|career/, 'professional-technology'],
  [/relig|spirit|philosoph|meditat|sacred|upanishad|vedic|bhakti|yoga/, 'religion-spirituality'],
  [/art|culture|lifestyle|design|architect|food|cook|travel|cinema|music|craft|heritage/, 'art-culture-lifestyle'],
  [/non-fiction|nonfiction|history|polit|biograph|memoir|science|essay|journalis|economics/, 'non-fiction'],
  [/fiction|novel|mystery|thriller|romance|fantasy|sci-fi|crime|short stor/, 'fiction'],
];

export function getCategoryFallbackImage(category) {
  const slug = String(category?.slug || '').trim().toLowerCase();
  if (slug && CATEGORY_IMAGE_BY_SLUG[slug]) {
    return CATEGORY_IMAGE_BY_SLUG[slug];
  }

  const haystack = `${slug} ${String(category?.name || '').toLowerCase()}`;
  for (const [pattern, targetSlug] of KEYWORD_TO_SLUG) {
    if (pattern.test(haystack)) {
      return CATEGORY_IMAGE_BY_SLUG[targetSlug];
    }
  }

  return CATEGORY_IMAGE_BY_SLUG['literature-classics'];
}

export function resolveCategoryImageUrl(category, storagePublicUrl) {
  if (category?.image_path && storagePublicUrl) {
    return storagePublicUrl;
  }
  return getCategoryFallbackImage(category);
}
