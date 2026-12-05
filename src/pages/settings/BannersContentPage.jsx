import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  deleteBanner,
  fetchContentConfiguration,
  saveBanner,
  saveHomepageSection,
} from '@/services/settingsService';
import { fetchBooks, fetchCategories } from '@/services/catalogueService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { formatDateIST } from '@/lib/formatters';
import { HOMEPAGE_SECTION_TYPES, STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox, FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState } from '@/components/StateViews';
import { ImageUploadField } from '@/components/ImageUploadField';

const INITIAL_BANNER = {
  title: '',
  subtitle: '',
  eyebrow: '',
  cta_text: '',
  cta_url: '',
  image_path: '',
  placement: 'hero',
  display_order: 0,
  starts_at: '',
  ends_at: '',
  is_active: true,
};

const INITIAL_SECTION = {
  section_type: 'featured_books',
  title: '',
  subtitle: '',
  eyebrow: '',
  display_order: 0,
  max_items: 6,
  is_active: true,
};

export function BannersContentPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [banners, setBanners] = useState([]);
  const [sections, setSections] = useState([]);
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [bannerModal, setBannerModal] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [bannerForm, setBannerForm] = useState(INITIAL_BANNER);
  const [savingBanner, setSavingBanner] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [sectionModal, setSectionModal] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState(INITIAL_SECTION);
  const [sectionBookIds, setSectionBookIds] = useState([]);
  const [sectionCategoryIds, setSectionCategoryIds] = useState([]);
  const [savingSection, setSavingSection] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [content, bList, cList] = await Promise.all([
        fetchContentConfiguration(),
        fetchBooks(),
        fetchCategories(),
      ]);
      setBanners(content.banners);
      setSections(content.sections);
      setBooks(bList);
      setCategories(cList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openBanner = (b = null) => {
    setEditingBanner(b);
    setBannerForm(
      b
        ? {
            title: b.title || '',
            subtitle: b.subtitle || '',
            eyebrow: b.eyebrow || '',
            cta_text: b.cta_text || '',
            cta_url: b.cta_url || '',
            image_path: b.image_path || '',
            placement: b.placement || 'hero',
            display_order: b.display_order ?? 0,
            starts_at: b.starts_at ? b.starts_at.slice(0, 16) : '',
            ends_at: b.ends_at ? b.ends_at.slice(0, 16) : '',
            is_active: b.is_active !== false,
          }
        : INITIAL_BANNER
    );
    setBannerModal(true);
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    setSavingBanner(true);
    try {
      await saveBanner(
        {
          title: bannerForm.title.trim(),
          subtitle: bannerForm.subtitle.trim() || null,
          eyebrow: bannerForm.eyebrow.trim() || null,
          cta_text: bannerForm.cta_text.trim() || null,
          cta_url: bannerForm.cta_url.trim() || null,
          image_path: bannerForm.image_path || null,
          placement: bannerForm.placement,
          display_order: Number(bannerForm.display_order || 0),
          starts_at: bannerForm.starts_at ? new Date(bannerForm.starts_at).toISOString() : null,
          ends_at: bannerForm.ends_at ? new Date(bannerForm.ends_at).toISOString() : null,
          is_active: bannerForm.is_active,
        },
        editingBanner?.id || null,
        user?.id
      );
      toast.success('Banner saved', `"${bannerForm.title}" updated.`);
      setBannerModal(false);
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleDeleteBanner = async () => {
    if (!deleteTarget) return;
    try {
      await deleteBanner(deleteTarget.id, deleteTarget.title);
      toast.success('Banner deleted', `"${deleteTarget.title}" removed.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  const openSection = (s = null) => {
    setEditingSection(s);
    if (s) {
      setSectionForm({
        section_type: s.section_type,
        title: s.title || '',
        subtitle: s.subtitle || '',
        eyebrow: s.eyebrow || '',
        display_order: s.display_order ?? 0,
        max_items: s.max_items ?? 6,
        is_active: s.is_active !== false,
      });
      setSectionBookIds((s.homepage_section_books || []).map((x) => x.book_id));
      setSectionCategoryIds((s.homepage_section_categories || []).map((x) => x.category_id));
    } else {
      setSectionForm(INITIAL_SECTION);
      setSectionBookIds([]);
      setSectionCategoryIds([]);
    }
    setSectionModal(true);
  };

  const handleSaveSection = async (e) => {
    e.preventDefault();
    setSavingSection(true);
    try {
      await saveHomepageSection({
        id: editingSection?.id || null,
        sectionData: {
          section_type: sectionForm.section_type,
          title: sectionForm.title.trim(),
          subtitle: sectionForm.subtitle.trim() || null,
          eyebrow: sectionForm.eyebrow.trim() || null,
          display_order: Number(sectionForm.display_order || 0),
          max_items: Math.max(1, Number(sectionForm.max_items || 6)),
          is_active: sectionForm.is_active,
        },
        bookIds: sectionBookIds,
        categoryIds: sectionCategoryIds,
      });
      toast.success('Homepage section saved', `"${sectionForm.title}" updated.`);
      setSectionModal(false);
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSavingSection(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;

  const bannerColumns = [
    {
      key: 'title',
      label: 'Banner',
      render: (b) => {
        const url = getStoragePublicUrl(STORAGE_BUCKETS.BANNERS, b.image_path);
        return (
          <div className="flex items-center gap-3">
            <div className="h-12 w-20 rounded border border-border-soft bg-surface-warm overflow-hidden shrink-0">
              {url && <img src={url} alt={b.title} className="h-full w-full object-cover" />}
            </div>
            <div>
              <p className="font-semibold text-ink-primary">{b.title}</p>
              <p className="text-xs text-ink-muted">{b.placement} • Order {b.display_order}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'cta',
      label: 'CTA',
      render: (b) => (
        <span className="text-xs text-ink-secondary">
          {b.cta_text || '—'} {b.cta_url ? `→ ${b.cta_url}` : ''}
        </span>
      ),
    },
    {
      key: 'dates',
      label: 'Schedule',
      render: (b) => (
        <span className="text-xs text-ink-secondary">
          {b.starts_at ? formatDateIST(b.starts_at) : 'Always'} → {b.ends_at ? formatDateIST(b.ends_at) : 'Open'}
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (b) => <Badge tone={b.is_active ? 'success' : 'neutral'}>{b.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (b) => (
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => openBanner(b)} aria-label={`Edit ${b.title}`} className="rounded-editorial border border-border-soft p-1.5 hover:bg-surface-warm">
            <Pencil className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setDeleteTarget(b)} aria-label={`Delete ${b.title}`} className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const sectionColumns = [
    { key: 'title', label: 'Section Title', render: (s) => <span className="font-semibold">{s.title}</span> },
    { key: 'section_type', label: 'Type', render: (s) => <Badge tone="forest">{s.section_type.replaceAll('_', ' ')}</Badge> },
    { key: 'display_order', label: 'Order', render: (s) => <span className="text-xs">{s.display_order}</span> },
    {
      key: 'items',
      label: 'Curated Items',
      render: (s) => (
        <span className="text-xs text-ink-secondary">
          {s.homepage_section_books?.length || 0} book(s), {s.homepage_section_categories?.length || 0} category(ies)
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (s) => <Badge tone={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Edit',
      render: (s) => (
        <Button variant="secondary" size="sm" onClick={() => openSection(s)}>
          <Pencil className="h-3.5 w-3.5" /> Configure
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card
        title="Banners"
        subtitle="Administrative content controls for future customer storefront hero and campaign banners."
        actions={
          <Button size="sm" onClick={() => openBanner()}>
            <Plus className="h-4 w-4" /> Create Banner
          </Button>
        }
      >
        <DataTable columns={bannerColumns} rows={banners} loading={loading} emptyTitle="No banners created yet" />
      </Card>

      <Card
        title="Homepage Content Sections"
        subtitle="Curate Featured Books, New Arrivals, Bestsellers, and Category Highlights for the future storefront."
        actions={
          <Button size="sm" onClick={() => openSection()}>
            <Plus className="h-4 w-4" /> Add Section
          </Button>
        }
      >
        <DataTable columns={sectionColumns} rows={sections} loading={loading} emptyTitle="No homepage sections configured yet" />
      </Card>

      <Modal open={bannerModal} onClose={() => setBannerModal(false)} title={editingBanner ? `Edit ${editingBanner.title}` : 'Create Banner'}>
        <form onSubmit={handleSaveBanner} className="space-y-4">
          <FormField label="Eyebrow Label" htmlFor="bn-eyebrow">
            <Input id="bn-eyebrow" value={bannerForm.eyebrow} onChange={(e) => setBannerForm((p) => ({ ...p, eyebrow: e.target.value }))} placeholder="e.g. Curated Collection" />
          </FormField>
          <FormField label="Banner Title" htmlFor="bn-title" required>
            <Input id="bn-title" required value={bannerForm.title} onChange={(e) => setBannerForm((p) => ({ ...p, title: e.target.value }))} />
          </FormField>
          <FormField label="Subtitle" htmlFor="bn-sub">
            <Textarea id="bn-sub" rows={2} value={bannerForm.subtitle} onChange={(e) => setBannerForm((p) => ({ ...p, subtitle: e.target.value }))} />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="CTA Button Text" htmlFor="bn-cta">
              <Input id="bn-cta" value={bannerForm.cta_text} onChange={(e) => setBannerForm((p) => ({ ...p, cta_text: e.target.value }))} />
            </FormField>
            <FormField label="CTA Destination URL" htmlFor="bn-url">
              <Input id="bn-url" value={bannerForm.cta_url} onChange={(e) => setBannerForm((p) => ({ ...p, cta_url: e.target.value }))} placeholder="/collections/bestsellers" />
            </FormField>
            <FormField label="Placement" htmlFor="bn-place">
              <Select id="bn-place" value={bannerForm.placement} onChange={(e) => setBannerForm((p) => ({ ...p, placement: e.target.value }))}>
                <option value="hero">Hero Banner</option>
                <option value="newsletter">Newsletter Background</option>
                <option value="campaign">Mid-Page Campaign</option>
              </Select>
            </FormField>
            <FormField label="Display Order" htmlFor="bn-order">
              <Input id="bn-order" type="number" value={bannerForm.display_order} onChange={(e) => setBannerForm((p) => ({ ...p, display_order: e.target.value }))} />
            </FormField>
            <FormField label="Start Date" htmlFor="bn-start">
              <Input id="bn-start" type="datetime-local" value={bannerForm.starts_at} onChange={(e) => setBannerForm((p) => ({ ...p, starts_at: e.target.value }))} />
            </FormField>
            <FormField label="End Date" htmlFor="bn-end">
              <Input id="bn-end" type="datetime-local" value={bannerForm.ends_at} onChange={(e) => setBannerForm((p) => ({ ...p, ends_at: e.target.value }))} />
            </FormField>
          </div>
          <ImageUploadField
            label="Banner Image"
            bucket={STORAGE_BUCKETS.BANNERS}
            folder="banners"
            value={bannerForm.image_path}
            onChange={(path) => setBannerForm((p) => ({ ...p, image_path: path }))}
            onError={(msg) => toast.error('Upload failed', msg)}
          />
          <Checkbox id="bn-active" label="Active" checked={bannerForm.is_active} onChange={(e) => setBannerForm((p) => ({ ...p, is_active: e.target.checked }))} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setBannerModal(false)}>Cancel</Button>
            <Button type="submit" loading={savingBanner}>Save Banner</Button>
          </div>
        </form>
      </Modal>

      <Modal open={sectionModal} onClose={() => setSectionModal(false)} title={editingSection ? `Edit ${editingSection.title}` : 'Add Homepage Section'}>
        <form onSubmit={handleSaveSection} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Section Type">
              <Select value={sectionForm.section_type} onChange={(e) => setSectionForm((p) => ({ ...p, section_type: e.target.value }))}>
                {HOMEPAGE_SECTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Title" required>
              <Input required value={sectionForm.title} onChange={(e) => setSectionForm((p) => ({ ...p, title: e.target.value }))} />
            </FormField>
            <FormField label="Eyebrow">
              <Input value={sectionForm.eyebrow} onChange={(e) => setSectionForm((p) => ({ ...p, eyebrow: e.target.value }))} />
            </FormField>
            <FormField label="Display Order / Max Items">
              <div className="flex gap-2">
                <Input type="number" value={sectionForm.display_order} onChange={(e) => setSectionForm((p) => ({ ...p, display_order: e.target.value }))} />
                <Input type="number" min="1" value={sectionForm.max_items} onChange={(e) => setSectionForm((p) => ({ ...p, max_items: e.target.value }))} />
              </div>
            </FormField>
          </div>
          <FormField label="Subtitle">
            <Textarea rows={2} value={sectionForm.subtitle} onChange={(e) => setSectionForm((p) => ({ ...p, subtitle: e.target.value }))} />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-editorial border border-border-soft p-3 max-h-40 overflow-y-auto space-y-1.5">
              <p className="text-xs font-semibold text-ink-secondary">Curated Books</p>
              {books.map((b) => (
                <Checkbox
                  key={b.id}
                  id={`sb-${b.id}`}
                  label={b.title}
                  checked={sectionBookIds.includes(b.id)}
                  onChange={() =>
                    setSectionBookIds((prev) => (prev.includes(b.id) ? prev.filter((x) => x !== b.id) : [...prev, b.id]))
                  }
                />
              ))}
            </div>
            <div className="rounded-editorial border border-border-soft p-3 max-h-40 overflow-y-auto space-y-1.5">
              <p className="text-xs font-semibold text-ink-secondary">Highlighted Categories</p>
              {categories.filter((c) => !c.parent_id).map((c) => (
                <Checkbox
                  key={c.id}
                  id={`sc-${c.id}`}
                  label={c.name}
                  checked={sectionCategoryIds.includes(c.id)}
                  onChange={() =>
                    setSectionCategoryIds((prev) => (prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                  }
                />
              ))}
            </div>
          </div>
          <Checkbox id="sec-active" label="Active" checked={sectionForm.is_active} onChange={(e) => setSectionForm((p) => ({ ...p, is_active: e.target.checked }))} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSectionModal(false)}>Cancel</Button>
            <Button type="submit" loading={savingSection}>Save Section</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteBanner}
        title="Delete Banner"
        message={`Delete banner "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
