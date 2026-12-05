import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { deleteCoupon, fetchCoupons, saveCoupon } from '@/services/commerceService';
import { fetchBooks, fetchCategories } from '@/services/catalogueService';
import { formatDateIST, formatINR } from '@/lib/formatters';
import { Button } from '@/components/Button';
import { Checkbox, FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';

const INITIAL_FORM = {
  code: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '',
  min_order_value: '0',
  max_discount_amount: '',
  starts_at: '',
  expires_at: '',
  usage_limit: '',
  per_customer_limit: '',
  applies_to_all: true,
  is_active: true,
};

export function CouponsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [coupons, setCoupons] = useState([]);
  const [categories, setCategories] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [categoryIds, setCategoryIds] = useState([]);
  const [bookIds, setBookIds] = useState([]);
  const [excludedBookIds, setExcludedBookIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cData, catData, bData] = await Promise.all([fetchCoupons(), fetchCategories(), fetchBooks()]);
      setCoupons(cData);
      setCategories(catData);
      setBooks(bData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (coupon = null) => {
    setEditing(coupon);
    if (coupon) {
      setForm({
        code: coupon.code || '',
        description: coupon.description || '',
        discount_type: coupon.discount_type || 'percentage',
        discount_value: String(coupon.discount_value ?? ''),
        min_order_value: String(coupon.min_order_value ?? '0'),
        max_discount_amount: coupon.max_discount_amount ? String(coupon.max_discount_amount) : '',
        starts_at: coupon.starts_at ? coupon.starts_at.slice(0, 16) : '',
        expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 16) : '',
        usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : '',
        per_customer_limit: coupon.per_customer_limit ? String(coupon.per_customer_limit) : '',
        applies_to_all: Boolean(coupon.applies_to_all),
        is_active: coupon.is_active !== false,
      });
      setCategoryIds((coupon.coupon_categories || []).map((x) => x.category_id));
      setBookIds((coupon.coupon_books || []).map((x) => x.book_id));
      setExcludedBookIds((coupon.coupon_excluded_books || []).map((x) => x.book_id));
    } else {
      setForm(INITIAL_FORM);
      setCategoryIds([]);
      setBookIds([]);
      setExcludedBookIds([]);
    }
    setModalOpen(true);
  };

  const toggleId = (setter, id) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const val = Number(form.discount_value || 0);
    if (val <= 0) return toast.error('Invalid discount', 'Discount value must be greater than zero.');
    if (form.discount_type === 'percentage' && val > 100) {
      return toast.error('Invalid percentage', 'Percentage discount cannot exceed 100%.');
    }

    setSaving(true);
    try {
      await saveCoupon({
        id: editing?.id || null,
        couponData: {
          code: form.code.trim().toUpperCase(),
          description: form.description.trim() || null,
          discount_type: form.discount_type,
          discount_value: val,
          min_order_value: Number(form.min_order_value || 0),
          max_discount_amount: form.max_discount_amount ? Number(form.max_discount_amount) : null,
          starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
          expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
          usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
          per_customer_limit: form.per_customer_limit ? Number(form.per_customer_limit) : null,
          applies_to_all: form.applies_to_all,
          is_active: form.is_active,
          created_by: editing ? undefined : user?.id,
        },
        categoryIds: form.applies_to_all ? [] : categoryIds,
        bookIds: form.applies_to_all ? [] : bookIds,
        excludedBookIds,
      });
      toast.success('Coupon saved', `Coupon ${form.code.toUpperCase()} saved.`);
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCoupon(deleteTarget.id, deleteTarget.code);
      toast.success('Coupon deleted', `${deleteTarget.code} deleted.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (c) => (
        <div>
          <p className="font-mono font-semibold text-brand-forest">{c.code}</p>
          {c.description && <p className="text-xs text-ink-muted">{c.description}</p>}
        </div>
      ),
    },
    {
      key: 'discount',
      label: 'Discount',
      render: (c) => (
        <span className="font-medium">
          {c.discount_type === 'percentage' ? `${c.discount_value}%` : formatINR(c.discount_value)}
          {c.max_discount_amount ? ` (max ${formatINR(c.max_discount_amount)})` : ''}
        </span>
      ),
    },
    {
      key: 'min_order_value',
      label: 'Min Order',
      render: (c) => <span className="text-xs">{formatINR(c.min_order_value)}</span>,
    },
    {
      key: 'validity',
      label: 'Validity',
      render: (c) => (
        <span className="text-xs text-ink-secondary">
          {c.starts_at ? formatDateIST(c.starts_at) : 'Immediate'} → {c.expires_at ? formatDateIST(c.expires_at) : 'No expiry'}
        </span>
      ),
    },
    {
      key: 'usage',
      label: 'Usage',
      render: (c) => (
        <span className="text-xs">
          {c.used_count} / {c.usage_limit ?? '∞'}
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (c) => <Badge tone={c.is_active ? 'success' : 'neutral'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => openModal(c)} aria-label={`Edit ${c.code}`} className="rounded-editorial border border-border-soft p-1.5 hover:bg-surface-warm">
            <Pencil className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setDeleteTarget(c)} aria-label={`Delete ${c.code}`} className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">Create and govern percentage and fixed-amount discount coupons.</p>
        <Button onClick={() => openModal()}>
          <Plus className="h-4 w-4" /> Create Coupon
        </Button>
      </div>

      <DataTable columns={columns} rows={coupons} loading={loading} emptyTitle="No coupons created yet" />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.code}` : 'Create Coupon'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Coupon Code" htmlFor="cpn-code" required>
              <Input
                id="cpn-code"
                required
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="BOOKREADER10"
              />
            </FormField>
            <FormField label="Discount Type" htmlFor="cpn-type">
              <Select id="cpn-type" value={form.discount_type} onChange={(e) => setForm((p) => ({ ...p, discount_type: e.target.value }))}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </Select>
            </FormField>
            <FormField label="Discount Value" htmlFor="cpn-val" required>
              <Input id="cpn-val" type="number" step="0.01" min="0.01" required value={form.discount_value} onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))} />
            </FormField>
            <FormField label="Max Discount Cap (₹)" htmlFor="cpn-max">
              <Input id="cpn-max" type="number" step="0.01" min="0" value={form.max_discount_amount} onChange={(e) => setForm((p) => ({ ...p, max_discount_amount: e.target.value }))} />
            </FormField>
            <FormField label="Minimum Order Value (₹)" htmlFor="cpn-min">
              <Input id="cpn-min" type="number" step="0.01" min="0" value={form.min_order_value} onChange={(e) => setForm((p) => ({ ...p, min_order_value: e.target.value }))} />
            </FormField>
            <FormField label="Total Usage Limit" htmlFor="cpn-limit">
              <Input id="cpn-limit" type="number" min="1" value={form.usage_limit} onChange={(e) => setForm((p) => ({ ...p, usage_limit: e.target.value }))} />
            </FormField>
            <FormField label="Per-Customer Limit" htmlFor="cpn-cust-limit">
              <Input id="cpn-cust-limit" type="number" min="1" value={form.per_customer_limit} onChange={(e) => setForm((p) => ({ ...p, per_customer_limit: e.target.value }))} />
            </FormField>
            <FormField label="Start Date & Time" htmlFor="cpn-start">
              <Input id="cpn-start" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))} />
            </FormField>
            <FormField label="Expiry Date & Time" htmlFor="cpn-end">
              <Input id="cpn-end" type="datetime-local" value={form.expires_at} onChange={(e) => setForm((p) => ({ ...p, expires_at: e.target.value }))} />
            </FormField>
          </div>

          <FormField label="Description" htmlFor="cpn-desc">
            <Textarea id="cpn-desc" rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>

          <div className="space-y-2 border-t border-border-soft pt-3">
            <Checkbox
              id="cpn-all"
              label="Applies to entire catalogue"
              checked={form.applies_to_all}
              onChange={(e) => setForm((p) => ({ ...p, applies_to_all: e.target.checked }))}
            />
            {!form.applies_to_all && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
                <div className="rounded-editorial border border-border-soft p-3 max-h-40 overflow-y-auto space-y-1.5">
                  <p className="text-xs font-semibold text-ink-secondary">Applicable Categories</p>
                  {categories.map((c) => (
                    <Checkbox key={c.id} id={`cc-${c.id}`} label={c.name} checked={categoryIds.includes(c.id)} onChange={() => toggleId(setCategoryIds, c.id)} />
                  ))}
                </div>
                <div className="rounded-editorial border border-border-soft p-3 max-h-40 overflow-y-auto space-y-1.5">
                  <p className="text-xs font-semibold text-ink-secondary">Applicable Books</p>
                  {books.map((b) => (
                    <Checkbox key={b.id} id={`cb-${b.id}`} label={b.title} checked={bookIds.includes(b.id)} onChange={() => toggleId(setBookIds, b.id)} />
                  ))}
                </div>
              </div>
            )}
            <div className="rounded-editorial border border-border-soft p-3 max-h-36 overflow-y-auto space-y-1.5">
              <p className="text-xs font-semibold text-ink-secondary">Excluded Books (Optional)</p>
              {books.map((b) => (
                <Checkbox key={b.id} id={`ce-${b.id}`} label={b.title} checked={excludedBookIds.includes(b.id)} onChange={() => toggleId(setExcludedBookIds, b.id)} />
              ))}
            </div>
            <Checkbox id="cpn-active" label="Active" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Coupon
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Coupon"
        message={`Delete coupon "${deleteTarget?.code}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
