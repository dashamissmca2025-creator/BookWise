import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Download, Package, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { useToast } from '@/context/ToastContext';
import { fetchCustomerOrderDetail, fetchCustomerOrders } from '@/services/customerAccountService';
import {
  downloadInvoicePdf,
  fetchCustomerOrderPayments,
  openOrderRazorpayCheckout,
} from '@/services/paymentService';
import { formatDateTimeIST, formatINR } from '@/lib/formatters';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

const TRACKING_STAGES = [
  { key: 'pending', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Dispatched' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export function AccountOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await fetchCustomerOrders(user.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your order history..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Card title="Order History">
      {orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="You have not placed any orders yet"
          description="Explore BookWise and place your first order."
          action={
            <Link to="/books">
              <Button variant="secondary">Browse Books</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const totalItems = (o.order_items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
            const addr = o.shipping_address_snapshot || {};
            const isUnpaidOnline =
              o.payment_method !== 'cod' &&
              ['created', 'pending', 'failed', 'cancelled', 'expired'].includes(o.payment_status);
            const displayOrderStatusLabel = isUnpaidOnline
              ? o.payment_status === 'cancelled'
                ? 'payment cancelled'
                : o.payment_status === 'failed'
                  ? 'payment failed'
                  : o.payment_status === 'expired'
                    ? 'payment expired'
                    : 'awaiting payment'
              : o.order_status.replaceAll('_', ' ');
            const displayOrderTone = isUnpaidOnline
              ? o.payment_status === 'failed' || o.payment_status === 'cancelled'
                ? 'error'
                : 'warning'
              : getStatusTone(o.order_status);
            return (
              <div key={o.id} className="rounded-editorial border border-border-soft bg-surface-ivory/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link to={`/account/orders/${o.id}`} className="font-semibold text-base text-brand-forest hover:underline">
                      {o.order_number}
                    </Link>
                    <p className="text-xs text-ink-muted">Placed on {formatDateTimeIST(o.placed_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={getStatusTone(o.payment_status)}>
                      Payment: {PAYMENT_STATUS_LABELS[o.payment_status] || o.payment_status}
                    </Badge>
                    <Badge tone={displayOrderTone}>{displayOrderStatusLabel}</Badge>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary border-t border-border-soft/70 pt-2.5">
                  <p>
                    {totalItems} item(s) • Deliver to {addr.city}, {addr.state} {addr.pincode}
                  </p>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-sm text-ink-primary">{formatINR(o.grand_total)}</span>
                    <Link to={`/account/orders/${o.id}`}>
                      <Button variant={isUnpaidOnline ? 'primary' : 'secondary'} size="sm">
                        {isUnpaidOnline ? 'Complete Payment' : 'Track & View Details'}
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function AccountOrderDetailPage() {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { payment: paymentConfig } = useStoreConfig();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [paymentData, setPaymentData] = useState({ payments: [], refunds: [], creditNotes: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const justPlaced = searchParams.get('placed') === '1';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ordRes, payRes] = await Promise.all([
        fetchCustomerOrderDetail(user.id, orderId),
        fetchCustomerOrderPayments(orderId).catch(() => ({ payments: [], refunds: [], creditNotes: [] })),
      ]);
      setOrder(ordRes);
      setPaymentData(payRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [orderId, user.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading order details..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        description="This order could not be found under your account."
        action={
          <Link to="/account/orders">
            <Button variant="secondary">Back to My Orders</Button>
          </Link>
        }
      />
    );
  }

  const isException = ['cancelled', 'returned', 'refunded'].includes(order.order_status);
  const isUnpaidOnline =
    order.payment_method !== 'cod' &&
    ['created', 'pending', 'failed', 'cancelled', 'expired'].includes(order.payment_status);
  const currentStageIndex = isUnpaidOnline
    ? -1
    : TRACKING_STAGES.findIndex((s) => s.key === order.order_status);
  const addr = order.shipping_address_snapshot || {};
  const invoice = Array.isArray(order.invoices) ? order.invoices[0] : order.invoices;
  const canRetryPayment =
    Boolean(paymentConfig?.razorpay_enabled) &&
    order.payment_method !== 'cod' &&
    ['created', 'pending', 'failed', 'cancelled', 'expired'].includes(order.payment_status) &&
    !['cancelled', 'returned', 'refunded'].includes(order.order_status);

  const handleDownloadInvoice = async () => {
    if (!invoice) return;
    setDownloadingPdf(true);
    try {
      await downloadInvoicePdf({
        orderId: order.id,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoice_number,
      });
    } catch (err) {
      toast.error('Invoice download failed', err.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleRetryPayment = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await openOrderRazorpayCheckout({
        createPayload: {
          retry_order_id: order.id,
          force_new_attempt: true,
        },
        preferredMethod: order.payment_method || 'upi',
        onAlreadyPaid: async (res) => {
          toast.success('Order already paid', res.message || 'Your payment was already received.');
          await load();
          setRetrying(false);
        },
        onVerified: async () => {
          toast.success('Payment successful!', 'Your order is confirmed.');
          await load();
          setRetrying(false);
        },
        onFailure: async (_res, desc) => {
          toast.error('Payment failed. Please try again.', desc);
          await load();
          setRetrying(false);
        },
        onCancel: async () => {
          toast.info('Payment cancelled', 'You can retry payment whenever you are ready.');
          await load();
          setRetrying(false);
        },
      });
    } catch (err) {
      toast.error('Retry unavailable', err.message);
      setRetrying(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to My Orders
      </Link>

      {justPlaced && !isUnpaidOnline && (
        <div className="rounded-editorial border border-status-success/40 bg-status-success/10 p-4 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-status-success shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-ink-primary">Order Confirmed — {order.order_number}</p>
            <p className="text-xs text-ink-secondary mt-0.5">
              Thank you for shopping with BookWise. You can track your order progress below.
            </p>
          </div>
        </div>
      )}

      {isUnpaidOnline && !isException && (
        <div role="alert" className="rounded-editorial border border-status-error/40 bg-status-error/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 text-sm">
            <AlertCircle className="h-5 w-5 text-status-error shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-ink-primary">
                Payment Not Completed — {PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status}
              </p>
              <p className="text-xs text-ink-secondary mt-0.5">
                This order is awaiting payment confirmation and has not been confirmed for dispatch yet.
              </p>
            </div>
          </div>
          {canRetryPayment && (
            <Button size="sm" onClick={handleRetryPayment} loading={retrying}>
              <RefreshCw className="h-3.5 w-3.5" /> Complete / Retry Payment ({formatINR(order.grand_total)})
            </Button>
          )}
        </div>
      )}

      {/* Tracking Timeline */}
      <Card
        title={`Order ${order.order_number}`}
        subtitle={`Placed on ${formatDateTimeIST(order.placed_at)}`}
        actions={
          <Badge
            tone={
              isUnpaidOnline
                ? order.payment_status === 'failed' || order.payment_status === 'cancelled'
                  ? 'error'
                  : 'warning'
                : getStatusTone(order.order_status)
            }
          >
            {isUnpaidOnline
              ? `Awaiting Payment (${PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status})`
              : order.order_status.replaceAll('_', ' ')}
          </Badge>
        }
      >
        {isException ? (
          <div className="rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-ink-primary">
            Current order status: <strong className="capitalize">{order.order_status}</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8 py-2">
            {TRACKING_STAGES.map((stage, idx) => {
              const reached = currentStageIndex >= idx;
              return (
                <div
                  key={stage.key}
                  className={`rounded-editorial border p-2.5 text-center text-[11px] ${
                    reached
                      ? 'border-brand-forest bg-brand-forest text-surface-ivory font-semibold'
                      : 'border-border-soft bg-surface-ivory text-ink-muted'
                  }`}
                >
                  {stage.label}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 border-t border-border-soft pt-3 text-xs text-ink-secondary space-y-1">
          {order.courier_name || order.tracking_number ? (
            <p>
              <strong>Courier:</strong> {order.courier_name || 'Assigned'} •{' '}
              <strong>Tracking #:</strong> {order.tracking_number || 'Pending'}
            </p>
          ) : (
            <p className="text-ink-muted">
              Live courier tracking is not integrated yet; status updates shown reflect BookWise order records.
            </p>
          )}
        </div>
      </Card>

      {/* Order Items Snapshots */}
      <Card title="Books in This Order">
        <div className="divide-y divide-border-soft text-sm">
          {(order.order_items || []).map((item) => (
            <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-ink-primary">{item.title_snapshot}</p>
                <p className="text-xs text-ink-muted">
                  {[item.format_snapshot, item.edition_snapshot, item.isbn_snapshot].filter(Boolean).join(' • ')}
                </p>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Qty: {item.quantity} × {formatINR(item.unit_selling_price_snapshot)}
                </p>
              </div>
              <span className="font-semibold">{formatINR(item.line_total)}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-border-soft pt-4 max-w-xs ml-auto space-y-1.5 text-xs">
          <div className="flex justify-between text-ink-secondary">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          {Number(order.discount_total) > 0 && (
            <div className="flex justify-between text-status-success">
              <span>Discount {order.coupon_code_snapshot ? `(${order.coupon_code_snapshot})` : ''}</span>
              <span>-{formatINR(order.discount_total)}</span>
            </div>
          )}
          <div className="flex justify-between text-ink-secondary">
            <span>Shipping</span>
            <span>{formatINR(order.shipping_charge)}</span>
          </div>
          {Number(order.tax_total) > 0 && (
            <div className="flex justify-between text-ink-secondary">
              <span>GST (CGST+SGST/IGST)</span>
              <span>{formatINR(order.tax_total)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border-soft pt-2 font-semibold text-sm text-ink-primary">
            <span>Grand Total</span>
            <span>{formatINR(order.grand_total)}</span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Card title="Delivery Address">
          <div className="text-xs text-ink-secondary space-y-1">
            <p className="font-semibold text-ink-primary">{addr.recipient_name}</p>
            <p>{addr.address_line_1}</p>
            {addr.address_line_2 && <p>{addr.address_line_2}</p>}
            <p>{addr.city}, {addr.state} — {addr.pincode}</p>
            <p>{addr.country || 'India'} • {addr.phone}</p>
          </div>
        </Card>
        <Card title="Payment, Invoice &amp; Status History">
          <div className="space-y-3 text-xs text-ink-secondary mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <strong>Method:</strong> {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
              </p>
              <Badge tone={getStatusTone(order.payment_status)}>
                {PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status}
              </Badge>
            </div>

            {order.razorpay_payment_id && (
              <p className="font-mono text-[11px] text-ink-muted">
                Payment Ref: {order.razorpay_payment_id}
              </p>
            )}

            {canRetryPayment && (
              <Button size="sm" onClick={handleRetryPayment} loading={retrying}>
                <RefreshCw className="h-3.5 w-3.5" /> Complete / Retry Payment ({formatINR(order.grand_total)})
              </Button>
            )}

            {invoice && (
              <div className="rounded-editorial border border-border-soft bg-surface-ivory/60 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink-primary">Invoice {invoice.invoice_number}</p>
                  <p className="text-[11px] text-ink-muted">
                    Issued {formatDateTimeIST(invoice.invoice_date)}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={handleDownloadInvoice} loading={downloadingPdf}>
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </Button>
              </div>
            )}

            {paymentData.refunds?.length > 0 && (
              <div className="rounded-editorial border border-border-soft bg-surface-ivory/60 p-3 space-y-1">
                <p className="font-semibold text-ink-primary">Refund History</p>
                {paymentData.refunds.map((ref) => (
                  <p key={ref.id} className="text-[11px] flex justify-between">
                    <span>
                      {formatINR(ref.amount)} ({ref.refund_type}) — {ref.status}
                    </span>
                    <span className="font-mono text-ink-muted">{ref.razorpay_refund_id || 'Pending'}</span>
                  </p>
                ))}
              </div>
            )}
          </div>

          <ul className="space-y-2 text-xs border-t border-border-soft pt-3">
            {[...(order.order_status_history || [])]
              .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
              .map((h) => (
                <li key={h.id} className="flex justify-between gap-2 text-ink-secondary">
                  <span className="capitalize">{h.to_status.replaceAll('_', ' ')}</span>
                  <span className="text-ink-muted">{formatDateTimeIST(h.created_at)}</span>
                </li>
              ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
