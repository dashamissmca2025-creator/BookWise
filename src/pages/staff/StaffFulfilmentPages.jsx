import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Plus, Search, Truck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { fetchCustomerDetail, fetchCustomers } from '@/services/commerceService';
import {
  createSupportTicket,
  fetchAssignableStaff,
  fetchShipments,
  fetchStaffOrders,
  fetchSupportTickets,
  updateSupportTicketAndReply,
  upsertShipmentUpdate,
} from '@/services/staffService';
import { formatDateIST, formatDateTimeIST, formatINR } from '@/lib/formatters';
import { SHIPMENT_STATUS_OPTIONS, TICKET_STATUS_OPTIONS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function StaffCustomersPage() {
  const { hasPermission } = useAuth();
  const canOrders = hasPermission('orders.view');
  const [customers, setCustomers] = useState([]);
  const [orderLookupMap, setOrderLookupMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [custList, ordersList] = await Promise.all([
        fetchCustomers(),
        canOrders ? fetchStaffOrders().catch(() => []) : Promise.resolve([]),
      ]);
      const map = {};
      for (const ord of ordersList) {
        if (!ord.customer_id) continue;
        if (!map[ord.customer_id]) map[ord.customer_id] = [];
        map[ord.customer_id].push(ord.order_number);
      }
      setCustomers(custList);
      setOrderLookupMap(map);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canOrders]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (!q) return true;
      const orderNums = (orderLookupMap[c.id] || []).join(' ').toLowerCase();
      return (
        c.full_name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        orderNums.includes(q)
      );
    });
  }, [customers, orderLookupMap, search]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search customer name, email, phone, or order #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <p className="text-xs text-ink-muted">
          Read-only fulfilment lookup. Customer edits, suspensions, and credentials remain inaccessible.
        </p>
      </div>

      <DataTable
        loading={loading}
        rows={filtered}
        columns={[
          {
            key: 'full_name',
            label: 'Customer',
            render: (c) => (
              <div>
                <p className="font-semibold text-ink-primary">{c.full_name || 'Customer'}</p>
                <p className="text-xs text-ink-muted">{c.email}</p>
              </div>
            ),
          },
          { key: 'phone', label: 'Phone', render: (c) => <span className="text-xs">{c.phone || '—'}</span> },
          { key: 'order_count', label: 'Orders', render: (c) => <span className="font-medium">{c.order_count}</span> },
          {
            key: 'is_active',
            label: 'Status',
            render: (c) => <Badge tone={c.is_active ? 'success' : 'danger'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>,
          },
          {
            key: 'actions',
            label: 'Action',
            render: (c) => (
              <Link to={`/staff/customers/${c.id}`}>
                <Button variant="secondary" size="sm">
                  <Eye className="h-3.5 w-3.5" /> Fulfilment View
                </Button>
              </Link>
            ),
          },
        ]}
        emptyTitle="No customers matched"
      />
    </div>
  );
}

