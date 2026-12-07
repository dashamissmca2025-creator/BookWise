import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { updateOrderStatus } from '@/services/commerceService';
import {
  assignOrderToStaff,
  fetchAssignableStaff,
  fetchStaffOrderDetail,
  fetchStaffOrders,
  upsertShipmentUpdate,
} from '@/services/staffService';
import { recordCodCollection } from '@/services/paymentService';
import { formatDateTimeIST, formatINR } from '@/lib/formatters';
import {
  ORDER_STATUS_LIFECYCLE,
  ORDER_TRANSITION_MAP,
  PAYMENT_METHOD_LABELS,
  SHIPMENT_STATUS_OPTIONS,
} from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { ErrorState, LoadingState } from '@/components/StateViews';

export function StaffOrdersPage() {
  const { user, hasPermission } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all'); // all | mine | unassigned

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await fetchStaffOrders());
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
      if (scopeFilter === 'mine' && o.assigned_staff_id !== user?.id) return false;
      if (scopeFilter === 'unassigned' && o.assigned_staff_id) return false;
      if (q) {
        return (
          o.order_number?.toLowerCase().includes(q) ||
          o.customer_name_snapshot?.toLowerCase().includes(q) ||
          o.tracking_number?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, scopeFilter, search, statusFilter, user?.id]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'order_number',
      label: 'Order #',
      render: (o) => (
        <Link to={`/staff/orders/${o.id}`} className="font-semibold text-brand-forest hover:underline">
          {o.order_number}
        </Link>
      ),
    },
    {
      key: 'placed_at',
      label: 'Placed (IST)',
      render: (o) => <span className="text-xs text-ink-secondary whitespace-nowrap">{formatDateTimeIST(o.placed_at)}</span>,
    },
    {
      key: 'customer',
      label: 'Recipient',
      render: (o) => (
        <div className="text-xs">
          <p className="font-medium text-ink-primary">{o.customer_name_snapshot}</p>
          <p className="text-ink-muted">
            {o.shipping_address_snapshot?.city}, {o.shipping_address_snapshot?.state}
          </p>
        </div>
      ),
    },
    {
      key: 'items',
      label: 'Units',
      render: (o) => (
        <span className="text-xs">{(o.order_items || []).reduce((sum, i) => sum + Number(i.quantity || 0), 0)}</span>
      ),
    },
    {
      key: 'assigned_staff',
      label: 'Assigned To',
      render: (o) => (
        <span className="text-xs text-ink-secondary">
          {o.assigned_staff?.full_name || o.assigned_staff?.email || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'order_status',
      label: 'Order Status',
      render: (o) => <Badge tone={getStatusTone(o.order_status)}>{o.order_status.replaceAll('_', ' ')}</Badge>,
    },
    {
      key: 'payment_method',
      label: 'Payment',
      render: (o) => (
        <span className="text-xs text-ink-secondary">
          {PAYMENT_METHOD_LABELS[o.payment_method] || o.payment_method} ({o.payment_status})
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      render: (o) => (
        <Link to={`/staff/orders/${o.id}`}>
          <Button variant="secondary" size="sm">
            <Eye className="h-3.5 w-3.5" /> Fulfil
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search order #, recipient, or tracking..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Assignment filter" value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)} className="w-40">
            <option value="all">All Orders</option>
            <option value="mine">Assigned to Me</option>
            <option value="unassigned">Unassigned</option>
          </Select>
          <Select aria-label="Order status filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="">All Statuses</option>
            {ORDER_STATUS_LIFECYCLE.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
          {hasPermission('orders.assign') && (
            <Badge tone="forest">Order Assignment Enabled</Badge>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyTitle="No matching orders"
        emptyDescription="No orders match your current search or queue filter."
      />
    </div>
  );
}

export function StaffOrderDetailPage() {
  const { orderId } = useParams();
  const { isAdmin, hasPermission } = useAuth();
  const toast = useToast();

  const canUpdateStatus = hasPermission('orders.update_status');
  const canCancel = isAdmin || hasPermission('orders.cancel');
  const canAssign = isAdmin || hasPermission('orders.assign');
  const canShipmentUpdate = isAdmin || hasPermission('shipments.update');

  const [order, setOrder] = useState(null);
  const [staffOptions, setStaffOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipStatus, setShipStatus] = useState('packed');
  const [shipLocation, setShipLocation] = useState('');
  const [shipDesc, setShipDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [codAmount, setCodAmount] = useState('');
  const [codRef, setCodRef] = useState('');
  const [codNotes, setCodNotes] = useState('');
  const [collectingCod, setCollectingCod] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ord, assignees] = await Promise.all([
        fetchStaffOrderDetail(orderId),
        canAssign ? fetchAssignableStaff().catch(() => []) : Promise.resolve([]),
      ]);
      setOrder(ord);
      setStaffOptions(assignees);
      setAssigneeId(ord.assigned_staff_id || '');
      const allowedNext = (ORDER_TRANSITION_MAP[ord.order_status] || []).filter(
        (st) =>
          (st !== 'refunded' || isAdmin) &&
          (!['cancelled', 'returned'].includes(st) || canCancel)
      );
      setNextStatus(allowedNext[0] || ord.order_status);
      const shipment = Array.isArray(ord.shipment) ? ord.shipment[0] : ord.shipment;
      setCourierName(shipment?.courier_name || ord.courier_name || '');
      setTrackingNumber(shipment?.tracking_number || ord.tracking_number || '');
      setShipStatus(shipment?.status || 'packed');
      setCodAmount(String(ord.grand_total ?? ''));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canAssign, canCancel, isAdmin, orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!canUpdateStatus || !order) return;
    setSaving(true);
    try {
      await updateOrderStatus({
        orderId: order.id,
        toStatus: nextStatus,
        note: statusNote,
        trackingNumber,
        courierName,
      });
      toast.success('Order updated', `Order moved to ${nextStatus.replaceAll('_', ' ')}.`);
      setStatusNote('');
      load();
    } catch (err) {
      toast.error('Transition rejected', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!canAssign || !order) return;
    setSaving(true);
    try {
      await assignOrderToStaff({ orderId: order.id, staffId: assigneeId || null });
      toast.success('Assignment updated', assigneeId ? 'Order assigned to staff member.' : 'Order unassigned.');
      load();
    } catch (err) {
      toast.error('Assignment failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleShipmentSubmit = async (e) => {
    e.preventDefault();
    if (!canShipmentUpdate || !order) return;
    setSaving(true);
    try {
      await upsertShipmentUpdate({
        orderId: order.id,
        status: shipStatus,
        courierName,
        trackingNumber,
        location: shipLocation,
        description: shipDesc,
      });
      toast.success('Shipment recorded', 'Dispatch & tracking log updated.');
      setShipLocation('');
      setShipDesc('');
      load();
    } catch (err) {
      toast.error('Shipment update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading order fulfilment details..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return null;

  const allowedTransitions = (ORDER_TRANSITION_MAP[order.order_status] || []).filter(
    (st) => (st !== 'refunded' || isAdmin) && (!['cancelled', 'returned'].includes(st) || canCancel)
  );
  const shipment = Array.isArray(order.shipment) ? order.shipment[0] : order.shipment;
  const addr = order.shipping_address_snapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/staff/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-forest hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Orders Queue
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone={getStatusTone(order.payment_status)}>Payment: {order.payment_status}</Badge>
          <Badge tone={getStatusTone(order.order_status)}>Order: {order.order_status.replaceAll('_', ' ')}</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title={`Order ${order.order_number}`} subtitle={`Placed ${formatDateTimeIST(order.placed_at)}`}>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-soft text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-ink-secondary">
                    <th className="py-2 pr-3">Book &amp; Edition</th>
                    <th className="py-2 px-3">SKU / ISBN</th>
                    <th className="py-2 px-3">Qty</th>
                    <th className="py-2 pl-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {(order.order_items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-ink-primary">{item.title_snapshot}</p>
                        <p className="text-xs text-ink-muted">
                          {[item.format_snapshot, item.edition_snapshot].filter(Boolean).join(' • ')}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono text-ink-secondary">
                        {[item.sku_snapshot, item.isbn_snapshot].filter(Boolean).join(' / ') || '—'}
                      </td>
                      <td className="py-3 px-3 font-semibold">{item.quantity}</td>
                      <td className="py-3 pl-3 text-right">{formatINR(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 border-t border-border-soft pt-3 flex justify-between text-sm font-semibold">
              <span>Order Grand Total</span>
              <span>{formatINR(order.grand_total)}</span>
            </div>
          </Card>

          <Card title="Order Lifecycle History">
            {(order.order_status_history || []).length === 0 ? (
              <p className="text-xs text-ink-muted">No status transitions recorded yet.</p>
            ) : (
              <ul className="space-y-3 text-xs">
                {order.order_status_history.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 border-l-2 border-brand-forest pl-3">
                    <div>
                      <p className="font-semibold text-ink-primary">
                        {h.from_status ? `${h.from_status.replaceAll('_', ' ')} -> ` : ''}
                        {h.to_status.replaceAll('_', ' ')}
                      </p>
                      {h.note && <p className="text-ink-secondary">{h.note}</p>}
                      <p className="text-ink-muted">By: {h.actor?.full_name || h.actor?.email || 'System'}</p>
                    </div>
                    <span className="text-ink-muted">{formatDateTimeIST(h.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {shipment?.shipment_events?.length > 0 && (
            <Card title="Shipment Tracking Log">
              <ul className="space-y-3 text-xs">
                {shipment.shipment_events.map((ev) => (
                  <li key={ev.id} className="flex flex-wrap items-start justify-between gap-2 border-l-2 border-brand-sage pl-3">
                    <div>
                      <p className="font-semibold text-ink-primary">{ev.status.replaceAll('_', ' ')}</p>
                      {ev.location && <p className="text-ink-secondary">Location: {ev.location}</p>}
                      {ev.description && <p className="text-ink-secondary">{ev.description}</p>}
                      <p className="text-ink-muted">Recorded by: {ev.actor?.full_name || ev.actor?.email || 'Staff'}</p>
                    </div>
                    <span className="text-ink-muted">{formatDateTimeIST(ev.created_at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Fulfilment Contact & Shipping">
            <div className="space-y-2 text-xs">
              <p className="font-semibold text-sm text-ink-primary">{order.customer_name_snapshot}</p>
              <p className="text-ink-secondary">{order.customer_phone_snapshot || addr?.phone || 'No phone provided'}</p>
              {addr && (
                <div className="mt-3 rounded-editorial border border-border-soft bg-surface-ivory p-3 space-y-1">
                  <p className="font-semibold text-ink-primary">{addr.recipient_name}</p>
                  <p>{addr.address_line_1}</p>
                  {addr.address_line_2 && <p>{addr.address_line_2}</p>}
                  <p>{[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}</p>
                </div>
              )}
              {order.customer_notes && (
                <p className="pt-2 text-ink-secondary">
                  <span className="font-semibold">Customer Note:</span> {order.customer_notes}
                </p>
              )}
            </div>
          </Card>

          {canAssign && (
            <Card title="Staff Assignment">
              <form onSubmit={handleAssignSubmit} className="space-y-3">
                <FormField label="Assigned Fulfilment Staff" htmlFor="order-assignee">
                  <Select id="order-assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                    <option value="">Unassigned</option>
                    {staffOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name || s.email} ({s.roles?.name})
                      </option>
                    ))}
                  </Select>
                </FormField>
                <Button type="submit" size="sm" loading={saving} className="w-full">
                  Update Assignment
                </Button>
              </form>
            </Card>
          )}

          {canUpdateStatus && (
            <Card title="Update Fulfilment Status" subtitle="Transitions validated by database workflow.">
              {allowedTransitions.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  No further operational transitions permitted from "{order.order_status.replaceAll('_', ' ')}" for your role.
                </p>
              ) : (
                <form onSubmit={handleStatusSubmit} className="space-y-3">
                  <FormField label="Next Status" htmlFor="staff-order-status" required>
                    <Select
                      id="staff-order-status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                    >
                      {allowedTransitions.map((st) => (
                        <option key={st} value={st}>
                          {st.replaceAll('_', ' ')}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Status Note" htmlFor="staff-order-note">
                    <Textarea
                      id="staff-order-note"
                      rows={2}
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Packed, verified ISBN, handed over..."
                    />
                  </FormField>
                  <Button type="submit" size="sm" loading={saving} className="w-full">
                    Apply Status Update
                  </Button>
                </form>
              )}
            </Card>
          )}

          {canUpdateStatus && order.payment_method === 'cod' && order.payment_status !== 'paid' && order.order_status !== 'cancelled' && (
            <Card title="Record COD Payment Collection">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setCollectingCod(true);
                  try {
                    await recordCodCollection({
                      orderId: order.id,
                      collectedAmount: codAmount,
                      reference: codRef,
                      notes: codNotes,
                    });
                    toast.success('COD collected', 'Payment marked paid.');
                    load();
                  } catch (err) {
                    toast.error('COD collection failed', err.message);
                  } finally {
                    setCollectingCod(false);
                  }
                }}
                className="space-y-3"
              >
                <FormField label="Collected Amount (₹)" required>
                  <Input type="number" step="0.01" min="0" required value={codAmount} onChange={(e) => setCodAmount(e.target.value)} />
                </FormField>
                <FormField label="Receipt / UPI Ref (Optional)">
                  <Input value={codRef} onChange={(e) => setCodRef(e.target.value)} placeholder="Receipt or delivery UPI ref" />
                </FormField>
                <FormField label="Notes">
                  <Input value={codNotes} onChange={(e) => setCodNotes(e.target.value)} />
                </FormField>
                <Button type="submit" size="sm" loading={collectingCod} className="w-full">
                  Confirm COD Collected
                </Button>
              </form>
            </Card>
          )}

          {canShipmentUpdate && (
            <Card title="Courier & Dispatch Details">
              <form onSubmit={handleShipmentSubmit} className="space-y-3">
                <FormField label="Shipment Status" htmlFor="staff-ship-status">
                  <Select id="staff-ship-status" value={shipStatus} onChange={(e) => setShipStatus(e.target.value)}>
                    {SHIPMENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Courier Name" htmlFor="staff-ship-courier">
                  <Input
                    id="staff-ship-courier"
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="India Post, Blue Dart, Delhivery..."
                  />
                </FormField>
                <FormField label="Tracking Number" htmlFor="staff-ship-track">
                  <Input
                    id="staff-ship-track"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="AWB / Tracking ID"
                  />
                </FormField>
                <FormField label="Checkpoint Location" htmlFor="staff-ship-loc">
                  <Input
                    id="staff-ship-loc"
                    value={shipLocation}
                    onChange={(e) => setShipLocation(e.target.value)}
                    placeholder="Bengaluru Hub"
                  />
                </FormField>
                <FormField label="Event Description" htmlFor="staff-ship-desc">
                  <Input
                    id="staff-ship-desc"
                    value={shipDesc}
                    onChange={(e) => setShipDesc(e.target.value)}
                    placeholder="Dispatched from warehouse"
                  />
                </FormField>
                <Button type="submit" variant="secondary" size="sm" loading={saving} className="w-full">
                  Record Shipment Event
                </Button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
