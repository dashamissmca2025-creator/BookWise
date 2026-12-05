import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, FolderTree } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { deleteCategorySafe, fetchCategories, saveCategory } from '@/services/catalogueService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { slugify } from '@/lib/formatters';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { Checkbox, FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';
import { ImageUploadField } from '@/components/ImageUploadField';

const INITIAL_FORM = {
  parent_id: '',
  name: '',
  slug: '',
  description: '',
  image_path: '',
  display_order: 0,
  is_active: true,
};

export function CategoriesPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('catalogue.manage');

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCategories(await fetchCategories());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const parents = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);

  const orderedRows = useMemo(() => {
    const map = new Map(parents.map((p) => [p.id, p]));
    const rows = [];
    for (const p of parents) {
      if (filterType !== 'subcategories') rows.push({ ...p, parentName: null });
      const subs = categories.filter((c) => c.parent_id === p.id);
      if (filterType !== 'parents') {
        for (const s of subs) {
          rows.push({ ...s, parentName: map.get(s.parent_id)?.name || 'Parent' });
        }
      }
    }
    return rows;
  }, [categories, parents, filterType]);

  const openModal = (cat = null, defaultParentId = '') => {
    setEditing(cat);
    setForm(
      cat
        ? {
            parent_id: cat.parent_id || '',
            name: cat.name || '',
            slug: cat.slug || '',
            description: cat.description || '',
            image_path: cat.image_path || '',
            display_order: cat.display_order ?? 0,
            is_active: cat.is_active !== false,
          }
        : { ...INITIAL_FORM, parent_id: defaultParentId }
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCategory(
        {
          parent_id: form.parent_id || null,
          name: form.name.trim(),
          slug: slugify(form.slug || form.name),
          description: form.description.trim() || null,
          image_path: form.image_path || null,
          display_order: Number(form.display_order || 0),
          is_active: form.is_active,
        },
        editing?.id || null
      );
      toast.success('Category saved', `${form.name} has been saved.`);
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
      await deleteCategorySafe(deleteTarget.id, deleteTarget.name);
      toast.success('Category deleted', `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete prevented', err.message);
      setDeleteTarget(null);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'name',
      label: 'Category / Subcategory',
      render: (c) => {
        const url = getStoragePublicUrl(STORAGE_BUCKETS.CATEGORY_IMAGES, c.image_path);
        return (
          <div className={`flex items-center gap-3 ${c.parent_id ? 'pl-6' : ''}`}>
            <div className="h-10 w-10 rounded overflow-hidden border border-border-soft bg-surface-warm flex items-center justify-center shrink-0">
              {url ? <img src={url} alt={c.name} className="h-full w-full object-cover" /> : <FolderTree className="h-4 w-4 text-ink-muted" />}
            </div>
            <div>
              <p className="font-semibold text-ink-primary">
                {c.parent_id ? `↳ ${c.name}` : c.name}
              </p>
              <p className="text-xs text-ink-muted">
                /{c.slug} {c.parentName ? `• under ${c.parentName}` : '• Top-level'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'display_order',
      label: 'Order',
      render: (c) => <span className="text-xs font-mono text-ink-secondary">{c.display_order}</span>,
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (c) => <Badge tone={c.is_active ? 'success' : 'neutral'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) =>
        canManage ? (
          <div className="flex items-center gap-1.5">
            {!c.parent_id && (
              <Button variant="ghost" size="sm" onClick={() => openModal(null, c.id)}>
                + Subcategory
              </Button>
            )}
            <button
              type="button"
              onClick={() => openModal(c)}
              aria-label={`Edit ${c.name}`}
              className="rounded-editorial border border-border-soft p-1.5 text-ink-secondary hover:bg-surface-warm"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(c)}
              aria-label={`Delete ${c.name}`}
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
        <div className="flex items-center gap-2">
          <Select aria-label="Filter category level" value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-48">
            <option value="all">All Categories &amp; Subcategories</option>
            <option value="parents">Top-Level Only</option>
            <option value="subcategories">Subcategories Only</option>
          </Select>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => openModal(null, parents[0]?.id || '')}>
              <Plus className="h-4 w-4" /> Add Subcategory
            </Button>
            <Button onClick={() => openModal()}>
              <Plus className="h-4 w-4" /> Add Category
            </Button>
          </div>
        )}
      </div>

      <DataTable columns={columns} rows={orderedRows} loading={loading} emptyTitle="No categories found" />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : form.parent_id ? 'Add Subcategory' : 'Add Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Parent Category" htmlFor="cat-parent" hint="Leave empty for a top-level category.">
            <Select
              id="cat-parent"
              value={form.parent_id}
              onChange={(e) => setForm((p) => ({ ...p, parent_id: e.target.value }))}
            >
              <option value="">None (Top-level Category)</option>
              {parents
                .filter((p) => p.id !== editing?.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </Select>
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="cat-name" required>
              <Input
                id="cat-name"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value, slug: editing ? p.slug : slugify(e.target.value) }))
                }
              />
            </FormField>
            <FormField label="Slug" htmlFor="cat-slug" required>
              <Input id="cat-slug" required value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))} />
            </FormField>
          </div>

          <FormField label="Display Order" htmlFor="cat-order">
            <Input
              id="cat-order"
              type="number"
              value={form.display_order}
              onChange={(e) => setForm((p) => ({ ...p, display_order: e.target.value }))}
            />
          </FormField>

          <FormField label="Description" htmlFor="cat-desc">
            <Textarea id="cat-desc" rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>

          <ImageUploadField
            label="Category Image"
            bucket={STORAGE_BUCKETS.CATEGORY_IMAGES}
            folder="categories"
            value={form.image_path}
            onChange={(path) => setForm((p) => ({ ...p, image_path: path }))}
            onError={(msg) => toast.error('Upload error', msg)}
          />

          <Checkbox id="cat-active" label="Active" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Category"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked automatically if books or subcategories depend on it.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
