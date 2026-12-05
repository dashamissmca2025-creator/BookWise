import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { fetchBooks } from '@/services/catalogueService';
import {
  adjustInventoryStock,
  fetchInventoryOverview,
  fetchStockMovements,
  updateLowStockThreshold,
} from '@/services/inventoryService';
import { requireSupabase } from '@/lib/supabaseClient';
import { formatDateIST, formatDateTimeIST, formatINR } from '@/lib/formatters';
import { STOCK_MOVEMENT_OPTIONS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { ErrorState, LoadingState } from '@/components/StateViews';

export function StaffInventoryPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canAdjust = hasPermission('inventory.adjust');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [movementType, setMovementType] = useState('restock');
  const [quantityAmount, setQuantityAmount] = useState('');
  const [reason, setReason] = useState('');
  const [newThreshold, setNewThreshold] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await fetchInventoryOverview());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const available = row.stock_quantity - row.reserved_quantity;
      if (q) {
        const matches =
          row.book?.title?.toLowerCase().includes(q) ||
          row.variant?.sku?.toLowerCase().includes(q) ||
          row.variant?.isbn_13?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (statusFilter === 'out' && available > 0) return false;
      if (statusFilter === 'low' && !(available > 0 && available <= row.low_stock_threshold)) return false;
      if (statusFilter === 'healthy' && available <= row.low_stock_threshold) return false;
      return true;
    });
  }, [rows, search, statusFilter]);

  const openAdjust = (row) => {
    setAdjustTarget(row);
    setMovementType('restock');
    setQuantityAmount('');
    setReason('');
    setNewThreshold(String(row.low_stock_threshold ?? 5));
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustTarget || !canAdjust) return;
    const qty = parseInt(quantityAmount, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      return toast.error('Invalid quantity', 'Enter a positive integer quantity.');
    }
    if (!reason.trim()) {
      return toast.error('Reason required', 'Every stock movement must include a reason.');
    }
    const option = STOCK_MOVEMENT_OPTIONS.find((m) => m.value === movementType);
    const delta = (option?.sign ?? 1) * qty;

    setSubmitting(true);
    try {
      await adjustInventoryStock({
        variantId: adjustTarget.variant_id,
        quantityChanged: delta,
        movementType,
        reason: reason.trim(),
      });
      if (Number(newThreshold) !== adjustTarget.low_stock_threshold) {
        await updateLowStockThreshold(adjustTarget.id, newThreshold);
      }
      toast.success('Stock updated', `Inventory adjusted by ${delta > 0 ? `+${delta}` : delta}.`);
      setAdjustTarget(null);
      load();
    } catch (err) {
      toast.error('Adjustment rejected', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'book',
      label: 'Book & Variant',
      render: (r) => (
        <div>
          <p className="font-medium text-ink-primary">{r.book?.title || 'Book'}</p>
          <p className="text-xs text-ink-muted">
            {r.variant?.variant_title || r.variant?.format} • SKU {r.variant?.sku}
          </p>
        </div>
      ),
    },
    { key: 'stock_quantity', label: 'Current', render: (r) => <span className="font-semibold">{r.stock_quantity}</span> },
    { key: 'reserved_quantity', label: 'Reserved', render: (r) => <span className="text-xs">{r.reserved_quantity}</span> },
    {
      key: 'available',
      label: 'Available',
      render: (r) => <span className="font-semibold">{Math.max(0, r.stock_quantity - r.reserved_quantity)}</span>,
    },
    { key: 'low_stock_threshold', label: 'Threshold', render: (r) => <span className="text-xs">{r.low_stock_threshold}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (r) => {
        const available = r.stock_quantity - r.reserved_quantity;
        if (available <= 0) return <Badge tone="danger">Out of Stock</Badge>;
        if (available <= r.low_stock_threshold) return <Badge tone="warning">Low Stock</Badge>;
        return <Badge tone="success">In Stock</Badge>;
      },
    },
    ...(canAdjust
      ? [
          {
            key: 'actions',
            label: 'Action',
            render: (r) => (
              <Button variant="secondary" size="sm" onClick={() => openAdjust(r)}>
                <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search title, SKU, or ISBN-13..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Stock status filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="all">All Stock Levels</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
            <option value="healthy">Healthy Stock</option>
          </Select>
          {canAdjust && (
            <Link to="/staff/inventory/stock-adjustments">
              <Button size="sm" variant="outline">
                Movements &amp; Adjustments
              </Button>
            </Link>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyTitle="No inventory records"
        emptyDescription="Inventory variants matching your search will appear here."
      />

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Stock — ${adjustTarget?.book?.title || ''}`}
      >
        {adjustTarget && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="rounded-editorial border border-border-soft bg-surface-ivory p-3 text-xs space-y-1">
              <p className="font-semibold text-ink-primary">{adjustTarget.variant?.variant_title}</p>
              <p className="text-ink-muted">
                SKU {adjustTarget.variant?.sku} • Current: {adjustTarget.stock_quantity} • Reserved: {adjustTarget.reserved_quantity} • Available: {Math.max(0, adjustTarget.stock_quantity - adjustTarget.reserved_quantity)}
              </p>
            </div>
            <FormField label="Movement Type" htmlFor="staff-inv-type" required>
              <Select id="staff-inv-type" value={movementType} onChange={(e) => setMovementType(e.target.value)}>
                {STOCK_MOVEMENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Quantity" htmlFor="staff-inv-qty" required>
              <Input
                id="staff-inv-qty"
                type="number"
                min="1"
                required
                value={quantityAmount}
                onChange={(e) => setQuantityAmount(e.target.value)}
              />
            </FormField>
            <FormField label="Reason (Audit Required)" htmlFor="staff-inv-reason" required>
              <Textarea
                id="staff-inv-reason"
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Restocked batch, shelf damage write-off, cycle count..."
              />
            </FormField>
            <FormField label="Low-Stock Threshold" htmlFor="staff-inv-thresh">
              <Input
                id="staff-inv-thresh"
                type="number"
                min="0"
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Confirm Adjustment
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function StaffStockAdjustmentsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canAdjust = hasPermission('inventory.adjust');

  const [inventoryRows, setInventoryRows] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [movementType, setMovementType] = useState('restock');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inv, movs] = await Promise.all([fetchInventoryOverview(), fetchStockMovements(150)]);
      setInventoryRows(inv);
      setMovements(movs);
      if (!selectedVariantId && inv.length > 0) {
        setSelectedVariantId(inv[0].variant_id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedVariantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canAdjust) return;
    const qty = parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      return toast.error('Invalid quantity', 'Enter a positive integer quantity.');
    }
    if (!reason.trim()) {
      return toast.error('Reason required', 'Enter an auditable reason.');
    }
    const option = STOCK_MOVEMENT_OPTIONS.find((m) => m.value === movementType);
    const delta = (option?.sign ?? 1) * qty;

    setSubmitting(true);
    try {
      await adjustInventoryStock({
        variantId: selectedVariantId,
        quantityChanged: delta,
        movementType,
        reason: reason.trim(),
      });
      toast.success('Movement recorded', 'Inventory updated with audit movement entry.');
      setQuantity('');
      setReason('');
      load();
    } catch (err) {
      toast.error('Adjustment rejected', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading stock movements and adjustment console..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {canAdjust && (
        <Card title="Record Stock Adjustment" subtitle="Atomic stock update with mandatory reason & audit trail.">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <FormField label="Book Variant / SKU" htmlFor="adj-variant" required className="md:col-span-2">
              <Select id="adj-variant" value={selectedVariantId} onChange={(e) => setSelectedVariantId(e.target.value)}>
                {inventoryRows.map((r) => (
                  <option key={r.variant_id} value={r.variant_id}>
                    {r.book?.title} — {r.variant?.sku} (Avail: {Math.max(0, r.stock_quantity - r.reserved_quantity)})
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Operation" htmlFor="adj-type" required>
              <Select id="adj-type" value={movementType} onChange={(e) => setMovementType(e.target.value)}>
                {STOCK_MOVEMENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Quantity" htmlFor="adj-qty" required>
              <Input
                id="adj-qty"
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </FormField>
            <FormField label="Reason" htmlFor="adj-reason" required className="md:col-span-3">
              <Input
                id="adj-reason"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Batch receipt, physical count variance, damaged copy write-off..."
              />
            </FormField>
            <div className="flex items-end">
              <Button type="submit" loading={submitting} className="w-full">
                Submit Adjustment
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="Immutable Stock Movement Ledger">
        <DataTable
          columns={[
            { key: 'created_at', label: 'Timestamp (IST)', render: (m) => <span className="text-xs whitespace-nowrap">{formatDateTimeIST(m.created_at)}</span> },
            {
              key: 'book',
              label: 'Book & SKU',
              render: (m) => (
                <div className="text-xs">
                  <p className="font-medium text-ink-primary">{m.book?.title || 'Book'}</p>
                  <p className="font-mono text-ink-muted">{m.variant?.sku}</p>
                </div>
              ),
            },
            { key: 'movement_type', label: 'Type', render: (m) => <Badge tone="forest">{m.movement_type}</Badge> },
            {
              key: 'quantity_changed',
              label: 'Change',
              render: (m) => (
                <span className={`font-semibold ${m.quantity_changed >= 0 ? 'text-status-success' : 'text-status-error'}`}>
                  {m.quantity_changed >= 0 ? `+${m.quantity_changed}` : m.quantity_changed}
                </span>
              ),
            },
            { key: 'new_quantity', label: 'New Stock', render: (m) => <span className="font-semibold">{m.new_quantity}</span> },
            { key: 'reason', label: 'Reason', render: (m) => <span className="text-xs">{m.reason}</span> },
            { key: 'actor', label: 'Performed By', render: (m) => <span className="text-xs text-ink-muted">{m.actor?.full_name || m.actor?.email || 'System'}</span> },
          ]}
          rows={movements}
          emptyTitle="No movements logged"
        />
      </Card>
    </div>
  );
}

export function StaffProductsPage() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBooks(await fetchBooks());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter(
      (b) =>
        !q ||
        b.title?.toLowerCase().includes(q) ||
        b.sku?.toLowerCase().includes(q) ||
        b.isbn_13?.toLowerCase().includes(q)
    );
  }, [books, search]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search title, SKU, or ISBN-13..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <p className="text-xs text-ink-muted">Read-only product reference for stock &amp; fulfilment verification.</p>
      </div>

      <DataTable
        loading={loading}
        rows={filtered}
        columns={[
          {
            key: 'title',
            label: 'Book Title',
            render: (b) => (
              <Link to={`/staff/products/${b.id}`} className="font-semibold text-brand-forest hover:underline">
                {b.title}
              </Link>
            ),
          },
          { key: 'sku', label: 'SKU / ISBN', render: (b) => <span className="text-xs font-mono">{b.sku || b.isbn_13 || '—'}</span> },
          { key: 'category', label: 'Category', render: (b) => <span className="text-xs">{b.category?.name || '—'}</span> },
          { key: 'selling_price', label: 'Price', render: (b) => <span>{formatINR(b.selling_price)}</span> },
          { key: 'status', label: 'Status', render: (b) => <Badge tone={getStatusTone(b.status)}>{b.status}</Badge> },
        ]}
        emptyTitle="No books found"
      />
    </div>
  );
}

export function StaffProductDetailPage() {
  const { productId } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const supabase = requireSupabase();
    setLoading(true);
    supabase
      .from('books')
      .select(
        `
        *,
        publisher:publishers(name),
        category:categories!books_category_id_fkey(name),
        book_variants(*, inventory(stock_quantity, reserved_quantity, low_stock_threshold))
      `
      )
      .eq('id', productId)
      .single()
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else setBook(data);
        setLoading(false);
      });
  }, [productId]);

  if (loading) return <LoadingState label="Loading product reference..." />;
  if (error) return <ErrorState message={error} />;
  if (!book) return null;

  return (
    <div className="space-y-6">
      <Link to="/staff/products" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-forest hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Catalogue Reference
      </Link>

      <Card title={book.title} subtitle={book.subtitle || book.publisher?.name || ''}>
        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-ink-muted">Primary SKU</p>
            <p className="font-mono">{book.sku || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">ISBN-13</p>
            <p className="font-mono">{book.isbn_13 || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Category</p>
            <p>{book.category?.name || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Published Date</p>
            <p>{book.publication_date ? formatDateIST(book.publication_date) : '—'}</p>
          </div>
        </div>
      </Card>

      <Card title="Editions & Stock Availability">
        <DataTable
          rows={book.book_variants || []}
          columns={[
            { key: 'variant_title', label: 'Edition / Variant' },
            { key: 'format', label: 'Format', render: (v) => <span className="capitalize text-xs">{v.format?.replaceAll('_', ' ')}</span> },
            { key: 'sku', label: 'SKU', render: (v) => <span className="font-mono text-xs">{v.sku}</span> },
            { key: 'selling_price', label: 'Price', render: (v) => formatINR(v.selling_price) },
            {
              key: 'stock',
              label: 'Available Stock',
              render: (v) => {
                const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
                if (!inv) return '—';
                return `${Math.max(0, inv.stock_quantity - inv.reserved_quantity)} (${inv.stock_quantity} total, ${inv.reserved_quantity} reserved)`;
              },
            },
          ]}
        />
      </Card>
    </div>
  );
}
