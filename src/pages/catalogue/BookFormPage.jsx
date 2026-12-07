import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Star, ArrowUp, ArrowDown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchAuthors,
  fetchBookById,
  fetchCategories,
  fetchPublishers,
  saveBookComplete,
} from '@/services/catalogueService';
import { fetchTaxConfiguration } from '@/services/settingsService';
import { getStoragePublicUrl, requireSupabase } from '@/lib/supabaseClient';
import { computeDiscountMetrics, slugify } from '@/lib/formatters';
import {
  BOOK_FORMAT_OPTIONS,
  BOOK_LANGUAGE_SUGGESTIONS,
  BOOK_STATUS_OPTIONS,
  STORAGE_BUCKETS,
} from '@/utils/constants';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox, FormField, Input, Select, Textarea } from '@/components/FormControls';
import { ErrorState, LoadingState } from '@/components/StateViews';

const emptyVariant = () => ({
  variant_title: 'Paperback Standard',
  format: 'paperback',
  edition: '',
  language: 'English',
  isbn_10: '',
  isbn_13: '',
  sku: '',
  mrp: '',
  selling_price: '',
  weight_grams: '',
  tax_category_id: '',
  hsn_code: '',
  initial_stock: 0,
  low_stock_threshold: 5,
  is_default: true,
  is_active: true,
});

