import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  adjustInventoryStock,
  fetchInventoryOverview,
  updateLowStockThreshold,
} from '@/services/inventoryService';
import { formatINR } from '@/lib/formatters';
import { STOCK_MOVEMENT_OPTIONS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';

export function InventoryOverviewPage({ lowStockOnly = false }) {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canAdjust = hasPermission('inventory.adjust');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(lowStockOnly ? 'low_or_out' : 'all');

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

  useEffect(() => {
    setStatusFilter(lowStockOnly ? 'low_or_out' : 'all');
  }, [lowStockOnly]);

  const filteredRows = useMemo(() => {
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
      if (statusFilter === 'out' && row.stock_quantity > 0) return false;
      if (statusFilter === 'low' && !(row.stock_quantity > 0 && row.stock_quantity <= row.low_stock_threshold)) {
        return false;
      }
      if (statusFilter === 'low_or_out' && !(row.stock_quantity <= row.low_stock_threshold)) return false;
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
    if (!adjustTarget) return;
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

      toast.success('Inventory updated', `Stock adjusted by ${delta > 0 ? `+${delta}` : delta}.`);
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
          <p className="font-semibold text-ink-primary">{r.book?.title || '—'}</p>
          <p className="text-xs text-ink-secondary">
            {r.variant?.variant_title || r.variant?.format} • SKU: {r.variant?.sku || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'stock_quantity',
      label: 'Current Stock',
      render: (r) => <span className="font-semibold">{r.stock_quantity}</span>,
    },
    {
      key: 'reserved_quantity',
      label: 'Reserved',
      render: (r) => <span className="text-ink-secondary">{r.reserved_quantity}</span>,
    },
    {
      key: 'available',
      label: 'Available',
      render: (r) => <span className="font-medium">{Math.max(0, r.stock_quantity - r.reserved_quantity)}</span>,
    },
    {
      key: 'low_stock_threshold',
      label: 'Threshold',
      render: (r) => <span className="text-ink-muted">{r.low_stock_threshold}</span>,
    },
    {
      key: 'price',
      label: 'Selling Price',
      render: (r) => <span className="text-xs">{formatINR(r.variant?.selling_price || 0)}</span>,
    },
    {
      key: 'status',
      label: 'Stock State',
      render: (r) => {
        if (r.stock_quantity === 0) return <Badge tone="danger">Out of Stock</Badge>;
        if (r.stock_quantity <= r.low_stock_threshold) return <Badge tone="warning">Low Stock</Badge>;
        return <Badge tone="success">In Stock</Badge>;
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) =>
        canAdjust ? (
          <Button variant="secondary" size="sm" onClick={() => openAdjust(r)}>
            <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust Stock
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search book title, SKU, or ISBN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select aria-label="Filter stock state" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-52">
          <option value="all">All Stock Items</option>
          <option value="low_or_out">Low &amp; Out of Stock</option>
          <option value="low">Low Stock Only</option>
          <option value="out">Out of Stock Only</option>
          <option value="healthy">Healthy Stock</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={filteredRows}
        loading={loading}
        emptyTitle="No inventory records"
        emptyDescription="Add books and variants in Catalogue to initialize inventory records."
      />

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Stock"
        subtitle={
          adjustTarget
            ? `${adjustTarget.book?.title} (${adjustTarget.variant?.sku}) — Current: ${adjustTarget.stock_quantity}`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <FormField label="Movement Type" htmlFor="inv-type" required>
            <Select id="inv-type" value={movementType} onChange={(e) => setMovementType(e.target.value)}>
              {STOCK_MOVEMENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Quantity" htmlFor="inv-qty" required>
              <Input
                id="inv-qty"
                type="number"
                min="1"
                required
                value={quantityAmount}
                onChange={(e) => setQuantityAmount(e.target.value)}
                placeholder="e.g. 25"
              />
            </FormField>
            <FormField label="Low-Stock Threshold" htmlFor="inv-thresh">
              <Input
                id="inv-thresh"
                type="number"
                min="0"
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Reason / Reference" htmlFor="inv-reason" required hint="Logged permanently in stock_movements & activity_logs.">
            <Textarea
              id="inv-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Received publisher shipment #INV-204 or Damaged during transit"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Apply Stock Adjustment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
