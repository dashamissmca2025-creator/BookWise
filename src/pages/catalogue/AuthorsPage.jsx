import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { deleteAuthor, fetchAuthors, saveAuthor } from '@/services/catalogueService';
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

const INITIAL_FORM = { name: '', slug: '', biography: '', image_path: '', website_url: '', is_active: true };

export function AuthorsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('catalogue.manage');

  const [authors, setAuthors] = useState([]);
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
      setAuthors(await fetchAuthors());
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
    return authors.filter((a) => !q || a.name.toLowerCase().includes(q) || a.biography?.toLowerCase().includes(q));
  }, [authors, search]);

  const openModal = (author = null) => {
    setEditing(author);
    setForm(
      author
        ? {
            name: author.name || '',
            slug: author.slug || '',
            biography: author.biography || '',
            image_path: author.image_path || '',
            website_url: author.website_url || '',
            is_active: author.is_active !== false,
          }
        : INITIAL_FORM
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAuthor(
        {
          name: form.name.trim(),
          slug: slugify(form.slug || form.name),
          biography: form.biography.trim() || null,
          image_path: form.image_path || null,
          website_url: form.website_url.trim() || null,
          is_active: form.is_active,
        },
        editing?.id || null
      );
      toast.success('Author saved', `${form.name} has been saved.`);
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
      await deleteAuthor(deleteTarget.id, deleteTarget.name);
      toast.success('Author deleted', `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete blocked', err.message);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'name',
      label: 'Author',
      render: (a) => {
        const url = getStoragePublicUrl(STORAGE_BUCKETS.AUTHOR_IMAGES, a.image_path);
        return (
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full overflow-hidden border border-border-soft bg-surface-warm flex items-center justify-center shrink-0">
              {url ? <img src={url} alt={a.name} className="h-full w-full object-cover" /> : <User className="h-4 w-4 text-ink-muted" />}
            </div>
            <div>
              <p className="font-semibold text-ink-primary">{a.name}</p>
              <p className="text-xs text-ink-muted">{a.slug}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'biography',
      label: 'Biography',
      render: (a) => <p className="text-xs text-ink-secondary line-clamp-2 max-w-md">{a.biography || '—'}</p>,
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (a) => <Badge tone={a.is_active ? 'success' : 'neutral'}>{a.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (a) =>
        canManage ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openModal(a)}
              aria-label={`Edit ${a.name}`}
              className="rounded-editorial border border-border-soft p-1.5 text-ink-secondary hover:bg-surface-warm"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(a)}
              aria-label={`Delete ${a.name}`}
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
          <Input placeholder="Search authors..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        {canManage && (
          <Button onClick={() => openModal()}>
            <Plus className="h-4 w-4" /> Add Author
          </Button>
        )}
      </div>

      <DataTable columns={columns} rows={filtered} loading={loading} emptyTitle="No authors yet" emptyDescription="Add authors to associate them with books." />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Author'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Author Name" htmlFor="author-name" required>
            <Input
              id="author-name"
              required
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  name: e.target.value,
                  slug: editing ? prev.slug : slugify(e.target.value),
                }))
              }
            />
          </FormField>
          <FormField label="Slug" htmlFor="author-slug" required>
            <Input id="author-slug" required value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))} />
          </FormField>
          <FormField label="Biography" htmlFor="author-bio">
            <Textarea id="author-bio" rows={4} value={form.biography} onChange={(e) => setForm((p) => ({ ...p, biography: e.target.value }))} />
          </FormField>
          <FormField label="Website URL" htmlFor="author-web">
            <Input id="author-web" type="url" value={form.website_url} onChange={(e) => setForm((p) => ({ ...p, website_url: e.target.value }))} />
          </FormField>
          <ImageUploadField
            label="Author Portrait"
            bucket={STORAGE_BUCKETS.AUTHOR_IMAGES}
            folder="authors"
            value={form.image_path}
            onChange={(path) => setForm((p) => ({ ...p, image_path: path }))}
            onError={(msg) => toast.error('Upload error', msg)}
          />
          <Checkbox
            id="author-active"
            label="Active"
            checked={form.is_active}
            onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Author
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Author"
        message={`Delete "${deleteTarget?.name}"? Authors linked to existing books cannot be deleted until unlinked.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
