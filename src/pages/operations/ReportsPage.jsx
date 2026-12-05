import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { fetchOrders } from '@/services/commerceService';
import { fetchBooks } from '@/services/catalogueService';
import { exportToCsv } from '@/lib/csvExport';
import { formatDateIST, formatINR } from '@/lib/formatters';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { Input, Select } from '@/components/FormControls';
import { ErrorState, LoadingState } from '@/components/StateViews';

export function ReportsPage() {
  const [orders, setOrders] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ordData, bookData] = await Promise.all([fetchOrders(), fetchBooks()]);
      setOrders(ordData);
      setBooks(bookData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (fromDate && o.placed_at < `${fromDate}T00:00:00`) return false;
      if (toDate && o.placed_at > `${toDate}T23:59:59`) return false;
      if (paymentMethod && o.payment_method !== paymentMethod) return false;
      return true;
    });
  }, [orders, fromDate, toDate, paymentMethod]);

  const summary = useMemo(() => {
    const valid = filteredOrders.filter((o) => !['cancelled', 'refunded'].includes(o.order_status));
    const gross = valid.reduce((s, o) => s + Number(o.grand_total || 0), 0);
    const tax = valid.reduce((s, o) => s + Number(o.tax_total || 0), 0);
    const discounts = valid.reduce((s, o) => s + Number(o.discount_total || 0), 0);
    const aov = valid.length ? gross / valid.length : 0;
    return { validCount: valid.length, gross, tax, discounts, aov };
  }, [filteredOrders]);

  const handleExportOrders = () => {
    exportToCsv(`bookwise-orders-report-${new Date().toISOString().slice(0, 10)}.csv`, filteredOrders, [
      { label: 'Order Number', accessor: 'order_number' },
      { label: 'Placed Date', accessor: (r) => formatDateIST(r.placed_at) },
      { label: 'Customer', accessor: 'customer_name_snapshot' },
      { label: 'Email', accessor: 'customer_email_snapshot' },
      { label: 'Payment Method', accessor: 'payment_method' },
      { label: 'Payment Status', accessor: 'payment_status' },
      { label: 'Order Status', accessor: 'order_status' },
      { label: 'Subtotal (INR)', accessor: 'subtotal' },
      { label: 'Discount (INR)', accessor: 'discount_total' },
      { label: 'Tax (INR)', accessor: 'tax_total' },
      { label: 'Grand Total (INR)', accessor: 'grand_total' },
    ]);
  };

  const handleExportCatalogue = () => {
    exportToCsv(`bookwise-catalogue-report-${new Date().toISOString().slice(0, 10)}.csv`, books, [
      { label: 'Title', accessor: 'title' },
      { label: 'ISBN-13', accessor: 'isbn_13' },
      { label: 'SKU', accessor: 'sku' },
      { label: 'Category', accessor: (r) => r.category?.name || '' },
      { label: 'Publisher', accessor: (r) => r.publisher?.name || '' },
      { label: 'MRP (INR)', accessor: 'mrp' },
      { label: 'Selling Price (INR)', accessor: 'selling_price' },
      { label: 'Status', accessor: 'status' },
    ]);
  };

  if (loading) return <LoadingState label="Generating analytics..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
          <Input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
          <Select aria-label="Payment method filter" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-44">
            <option value="">All Payment Methods</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="netbanking">Net Banking</option>
            <option value="cod">COD</option>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportCatalogue}>
            <Download className="h-4 w-4" /> Export Catalogue CSV
          </Button>
          <Button size="sm" onClick={handleExportOrders}>
            <Download className="h-4 w-4" /> Export Orders CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Qualifying Orders</p>
          <p className="mt-1 text-2xl font-semibold">{summary.validCount}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Gross Revenue</p>
          <p className="mt-1 text-2xl font-semibold">{formatINR(summary.gross)}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Average Order Value</p>
          <p className="mt-1 text-2xl font-semibold">{formatINR(summary.aov)}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total GST Recorded</p>
          <p className="mt-1 text-2xl font-semibold">{formatINR(summary.tax)}</p>
        </Card>
      </div>

      <Card title="Orders Report Breakdown">
        <DataTable
          columns={[
            { key: 'order_number', label: 'Order #' },
            { key: 'placed_at', label: 'Date', render: (r) => formatDateIST(r.placed_at) },
            { key: 'customer_name_snapshot', label: 'Customer' },
            { key: 'payment_method', label: 'Payment' },
            { key: 'order_status', label: 'Status' },
            { key: 'tax_total', label: 'Tax', render: (r) => formatINR(r.tax_total) },
            { key: 'grand_total', label: 'Total', render: (r) => <span className="font-semibold">{formatINR(r.grand_total)}</span> },
          ]}
          rows={filteredOrders}
          emptyTitle="No matching order data"
          emptyDescription="Reports update automatically as orders are recorded."
        />
      </Card>
    </div>
  );
}
