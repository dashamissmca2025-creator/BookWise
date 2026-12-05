import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { fetchStockMovements } from '@/services/inventoryService';
import { formatDateTimeIST } from '@/lib/formatters';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { Input, Select } from '@/components/FormControls';
import { ErrorState } from '@/components/StateViews';

export function StockMovementsPage() {
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setMovements(await fetchStockMovements());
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
    return movements.filter((m) => {
      if (typeFilter && m.movement_type !== typeFilter) return false;
      if (q) {
        return (
          m.book?.title?.toLowerCase().includes(q) ||
          m.variant?.sku?.toLowerCase().includes(q) ||
          m.reason?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [movements, search, typeFilter]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'created_at',
      label: 'Timestamp (IST)',
      render: (m) => <span className="text-xs text-ink-secondary whitespace-nowrap">{formatDateTimeIST(m.created_at)}</span>,
    },
    {
      key: 'book',
      label: 'Book / SKU',
      render: (m) => (
        <div>
          <p className="font-medium text-ink-primary">{m.book?.title || '—'}</p>
          <p className="text-xs text-ink-muted">{m.variant?.sku || '—'}</p>
        </div>
      ),
    },
    {
      key: 'movement_type',
      label: 'Type',
      render: (m) => <Badge tone={m.quantity_changed >= 0 ? 'success' : 'warning'}>{m.movement_type}</Badge>,
    },
    {
      key: 'change',
      label: 'Qty Change',
      render: (m) => (
        <span className={`font-semibold ${m.quantity_changed >= 0 ? 'text-status-success' : 'text-status-error'}`}>
          {m.quantity_changed > 0 ? `+${m.quantity_changed}` : m.quantity_changed}
        </span>
      ),
    },
    {
      key: 'levels',
      label: 'Prev → New',
      render: (m) => (
        <span className="text-xs font-mono text-ink-secondary">
          {m.previous_quantity} → {m.new_quantity}
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (m) => <span className="text-xs text-ink-secondary">{m.reason}</span>,
    },
    {
      key: 'actor',
      label: 'Performed By',
      render: (m) => <span className="text-xs text-ink-muted">{m.actor?.full_name || m.actor?.email || 'System'}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search book, SKU, or reason..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select aria-label="Filter movement type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-48">
          <option value="">All Movement Types</option>
          <option value="opening">Opening</option>
          <option value="restock">Restock</option>
          <option value="sale">Sale</option>
          <option value="return">Return</option>
          <option value="adjustment_in">Adjustment (+)</option>
          <option value="adjustment_out">Adjustment (-)</option>
          <option value="damaged">Damaged</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyTitle="No stock movements recorded"
        emptyDescription="Stock adjustments and opening inventory changes appear here with full audit history."
      />
    </div>
  );
}
