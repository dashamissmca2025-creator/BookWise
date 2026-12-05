import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Package, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { useToast } from '@/context/ToastContext';
import {
  deleteCustomerAddress,
  fetchCustomerAddresses,
  fetchCustomerOrders,
  fetchCustomerReviews,
  saveCustomerAddress,
  updateCustomerProfile,
} from '@/services/customerAccountService';
import { formatDateIST, formatINR } from '@/lib/formatters';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox, FormField, Input } from '@/components/FormControls';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

const PIN_REGEX = /^[1-9][0-9]{5}$/;

export function AccountOverviewPage() {
  const { user, profile } = useAuth();
  const { count: wishlistCount } = useWishlist();
  const [orders, setOrders] = useState([]);
  const [addressesCount, setAddressesCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    Promise.all([fetchCustomerOrders(user.id), fetchCustomerAddresses(user.id)])
      .then(([ord, addr]) => {
        setOrders(ord);
        setAddressesCount(addr.length);
      })
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading) return <LoadingState label="Loading account summary..." />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total Orders</p>
          <p className="mt-1 text-2xl font-semibold">{orders.length}</p>
          <Link to="/account/orders" className="mt-2 inline-block text-xs font-semibold text-brand-forest hover:underline">
            View Orders →
          </Link>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Saved Addresses</p>
          <p className="mt-1 text-2xl font-semibold">{addressesCount}</p>
          <Link to="/account/addresses" className="mt-2 inline-block text-xs font-semibold text-brand-forest hover:underline">
            Manage Addresses →
          </Link>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Wishlist Books</p>
          <p className="mt-1 text-2xl font-semibold">{wishlistCount}</p>
          <Link to="/wishlist" className="mt-2 inline-block text-xs font-semibold text-brand-forest hover:underline">
            Open Wishlist →
          </Link>
        </Card>
      </div>

      <Card title="Account Details" actions={<Link to="/account/profile" className="text-xs font-semibold text-brand-forest hover:underline">Edit Profile</Link>}>
        <div className="text-sm space-y-1 text-ink-secondary">
          <p><strong className="text-ink-primary">Name:</strong> {profile?.full_name || '—'}</p>
          <p><strong className="text-ink-primary">Email:</strong> {profile?.email}</p>
          <p><strong className="text-ink-primary">Phone:</strong> {profile?.phone || '—'}</p>
        </div>
      </Card>

      <Card title="Recent Orders" actions={<Link to="/account/orders" className="text-xs font-semibold text-brand-forest hover:underline">View All</Link>}>
        {orders.length === 0 ? (
          <EmptyState icon={Package} title="No orders placed yet" description="Your BookWise orders will appear here." action={<Link to="/books"><Button variant="secondary">Start Shopping</Button></Link>} />
        ) : (
          <ul className="divide-y divide-border-soft text-sm">
            {orders.slice(0, 4).map((o) => (
              <li key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link to={`/account/orders/${o.id}`} className="font-semibold text-brand-forest hover:underline">
                    {o.order_number}
                  </Link>
                  <p className="text-xs text-ink-muted">{formatDateIST(o.placed_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={getStatusTone(o.order_status)}>{o.order_status.replaceAll('_', ' ')}</Badge>
                  <span className="font-semibold">{formatINR(o.grand_total)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function AccountProfilePage() {
  const { user, profile, refreshAccess } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) return toast.error('Name required', 'Please enter your full name.');
    setSaving(true);
    try {
      await updateCustomerProfile({ userId: user.id, fullName, phone });
      await refreshAccess();
      toast.success('Profile updated');
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Personal Information">
      <form onSubmit={handleSubmit} className="max-w-lg space-y-4">
        <FormField label="Email Address" hint="Email cannot be changed directly here.">
          <Input value={profile?.email || ''} disabled />
        </FormField>
        <FormField label="Full Name" htmlFor="prof-name" required>
          <Input id="prof-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </FormField>
        <FormField label="Mobile Number" htmlFor="prof-phone">
          <Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Indian mobile number" />
        </FormField>
        <Button type="submit" loading={saving}>Save Changes</Button>
      </form>
    </Card>
  );
}

const INITIAL_ADDRESS = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line_1: '',
  address_line_2: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  is_default_shipping: true,
  is_default_billing: true,
};

export function AccountAddressesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_ADDRESS);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setAddresses(await fetchCustomerAddresses(user.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (addr = null) => {
    setEditing(addr);
    setForm(
      addr
        ? {
            label: addr.label || '',
            recipient_name: addr.recipient_name || '',
            phone: addr.phone || '',
            address_line_1: addr.address_line_1 || '',
            address_line_2: addr.address_line_2 || '',
            landmark: addr.landmark || '',
            city: addr.city || '',
            state: addr.state || '',
            pincode: addr.pincode || '',
            country: addr.country || 'India',
            is_default_shipping: Boolean(addr.is_default_shipping),
            is_default_billing: Boolean(addr.is_default_billing),
          }
        : INITIAL_ADDRESS
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!PIN_REGEX.test(form.pincode.trim())) {
      return toast.error('Invalid PIN code', 'Enter a valid 6-digit Indian PIN code.');
    }
    setSaving(true);
    try {
      await saveCustomerAddress({
        userId: user.id,
        addressId: editing?.id || null,
        payload: {
          label: form.label.trim() || null,
          recipient_name: form.recipient_name.trim(),
          phone: form.phone.trim(),
          address_line_1: form.address_line_1.trim(),
          address_line_2: form.address_line_2.trim() || null,
          landmark: form.landmark.trim() || null,
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          country: 'India',
          is_default_shipping: form.is_default_shipping,
          is_default_billing: form.is_default_billing,
        },
      });
      toast.success('Address saved');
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
      await deleteCustomerAddress(user.id, deleteTarget.id);
      toast.success('Address deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  if (loading) return <LoadingState label="Loading saved addresses..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-secondary">
          PIN code serviceability confirmation is pending live courier integration.
        </p>
        <Button onClick={() => openModal()}>
          <Plus className="h-4 w-4" /> Add New Address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <EmptyState icon={MapPin} title="No saved addresses" description="Add a delivery address for faster checkout." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <div key={addr.id} className="rounded-editorial border border-border-soft bg-surface-white p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-ink-primary">{addr.recipient_name}</span>
                  {addr.label && <Badge>{addr.label}</Badge>}
                  {addr.is_default_shipping && <Badge tone="success">Default</Badge>}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => openModal(addr)} aria-label="Edit address" className="p-1.5 rounded border border-border-soft hover:bg-surface-warm">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(addr)} aria-label="Delete address" className="p-1.5 rounded border border-border-soft text-status-error hover:bg-status-error/10">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-ink-secondary">{addr.address_line_1}</p>
              {addr.address_line_2 && <p className="text-ink-secondary">{addr.address_line_2}</p>}
              {addr.landmark && <p className="text-ink-muted">Landmark: {addr.landmark}</p>}
              <p className="text-ink-primary font-medium">
                {addr.city}, {addr.state} — {addr.pincode} ({addr.country})
              </p>
              <p className="text-ink-muted">Phone: {addr.phone}</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Address' : 'Add Delivery Address'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Label" placeholder="Home / Office">
              <Input value={form.label} onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))} />
            </FormField>
            <FormField label="Recipient Name" required>
              <Input required value={form.recipient_name} onChange={(e) => setForm((p) => ({ ...p, recipient_name: e.target.value }))} />
            </FormField>
            <FormField label="Mobile Number" required>
              <Input required value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
            </FormField>
            <FormField label="6-Digit Indian PIN Code" required>
              <Input required maxLength={6} value={form.pincode} onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))} />
            </FormField>
            <FormField label="Address Line 1" required className="sm:col-span-2">
              <Input required value={form.address_line_1} onChange={(e) => setForm((p) => ({ ...p, address_line_1: e.target.value }))} />
            </FormField>
            <FormField label="Address Line 2">
              <Input value={form.address_line_2} onChange={(e) => setForm((p) => ({ ...p, address_line_2: e.target.value }))} />
            </FormField>
            <FormField label="Landmark">
              <Input value={form.landmark} onChange={(e) => setForm((p) => ({ ...p, landmark: e.target.value }))} />
            </FormField>
            <FormField label="City" required>
              <Input required value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} />
            </FormField>
            <FormField label="State" required>
              <Input required value={form.state} onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))} />
            </FormField>
          </div>
          <Checkbox
            id="addr-def"
            label="Set as default shipping address"
            checked={form.is_default_shipping}
            onChange={(e) => setForm((p) => ({ ...p, is_default_shipping: e.target.checked, is_default_billing: e.target.checked }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Address</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Address"
        message="Remove this saved delivery address?"
        confirmLabel="Delete"
      />
    </div>
  );
}

export function AccountReviewsPage() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    fetchCustomerReviews(user.id)
      .then(setReviews)
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading) return <LoadingState label="Loading your reviews..." />;

  return (
    <Card title="My Reviews">
      {reviews.length === 0 ? (
        <EmptyState icon={Star} title="No reviews written yet" description="Visit any book page to share your review." />
      ) : (
        <ul className="divide-y divide-border-soft">
          {reviews.map((r) => (
            <li key={r.id} className="py-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Link to={`/book/${r.book?.slug}`} className="font-semibold text-sm text-brand-forest hover:underline">
                  {r.book?.title || 'Book'}
                </Link>
                <span className="text-xs text-ink-muted">{formatDateIST(r.created_at)}</span>
              </div>
              <p className="text-xs font-medium text-ink-primary">{r.rating} / 5 ★ {r.is_verified_purchase ? '• Verified Purchase' : ''}</p>
              {r.title && <p className="text-sm font-medium">{r.title}</p>}
              {r.comment && <p className="text-xs text-ink-secondary">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
