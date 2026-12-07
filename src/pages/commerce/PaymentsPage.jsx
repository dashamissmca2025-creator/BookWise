import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchAdminTransactions,
  initiateRazorpayRefund,
  reconcileOrderPayment,
} from '@/services/paymentService';
import { formatDateTimeIST, formatINR } from '@/lib/formatters';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';

export function PaymentsPage() {
  const { isAdmin, hasPermission } = useAuth();
  const toast = useToast();
  const canRefund = isAdmin || hasPermission('payments.refund');
  const canReconcile = isAdmin || hasPermission('payments.reconcile');

  const [tab, setTab] = useState('transactions'); // transactions | attempts | refunds | webhooks
  const [data, setData] = useState({ payments: [], attempts: [], refunds: [], webhooks: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedTx, setSelectedTx] = useState(null);
  const [reconciling, setReconciling] = useState(false);

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchAdminTransactions());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.payments || []).filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (methodFilter && p.payment_method !== methodFilter) return false;
      if (fromDate && p.created_at < `${fromDate}T00:00:00`) return false;
      if (toDate && p.created_at > `${toDate}T23:59:59`) return false;
      if (q) {
        return (
          p.order?.order_number?.toLowerCase().includes(q) ||
          p.order_id?.toLowerCase().includes(q) ||
          p.razorpay_order_id?.toLowerCase().includes(q) ||
          p.razorpay_payment_id?.toLowerCase().includes(q) ||
          p.order?.customer_name_snapshot?.toLowerCase().includes(q) ||
          p.order?.customer_email_snapshot?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.payments, search, statusFilter, methodFilter, fromDate, toDate]);

  const latestWebhookByOrder = useMemo(() => {
    const map = {};
    for (const ev of data.webhooks || []) {
      const key = ev.order_id || ev.razorpay_order_id;
      if (key && !map[key]) map[key] = ev;
    }
    return map;
  }, [data.webhooks]);

  const handleReconcile = async (orderId, recoverCaptured = false) => {
    setReconciling(true);
    try {
      const res = await reconcileOrderPayment(orderId, recoverCaptured);
      toast.success(
        'Reconciliation complete',
        res.mismatch_reason || `Status: ${res.reconciliation_status}`
      );
      await load();
      setSelectedTx((prev) =>
        prev ? (data.payments.find((p) => p.id === prev.id) || prev) : null
      );
    } catch (err) {
      toast.error('Reconciliation failed', err.message);
    } finally {
      setReconciling(false);
    }
  };

  const openRefundModal = (tx) => {
    const maxRefundable = Math.max(0, Number(tx.amount || 0) - Number(tx.refunded_amount || 0));
    setRefundAmount(maxRefundable.toFixed(2));
    setRefundReason('');
    setRefundOpen(true);
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTx) return;
    setRefunding(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? `ref-${crypto.randomUUID()}`
          : `ref-${selectedTx.id}-${Date.now()}`;
      await initiateRazorpayRefund({
        paymentId: selectedTx.id,
        amountRupees: refundAmount,
        reason: refundReason.trim(),
        idempotencyKey,
      });
      toast.success('Refund initiated', 'Razorpay refund recorded cleanly.');
      setRefundOpen(false);
      setSelectedTx(null);
      load();
    } catch (err) {
      toast.error('Refund failed', err.message);
    } finally {
      setRefunding(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ['transactions', `Transactions (${data.payments.length})`],
            ['attempts', `Attempts (${data.attempts.length})`],
            ['refunds', `Refunds (${data.refunds.length})`],
            ['webhooks', `Webhook Logs (${data.webhooks.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-editorial border px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === key
                  ? 'border-brand-forest bg-brand-forest text-surface-ivory'
                  : 'border-border-soft bg-surface-white text-ink-secondary hover:bg-surface-warm'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Button variant="secondary" size="sm" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {tab === 'transactions' && (
        <>
          <div className="grid grid-cols-1 gap-3 rounded-editorial border border-border-soft bg-surface-white p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
              <Input
                placeholder="Order #, Order ID, Razorpay ID, Customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Payment Statuses</option>
              {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <Select aria-label="Filter method" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
              <option value="">All Methods</option>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <Input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <Input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>

          <DataTable
            loading={loading}
            rows={filteredPayments}
            emptyTitle="No payment transactions yet"
            emptyDescription="Razorpay and collected COD transactions will appear here."
            columns={[
              {
                key: 'order',
                label: 'Order',
                render: (p) => (
                  <div className="text-xs">
                    <Link to={`/admin/orders/${p.order_id}`} className="font-semibold text-brand-forest hover:underline">
                      {p.order?.order_number || p.order_id.slice(0, 8)}
                    </Link>
                    <p className="text-ink-muted">{p.order?.customer_name_snapshot}</p>
                    <p className="text-[11px] text-ink-muted">{p.order?.customer_email_snapshot}</p>
                  </div>
                ),
              },
              {
                key: 'razorpay_ids',
                label: 'Gateway References',
                render: (p) => (
                  <div className="text-[11px] font-mono text-ink-secondary space-y-0.5">
                    <p>Ord: {p.razorpay_order_id || 'COD'}</p>
                    <p>Pay: {p.razorpay_payment_id || '—'}</p>
                  </div>
                ),
              },
              {
                key: 'method',
                label: 'Method',
                render: (p) => (
                  <span className="text-xs capitalize">
                    {PAYMENT_METHOD_LABELS[p.payment_method] || p.payment_method || '—'}
                  </span>
                ),
              },
              {
                key: 'amount',
                label: 'Amount',
                render: (p) => (
                  <div className="text-xs">
                    <p className="font-semibold text-ink-primary">{formatINR(p.amount)}</p>
                    {Number(p.refunded_amount) > 0 && (
                      <p className="text-status-error">Refunded: {formatINR(p.refunded_amount)}</p>
                    )}
                  </div>
                ),
              },
              {
                key: 'status',
                label: 'Status / Recon',
                render: (p) => (
                  <div className="space-y-1">
                    <Badge tone={getStatusTone(p.status)}>{p.status}</Badge>
                    <Badge tone={getStatusTone(p.reconciliation_status)}>{p.reconciliation_status}</Badge>
                  </div>
                ),
              },
              {
                key: 'timestamps',
                label: 'Timestamps',
                render: (p) => (
                  <div className="text-[11px] text-ink-muted space-y-0.5">
                    <p>Created: {formatDateTimeIST(p.created_at)}</p>
                    {p.captured_at && <p>Paid: {formatDateTimeIST(p.captured_at)}</p>}
                    {(latestWebhookByOrder[p.order_id] || latestWebhookByOrder[p.razorpay_order_id]) && (
                      <p>Webhook: {(latestWebhookByOrder[p.order_id] || latestWebhookByOrder[p.razorpay_order_id]).event_type}</p>
                    )}
                  </div>
                ),
              },
              {
                key: 'actions',
                label: 'Inspect',
                render: (p) => (
                  <Button variant="secondary" size="sm" onClick={() => setSelectedTx(p)}>
                    <Eye className="h-3.5 w-3.5" /> Details
                  </Button>
                ),
              },
            ]}
          />
        </>
      )}

      {tab === 'attempts' && (
        <DataTable
          loading={loading}
          rows={data.attempts}
          emptyTitle="No payment attempts recorded"
          columns={[
            { key: 'order', label: 'Order #', render: (a) => <Link to={`/admin/orders/${a.order_id}`} className="font-semibold text-brand-forest hover:underline">{a.order?.order_number || a.order_id.slice(0, 8)}</Link> },
            { key: 'attempt', label: 'Attempt #', render: (a) => <span>#{a.attempt_number}</span> },
            { key: 'rzp_order', label: 'Razorpay Order ID', render: (a) => <span className="font-mono text-xs">{a.razorpay_order_id || '—'}</span> },
            { key: 'amount', label: 'Amount', render: (a) => <span className="font-semibold">{formatINR(a.amount)}</span> },
            { key: 'status', label: 'Status', render: (a) => <Badge tone={getStatusTone(a.status)}>{a.status}</Badge> },
            { key: 'failure', label: 'Failure Info', render: (a) => <span className="text-xs text-ink-muted">{a.failure_description || '—'}</span> },
            { key: 'created_at', label: 'Created (IST)', render: (a) => <span className="text-xs">{formatDateTimeIST(a.created_at)}</span> },
          ]}
        />
      )}

      {tab === 'refunds' && (
        <DataTable
          loading={loading}
          rows={data.refunds}
          emptyTitle="No refunds initiated"
          columns={[
            { key: 'order', label: 'Order #', render: (r) => <Link to={`/admin/orders/${r.order_id}`} className="font-semibold text-brand-forest hover:underline">{r.order?.order_number || r.order_id.slice(0, 8)}</Link> },
            { key: 'rzp_ref', label: 'Razorpay Refund ID', render: (r) => <span className="font-mono text-xs">{r.razorpay_refund_id || '—'}</span> },
            { key: 'type', label: 'Type', render: (r) => <span className="capitalize text-xs">{r.refund_type}</span> },
            { key: 'amount', label: 'Amount', render: (r) => <span className="font-semibold">{formatINR(r.amount)}</span> },
            { key: 'status', label: 'Status', render: (r) => <Badge tone={getStatusTone(r.status)}>{r.status}</Badge> },
            { key: 'reason', label: 'Reason', render: (r) => <span className="text-xs text-ink-secondary">{r.reason}</span> },
            { key: 'created_at', label: 'Created (IST)', render: (r) => <span className="text-xs">{formatDateTimeIST(r.created_at)}</span> },
          ]}
        />
      )}

      {tab === 'webhooks' && (
        <DataTable
          loading={loading}
          rows={data.webhooks}
          emptyTitle="No Razorpay webhook events logged yet"
          columns={[
            { key: 'event_type', label: 'Event Type', render: (w) => <span className="font-mono text-xs font-semibold">{w.event_type}</span> },
            { key: 'event_id', label: 'Event ID', render: (w) => <span className="font-mono text-[11px]">{w.event_id}</span> },
            { key: 'sig', label: 'Signature', render: (w) => <Badge tone={w.signature_valid ? 'success' : 'danger'}>{w.signature_valid ? 'Valid' : 'Invalid'}</Badge> },
            { key: 'status', label: 'Processing', render: (w) => <Badge tone={getStatusTone(w.processing_status)}>{w.processing_status}</Badge> },
            { key: 'rzp_order', label: 'Razorpay Order', render: (w) => <span className="font-mono text-xs">{w.razorpay_order_id || '—'}</span> },
            { key: 'error', label: 'Error / Note', render: (w) => <span className="text-xs text-status-error">{w.error_message || '—'}</span> },
            { key: 'received_at', label: 'Received (IST)', render: (w) => <span className="text-xs">{formatDateTimeIST(w.received_at)}</span> },
          ]}
        />
      )}

      {/* Transaction Detail & Reconciliation / Refund Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={`Transaction ${selectedTx?.razorpay_payment_id || selectedTx?.order?.order_number || ''}`}
      >
        {selectedTx && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-editorial border border-border-soft bg-surface-ivory/60 p-3.5">
              <p><strong>Internal Order #:</strong> {selectedTx.order?.order_number}</p>
              <p><strong>Internal Order ID:</strong> <span className="font-mono">{selectedTx.order_id}</span></p>
              <p><strong>Customer:</strong> {selectedTx.order?.customer_name_snapshot}</p>
              <p><strong>Email:</strong> {selectedTx.order?.customer_email_snapshot}</p>
              <p><strong>Gateway:</strong> {selectedTx.gateway}</p>
              <p><strong>Method:</strong> {selectedTx.payment_method}</p>
              <p><strong>Amount:</strong> {formatINR(selectedTx.amount)} ({selectedTx.currency})</p>
              <p><strong>Refunded:</strong> {formatINR(selectedTx.refunded_amount)}</p>
              <p><strong>Razorpay Order ID:</strong> <span className="font-mono">{selectedTx.razorpay_order_id || '—'}</span></p>
              <p><strong>Razorpay Payment ID:</strong> <span className="font-mono">{selectedTx.razorpay_payment_id || '—'}</span></p>
              <p><strong>Verified Via:</strong> {selectedTx.verified_via || '—'}</p>
              <p><strong>Reconciliation:</strong> {selectedTx.reconciliation_status}</p>
            </div>

            {selectedTx.method_details && Object.keys(selectedTx.method_details).length > 0 && (
              <Card title="Masked Method Metadata">
                <pre className="overflow-x-auto text-[11px] text-ink-secondary">
                  {JSON.stringify(selectedTx.method_details, null, 2)}
                </pre>
              </Card>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border-soft">
              {canReconcile && selectedTx.gateway === 'razorpay' && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={reconciling}
                    onClick={() => handleReconcile(selectedTx.order_id, false)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reconcile with Razorpay
                  </Button>
                  {selectedTx.status !== 'paid' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={reconciling}
                      onClick={() => handleReconcile(selectedTx.order_id, true)}
                    >
                      Recover Captured Payment
                    </Button>
                  )}
                </>
              )}
              {canRefund &&
                selectedTx.gateway === 'razorpay' &&
                ['paid', 'partially_refunded'].includes(selectedTx.status) &&
                Number(selectedTx.amount) > Number(selectedTx.refunded_amount) && (
                  <Button size="sm" variant="danger" onClick={() => openRefundModal(selectedTx)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Issue Refund
                  </Button>
                )}
            </div>
          </div>
        )}
      </Modal>

      {/* Refund Initiation Modal */}
      <Modal open={refundOpen} onClose={() => setRefundOpen(false)} title="Initiate Razorpay Refund" maxWidth="max-w-md">
        <form onSubmit={handleRefundSubmit} className="space-y-4">
          <FormField
            label="Refund Amount (₹)"
            required
            hint={
              selectedTx
                ? `Max refundable: ${formatINR(Math.max(0, Number(selectedTx.amount) - Number(selectedTx.refunded_amount)))}`
                : undefined
            }
          >
            <Input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
          </FormField>
          <FormField label="Refund Reason" required>
            <Textarea
              rows={3}
              required
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Customer return approved / duplicate charge / cancelled item..."
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRefundOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={refunding}>Confirm Refund</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