export function BookFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [error, setError] = useState('');

  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [taxCategories, setTaxCategories] = useState([]);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    subtitle: '',
    description: '',
    isbn_10: '',
    isbn_13: '',
    sku: '',
    publisher_id: '',
    imprint: '',
    edition: '',
    language: 'English',
    format: 'paperback',
    publication_date: '',
    publication_year: '',
    page_count: '',
    category_id: '',
    subcategory_id: '',
    tax_category_id: '',
    hsn_code: '',
    mrp: '',
    selling_price: '',
    discount_valid_from: '',
    discount_valid_until: '',
    weight_grams: '',
    status: 'draft',
    is_featured: false,
    is_bestseller: false,
    is_new_arrival: false,
  });

  const [selectedAuthorIds, setSelectedAuthorIds] = useState([]);
  const [variants, setVariants] = useState([emptyVariant()]);
  const [images, setImages] = useState([]);

  const loadFormContext = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [catData, authData, pubData, taxData] = await Promise.all([
        fetchCategories(),
        fetchAuthors(),
        fetchPublishers(),
        fetchTaxConfiguration(),
      ]);
      setCategories(catData);
      setAuthors(authData);
      setPublishers(pubData);
      setTaxCategories(taxData.taxCategories || []);

      if (isEdit) {
        const book = await fetchBookById(id);
        setForm({
          title: book.title || '',
          slug: book.slug || '',
          subtitle: book.subtitle || '',
          description: book.description || '',
          isbn_10: book.isbn_10 || '',
          isbn_13: book.isbn_13 || '',
          sku: book.sku || '',
          publisher_id: book.publisher_id || '',
          imprint: book.imprint || '',
          edition: book.edition || '',
          language: book.language || 'English',
          format: book.format || 'paperback',
          publication_date: book.publication_date || '',
          publication_year: book.publication_year || '',
          page_count: book.page_count || '',
          category_id: book.category_id || '',
          subcategory_id: book.subcategory_id || '',
          tax_category_id: book.tax_category_id || '',
          hsn_code: book.hsn_code || '',
          mrp: book.mrp ?? '',
          selling_price: book.selling_price ?? '',
          discount_valid_from: book.discount_valid_from ? book.discount_valid_from.slice(0, 16) : '',
          discount_valid_until: book.discount_valid_until ? book.discount_valid_until.slice(0, 16) : '',
          weight_grams: book.weight_grams || '',
          status: book.status || 'draft',
          is_featured: Boolean(book.is_featured),
          is_bestseller: Boolean(book.is_bestseller),
          is_new_arrival: Boolean(book.is_new_arrival),
        });
        setSelectedAuthorIds((book.book_authors || []).map((ba) => ba.author_id));
        if (book.book_variants?.length) {
          setVariants(
            book.book_variants.map((v) => ({
              id: v.id,
              variant_title: v.variant_title || '',
              format: v.format,
              edition: v.edition || '',
              language: v.language || 'English',
              isbn_10: v.isbn_10 || '',
              isbn_13: v.isbn_13 || '',
              sku: v.sku || '',
              mrp: v.mrp ?? '',
              selling_price: v.selling_price ?? '',
              weight_grams: v.weight_grams || '',
              tax_category_id: v.tax_category_id || '',
              hsn_code: v.hsn_code || '',
              initial_stock: v.inventory?.[0]?.stock_quantity ?? v.inventory?.stock_quantity ?? 0,
              low_stock_threshold: v.inventory?.[0]?.low_stock_threshold ?? v.inventory?.low_stock_threshold ?? 5,
              is_default: Boolean(v.is_default),
              is_active: v.is_active !== false,
            }))
          );
        }
        setImages((book.book_images || []).sort((a, b) => a.sort_order - b.sort_order));
      }
    } catch (err) {
      setError(err.message || 'Failed to load book form.');
    } finally {
      setLoading(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    loadFormContext();
  }, [loadFormContext]);

  const parentCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);
  const subcategories = useMemo(
    () => categories.filter((c) => c.parent_id && c.parent_id === form.category_id),
    [categories, form.category_id]
  );

  const bookDiscount = useMemo(
    () => computeDiscountMetrics(form.mrp, form.selling_price),
    [form.mrp, form.selling_price]
  );

  const handleField = (field, val) => {
    setForm((prev) => {
      const next = { ...prev, [field]: val };
      if (field === 'title' && !isEdit && !prev.slug) {
        next.slug = slugify(val);
      }
      if (field === 'category_id') {
        next.subcategory_id = '';
      }
      return next;
    });
  };

  const toggleAuthor = (authorId) => {
    setSelectedAuthorIds((prev) =>
      prev.includes(authorId) ? prev.filter((a) => a !== authorId) : [...prev, authorId]
    );
  };

  const handleUploadImages = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingImg(true);
    try {
      const supabase = requireSupabase();
      const uploaded = [];
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const bucket = images.length === 0 && uploaded.length === 0 ? STORAGE_BUCKETS.BOOK_COVERS : STORAGE_BUCKETS.BOOK_GALLERY;
        const path = `books/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage.from(bucket).upload(path, file);
        if (upErr) throw upErr;
        uploaded.push({
          storage_path: path,
          bucket_name: bucket,
          alt_text: form.title || file.name,
          is_primary: images.length === 0 && uploaded.length === 0,
        });
      }
      setImages((prev) => [...prev, ...uploaded]);
      toast.success('Images uploaded', `${uploaded.length} image(s) added.`);
    } catch (err) {
      toast.error('Upload failed', err.message);
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const moveImage = (index, direction) => {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const setPrimaryImage = (index) => {
    setImages((prev) => prev.map((img, i) => ({ ...img, is_primary: i === index })));
  };

  const removeImage = (index) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length && !next.some((i) => i.is_primary)) {
        next[0].is_primary = true;
      }
      return next;
    });
  };

  const updateVariant = (idx, field, val) => {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== idx) return field === 'is_default' && val ? { ...v, is_default: false } : v;
        return { ...v, [field]: val };
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Validation error', 'Book title is required.');
    if (!form.category_id) return toast.error('Validation error', 'Please select a primary category.');

    const mrp = Number(form.mrp || 0);
    const selling = Number(form.selling_price || 0);
    if (mrp < 0 || selling < 0) return toast.error('Validation error', 'Prices must be non-negative.');
    if (mrp > 0 && selling > mrp) {
      return toast.error('Validation error', 'Selling price cannot exceed MRP.');
    }

    for (const v of variants) {
      if (!v.sku?.trim()) return toast.error('Validation error', 'Every edition/variant requires a unique SKU.');
      if (Number(v.mrp || 0) > 0 && Number(v.selling_price || 0) > Number(v.mrp || 0)) {
        return toast.error('Validation error', `Variant "${v.sku}" selling price cannot exceed its MRP.`);
      }
    }

    setSaving(true);
    try {
      const bookData = {
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        subtitle: form.subtitle.trim() || null,
        description: form.description.trim() || null,
        isbn_10: form.isbn_10.trim() || null,
        isbn_13: form.isbn_13.trim() || null,
        sku: form.sku.trim() || null,
        publisher_id: form.publisher_id || null,
        imprint: form.imprint.trim() || null,
        edition: form.edition.trim() || null,
        language: form.language.trim() || 'English',
        format: form.format,
        publication_date: form.publication_date || null,
        publication_year: form.publication_year ? Number(form.publication_year) : null,
        page_count: form.page_count ? Number(form.page_count) : null,
        category_id: form.category_id,
        subcategory_id: form.subcategory_id || null,
        tax_category_id: form.tax_category_id || null,
        hsn_code: form.hsn_code.trim() || null,
        mrp,
        selling_price: selling,
        discount_amount: bookDiscount.discountAmount,
        discount_percentage: bookDiscount.discountPercentage,
        discount_valid_from: form.discount_valid_from ? new Date(form.discount_valid_from).toISOString() : null,
        discount_valid_until: form.discount_valid_until ? new Date(form.discount_valid_until).toISOString() : null,
        weight_grams: form.weight_grams ? Number(form.weight_grams) : null,
        status: form.status,
        is_featured: form.is_featured,
        is_bestseller: form.is_bestseller,
        is_new_arrival: form.is_new_arrival,
      };

      const normalizedVariants = variants.map((v) => {
        const disc = computeDiscountMetrics(v.mrp, v.selling_price);
        return {
          ...v,
          sku: v.sku.trim(),
          discount_amount: disc.discountAmount,
          discount_percentage: disc.discountPercentage,
        };
      });

      await saveBookComplete({
        bookId: isEdit ? id : null,
        bookData,
        authorIds: selectedAuthorIds,
        variants: normalizedVariants,
        images,
        actorId: user?.id,
      });

      toast.success('Book saved', `"${bookData.title}" has been saved.`);
      navigate('/admin/books');
    } catch (err) {
      toast.error('Save failed', err.message || 'Check unique ISBN/SKU constraints.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading book editor..." />;
  if (error) return <ErrorState message={error} onRetry={loadFormContext} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/books" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-forest hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to All Books
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/admin/books')}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save Book Changes' : 'Create Book'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 columns */}
        <div className="space-y-6 lg:col-span-2">
          <Card title="Basic Information" subtitle="Core editorial and bibliographic details">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Book Title" htmlFor="title" required className="sm:col-span-2">
                <Input id="title" required value={form.title} onChange={(e) => handleField('title', e.target.value)} />
              </FormField>
              <FormField label="URL Slug" htmlFor="slug" required>
                <Input id="slug" required value={form.slug} onChange={(e) => handleField('slug', slugify(e.target.value))} />
              </FormField>
              <FormField label="Subtitle" htmlFor="subtitle">
                <Input id="subtitle" value={form.subtitle} onChange={(e) => handleField('subtitle', e.target.value)} />
              </FormField>
              <FormField label="Synopsis / Description" htmlFor="description" className="sm:col-span-2">
                <Textarea
                  id="description"
                  rows={5}
                  value={form.description}
                  onChange={(e) => handleField('description', e.target.value)}
                />
              </FormField>
            </div>
          </Card>

          <Card title="Bibliographic & Identifiers">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="ISBN-13" htmlFor="isbn_13">
                <Input id="isbn_13" value={form.isbn_13} onChange={(e) => handleField('isbn_13', e.target.value)} placeholder="978..." />
              </FormField>
              <FormField label="ISBN-10" htmlFor="isbn_10">
                <Input id="isbn_10" value={form.isbn_10} onChange={(e) => handleField('isbn_10', e.target.value)} />
              </FormField>
              <FormField label="Primary SKU" htmlFor="sku">
                <Input id="sku" value={form.sku} onChange={(e) => handleField('sku', e.target.value)} />
              </FormField>
              <FormField label="Publisher" htmlFor="publisher_id">
                <Select id="publisher_id" value={form.publisher_id} onChange={(e) => handleField('publisher_id', e.target.value)}>
                  <option value="">Select publisher...</option>
                  {publishers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Imprint" htmlFor="imprint">
                <Input id="imprint" value={form.imprint} onChange={(e) => handleField('imprint', e.target.value)} />
              </FormField>
              <FormField label="Edition" htmlFor="edition">
                <Input id="edition" value={form.edition} onChange={(e) => handleField('edition', e.target.value)} placeholder="e.g. 1st Edition" />
              </FormField>
              <FormField label="Language" htmlFor="language">
                <Input
                  id="language"
                  list="book-languages"
                  value={form.language}
                  onChange={(e) => handleField('language', e.target.value)}
                />
                <datalist id="book-languages">
                  {BOOK_LANGUAGE_SUGGESTIONS.map((lang) => (
                    <option key={lang} value={lang} />
                  ))}
                </datalist>
              </FormField>
              <FormField label="Primary Format" htmlFor="format">
                <Select id="format" value={form.format} onChange={(e) => handleField('format', e.target.value)}>
                  {BOOK_FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Page Count" htmlFor="page_count">
                <Input id="page_count" type="number" min="1" value={form.page_count} onChange={(e) => handleField('page_count', e.target.value)} />
              </FormField>
              <FormField label="Publication Date" htmlFor="publication_date">
                <Input id="publication_date" type="date" value={form.publication_date} onChange={(e) => handleField('publication_date', e.target.value)} />
              </FormField>
              <FormField label="Publication Year" htmlFor="publication_year">
                <Input id="publication_year" type="number" min="1400" max="2100" value={form.publication_year} onChange={(e) => handleField('publication_year', e.target.value)} />
              </FormField>
              <FormField label="Weight (grams)" htmlFor="weight_grams">
                <Input id="weight_grams" type="number" min="1" value={form.weight_grams} onChange={(e) => handleField('weight_grams', e.target.value)} />
              </FormField>
            </div>
          </Card>

          <Card
            title="Editions & Format Variants"
            subtitle="Manage Paperback, Hardcover, or Edition variants with individual ISBN, SKU, pricing, and stock."
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setVariants((prev) => [...prev, { ...emptyVariant(), is_default: false }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add Edition / Variant
              </Button>
            }
          >
            <div className="space-y-4">
              {variants.map((v, idx) => {
                const vDisc = computeDiscountMetrics(v.mrp, v.selling_price);
                return (
                  <div key={v.id || idx} className="rounded-editorial border border-border-soft bg-surface-ivory/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-brand-forest">
                        Variant #{idx + 1} {v.id ? '' : '(New)'}
                      </span>
                      <div className="flex items-center gap-3">
                        <Checkbox
                          id={`var-def-${idx}`}
                          label="Default"
                          checked={v.is_default}
                          onChange={(e) => updateVariant(idx, 'is_default', e.target.checked)}
                        />
                        {variants.length > 1 && !v.id && (
                          <button
                            type="button"
                            onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-xs text-status-error hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <FormField label="Variant Label" required>
                        <Input
                          value={v.variant_title}
                          onChange={(e) => updateVariant(idx, 'variant_title', e.target.value)}
                          placeholder="e.g. Hardcover Collector Edition"
                        />
                      </FormField>
                      <FormField label="Format" required>
                        <Select value={v.format} onChange={(e) => updateVariant(idx, 'format', e.target.value)}>
                          {BOOK_FORMAT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                      <FormField label="SKU" required>
                        <Input
                          required
                          value={v.sku}
                          onChange={(e) => updateVariant(idx, 'sku', e.target.value)}
                          placeholder="BW-BOOK-001"
                        />
                      </FormField>
                      <FormField label="ISBN-13">
                        <Input value={v.isbn_13} onChange={(e) => updateVariant(idx, 'isbn_13', e.target.value)} />
                      </FormField>
                      <FormField label="Edition">
                        <Input value={v.edition} onChange={(e) => updateVariant(idx, 'edition', e.target.value)} />
                      </FormField>
                      <FormField label="MRP (₹)" required>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={v.mrp}
                          onChange={(e) => updateVariant(idx, 'mrp', e.target.value)}
                        />
                      </FormField>
                      <FormField label="Selling Price (₹)" required hint={vDisc.discountPercentage > 0 ? `${vDisc.discountPercentage}% off` : undefined}>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={v.selling_price}
                          onChange={(e) => updateVariant(idx, 'selling_price', e.target.value)}
                        />
                      </FormField>
                      {!v.id ? (
                        <FormField label="Opening Stock" hint="Tracked in stock movements">
                          <Input
                            type="number"
                            min="0"
                            value={v.initial_stock}
                            onChange={(e) => updateVariant(idx, 'initial_stock', e.target.value)}
                          />
                        </FormField>
                      ) : (
                        <FormField label="Current Stock" hint="Adjust via Inventory module">
                          <Input value={v.initial_stock} disabled />
                        </FormField>
                      )}
                      <FormField label="Low Stock Threshold">
                        <Input
                          type="number"
                          min="0"
                          value={v.low_stock_threshold}
                          onChange={(e) => updateVariant(idx, 'low_stock_threshold', e.target.value)}
                        />
                      </FormField>
                      <FormField label="Variant Tax Override">
                        <Select
                          value={v.tax_category_id || ''}
                          onChange={(e) => updateVariant(idx, 'tax_category_id', e.target.value)}
                        >
                          <option value="">Inherit from Book</option>
                          {taxCategories.map((tc) => (
                            <option key={tc.id} value={tc.id}>
                              {tc.name} {tc.hsn_code ? `(${tc.hsn_code})` : ''}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                      <FormField label="Variant HSN Override">
                        <Input
                          value={v.hsn_code || ''}
                          onChange={(e) => updateVariant(idx, 'hsn_code', e.target.value)}
                          placeholder="Inherit from Book"
                        />
                      </FormField>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Product Images" subtitle="Upload cover and additional gallery images to Supabase Storage.">
            <div className="space-y-4">
              <label className="inline-flex">
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleUploadImages}
                  disabled={uploadingImg}
                  className="sr-only"
                />
                <span className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-editorial border border-brand-forest bg-surface-white px-4 text-xs font-semibold text-brand-forest hover:bg-brand-forest/5">
                  <Plus className="h-4 w-4" />
                  {uploadingImg ? 'Uploading images...' : 'Upload Book Images'}
                </span>
              </label>

              {images.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {images.map((img, idx) => {
                    const url = getStoragePublicUrl(img.bucket_name || STORAGE_BUCKETS.BOOK_COVERS, img.storage_path);
                    return (
                      <div key={img.storage_path + idx} className="rounded-editorial border border-border-soft bg-surface-ivory p-2 space-y-2">
                        <div className="aspect-[2/3] overflow-hidden rounded bg-surface-white">
                          {url && <img src={url} alt={img.alt_text || 'Book'} className="h-full w-full object-cover" />}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => setPrimaryImage(idx)}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                              img.is_primary ? 'bg-brand-forest text-surface-ivory' : 'bg-surface-white text-ink-secondary'
                            }`}
                          >
                            <Star className="h-3 w-3" /> {img.is_primary ? 'Primary' : 'Set Primary'}
                          </button>
                          <div className="flex items-center gap-0.5">
                            <button type="button" onClick={() => moveImage(idx, -1)} aria-label="Move earlier" className="p-1 text-ink-muted hover:text-ink-primary">
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => moveImage(idx, 1)} aria-label="Move later" className="p-1 text-ink-muted hover:text-ink-primary">
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removeImage(idx)} aria-label="Remove image" className="p-1 text-status-error">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right sidebar column */}
        <div className="space-y-6">
          <Card title="Publication & Visibility">
            <div className="space-y-4">
              <FormField label="Status" htmlFor="status">
                <Select id="status" value={form.status} onChange={(e) => handleField('status', e.target.value)}>
                  {BOOK_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <div className="space-y-2 pt-1">
                <Checkbox
                  id="is_featured"
                  label="Featured Book"
                  checked={form.is_featured}
                  onChange={(e) => handleField('is_featured', e.target.checked)}
                />
                <Checkbox
                  id="is_bestseller"
                  label="Bestseller Highlight"
                  checked={form.is_bestseller}
                  onChange={(e) => handleField('is_bestseller', e.target.checked)}
                />
                <Checkbox
                  id="is_new_arrival"
                  label="New Arrival"
                  checked={form.is_new_arrival}
                  onChange={(e) => handleField('is_new_arrival', e.target.checked)}
                />
              </div>
            </div>
          </Card>

          <Card title="Categories">
            <div className="space-y-4">
              <FormField label="Primary Category" htmlFor="category_id" required>
                <Select id="category_id" required value={form.category_id} onChange={(e) => handleField('category_id', e.target.value)}>
                  <option value="">Select category...</option>
                  {parentCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Subcategory" htmlFor="subcategory_id">
                <Select
                  id="subcategory_id"
                  value={form.subcategory_id}
                  onChange={(e) => handleField('subcategory_id', e.target.value)}
                  disabled={!subcategories.length}
                >
                  <option value="">{subcategories.length ? 'Select subcategory...' : 'No subcategories'}</option>
                  {subcategories.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </Card>

          <Card title="Base Pricing & GST">
            <div className="space-y-4">
              <FormField label="Base MRP (₹)" htmlFor="mrp" required>
                <Input id="mrp" type="number" step="0.01" min="0" required value={form.mrp} onChange={(e) => handleField('mrp', e.target.value)} />
              </FormField>
              <FormField
                label="Base Selling Price (₹)"
                htmlFor="selling_price"
                required
                hint={
                  bookDiscount.discountAmount > 0
                    ? `Discount: ₹${bookDiscount.discountAmount} (${bookDiscount.discountPercentage}%)`
                    : 'No discount applied'
                }
              >
                <Input
                  id="selling_price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.selling_price}
                  onChange={(e) => handleField('selling_price', e.target.value)}
                />
              </FormField>
              <FormField label="Discount Valid From" htmlFor="discount_valid_from">
                <Input
                  id="discount_valid_from"
                  type="datetime-local"
                  value={form.discount_valid_from}
                  onChange={(e) => handleField('discount_valid_from', e.target.value)}
                />
              </FormField>
              <FormField label="Discount Valid Until" htmlFor="discount_valid_until">
                <Input
                  id="discount_valid_until"
                  type="datetime-local"
                  value={form.discount_valid_until}
                  onChange={(e) => handleField('discount_valid_until', e.target.value)}
                />
              </FormField>
              <FormField label="Tax Category" htmlFor="tax_category_id">
                <Select
                  id="tax_category_id"
                  value={form.tax_category_id}
                  onChange={(e) => handleField('tax_category_id', e.target.value)}
                >
                  <option value="">Unassigned (pending tax setup)</option>
                  {taxCategories.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.name} {tc.hsn_code ? `(HSN: ${tc.hsn_code})` : ''}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="HSN Code Override" htmlFor="hsn_code">
                <Input id="hsn_code" value={form.hsn_code} onChange={(e) => handleField('hsn_code', e.target.value)} placeholder="e.g. 4901 (optional)" />
              </FormField>
            </div>
          </Card>

          <Card title="Authors" subtitle="Select one or more authors for this book.">
            {authors.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No authors added yet.{' '}
                <Link to="/admin/authors" className="text-brand-forest underline">
                  Create authors first
                </Link>
                .
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {authors.map((a) => (
                  <Checkbox
                    key={a.id}
                    id={`author-${a.id}`}
                    label={a.name}
                    checked={selectedAuthorIds.includes(a.id)}
                    onChange={() => toggleAuthor(a.id)}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </form>
  );
}
