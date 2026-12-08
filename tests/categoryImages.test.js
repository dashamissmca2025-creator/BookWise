import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_IMAGE_BY_SLUG,
  getCategoryFallbackImage,
  resolveCategoryImageUrl,
} from '../src/lib/categoryImages.js';

test('Every mapped category image file exists in public/images/categories/', () => {
  for (const [slug, publicPath] of Object.entries(CATEGORY_IMAGE_BY_SLUG)) {
    const absPath = path.join(process.cwd(), 'public', publicPath.replace(/^\//, ''));
    assert.equal(fs.existsSync(absPath), true, `Missing asset for ${slug}: ${absPath}`);
  }
});

test('getCategoryFallbackImage maps exact BookWise parent category slugs accurately', () => {
  for (const [slug, expected] of Object.entries(CATEGORY_IMAGE_BY_SLUG)) {
    assert.equal(getCategoryFallbackImage({ slug, name: slug }), expected);
  }
});

test('getCategoryFallbackImage matches related category names and subcategories', () => {
  assert.equal(getCategoryFallbackImage({ slug: 'upsc-ias', name: 'UPSC / IAS' }), '/images/categories/academic-learning.jpg');
  assert.equal(getCategoryFallbackImage({ slug: 'mystery-thriller', name: 'Mystery & Thriller' }), '/images/categories/fiction.jpg');
  assert.equal(getCategoryFallbackImage({ slug: 'programming-ai', name: 'Programming & AI' }), '/images/categories/professional-technology.jpg');
  assert.equal(getCategoryFallbackImage({ slug: 'history-politics', name: 'History & Politics' }), '/images/categories/non-fiction.jpg');
  assert.equal(getCategoryFallbackImage({ slug: 'picture-books', name: 'Picture Books' }), '/images/categories/children-young-readers.jpg');
  assert.equal(getCategoryFallbackImage({ slug: 'custom-poetry', name: 'Modern Poetry' }), '/images/categories/literature-classics.svg');
});

test('resolveCategoryImageUrl prefers Supabase Storage image_path when present', () => {
  const customUrl = 'https://example.supabase.co/storage/v1/object/public/category-images/fiction-custom.jpg';
  assert.equal(resolveCategoryImageUrl({ slug: 'fiction', image_path: 'fiction-custom.jpg' }, customUrl), customUrl);
  assert.equal(resolveCategoryImageUrl({ slug: 'fiction', image_path: null }, null), '/images/categories/fiction.jpg');
});
