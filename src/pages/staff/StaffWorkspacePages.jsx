import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CheckCheck, Plus, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { fetchInventoryOverview, fetchStockMovements } from '@/services/inventoryService';
import {
  createStaffTask,
  fetchAssignableStaff,
  fetchStaffActivityLogs,
  fetchStaffNotifications,
  fetchStaffOrders,
  fetchStaffTasks,
  markAllStaffNotificationsRead,
  markStaffNotificationRead,
  updateStaffTaskStatus,
} from '@/services/staffService';
import { formatDateIST, formatDateTimeIST } from '@/lib/formatters';
import { TASK_PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card, StatCard } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function StaffTasksPage() {
  const { user, isAdmin, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = isAdmin || hasPermission('tasks.manage');

  const [tasks, setTasks] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');

  const [updateTarget, setUpdateTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState('in_progress');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tData, sData] = await Promise.all([
        fetchStaffTasks(),
        canManage ? fetchAssignableStaff().catch(() => []) : Promise.resolve([]),
      ]);
      setTasks(tData);
      setStaffList(sData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => tasks.filter((t) => !statusFilter || t.status === statusFilter),
    [statusFilter, tasks]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    try {
      await createStaffTask({ title, description, assignedTo: assignedTo || null, priority, dueDate: dueDate || null });
      toast.success('Task assigned', 'Operational task saved.');
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setAssignedTo('');
      setDueDate('');
      load();
    } catch (err) {
      toast.error('Failed to create task', err.message);
    } finally {
      setSaving(false);
    }
  };

  const openUpdate = (task) => {
    setUpdateTarget(task);
    setNextStatus(task.status === 'pending' ? 'in_progress' : 'completed');
    setNote('');
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!updateTarget) return;
    setSaving(true);
    try {
      await updateStaffTaskStatus({ taskId: updateTarget.id, toStatus: nextStatus, note });
      toast.success('Task updated', `Marked as ${nextStatus.replaceAll('_', ' ')}.`);
      setUpdateTarget(null);
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const availableStatuses = canManage
    ? TASK_STATUS_OPTIONS
    : TASK_STATUS_OPTIONS.filter((opt) => opt.value !== 'cancelled');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <Select aria-label="Task status filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
          <option value="">All Task Statuses</option>
          {TASK_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </Select>

        {canManage && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Assign New Task
          </Button>
        )}
      </div>

      <DataTable
        loading={loading}
        rows={filtered}
        columns={[
          {
            key: 'title',
            label: 'Task',
            render: (t) => (
              <div>
                <p className="font-semibold text-ink-primary">{t.title}</p>
                {t.description && <p className="text-xs text-ink-muted line-clamp-2">{t.description}</p>}
              </div>
            ),
          },
          { key: 'assignee', label: 'Assigned To', render: (t) => <span className="text-xs">{t.assignee?.full_name || t.assignee?.email || 'Unassigned'}</span> },
          { key: 'priority', label: 'Priority', render: (t) => <Badge tone={t.priority === 'urgent' || t.priority === 'high' ? 'danger' : 'neutral'}>{t.priority}</Badge> },
          { key: 'due_date', label: 'Due Date', render: (t) => <span className="text-xs">{t.due_date ? formatDateIST(t.due_date) : '—'}</span> },
          { key: 'status', label: 'Status', render: (t) => <Badge tone={getStatusTone(t.status)}>{t.status.replaceAll('_', ' ')}</Badge> },
          {
            key: 'actions',
            label: 'Action',
            render: (t) =>
              canManage || t.assigned_to === user?.id ? (
                <Button size="sm" variant="secondary" onClick={() => openUpdate(t)}>
                  Update
                </Button>
              ) : (
                <span className="text-xs text-ink-muted">—</span>
              ),
          },
        ]}
        emptyTitle="No tasks assigned"
        emptyDescription="Assigned operational tasks and checklists appear here."
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Assign Operational Task">
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Task Title" htmlFor="task-title" required>
            <Input id="task-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Verify cycle count for UPSC stock..." />
          </FormField>
          <FormField label="Description" htmlFor="task-desc">
            <Textarea id="task-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Assign To" htmlFor="task-assign">
              <Select id="task-assign" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
                <option value="">Unassigned</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name || s.email} ({s.roles?.name})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Priority" htmlFor="task-prio">
              <Select id="task-prio" value={priority} onChange={(e) => setPriority(e.target.value)}>
                {TASK_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Due Date" htmlFor="task-due">
            <Input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Assign Task</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(updateTarget)} onClose={() => setUpdateTarget(null)} title={`Update Task: ${updateTarget?.title || ''}`}>
        <form onSubmit={handleStatusUpdate} className="space-y-4">
          <FormField label="New Status" htmlFor="task-upd-st" required>
            <Select id="task-upd-st" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
              {availableStatuses.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Progress / Completion Note" htmlFor="task-upd-note">
            <Textarea id="task-upd-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUpdateTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Status</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function StaffNotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      setItems(await fetchStaffNotifications(user.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id) => {
    try {
      await markStaffNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read_effective: true } : n)));
    } catch (err) {
      toast.error('Failed to mark read', err.message);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllStaffNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read_effective: true })));
      toast.success('All caught up', 'All notifications marked read.');
    } catch (err) {
      toast.error('Action failed', err.message);
    }
  };

  if (loading) return <LoadingState label="Loading staff notifications..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const unread = items.filter((n) => !n.is_read_effective).length;

  return (
    <Card
      title="Staff Notifications"
      subtitle="Role-scoped alerts for orders, inventory stock levels, and task assignments."
      actions={
        unread > 0 && (
          <Button size="sm" variant="secondary" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        )
      }
    >
      {items.length === 0 ? (
        <EmptyState title="No notifications" description="Alerts assigned to your account or role will appear here." />
      ) : (
        <ul className="divide-y divide-border-soft">
          {items.map((n) => (
            <li
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-3 py-3.5 px-2 rounded ${
                n.is_read_effective ? 'opacity-65' : 'bg-surface-ivory/70'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge tone={getStatusTone(n.severity)}>{n.severity}</Badge>
                  <p className="text-sm font-semibold text-ink-primary">{n.title}</p>
                </div>
                <p className="text-xs text-ink-secondary">{n.message}</p>
                <p className="text-[11px] text-ink-muted">{formatDateTimeIST(n.created_at)}</p>
              </div>
              {!n.is_read_effective && (
                <Button size="sm" variant="outline" onClick={() => handleMarkRead(n.id)}>
                  <Check className="h-3.5 w-3.5" /> Mark Read
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function StaffReportsPage() {
  const { hasPermission } = useAuth();
  const canOrders = hasPermission('orders.view');
  const canInventory = hasPermission('inventory.view');

  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ordData, invData, movData, taskData] = await Promise.all([
        canOrders ? fetchStaffOrders() : Promise.resolve([]),
        canInventory ? fetchInventoryOverview() : Promise.resolve([]),
        canInventory ? fetchStockMovements(200) : Promise.resolve([]),
        hasPermission('tasks.view') ? fetchStaffTasks().catch(() => []) : Promise.resolve([]),
      ]);
      setOrders(ordData);
      setInventory(invData);
      setMovements(movData);
      setTasks(taskData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canInventory, canOrders, hasPermission]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (fromDate && o.placed_at < `${fromDate}T00:00:00`) return false;
        if (toDate && o.placed_at > `${toDate}T23:59:59`) return false;
        return true;
      }),
    [fromDate, orders, toDate]
  );

  const filteredMovements = useMemo(
    () =>
      movements.filter((m) => {
        if (fromDate && m.created_at < `${fromDate}T00:00:00`) return false;
        if (toDate && m.created_at > `${toDate}T23:59:59`) return false;
        return true;
      }),
    [fromDate, movements, toDate]
  );

  if (loading) return <LoadingState label="Compiling operational reports..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const packedCount = filteredOrders.filter((o) => o.order_status === 'packed').length;
  const dispatchedCount = filteredOrders.filter((o) => ['shipped', 'in_transit', 'out_for_delivery', 'delivered'].includes(o.order_status)).length;
  const pendingFulfilment = filteredOrders.filter((o) => ['pending', 'confirmed', 'processing'].includes(o.order_status)).length;

  const lowStockCount = inventory.filter((r) => r.stock_quantity > 0 && r.stock_quantity <= r.low_stock_threshold).length;
  const outStockCount = inventory.filter((r) => r.stock_quantity === 0).length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div>
          <p className="text-sm font-medium text-ink-primary">Operational Volume Summary</p>
          <p className="text-xs text-ink-muted">
            Calculated directly from PostgreSQL records. Admin financial &amp; GST reports remain excluded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label="Report from date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36" />
          <Input type="date" aria-label="Report to date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36" />
          {(fromDate || toDate) && (
            <Button size="sm" variant="ghost" onClick={() => { setFromDate(''); setToDate(''); }}>
              Reset
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {canOrders && (
          <>
            <StatCard label="Orders In Window" value={filteredOrders.length} helper="Total matching orders" />
            <StatCard label="Pending Fulfilment" value={pendingFulfilment} helper="Pending, confirmed, processing" tone="warning" />
            <StatCard label="Packed Queue" value={packedCount} helper="Ready for dispatch" />
            <StatCard label="Dispatched / Delivered" value={dispatchedCount} helper="Handed to courier or delivered" tone="success" />
          </>
        )}
        {canInventory && (
          <>
            <StatCard label="Stock Adjustments" value={filteredMovements.length} helper="Movements in window" />
            <StatCard label="Low-Stock Items" value={lowStockCount} helper="Above 0 and <= threshold" tone="warning" />
            <StatCard label="Out-of-Stock Items" value={outStockCount} helper="Zero units remaining" tone="danger" />
          </>
        )}
        <StatCard label="Completed Tasks" value={completedTasks} helper={`Of ${tasks.length} tracked tasks`} />
      </div>
    </div>
  );
}

export function StaffActivityPage() {
  const { user, isAdmin, hasPermission } = useAuth();
  const canViewAll = isAdmin || hasPermission('logs.view');

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLogs(await fetchStaffActivityLogs({ userId: user?.id, canViewAll }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canViewAll, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter(
      (l) =>
        !q ||
        l.summary?.toLowerCase().includes(q) ||
        l.action?.toLowerCase().includes(q) ||
        l.entity_type?.toLowerCase().includes(q)
    );
  }, [logs, search]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search activity summary, action, entity..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <p className="text-xs text-ink-muted">
          {canViewAll ? 'Showing operational activity logs.' : 'Showing your personal work history (immutable audit log).'}
        </p>
      </div>

      <DataTable
        loading={loading}
        rows={filtered}
        columns={[
          { key: 'created_at', label: 'Timestamp (IST)', render: (l) => <span className="text-xs whitespace-nowrap">{formatDateTimeIST(l.created_at)}</span> },
          {
            key: 'actor',
            label: 'Staff Member',
            render: (l) => (
              <div className="text-xs">
                <p className="font-medium text-ink-primary">{l.actor_email_snapshot || 'System'}</p>
                <p className="text-ink-muted">{l.actor_role_snapshot || '—'}</p>
              </div>
            ),
          },
          { key: 'action', label: 'Action', render: (l) => <Badge tone="forest">{l.action}</Badge> },
          { key: 'entity_type', label: 'Entity', render: (l) => <span className="font-mono text-xs">{l.entity_type}</span> },
          { key: 'summary', label: 'Summary', render: (l) => <span className="text-xs">{l.summary}</span> },
        ]}
        emptyTitle="No activity history recorded"
      />
    </div>
  );
}
