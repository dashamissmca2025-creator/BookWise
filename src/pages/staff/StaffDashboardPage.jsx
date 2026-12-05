import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Boxes,
  ClipboardList,
  Clock,
  PackageCheck,
  PackageX,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchStaffDashboardData } from '@/services/staffService';
import { formatDateIST, formatDateTimeIST } from '@/lib/formatters';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card, StatCard } from '@/components/Card';
import { Input } from '@/components/FormControls';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function StaffDashboardPage() {
  const { user, profile, role, permissions, isAdmin, hasPermission } = useAuth();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchStaffDashboardData({
        userId: user?.id,
        permissions,
        isAdmin,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load staff workspace.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, isAdmin, permissions, toDate, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState label="Loading your BookWise operations workspace..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const canOrders = hasPermission('orders.view');
  const canInventory = hasPermission('inventory.view');
  const canTasks = hasPermission('tasks.view') || hasPermission('tasks.manage');
  const canNotifications = hasPermission('notifications.view');
  const canShipments = hasPermission('shipments.view') || canOrders;
  const canActivity = hasPermission('logs.view') || hasPermission('activity.view_own');

  const openTasks = data.tasks.filter((t) => !['completed', 'cancelled'].includes(t.status));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-editorial border border-border-soft bg-surface-white p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">
            {role?.name || 'Operations Staff'} Workspace
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-ink-primary">
            Welcome back, {profile?.full_name || profile?.email}
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Live metrics and quick actions scoped to your approved permissions.
          </p>
        </div>

        {canOrders && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label="Dashboard from date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-36"
            />
            <span className="text-xs text-ink-muted">to</span>
            <Input
              type="date"
              aria-label="Dashboard to date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-36"
            />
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
        )}
      </div>

      {/* Role-Specific Operational KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canOrders && (
          <>
            <StatCard
              label="Needs Processing"
              value={data.orders.pendingProcessing}
              helper="Pending, confirmed, or processing"
              icon={ShoppingBag}
              tone="warning"
            />
            <StatCard
              label="Assigned to Me"
              value={data.orders.assignedToMe}
              helper="Active orders in your queue"
              icon={Clock}
            />
            <StatCard
              label="Awaiting Dispatch"
              value={data.orders.awaitingDispatch}
              helper="Packed and ready for courier handoff"
              icon={PackageCheck}
            />
          </>
        )}

        {canInventory && (
          <>
            <StatCard
              label="Tracked Variants"
              value={data.inventory.totalVariants}
              helper="Active inventory SKU records"
              icon={Boxes}
            />
            <StatCard
              label="Low Stock Alerts"
              value={data.inventory.lowStockItems.length}
              helper="At or below threshold (>0)"
              icon={AlertTriangle}
              tone="warning"
            />
            <StatCard
              label="Out of Stock"
              value={data.inventory.outOfStockItems.length}
              helper="0 stock units remaining"
              icon={PackageX}
              tone="danger"
            />
          </>
        )}

        {canShipments && (
          <StatCard
            label="Shipments In Transit"
            value={data.orders.inTransit}
            helper={`${data.shipmentExceptions.length} delivery exception(s)`}
            icon={Truck}
          />
        )}

        {canTasks && (
          <StatCard
            label="Open Tasks"
            value={openTasks.length}
            helper="Pending, in progress, or blocked"
            icon={ClipboardList}
          />
        )}

        {canNotifications && (
          <StatCard
            label="Unread Alerts"
            value={data.unreadNotificationCount}
            helper="Role & personal operational alerts"
            icon={Bell}
          />
        )}
      </div>

      {/* Quick Actions */}
      <Card title="Quick Actions">
        <div className="flex flex-wrap gap-2.5">
          {canOrders && (
            <Link to="/staff/orders">
              <Button size="sm">Manage Orders</Button>
            </Link>
          )}
          {hasPermission('inventory.adjust') && (
            <Link to="/staff/inventory/stock-adjustments">
              <Button size="sm" variant="secondary">
                Record Stock Adjustment
              </Button>
            </Link>
          )}
          {canInventory && (
            <Link to="/staff/inventory">
              <Button size="sm" variant="outline">
                Check Inventory
              </Button>
            </Link>
          )}
          {hasPermission('shipments.view') && (
            <Link to="/staff/shipments">
              <Button size="sm" variant="outline">
                Track Shipments
              </Button>
            </Link>
          )}
          {canTasks && (
            <Link to="/staff/tasks">
              <Button size="sm" variant="outline">
                View Tasks
              </Button>
            </Link>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {canTasks && (
          <Card
            title="Assigned Operational Tasks"
            actions={
              <Link to="/staff/tasks" className="text-xs font-medium text-brand-forest hover:underline">
                View All
              </Link>
            }
          >
            {openTasks.length === 0 ? (
              <EmptyState title="No open tasks" description="All assigned tasks are currently completed." />
            ) : (
              <ul className="divide-y divide-border-soft text-sm">
                {openTasks.slice(0, 6).map((task) => (
                  <li key={task.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium text-ink-primary">{task.title}</p>
                      <p className="text-xs text-ink-muted">
                        {task.assignee?.full_name || task.assignee?.email || 'Unassigned'}
                        {task.due_date ? ` • Due ${formatDateIST(task.due_date)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={task.priority === 'urgent' || task.priority === 'high' ? 'danger' : 'neutral'}>
                        {task.priority}
                      </Badge>
                      <Badge tone={getStatusTone(task.status)}>{task.status.replaceAll('_', ' ')}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {canNotifications && (
          <Card
            title="Recent Notifications"
            actions={
              <Link to="/staff/notifications" className="text-xs font-medium text-brand-forest hover:underline">
                Open Inbox
              </Link>
            }
          >
            {data.notifications.length === 0 ? (
              <EmptyState title="No notifications" description="Alerts relevant to your role will appear here." />
            ) : (
              <ul className="divide-y divide-border-soft text-sm">
                {data.notifications.slice(0, 6).map((n) => (
                  <li key={n.id} className={`py-3 ${n.is_read_effective ? 'opacity-65' : ''}`}>
                    <div className="flex items-center gap-2">
                      <Badge tone={getStatusTone(n.severity)}>{n.severity}</Badge>
                      <p className="font-medium text-ink-primary">{n.title}</p>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">{n.message}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{formatDateTimeIST(n.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {canOrders && (
          <Card
            title="Recent Orders Queue"
            actions={
              <Link to="/staff/orders" className="text-xs font-medium text-brand-forest hover:underline">
                All Orders
              </Link>
            }
          >
            {data.orders.recent.length === 0 ? (
              <EmptyState title="No orders yet" description="New customer orders appear here." />
            ) : (
              <ul className="divide-y divide-border-soft text-sm">
                {data.orders.recent.map((ord) => (
                  <li key={ord.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <Link
                        to={`/staff/orders/${ord.id}`}
                        className="font-semibold text-brand-forest hover:underline"
                      >
                        {ord.order_number}
                      </Link>
                      <p className="text-xs text-ink-muted">
                        {ord.customer_name_snapshot} • {formatDateTimeIST(ord.placed_at)}
                      </p>
                    </div>
                    <Badge tone={getStatusTone(ord.order_status)}>{ord.order_status.replaceAll('_', ' ')}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {canInventory && (
          <Card
            title="Low-Stock & Out-of-Stock Alerts"
            actions={
              <Link to="/staff/inventory" className="text-xs font-medium text-brand-forest hover:underline">
                Stock Console
              </Link>
            }
          >
            {data.inventory.outOfStockItems.length === 0 && data.inventory.lowStockItems.length === 0 ? (
              <EmptyState title="Stock levels healthy" description="No SKUs are currently below their threshold." />
            ) : (
              <ul className="divide-y divide-border-soft text-sm">
                {[...data.inventory.outOfStockItems, ...data.inventory.lowStockItems].slice(0, 6).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-primary truncate">{item.book?.title || 'Book'}</p>
                      <p className="text-xs text-ink-muted">
                        {item.variant?.variant_title} • SKU {item.variant?.sku}
                      </p>
                    </div>
                    <Badge tone={item.stock_quantity === 0 ? 'danger' : 'warning'}>
                      {item.stock_quantity} / {item.low_stock_threshold}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {canActivity && (
          <Card
            title="Recent Activity"
            actions={
              <Link to="/staff/activity" className="text-xs font-medium text-brand-forest hover:underline">
                Full History
              </Link>
            }
          >
            {data.recentLogs.length === 0 ? (
              <EmptyState title="No recent activity" description="Recorded actions will appear here." />
            ) : (
              <ul className="divide-y divide-border-soft text-xs">
                {data.recentLogs.map((log) => (
                  <li key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-ink-primary">{log.summary}</p>
                      <p className="text-ink-muted">
                        {log.actor_email_snapshot || 'Staff'} • {log.action}
                      </p>
                    </div>
                    <span className="text-ink-muted whitespace-nowrap">{formatDateTimeIST(log.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
