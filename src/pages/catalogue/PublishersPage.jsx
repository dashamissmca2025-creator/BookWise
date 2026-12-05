import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Building2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { deletePublisher, fetchPublishers, savePublisher } from '@/services/catalogueService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { slugify } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { Checkbox, FormField, Input, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';
import { ImageUploadField } from '@/components/ImageUploadField';

const INITIAL_FORM = {
  name: '',
  slug: '',
  imprint_name: '',
  description: '',
  logo_path: '',
  contact_email: '',
  contact_phone: '',
  website_url: '',
  is_active: true,
};

export function PublishersPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('catalogue.manage');

  const [publishers, setPublishers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPublishers(await fetchPublishers());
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
    return publishers.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.imprint_name?.toLowerCase().includes(q)
    );
  }, [publishers, search]);

  const openModal = (pub = null) => {
    setEditing(pub);
    setForm(
      pub
        ? {
            name: pub.name || '',
            slug: pub.slug || '',
            imprint_name: pub.imprint_name || '',
            description: pub.description || '',
            logo_path: pub.logo_path || '',
            contact_email: pub.contact_email || '',
            contact_phone: pub.contact_phone || '',
            website_url: pub.website_url || '',
            is_active: pub.is_active !== false,
          }
        : INITIAL_FORM
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePublisher(
        {
          name: form.name.trim(),
          slug: slugify(form.slug || form.name),
          imprint_name: form.imprint_name.trim() || null,
          description: form.description.trim() || null,
          logo_path: form.logo_path || null,
          contact_email: form.contact_email.trim() || null,
          contact_phone: form.contact_phone.trim() || null,
          website_url: form.website_url.trim() || null,
          is_active: form.is_active,
        },
        editing?.id || null
      );
      toast.success('Publisher saved', `${form.name} has been saved.`);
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
      await deletePublisher(deleteTarget.id, deleteTarget.name);
      toast.success('Publisher deleted', `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'name',
      label: 'Publisher & Imprint',
      render: (p) => {
        const url = getStoragePublicUrl(STORAGE_BUCKETS.PUBLISHER_LOGOS, p.logo_path);
        return (
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded overflow-hidden border border-border-soft bg-surface-warm flex items-center justify-center shrink-0">
              {url ? <img src={url} alt={p.name} className="h-full w-full object-contain p-1" /> : <Building2 className="h-4 w-4 text-ink-muted" />}
            </div>
            <div>
              <p className="font-semibold text-ink-primary">{p.name}</p>
              {p.imprint_name && <p className="text-xs text-ink-secondary">Imprint: {p.imprint_name}</p>}
            </div>
          </div>
        );
      },
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (p) => (
        <div className="text-xs text-ink-secondary">
          <p>{p.contact_email || '—'}</p>
          {p.contact_phone && <p className="text-ink-muted">{p.contact_phone}</p>}
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (p) => <Badge tone={p.is_active ? 'success' : 'neutral'}>{p.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) =>
        canManage ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openModal(p)}
              aria-label={`Edit ${p.name}`}
              className="rounded-editorial border border-border-soft p-1.5 text-ink-secondary hover:bg-surface-warm"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(p)}
              aria-label={`Delete ${p.name}`}
              className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search publishers or imprints..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        {canManage && (
          <Button onClick={() => openModal()}>
            <Plus className="h-4 w-4" /> Add Publisher
          </Button>
        )}
      </div>

      <DataTable columns={columns} rows={filtered} loading={loading} emptyTitle="No publishers yet" emptyDescription="Add book publishers and imprints." />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.name}` : 'Add Publisher'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Publisher Name" htmlFor="pub-name" required>
              <Input
                id="pub-name"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value, slug: editing ? p.slug : slugify(e.target.value) }))
                }
              />
            </FormField>
            <FormField label="Imprint Name" htmlFor="pub-imprint">
              <Input id="pub-imprint" value={form.imprint_name} onChange={(e) => setForm((p) => ({ ...p, imprint_name: e.target.value }))} />
            </FormField>
            <FormField label="Slug" htmlFor="pub-slug" required>
              <Input id="pub-slug" required value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))} />
            </FormField>
            <FormField label="Website" htmlFor="pub-web">
              <Input id="pub-web" type="url" value={form.website_url} onChange={(e) => setForm((p) => ({ ...p, website_url: e.target.value }))} />
            </FormField>
            <FormField label="Contact Email" htmlFor="pub-email">
              <Input id="pub-email" type="email" value={form.contact_email} onChange={(e) => setForm((p) => ({ ...p, contact_email: e.target.value }))} />
            </FormField>
            <FormField label="Contact Phone" htmlFor="pub-phone">
              <Input id="pub-phone" value={form.contact_phone} onChange={(e) => setForm((p) => ({ ...p, contact_phone: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="pub-desc">
            <Textarea id="pub-desc" rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <ImageUploadField
            label="Publisher Logo"
            bucket={STORAGE_BUCKETS.PUBLISHER_LOGOS}
            folder="publishers"
            value={form.logo_path}
            onChange={(path) => setForm((p) => ({ ...p, logo_path: path }))}
            onError={(msg) => toast.error('Upload error', msg)}
            accept="image/jpeg,image/png,image/webp,image/svg+xml"
          />
          <Checkbox id="pub-active" label="Active" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Publisher
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Publisher"
        message={`Delete publisher "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
