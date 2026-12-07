import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, FileText } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { fetchOrderDetail, updateOrderStatus } from '@/services/commerceService';
import { downloadInvoicePdf, issueOrderInvoice, recordCodCollection } from '@/services/paymentService';
import { formatDateTimeIST, formatINR } from '@/lib/formatters';
import { ORDER_STATUS_LIFECYCLE, PAYMENT_METHOD_LABELS } from '@/utils/constants';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { ErrorState, LoadingState, PendingApprovalBanner } from '@/components/StateViews';

function AddressBlock({ title, address }) {
  if (!address) return null;
  return (
    <div className="rounded-editorial border border-border-soft bg-surface-ivory/60 p-3.5 text-xs space-y-1">
      <p className="font-semibold uppercase tracking-wide text-ink-secondary">{title}</p>
      <p className="font-semibold text-ink-primary">{address.recipient_name || '—'}</p>
      <p className="text-ink-secondary">{address.address_line_1}</p>
      {address.address_line_2 && <p className="text-ink-secondary">{address.address_line_2}</p>}
      <p className="text-ink-secondary">
        {[address.city, address.state, address.pincode].filter(Boolean).join(', ')}
      </p>
      <p className="text-ink-muted">{address.country || 'India'} {address.phone ? `• ${address.phone}` : ''}</p>
    </div>
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const { isAdmin, hasPermission } = useAuth();
  const toast = useToast();
  const canUpdateStatus = hasPermission('orders.update_status');
  const canManageInvoice = isAdmin || hasPermission('tax.manage') || hasPermission('invoices.manage');

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [courierName, setCourierName] = useState('');
  const [updating, setUpdating] = useState(false);

  const [codAmount, setCodAmount] = useState('');
  const [codRef, setCodRef] = useState('');
  const [codNotes, setCodNotes] = useState('');
  const [collectingCod, setCollectingCod] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchOrderDetail(id);
      setOrder(data);
      setNextStatus(data.order_status);
      setTrackingNumber(data.tracking_number || '');
      setCourierName(data.courier_name || '');
      setCodAmount(String(data.grand_total ?? ''));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      await updateOrderStatus({
        orderId: order.id,
        toStatus: nextStatus,
        note: statusNote,
        trackingNumber,
        courierName,
      });
      toast.success('Order updated', `Status changed to ${nextStatus}.`);
      setStatusNote('');
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleIssueInvoice = async () => {
    if (!order) return;
    setInvoiceBusy(true);
    try {
      const inv = await issueOrderInvoice(order.id);
      toast.success('Invoice issued', `Generated invoice ${inv.invoice_number}.`);
      load();
    } catch (err) {
      toast.error('Invoice failed', err.message);
    } finally {
      setInvoiceBusy(false);
    }
  };

  const handleDownloadPdf = async (inv) => {
    setInvoiceBusy(true);
    try {
      await downloadInvoicePdf({
        orderId: order.id,
        invoiceId: inv.id,
        invoiceNumber: inv.invoice_number,
      });
    } catch (err) {
      toast.error('PDF download failed', err.message);
    } finally {
      setInvoiceBusy(false);
    }
  };

  const handleCodCollect = async (e) => {
    e.preventDefault();
    setCollectingCod(true);
    try {
      await recordCodCollection({
        orderId: order.id,
        collectedAmount: codAmount,
        reference: codRef,
        notes: codNotes,
      });
      toast.success('COD collection recorded', 'Order payment marked paid.');
      load();
    } catch (err) {
      toast.error('COD update failed', err.message);
    } finally {
      setCollectingCod(false);
    }
  };

  if (loading) return <LoadingState label="Loading order details..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return null;

  const invoice = Array.isArray(order.invoices) ? order.invoices[0] : order.invoices;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-forest hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone={getStatusTone(order.payment_status)}>Payment: {order.payment_status}</Badge>
          <Badge tone={getStatusTone(order.order_status)}>Order: {order.order_status.replaceAll('_', ' ')}</Badge>
        </div>
      </div>

      <PendingApprovalBanner
        title="Order Lifecycle & Snapshot Integrity"
        description="Line item prices, taxes, and billing/shipping snapshots are preserved permanently as captured at order placement. The 11-status lifecycle remains subject to final owner sign-off."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title={`Order ${order.order_number}`} subtitle={`Placed ${formatDateTimeIST(order.placed_at)}`}>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-soft text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-ink-secondary">
                    <th className="py-2 pr-3">Book Snapshot</th>
                    <th className="py-2 px-3">Qty</th>
                    <th className="py-2 px-3">Unit Price</th>
                    <th className="py-2 px-3">Tax (GST)</th>
                    <th className="py-2 pl-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {(order.order_items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-ink-primary">{item.title_snapshot}</p>
                        <p className="text-xs text-ink-muted">
                          {[item.format_snapshot, item.edition_snapshot, item.isbn_snapshot, item.sku_snapshot]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                        {item.hsn_code_snapshot && (
                          <p className="text-[11px] text-ink-muted">HSN: {item.hsn_code_snapshot}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">{item.quantity}</td>
                      <td className="py-3 px-3">{formatINR(item.unit_selling_price_snapshot)}</td>
                      <td className="py-3 px-3 text-xs text-ink-secondary">
                        {formatINR(Number(item.cgst_amount) + Number(item.sgst_amount) + Number(item.igst_amount))}
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold">{formatINR(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 border-t border-border-soft pt-4 space-y-1.5 text-sm max-w-xs ml-auto">
              <div className="flex justify-between text-ink-secondary">
                <span>Subtotal</span>
                <span>{formatINR(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Discount {order.coupon_code_snapshot ? `(${order.coupon_code_snapshot})` : ''}</span>
                <span>-{formatINR(order.discount_total)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Shipping</span>
                <span>{formatINR(order.shipping_charge)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary text-xs">
                <span>CGST / SGST / IGST</span>
                <span>
                  {formatINR(order.cgst_total)} / {formatINR(order.sgst_total)} / {formatINR(order.igst_total)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border-soft pt-2 font-semibold text-base text-ink-primary">
                <span>Grand Total</span>
                <span>{formatINR(order.grand_total)}</span>
              </div>
            </div>
          </Card>

          <Card title="Payment Attempts &amp; Transactions">
            {(order.payment_attempts || []).length === 0 && (order.payments || []).length === 0 ? (
              <p className="text-sm text-ink-muted">No gateway attempts recorded for this order.</p>
            ) : (
              <div className="space-y-4 text-xs">
                {(order.payment_attempts || []).length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold uppercase tracking-wide text-ink-secondary">Attempts</p>
                    {[...(order.payment_attempts || [])]
                      .sort((a, b) => b.attempt_number - a.attempt_number)
                      .map((att) => (
                        <div key={att.id} className="flex flex-wrap items-center justify-between gap-2 rounded-editorial border border-border-soft bg-surface-ivory/50 p-3">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-ink-primary">
                              Attempt #{att.attempt_number} — <span className="font-mono">{att.razorpay_order_id || 'COD'}</span>
                            </p>
                            {att.failure_description && (
                              <p className="text-status-error">{att.failure_description}</p>
                            )}
                            <p className="text-ink-muted">{formatDateTimeIST(att.created_at)}</p>
                          </div>
                          <div className="text-right space-y-1">
                            <p className="font-semibold">{formatINR(att.amount)}</p>
                            <Badge tone={getStatusTone(att.status)}>{att.status}</Badge>
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {(order.payment_refunds || []).length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold uppercase tracking-wide text-ink-secondary">Refunds</p>
                    {order.payment_refunds.map((ref) => (
                      <div key={ref.id} className="flex flex-wrap items-center justify-between gap-2 rounded-editorial border border-border-soft p-3">
                        <div>
                          <p className="font-semibold">{formatINR(ref.amount)} ({ref.refund_type})</p>
                          <p className="text-ink-secondary">{ref.reason}</p>
                        </div>
                        <Badge tone={getStatusTone(ref.status)}>{ref.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card title="Order Status History">
            {(order.order_status_history || []).length === 0 ? (
              <p className="text-sm text-ink-muted">No status transitions recorded yet.</p>
            ) : (
              <ul className="space-y-3">
                {[...(order.order_status_history || [])]
                  .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                  .map((h) => (
                    <li key={h.id} className="flex items-start justify-between gap-3 rounded-editorial border border-border-soft bg-surface-ivory/50 p-3 text-xs">
                      <div>
                        <p className="font-semibold text-ink-primary">
                          {h.from_status ? `${h.from_status} → ` : ''}
                          {h.to_status}
                        </p>
                        {h.note && <p className="mt-0.5 text-ink-secondary">{h.note}</p>}
                        <p className="mt-0.5 text-ink-muted">By: {h.actor?.full_name || h.actor?.email || 'System'}</p>
                      </div>
                      <span className="text-ink-muted whitespace-nowrap">{formatDateTimeIST(h.created_at)}</span>
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {canUpdateStatus && (
            <Card title="Update Order Status">
              <form onSubmit={handleStatusSubmit} className="space-y-3.5">
                <FormField label="Order Status" htmlFor="ord-status">
                  <Select id="ord-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    {ORDER_STATUS_LIFECYCLE.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Courier Name" htmlFor="ord-courier">
                  <Input id="ord-courier" value={courierName} onChange={(e) => setCourierName(e.target.value)} placeholder="Manual / TBD" />
                </FormField>
                <FormField label="Tracking Number" htmlFor="ord-track">
                  <Input id="ord-track" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} />
                </FormField>
                <FormField label="Status Note" htmlFor="ord-note">
                  <Textarea id="ord-note" rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
                </FormField>
                <Button type="submit" loading={updating} className="w-full">
                  Update Status
                </Button>
              </form>
            </Card>
          )}

          <Card title="Customer & Fulfilment">
            <div className="space-y-3 text-xs">
              <div>
                <p className="font-semibold text-ink-primary">{order.customer_name_snapshot}</p>
                <p className="text-ink-secondary">{order.customer_email_snapshot}</p>
                {order.customer_phone_snapshot && <p className="text-ink-muted">{order.customer_phone_snapshot}</p>}
              </div>
              <p>
                <strong>Payment Method:</strong> {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
              </p>
              {order.razorpay_order_id && (
                <p className="font-mono text-[11px] text-ink-muted">Razorpay Order: {order.razorpay_order_id}</p>
              )}
              {order.razorpay_payment_id && (
                <p className="font-mono text-[11px] text-ink-muted">Razorpay Payment: {order.razorpay_payment_id}</p>
              )}
              <AddressBlock title="Shipping Address Snapshot" address={order.shipping_address_snapshot} />
              <AddressBlock title="Billing Address Snapshot" address={order.billing_address_snapshot} />
            </div>
          </Card>

          {canUpdateStatus && order.payment_method === 'cod' && order.payment_status !== 'paid' && order.order_status !== 'cancelled' && (
            <Card title="Record COD Payment Collection">
              <form onSubmit={handleCodCollect} className="space-y-3">
                <FormField label="Collected Amount (₹)" required>
                  <Input type="number" step="0.01" min="0" required value={codAmount} onChange={(e) => setCodAmount(e.target.value)} />
                </FormField>
                <FormField label="Receipt / UPI Ref (Optional)">
                  <Input value={codRef} onChange={(e) => setCodRef(e.target.value)} placeholder="Cash receipt or delivery UPI ref" />
                </FormField>
                <FormField label="Collection Notes">
                  <Input value={codNotes} onChange={(e) => setCodNotes(e.target.value)} placeholder="Collected by courier / staff" />
                </FormField>
                <Button type="submit" size="sm" loading={collectingCod} className="w-full">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark COD Collected &amp; Paid
                </Button>
              </form>
            </Card>
          )}

          <Card title="Invoice Snapshot">
            {invoice ? (
              <div className="space-y-2 text-xs text-ink-secondary">
                <p><strong>Invoice #:</strong> {invoice.invoice_number}</p>
                <p><strong>Type:</strong> {invoice.invoice_type === 'bill_of_supply' ? 'Bill of Supply' : 'Tax Invoice'}</p>
                <p><strong>Date:</strong> {formatDateTimeIST(invoice.invoice_date)}</p>
                <p><strong>Status:</strong> {invoice.status}</p>
                <p><strong>Seller GSTIN:</strong> {invoice.seller_gstin_snapshot || 'Not configured'}</p>
                <p><strong>Place of Supply:</strong> {invoice.place_of_supply || '—'}</p>
                <p><strong>Grand Total:</strong> {formatINR(invoice.grand_total)}</p>
                <Button size="sm" variant="secondary" onClick={() => handleDownloadPdf(invoice)} loading={invoiceBusy} className="w-full mt-2">
                  <Download className="h-3.5 w-3.5" /> Download Invoice PDF
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-ink-muted">No invoice record generated for this order yet.</p>
                {canManageInvoice && order.order_status !== 'cancelled' && (
                  <Button size="sm" variant="secondary" onClick={handleIssueInvoice} loading={invoiceBusy} className="w-full">
                    <FileText className="h-3.5 w-3.5" /> Generate Invoice Now
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
