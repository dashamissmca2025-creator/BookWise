import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Archive, CheckCircle2, BookOpen, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  deleteBooksPermanently,
  fetchBooks,
  fetchCategories,
  fetchPublishers,
  updateBookStatus,
} from '@/services/catalogueService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatINR } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { Input, Select } from '@/components/FormControls';
import { Badge, getStatusTone } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { ErrorState } from '@/components/StateViews';
import { ConfirmDialog, Modal } from '@/components/Modal';

export function BooksListPage() {
  const { user, isAdmin, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('catalogue.manage');

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [publisherFilter, setPublisherFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [inspectBook, setInspectBook] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteConfirmIds, setDeleteConfirmIds] = useState([]);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [booksData, catData, pubData] = await Promise.all([fetchBooks(), fetchCategories(), fetchPublishers()]);
      setBooks(booksData);
      setCategories(catData);
      setPublishers(pubData);
    } catch (err) {
      setError(err.message || 'Failed to load books.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const enrichedBooks = useMemo(() => {
    return books.map((book) => {
      const totalStock = (book.book_variants || []).reduce(
        (sum, v) => sum + Number(v.inventory?.[0]?.stock_quantity ?? v.inventory?.stock_quantity ?? 0),
        0
      );
      const primaryImageObj =
        book.book_images?.find((i) => i.is_primary) || book.book_images?.[0] || null;
      const primaryImg = primaryImageObj?.storage_path || '';
      const primaryBucket = primaryImageObj?.bucket_name || STORAGE_BUCKETS.BOOK_COVERS;
      const authorNames = (book.book_authors || [])
        .sort((a, b) => a.display_order - b.display_order)
        .map((ba) => ba.author?.name)
        .filter(Boolean)
        .join(', ');

      return {
        ...book,
        totalStock,
        primaryImg,
        primaryBucket,
        authorNames: authorNames || '—',
      };
    });
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedBooks.filter((b) => {
      if (q) {
        const matchesQuery =
          b.title?.toLowerCase().includes(q) ||
          b.isbn_13?.toLowerCase().includes(q) ||
          b.isbn_10?.toLowerCase().includes(q) ||
          b.sku?.toLowerCase().includes(q) ||
          b.authorNames?.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }
      if (categoryFilter && b.category_id !== categoryFilter && b.subcategory_id !== categoryFilter) return false;
      if (publisherFilter && b.publisher_id !== publisherFilter) return false;
      if (statusFilter && b.status !== statusFilter) return false;
      if (availabilityFilter === 'in_stock' && b.totalStock <= 0) return false;
      if (availabilityFilter === 'out_of_stock' && b.totalStock > 0) return false;
      return true;
    });
  }, [enrichedBooks, search, categoryFilter, publisherFilter, statusFilter, availabilityFilter]);

  const handleStatusChange = async (book, nextStatus) => {
    try {
      await updateBookStatus(book.id, book.title, nextStatus, user?.id);
      toast.success('Book updated', `"${book.title}" marked as ${nextStatus}.`);
      loadData();
    } catch (err) {
      toast.error('Update failed', err.message);
    }
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    filteredBooks.length > 0 && filteredBooks.every((b) => selectedSet.has(b.id));

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredBooks.map((b) => b.id);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirmIds.length === 0) return;
    setDeleting(true);
    try {
      const count = await deleteBooksPermanently(deleteConfirmIds);
      toast.success('Deleted permanently', `${count} book(s) permanently removed.`);
      const deletedSet = new Set(deleteConfirmIds);
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      setDeleteConfirmIds([]);
      loadData();
    } catch (err) {
      toast.error('Permanent delete blocked', err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const columns = [
    ...(isAdmin
      ? [
          {
            key: 'select',
            label: (
              <input
                type="checkbox"
                aria-label="Select all visible books"
                checked={allVisibleSelected}
                onChange={toggleSelectAllVisible}
                className="h-4 w-4 accent-brand-forest cursor-pointer"
              />
            ),
            render: (b) => (
              <input
                type="checkbox"
                aria-label={`Select ${b.title}`}
                checked={selectedSet.has(b.id)}
                onChange={() => toggleSelectOne(b.id)}
                className="h-4 w-4 accent-brand-forest cursor-pointer"
              />
            ),
          },
        ]
      : []),
    {
      key: 'title',
      label: 'Book',
      render: (b) => {
        const imgUrl = getStoragePublicUrl(b.primaryBucket, b.primaryImg);
        return (
          <div className="flex items-center gap-3 min-w-[220px]">
            <div className="h-14 w-10 shrink-0 overflow-hidden rounded border border-border-soft bg-surface-warm flex items-center justify-center">
              {imgUrl ? (
                <img src={imgUrl} alt={b.title} className="h-full w-full object-cover" />
              ) : (
                <BookOpen className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-ink-primary truncate max-w-[240px]">{b.title}</p>
              <p className="text-xs text-ink-secondary truncate max-w-[240px]">{b.authorNames}</p>
              <p className="text-[11px] text-ink-muted">{b.isbn_13 || b.sku || 'No ISBN/SKU'}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      label: 'Category',
      render: (b) => (
        <div className="text-xs">
          <p className="font-medium text-ink-primary">{b.category?.name || '—'}</p>
          {b.subcategory?.name && <p className="text-ink-muted">{b.subcategory.name}</p>}
        </div>
      ),
    },
    {
      key: 'publisher',
      label: 'Publisher',
      render: (b) => <span className="text-xs text-ink-secondary">{b.publisher?.name || '—'}</span>,
    },
    {
      key: 'pricing',
      label: 'Price (INR)',
      render: (b) => (
        <div className="text-xs">
          <p className="font-semibold text-ink-primary">{formatINR(b.selling_price)}</p>
          {Number(b.mrp) > Number(b.selling_price) && (
            <p className="text-ink-muted line-through">{formatINR(b.mrp)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'stock',
      label: 'Stock',
      render: (b) => (
        <Badge tone={b.totalStock > 0 ? 'success' : 'danger'}>
          {b.totalStock > 0 ? `${b.totalStock} in stock` : 'Out of stock'}
        </Badge>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (b) => <Badge tone={getStatusTone(b.status)}>{b.status}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (b) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setInspectBook(b)}
            aria-label={`View ${b.title}`}
            className="rounded-editorial border border-border-soft p-1.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
          >
            <Eye className="h-4 w-4" />
          </button>
          {canManage && (
            <>
              <Link
                to={`/admin/books/${b.id}/edit`}
                aria-label={`Edit ${b.title}`}
                className="rounded-editorial border border-border-soft p-1.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
              >
                <Pencil className="h-4 w-4" />
              </Link>
              {b.status !== 'published' ? (
                <button
                  type="button"
                  onClick={() => handleStatusChange(b, 'published')}
                  title="Publish book"
                  aria-label={`Publish ${b.title}`}
                  className="rounded-editorial border border-border-soft p-1.5 text-status-success hover:bg-status-success/10"
                >
                  <CheckCircle2 className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStatusChange(b, 'archived')}
                  title="Archive book"
                  aria-label={`Archive ${b.title}`}
                  className="rounded-editorial border border-border-soft p-1.5 text-ink-secondary hover:bg-surface-warm"
                >
                  <Archive className="h-4 w-4" />
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmIds([b.id])}
                  title="Delete book permanently"
                  aria-label={`Delete ${b.title} permanently`}
                  className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">
          Manage your BookWise catalogue, pricing, editions, and publication states.
        </p>
        {canManage && (
          <Link to="/admin/books/new">
            <Button>
              <Plus className="h-4 w-4" /> Add New Book
            </Button>
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-editorial border border-border-soft bg-surface-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            aria-label="Search books"
            placeholder="Search title, author, ISBN, or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.parent_id ? `↳ ${c.name}` : c.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Filter by publisher" value={publisherFilter} onChange={(e) => setPublisherFilter(e.target.value)}>
          <option value="">All Publishers</option>
          {publishers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <div className="flex gap-2">
          <Select aria-label="Filter by availability" value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value)}>
            <option value="">Any Stock</option>
            <option value="in_stock">In Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </Select>
          <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
      </div>

      {isAdmin && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-status-error/30 bg-status-error/5 px-4 py-3 text-sm">
          <p className="font-medium text-ink-primary">
            {selectedIds.length} book{selectedIds.length === 1 ? '' : 's'} selected
          </p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSelectedIds([])}>
              Clear Selection
            </Button>
            <Button size="sm" variant="danger" onClick={() => setDeleteConfirmIds(selectedIds)}>
              <Trash2 className="h-4 w-4" /> Delete Selected Permanently
            </Button>
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        rows={filteredBooks}
        loading={loading}
        emptyTitle="No books in catalogue"
        emptyDescription="Add your first book or adjust your search filters."
        emptyAction={
          canManage && (
            <Link to="/admin/books/new">
              <Button>Add New Book</Button>
            </Link>
          )
        }
      />

      <Modal
        open={Boolean(inspectBook)}
        onClose={() => setInspectBook(null)}
        title={inspectBook?.title || 'Book Details'}
        subtitle={inspectBook?.authorNames}
      >
        {inspectBook && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-editorial bg-surface-ivory p-3 text-xs">
              <p><strong>Publisher:</strong> {inspectBook.publisher?.name || '—'}</p>
              <p><strong>Category:</strong> {inspectBook.category?.name || '—'}</p>
              <p><strong>Format:</strong> {inspectBook.format}</p>
              <p><strong>Language:</strong> {inspectBook.language}</p>
              <p><strong>ISBN-13:</strong> {inspectBook.isbn_13 || '—'}</p>
              <p><strong>SKU:</strong> {inspectBook.sku || '—'}</p>
              <p><strong>MRP:</strong> {formatINR(inspectBook.mrp)}</p>
              <p><strong>Selling Price:</strong> {formatINR(inspectBook.selling_price)}</p>
            </div>
            {inspectBook.description && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Synopsis</h3>
                <p className="mt-1 text-ink-secondary whitespace-pre-line">{inspectBook.description}</p>
              </div>
            )}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-2">
                Editions / Variants ({inspectBook.book_variants?.length || 0})
              </h3>
              <div className="space-y-2">
                {(inspectBook.book_variants || []).map((v) => (
                  <div key={v.id} className="flex items-center justify-between rounded-editorial border border-border-soft px-3 py-2 text-xs">
                    <div>
                      <p className="font-medium text-ink-primary">{v.variant_title || v.format}</p>
                      <p className="text-ink-muted">SKU: {v.sku} | ISBN-13: {v.isbn_13 || '—'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatINR(v.selling_price)}</p>
                      <p className="text-ink-muted">
                        Stock: {v.inventory?.[0]?.stock_quantity ?? v.inventory?.stock_quantity ?? 0}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteConfirmIds.length > 0}
        onClose={() => !deleting && setDeleteConfirmIds([])}
        onConfirm={handleConfirmDelete}
        title="Permanently Delete Selected Books"
        message={`Permanently delete ${deleteConfirmIds.length} selected book${deleteConfirmIds.length === 1 ? '' : 's'}? This removes the book record, variants, inventory, images, and non-order stock movements permanently. Books linked to customer orders are protected and cannot be deleted.`}
        confirmLabel={`Delete ${deleteConfirmIds.length} Permanently`}
        loading={deleting}
      />
    </div>
  );
}
