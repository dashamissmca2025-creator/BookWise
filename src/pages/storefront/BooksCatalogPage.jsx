import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, Filter, Search, X } from 'lucide-react';
import { useStoreConfig } from '@/context/StoreConfigContext';
import {
  fetchPublicAuthors,
  fetchPublicPublishers,
  fetchPublishedBooksList,
} from '@/services/storefrontService';
import { BOOK_FORMAT_OPTIONS } from '@/utils/constants';
import { BookCard } from '@/components/storefront/BookCard';
import { Button } from '@/components/Button';
import { Input, Select } from '@/components/FormControls';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

const PAGE_SIZE = 18;

export function BooksCatalogPage({ mode = 'all' }) {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories } = useStoreConfig();

  const initialQuery = searchParams.get('q') || '';
  const initialSort = searchParams.get('sort') || 'newest';

  const [books, setBooks] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState('');
  const [selectedAuthorId, setSelectedAuthorId] = useState('');
  const [selectedPublisherId, setSelectedPublisherId] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [selectedFormat, setSelectedFormat] = useState('');
  const [editionFilter, setEditionFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availability, setAvailability] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeCategory = useMemo(
    () => (mode === 'category' && slug ? categories.find((c) => c.slug === slug) : null),
    [categories, mode, slug]
  );

  // Sync URL query param on route change
  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    setSearchInput(qParam);
    setDebouncedSearch(qParam);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    Promise.all([fetchPublicAuthors(), fetchPublicPublishers()])
      .then(([a, p]) => {
        setAuthors(a);
        setPublishers(p);
      })
      .catch(() => {});
  }, []);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const catFilter = mode === 'category' && activeCategory ? activeCategory.id : selectedCategoryId;
      const result = await fetchPublishedBooksList({
        categoryId: catFilter || undefined,
        subcategoryId: selectedSubcategoryId || undefined,
        authorId: selectedAuthorId || undefined,
        publisherId: selectedPublisherId || undefined,
        search: debouncedSearch || undefined,
        language: selectedLanguage || undefined,
        format: selectedFormat || undefined,
        edition: editionFilter || undefined,
        minPrice,
        maxPrice,
        availability: availability || undefined,
        minRating: minRating || undefined,
        sort,
        page,
        pageSize: PAGE_SIZE,
      });
      setBooks(result.items);
      setTotalCount(result.totalCount);
    } catch (err) {
      setError(err.message || 'Unable to load books.');
    } finally {
      setLoading(false);
    }
  }, [
    mode,
    activeCategory,
    selectedCategoryId,
    selectedSubcategoryId,
    selectedAuthorId,
    selectedPublisherId,
    debouncedSearch,
    selectedLanguage,
    selectedFormat,
    editionFilter,
    minPrice,
    maxPrice,
    availability,
    minRating,
    sort,
    page,
  ]);

  useEffect(() => {
    if (mode === 'category' && slug && categories.length > 0 && !activeCategory) {
      setLoading(false);
      setBooks([]);
      setTotalCount(0);
      return;
    }
    loadBooks();
  }, [loadBooks, mode, slug, categories.length, activeCategory]);

  const parentCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);
  const childSubcategories = useMemo(() => {
    const parentId = mode === 'category' && activeCategory && !activeCategory.parent_id ? activeCategory.id : selectedCategoryId;
    return categories.filter((c) => c.parent_id && (!parentId || c.parent_id === parentId));
  }, [categories, mode, activeCategory, selectedCategoryId]);

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategoryId('');
    setSelectedSubcategoryId('');
    setSelectedAuthorId('');
    setSelectedPublisherId('');
    setSelectedLanguage('');
    setSelectedFormat('');
    setEditionFilter('');
    setMinPrice('');
    setMaxPrice('');
    setAvailability('');
    setMinRating('');
    setSort('newest');
    setPage(1);
    if (searchParams.has('q')) {
      setSearchParams({});
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const pageTitle =
    mode === 'category'
      ? activeCategory?.name || 'Category Not Found'
      : mode === 'search' && debouncedSearch
        ? `Search: "${debouncedSearch}"`
        : 'All Books';

  const filterForm = (
    <div className="space-y-4 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold text-ink-primary">Filter Books</h2>
        <button type="button" onClick={clearFilters} className="text-xs font-medium text-brand-forest hover:underline">
          Clear All
        </button>
      </div>

      {mode !== 'category' && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
            Category
          </label>
          <Select
            value={selectedCategoryId}
            onChange={(e) => {
              setSelectedCategoryId(e.target.value);
              setSelectedSubcategoryId('');
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {parentCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {childSubcategories.length > 0 && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
            Subcategory
          </label>
          <Select
            value={selectedSubcategoryId}
            onChange={(e) => {
              setSelectedSubcategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Subcategories</option>
            {childSubcategories.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">Author</label>
        <Select
          value={selectedAuthorId}
          onChange={(e) => {
            setSelectedAuthorId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Authors</option>
          {authors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
          Publisher
        </label>
        <Select
          value={selectedPublisherId}
          onChange={(e) => {
            setSelectedPublisherId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Publishers</option>
          {publishers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">Format</label>
        <Select
          value={selectedFormat}
          onChange={(e) => {
            setSelectedFormat(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Formats</option>
          {BOOK_FORMAT_OPTIONS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">Language</label>
        <Input
          value={selectedLanguage}
          onChange={(e) => {
            setSelectedLanguage(e.target.value);
            setPage(1);
          }}
          placeholder="e.g. English, Hindi"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">Edition</label>
        <Input
          value={editionFilter}
          onChange={(e) => {
            setEditionFilter(e.target.value);
            setPage(1);
          }}
          placeholder="e.g. 1st Edition"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
          Price Range (₹)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min="0"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="number"
            min="0"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
          Availability
        </label>
        <Select
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Availability</option>
          <option value="in_stock">In Stock Only</option>
          <option value="out_of_stock">Out of Stock</option>
        </Select>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1">
          Minimum Rating
        </label>
        <Select
          value={minRating}
          onChange={(e) => {
            setMinRating(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any Rating</option>
          <option value="4">4★ &amp; above</option>
          <option value="3">3★ &amp; above</option>
        </Select>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8 lg:px-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-ink-muted mb-3">
        <Link to="/" className="hover:text-brand-forest">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link to="/books" className="hover:text-brand-forest">Books</Link>
        {mode === 'category' && activeCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="text-ink-primary font-medium">{activeCategory.name}</span>
          </>
        )}
      </nav>

      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-soft pb-5">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink-primary">{pageTitle}</h1>
          {activeCategory?.description && (
            <p className="mt-1 text-sm text-ink-secondary max-w-2xl">{activeCategory.description}</p>
          )}
          <p className="mt-1 text-xs text-ink-muted">{totalCount} book(s) found</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
            <Input
              aria-label="Search books"
              placeholder="Title, author, ISBN..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-8"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-3 text-ink-muted hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <Select aria-label="Sort books" value={sort} onChange={(e) => setSort(e.target.value)} className="w-44">
            <option value="newest">Newest First</option>
            <option value="title_asc">Title: A to Z</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Highest Rated</option>
          </Select>

          <Button variant="secondary" className="lg:hidden" onClick={() => setMobileFiltersOpen(true)}>
            <Filter className="h-4 w-4" /> Filters
          </Button>
        </div>
      </div>

      {/* Main Grid with Desktop Sidebar */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:block lg:col-span-3 rounded-editorial border border-border-soft bg-surface-white p-5 h-fit">
          {filterForm}
        </aside>

        <div className="lg:col-span-9">
          {error ? (
            <ErrorState message={error} onRetry={loadBooks} />
          ) : loading ? (
            <LoadingState label="Finding books..." />
          ) : books.length === 0 ? (
            <EmptyState
              title="No matching books found"
              description="Try clearing some filters or searching with a different title, author, or ISBN."
              action={<Button variant="secondary" onClick={clearFilters}>Clear All Filters</Button>}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                {books.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <span className="px-3 text-xs text-ink-secondary">
                    Page {page} of {totalPages}
                  </span>
                  <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden" role="dialog" aria-modal="true" aria-label="Filter books">
          <div className="fixed inset-0 bg-brand-forest-deep/45" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-surface-white p-5 shadow-drawer">
            <div className="flex justify-end mb-2">
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters" className="p-1.5">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterForm}
            <Button className="w-full mt-5" onClick={() => setMobileFiltersOpen(false)}>
              Apply Filters ({totalCount})
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
