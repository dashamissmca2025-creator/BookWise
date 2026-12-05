import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  BookOpen,
  Users,
  Boxes,
  AlertTriangle,
  PackageX,
  Clock,
} from 'lucide-react';
import { fetchDashboardMetrics } from '@/services/adminService';
import { formatDateIST, formatDateTimeIST, formatINR } from '@/lib/formatters';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card, StatCard } from '@/components/Card';
import { Input } from '@/components/FormControls';
import { ErrorState, LoadingState } from '@/components/StateViews';

export function DashboardPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setMetrics(await fetchDashboardMetrics({ fromDate: fromDate || undefined, toDate: toDate || undefined }));
    } catch (err) {
      setError(err.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !metrics) return <LoadingState label="Loading BookWise dashboard from Supabase..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!metrics) return null;

  const maxTrend = Math.max(...(metrics.salesTrend || []).map((t) => t.amount), 1);
  const statusEntries = Object.entries(metrics.statusCounts || {});

  return (
    <div className="space-y-6">
      {/* Date filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white px-4 py-3">
        <div>
          <p className="text-sm font-medium text-ink-primary">Live Store Overview</p>
          <p className="text-xs text-ink-muted">
            Metrics derived directly from PostgreSQL records. Sales exclude cancelled and refunded orders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label="Filter from date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
          <span className="text-xs text-ink-muted">to</span>
          <Input type="date" aria-label="Filter to date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
          {(fromDate || toDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* 8 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Sales"
          value={formatINR(metrics.totalSales)}
          helper="Non-cancelled/refunded orders"
          icon={IndianRupee}
          tone="success"
        />
        <StatCard label="Total Orders" value={metrics.totalOrders} helper="Within selected date range" icon={ShoppingBag} />
        <StatCard label="Total Books" value={metrics.totalBooks} helper="All catalogue titles" icon={BookOpen} />
        <StatCard label="Total Customers" value={metrics.totalCustomers} helper="Registered customer accounts" icon={Users} />
        <StatCard
          label="Est. Retail Stock Value"
          value={formatINR(metrics.retailInventoryValue)}
          helper="Selling price × stock (cost basis pending)"
          icon={Boxes}
        />
        <StatCard
          label="Pending Orders"
          value={metrics.pendingOrders}
          helper="Pending, confirmed, processing, packed"
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Low-Stock Variants"
          value={metrics.lowStockCount}
          helper="At or below threshold (>0)"
          icon={AlertTriangle}
          tone="warning"
        />
        <StatCard
          label="Out-of-Stock Variants"
          value={metrics.outOfStockCount}
          helper="0 units available"
          icon={PackageX}
          tone="danger"
        />
      </div>

      {/* Trends & Status Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Sales Trend" subtitle="Daily order revenue (up to last 14 active days)" className="lg:col-span-2">
          {metrics.salesTrend.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">No sales recorded in this period yet.</p>
          ) : (
            <div className="flex items-end gap-2 h-48 pt-4">
              {metrics.salesTrend.map((point) => {
                const heightPct = Math.max(8, Math.round((point.amount / maxTrend) * 100));
                return (
                  <div key={point.date} className="flex-1 flex flex-col items-center gap-1.5 min-w-[24px]">
                    <div className="w-full flex items-end justify-center h-36">
                      <div
                        title={`${point.date}: ${formatINR(point.amount)}`}
                        style={{ height: `${heightPct}%` }}
                        className="w-full max-w-[34px] rounded-t bg-brand-forest hover:bg-brand-forest-deep transition-all"
                      />
                    </div>
                    <span className="text-[10px] text-ink-muted rotate-0 truncate w-full text-center">
                      {point.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Order Status Distribution">
          {statusEntries.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">No orders recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {statusEntries.map(([status, count]) => (
                <li key={status} className="flex items-center justify-between text-sm">
                  <Badge tone={getStatusTone(status)}>{status.replaceAll('_', ' ')}</Badge>
                  <span className="font-semibold text-ink-primary">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent Orders, Bestsellers, Inventory Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card
          title="Recent Orders"
          actions={
            <Link to="/admin/orders" className="text-xs font-semibold text-brand-forest hover:underline">
              View All
            </Link>
          }
        >
          {metrics.recentOrders.length === 0 ? (
            <p className="text-sm text-ink-muted">No orders placed yet.</p>
          ) : (
            <ul className="divide-y divide-border-soft text-xs">
              {metrics.recentOrders.map((o) => (
                <li key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <Link to={`/admin/orders/${o.id}`} className="font-semibold text-brand-forest hover:underline">
                      {o.order_number}
                    </Link>
                    <p className="text-ink-muted">{o.customer_name_snapshot}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatINR(o.grand_total)}</p>
                    <Badge tone={getStatusTone(o.order_status)}>{o.order_status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Bestselling Books" subtitle="Based on actual order line items">
          {metrics.bestsellingBooks.length === 0 ? (
            <p className="text-sm text-ink-muted">No completed book sales recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border-soft text-xs">
              {metrics.bestsellingBooks.map((b, i) => (
                <li key={b.title + i} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-primary truncate">{b.title}</p>
                    <p className="text-ink-muted">{b.units} unit(s) sold</p>
                  </div>
                  <span className="font-semibold shrink-0">{formatINR(b.revenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Inventory Alerts"
          actions={
            <Link to="/admin/inventory/low-stock" className="text-xs font-semibold text-brand-forest hover:underline">
              Manage Stock
            </Link>
          }
        >
          {metrics.inventoryAlerts.length === 0 ? (
            <p className="text-sm text-ink-muted">No low-stock or out-of-stock alerts.</p>
          ) : (
            <ul className="divide-y divide-border-soft text-xs">
              {metrics.inventoryAlerts.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-primary truncate">{item.book?.title || 'Book'}</p>
                    <p className="text-ink-muted">{item.variant?.sku}</p>
                  </div>
                  <Badge tone={item.stock_quantity === 0 ? 'danger' : 'warning'}>
                    {item.stock_quantity} left
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent Customers & Administrative Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Recent Customer Registrations"
          actions={
            <Link to="/admin/customers" className="text-xs font-semibold text-brand-forest hover:underline">
              All Customers
            </Link>
          }
        >
          {metrics.recentCustomers.length === 0 ? (
            <p className="text-sm text-ink-muted">No customers registered yet.</p>
          ) : (
            <ul className="divide-y divide-border-soft text-xs">
              {metrics.recentCustomers.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink-primary">{c.full_name || 'Customer'}</p>
                    <p className="text-ink-muted">{c.email}</p>
                  </div>
                  <span className="text-ink-muted">{formatDateIST(c.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Recent Administrative Activity"
          actions={
            <Link to="/admin/activity-logs" className="text-xs font-semibold text-brand-forest hover:underline">
              Full Log
            </Link>
          }
        >
          {metrics.recentLogs.length === 0 ? (
            <p className="text-sm text-ink-muted">No administrative actions logged yet.</p>
          ) : (
            <ul className="divide-y divide-border-soft text-xs">
              {metrics.recentLogs.map((log) => (
                <li key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink-primary">{log.summary}</p>
                    <p className="text-ink-muted">
                      {log.actor_email_snapshot || 'System'} ({log.actor_role_snapshot || '—'})
                    </p>
                  </div>
                  <span className="text-ink-muted whitespace-nowrap">{formatDateTimeIST(log.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