export function StaffCustomerDetailPage() {
  const { customerId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    fetchCustomerDetail(customerId)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [customerId]);

  if (loading) return <LoadingState label="Loading customer fulfilment record..." />;
  if (error) return <ErrorState message={error} />;
  if (!data?.profile) return null;

  return (
    <div className="space-y-6">
      <Link to="/staff/customers" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-forest hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Customer Lookup
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Customer Contact (Read-Only)" className="lg:col-span-1">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-muted">Name</dt>
              <dd className="font-semibold text-ink-primary">{data.profile.full_name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Email</dt>
              <dd className="text-ink-primary break-all">{data.profile.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Phone</dt>
              <dd className="text-ink-primary">{data.profile.phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Registered</dt>
              <dd className="text-xs text-ink-secondary">{formatDateIST(data.profile.created_at)}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Delivery Addresses" className="lg:col-span-2">
          {data.addresses.length === 0 ? (
            <EmptyState title="No saved addresses" />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data.addresses.map((addr) => (
                <div key={addr.id} className="rounded-editorial border border-border-soft bg-surface-ivory p-3 text-xs space-y-1">
                  <p className="font-semibold text-ink-primary">
                    {addr.recipient_name} {addr.label ? `(${addr.label})` : ''}
                  </p>
                  <p>{addr.address_line_1}</p>
                  {addr.address_line_2 && <p>{addr.address_line_2}</p>}
                  <p>{[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}</p>
                  <p className="text-ink-muted">{addr.phone}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Related Order History">
        <DataTable
          rows={data.orders}
          columns={[
            {
              key: 'order_number',
              label: 'Order #',
              render: (o) => (
                <Link to={`/staff/orders/${o.id}`} className="font-semibold text-brand-forest hover:underline">
                  {o.order_number}
                </Link>
              ),
            },
            { key: 'placed_at', label: 'Placed', render: (o) => <span className="text-xs">{formatDateTimeIST(o.placed_at)}</span> },
            { key: 'order_status', label: 'Status', render: (o) => <Badge tone={getStatusTone(o.order_status)}>{o.order_status}</Badge> },
            { key: 'grand_total', label: 'Total', render: (o) => formatINR(o.grand_total) },
          ]}
          emptyTitle="No orders placed"
        />
      </Card>
    </div>
  );
}

export function StaffShipmentsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canUpdate = hasPermission('shipments.update');

  const [shipments, setShipments] = useState([]);
  const [ordersWithoutShipment, setOrdersWithoutShipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [editTarget, setEditTarget] = useState(null);
  const [status, setStatus] = useState('dispatched');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [shipRows, orderRows] = await Promise.all([
        fetchShipments(),
        hasPermission('orders.view') ? fetchStaffOrders().catch(() => []) : Promise.resolve([]),
      ]);
      setShipments(shipRows);
      const trackedIds = new Set(shipRows.map((s) => s.order_id));
      setOrdersWithoutShipment(
        orderRows.filter((o) => !trackedIds.has(o.id) && ['confirmed', 'processing', 'packed'].includes(o.order_status))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [hasPermission]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (orderId, existing = null) => {
    setEditTarget({ orderId, existing });
    setStatus(existing?.status || 'packed');
    setCourierName(existing?.courier_name || '');
    setTrackingNumber(existing?.tracking_number || '');
    setLocation('');
    setDescription('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editTarget || !canUpdate) return;
    setSaving(true);
    try {
      await upsertShipmentUpdate({
        orderId: editTarget.orderId,
        status,
        courierName,
        trackingNumber,
        location,
        description,
      });
      toast.success('Shipment updated', 'Tracking event recorded.');
      setEditTarget(null);
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter(
      (s) =>
        !q ||
        s.order?.order_number?.toLowerCase().includes(q) ||
        s.tracking_number?.toLowerCase().includes(q) ||
        s.courier_name?.toLowerCase().includes(q)
    );
  }, [search, shipments]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input
            placeholder="Search order #, courier, or tracking ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <p className="text-xs text-ink-muted">Internal dispatch &amp; tracking log (no external live courier API).</p>
      </div>

      {canUpdate && ordersWithoutShipment.length > 0 && (
        <Card title="Orders Ready to Create Dispatch Record">
          <div className="flex flex-wrap gap-2">
            {ordersWithoutShipment.slice(0, 8).map((o) => (
              <Button key={o.id} size="sm" variant="outline" onClick={() => openModal(o.id)}>
                <Truck className="h-3.5 w-3.5" /> Create Shipment for {o.order_number}
              </Button>
            ))}
          </div>
        </Card>
      )}

      <DataTable
        loading={loading}
        rows={filtered}
        columns={[
          {
            key: 'order',
            label: 'Order #',
            render: (s) => (
              <Link to={`/staff/orders/${s.order_id}`} className="font-semibold text-brand-forest hover:underline">
                {s.order?.order_number || s.order_id}
              </Link>
            ),
          },
          { key: 'recipient', label: 'Destination', render: (s) => <span className="text-xs">{s.order?.shipping_address_snapshot?.city || s.order?.customer_name_snapshot || '—'}</span> },
          { key: 'courier_name', label: 'Courier', render: (s) => <span className="text-xs">{s.courier_name || '—'}</span> },
          { key: 'tracking_number', label: 'Tracking #', render: (s) => <span className="font-mono text-xs">{s.tracking_number || '—'}</span> },
          { key: 'status', label: 'Shipment Status', render: (s) => <Badge tone={getStatusTone(s.status)}>{s.status.replaceAll('_', ' ')}</Badge> },
          { key: 'updated_at', label: 'Last Update', render: (s) => <span className="text-xs">{formatDateTimeIST(s.updated_at)}</span> },
          ...(canUpdate
            ? [
                {
                  key: 'actions',
                  label: 'Action',
                  render: (s) => (
                    <Button size="sm" variant="secondary" onClick={() => openModal(s.order_id, s)}>
                      Update Tracking
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
        emptyTitle="No shipment records yet"
      />

      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title="Update Shipment & Tracking Event">
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Shipment Status" htmlFor="ship-modal-status" required>
            <Select id="ship-modal-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {SHIPMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Courier Provider" htmlFor="ship-modal-courier">
            <Input id="ship-modal-courier" value={courierName} onChange={(e) => setCourierName(e.target.value)} />
          </FormField>
          <FormField label="Tracking Number" htmlFor="ship-modal-track">
            <Input id="ship-modal-track" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} />
          </FormField>
          <FormField label="Location" htmlFor="ship-modal-loc">
            <Input id="ship-modal-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Hub / City" />
          </FormField>
          <FormField label="Event Note" htmlFor="ship-modal-desc">
            <Textarea id="ship-modal-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Shipment Event
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function StaffSupportPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('support.manage');

  const [tickets, setTickets] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('medium');

  const [activeTicket, setActiveTicket] = useState(null);
  const [replyStatus, setReplyStatus] = useState('in_progress');
  const [replyAssignee, setReplyAssignee] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tData, sData] = await Promise.all([
        fetchSupportTickets(),
        canManage ? fetchAssignableStaff().catch(() => []) : Promise.resolve([]),
      ]);
      setTickets(tData);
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

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    try {
      await createSupportTicket({ subject, message, priority });
      toast.success('Ticket created', 'Support record saved.');
      setCreateOpen(false);
      setSubject('');
      setMessage('');
      load();
    } catch (err) {
      toast.error('Failed to create ticket', err.message);
    } finally {
      setSaving(false);
    }
  };

  const openTicket = (t) => {
    setActiveTicket(t);
    setReplyStatus(t.status);
    setReplyAssignee(t.assigned_to || '');
    setReplyMessage('');
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!activeTicket || !canManage) return;
    setSaving(true);
    try {
      await updateSupportTicketAndReply({
        ticketId: activeTicket.id,
        status: replyStatus,
        assignedTo: replyAssignee || null,
        message: replyMessage,
        isInternal: true,
      });
      toast.success('Ticket updated', `${activeTicket.ticket_number} updated.`);
      setActiveTicket(null);
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <p className="text-xs text-ink-secondary">
          Persistent order &amp; customer assistance tickets recorded in Supabase.
        </p>
        {canManage && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Log Support Ticket
          </Button>
        )}
      </div>

      <DataTable
        loading={loading}
        rows={tickets}
        columns={[
          { key: 'ticket_number', label: 'Ticket #', render: (t) => <span className="font-mono text-xs font-semibold">{t.ticket_number}</span> },
          { key: 'subject', label: 'Subject', render: (t) => <span className="font-medium">{t.subject}</span> },
          { key: 'priority', label: 'Priority', render: (t) => <Badge tone={t.priority === 'urgent' || t.priority === 'high' ? 'danger' : 'neutral'}>{t.priority}</Badge> },
          { key: 'status', label: 'Status', render: (t) => <Badge tone={getStatusTone(t.status)}>{t.status.replaceAll('_', ' ')}</Badge> },
          { key: 'assignee', label: 'Assigned', render: (t) => <span className="text-xs">{t.assignee?.full_name || t.assignee?.email || 'Unassigned'}</span> },
          { key: 'updated_at', label: 'Updated', render: (t) => <span className="text-xs">{formatDateTimeIST(t.updated_at)}</span> },
          {
            key: 'actions',
            label: 'Action',
            render: (t) => (
              <Button size="sm" variant="secondary" onClick={() => openTicket(t)}>
                Open
              </Button>
            ),
          },
        ]}
        emptyTitle="No support tickets logged"
        emptyDescription="Customer service records and internal resolution notes appear here."
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Subject" htmlFor="sup-subj" required>
            <Input id="sup-subj" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Address clarification, delayed delivery..." />
          </FormField>
          <FormField label="Priority" htmlFor="sup-prio">
            <Select id="sup-prio" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </FormField>
          <FormField label="Initial Details" htmlFor="sup-msg" required>
            <Textarea id="sup-msg" rows={3} required value={message} onChange={(e) => setMessage(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create Ticket</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(activeTicket)} onClose={() => setActiveTicket(null)} title={activeTicket ? `${activeTicket.ticket_number}: ${activeTicket.subject}` : ''}>
        {activeTicket && (
          <div className="space-y-4">
            <div className="max-h-48 overflow-y-auto space-y-2 rounded-editorial border border-border-soft bg-surface-ivory p-3">
              {(activeTicket.support_ticket_messages || []).map((m) => (
                <div key={m.id} className="text-xs border-b border-border-soft pb-2 last:border-b-0 last:pb-0">
                  <p className="font-semibold text-ink-primary">
                    {m.sender?.full_name || m.sender?.email || 'Staff'} • {formatDateTimeIST(m.created_at)}
                  </p>
                  <p className="text-ink-secondary mt-0.5">{m.message}</p>
                </div>
              ))}
            </div>
            {canManage && (
              <form onSubmit={handleReply} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Status" htmlFor="sup-upd-status">
                    <Select id="sup-upd-status" value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)}>
                      {TICKET_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Assignee" htmlFor="sup-upd-ass">
                    <Select id="sup-upd-ass" value={replyAssignee} onChange={(e) => setReplyAssignee(e.target.value)}>
                      <option value="">Unassigned</option>
                      {staffList.map((s) => (
                        <option key={s.id} value={s.id}>{s.full_name || s.email}</option>
                      ))}
                    </Select>
                  </FormField>
                </div>
                <FormField label="Add Note / Resolution Update" htmlFor="sup-upd-msg">
                  <Textarea id="sup-upd-msg" rows={2} value={replyMessage} onChange={(e) => setReplyMessage(e.target.value)} />
                </FormField>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setActiveTicket(null)}>Close</Button>
                  <Button type="submit" loading={saving}>Save Update</Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
