import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { fetchCustomerDetail, fetchCustomers, toggleCustomerActive } from '@/services/commerceService';
import { formatDateIST, formatINR } from '@/lib/formatters';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { DataTable } from '@/components/DataTable';
import { Input } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';

export function CustomersPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCustomers(await fetchCustomers());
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
    return customers.filter(
      (c) =>
        !q ||
        c.full_name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const openCustomer = async (customer) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      setDetailData(await fetchCustomerDetail(customer.id));
    } catch (err) {
      toast.error('Load failed', err.message);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleStatus = async (c) => {
    try {
      await toggleCustomerActive(c.id, c.email, !c.is_active);
      toast.success('Customer updated', `${c.email} is now ${!c.is_active ? 'active' : 'inactive'}.`);
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'full_name',
      label: 'Customer',
      render: (c) => (
        <div>
          <p className="font-semibold text-ink-primary">{c.full_name || 'Unnamed Customer'}</p>
          <p className="text-xs text-ink-muted">{c.email}</p>
        </div>
      ),
    },
    { key: 'phone', label: 'Phone', render: (c) => <span className="text-xs">{c.phone || '—'}</span> },
    { key: 'created_at', label: 'Registered', render: (c) => <span className="text-xs">{formatDateIST(c.created_at)}</span> },
    { key: 'order_count', label: 'Orders', render: (c) => <span className="font-medium">{c.order_count}</span> },
    {
      key: 'total_spent',
      label: 'Total Purchase Value',
      render: (c) => <span className="font-semibold">{formatINR(c.total_spent)}</span>,
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (c) => <Badge tone={c.is_active ? 'success' : 'danger'}>{c.is_active ? 'Active' : 'Suspended'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => openCustomer(c)}>
            <Eye className="h-3.5 w-3.5" /> Profile
          </Button>
          {isAdmin && (
            <Button variant="ghost" size="sm" onClick={() => handleToggleStatus(c)}>
              {c.is_active ? 'Suspend' : 'Activate'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search customer name, email, or phone..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <p className="text-xs text-ink-muted">
          Total purchase value excludes cancelled and refunded orders. Passwords are never accessible.
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyTitle="No customers registered yet"
        emptyDescription="Customer accounts will appear here once registration opens on the storefront."
      />

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData?.profile?.full_name || detailData?.profile?.email || 'Customer Profile'}
      >
        {detailLoading ? (
          <p className="text-sm text-ink-secondary">Loading customer details...</p>
        ) : (
          detailData && (
            <div className="space-y-5 text-sm">
              <div className="rounded-editorial bg-surface-ivory p-3.5 text-xs space-y-1">
                <p><strong>Email:</strong> {detailData.profile.email}</p>
                <p><strong>Phone:</strong> {detailData.profile.phone || '—'}</p>
                <p><strong>Registered:</strong> {formatDateIST(detailData.profile.created_at)}</p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-2">
                  Saved Addresses ({detailData.addresses.length})
                </h3>
                {detailData.addresses.length === 0 ? (
                  <p className="text-xs text-ink-muted">No saved addresses.</p>
                ) : (
                  <div className="space-y-2">
                    {detailData.addresses.map((addr) => (
                      <div key={addr.id} className="rounded-editorial border border-border-soft p-3 text-xs">
                        <p className="font-semibold text-ink-primary">
                          {addr.recipient_name} {addr.label ? `(${addr.label})` : ''}
                        </p>
                        <p className="text-ink-secondary">
                          {addr.address_line_1}, {addr.city}, {addr.state} — {addr.pincode}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-2">
                  Order History ({detailData.orders.length})
                </h3>
                {detailData.orders.length === 0 ? (
                  <p className="text-xs text-ink-muted">No orders placed.</p>
                ) : (
                  <div className="space-y-2">
                    {detailData.orders.map((ord) => (
                      <div key={ord.id} className="flex items-center justify-between rounded-editorial border border-border-soft px-3 py-2 text-xs">
                        <div>
                          <p className="font-semibold">{ord.order_number}</p>
                          <p className="text-ink-muted">{formatDateIST(ord.placed_at)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={getStatusTone(ord.order_status)}>{ord.order_status}</Badge>
                          <span className="font-semibold">{formatINR(ord.grand_total)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
