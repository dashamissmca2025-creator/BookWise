import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Search } from 'lucide-react';
import { fetchOrders } from '@/services/commerceService';
import { formatDateTimeIST, formatINR } from '@/lib/formatters';
import { ORDER_STATUS_LIFECYCLE, PAYMENT_METHOD_LABELS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { Input, Select } from '@/components/FormControls';
import { ErrorState } from '@/components/StateViews';

export function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await fetchOrders());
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
    return orders.filter((o) => {
      if (statusFilter && o.order_status !== statusFilter) return false;
      if (fromDate && o.placed_at < `${fromDate}T00:00:00`) return false;
      if (toDate && o.placed_at > `${toDate}T23:59:59`) return false;
      if (q) {
        return (
          o.order_number?.toLowerCase().includes(q) ||
          o.customer_name_snapshot?.toLowerCase().includes(q) ||
          o.customer_email_snapshot?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, search, statusFilter, fromDate, toDate]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'order_number',
      label: 'Order #',
      render: (o) => (
        <Link to={`/admin/orders/${o.id}`} className="font-semibold text-brand-forest hover:underline">
          {o.order_number}
        </Link>
      ),
    },
    {
      key: 'placed_at',
      label: 'Date (IST)',
      render: (o) => <span className="text-xs text-ink-secondary whitespace-nowrap">{formatDateTimeIST(o.placed_at)}</span>,
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (o) => (
        <div className="text-xs">
          <p className="font-medium text-ink-primary">{o.customer_name_snapshot}</p>
          <p className="text-ink-muted">{o.customer_email_snapshot}</p>
        </div>
      ),
    },
    {
      key: 'items',
      label: 'Items',
      render: (o) => (
        <span className="text-xs text-ink-secondary">
          {(o.order_items || []).reduce((s, i) => s + Number(i.quantity || 0), 0)} unit(s)
        </span>
      ),
    },
    {
      key: 'grand_total',
      label: 'Grand Total',
      render: (o) => <span className="font-semibold">{formatINR(o.grand_total)}</span>,
    },
    {
      key: 'payment',
      label: 'Payment',
      render: (o) => (
        <div className="space-y-1">
          <p className="text-xs text-ink-secondary">{PAYMENT_METHOD_LABELS[o.payment_method] || o.payment_method}</p>
          <Badge tone={getStatusTone(o.payment_status)}>{o.payment_status}</Badge>
        </div>
      ),
    },
    {
      key: 'order_status',
      label: 'Order Status',
      render: (o) => <Badge tone={getStatusTone(o.order_status)}>{o.order_status.replaceAll('_', ' ')}</Badge>,
    },
    {
      key: 'actions',
      label: 'Inspect',
      render: (o) => (
        <Link
          to={`/admin/orders/${o.id}`}
          aria-label={`Inspect order ${o.order_number}`}
          className="inline-flex items-center gap-1 rounded-editorial border border-border-soft px-2.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-warm"
        >
          <Eye className="h-3.5 w-3.5" /> View
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 rounded-editorial border border-border-soft bg-surface-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search order #, customer name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select aria-label="Filter order status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Order Statuses</option>
          {ORDER_STATUS_LIFECYCLE.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
        <Input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <Input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyTitle="No orders yet"
        emptyDescription="Customer orders will appear here once checkout is active in the storefront phase."
      />
    </div>
  );
}
