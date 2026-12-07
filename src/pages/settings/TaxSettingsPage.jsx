import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  deleteTaxCategory,
  fetchTaxConfiguration,
  saveGstSettings,
  saveTaxCategory,
} from '@/services/settingsService';
import {
  COD_INVOICE_TRIGGER_OPTIONS,
  GST_RATE_OPTIONS,
  SHIPPING_TAX_TREATMENT_OPTIONS,
  TAX_TREATMENT_OPTIONS,
} from '@/utils/constants';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox, FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState, LoadingState, PendingApprovalBanner } from '@/components/StateViews';

const INITIAL_TAX_CAT = {
  name: '',
  hsn_code: '',
  tax_treatment: 'taxable',
  gst_rate: '0',
  pricing_tax_mode_override: '',
  effective_from: '',
  effective_to: '',
  description: '',
  cgst_rate: '',
  sgst_rate: '',
  igst_rate: '',
  is_active: true,
};

export function TaxSettingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingGst, setSavingGst] = useState(false);

  const [gstForm, setGstForm] = useState({
    is_gst_registered: false,
    gstin: '',
    legal_business_name: '',
    registered_address: '',
    registered_state: '',
    registered_state_code: '',
    seller_contact_email: '',
    seller_contact_phone: '',
    pricing_tax_mode: 'inclusive',
    shipping_tax_treatment: 'exempt',
    shipping_sac_code: '',
    shipping_gst_rate: '0',
    cod_invoice_trigger: 'on_collection',
    invoice_prefix: 'BW-INV-',
    invoice_number_pattern: '{PREFIX}{FY}-{SEQ}',
    invoice_fy_label: '',
    next_invoice_number: 1,
    invoice_terms: '',
  });

  const [taxCategories, setTaxCategories] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState(INITIAL_TAX_CAT);
  const [savingCat, setSavingCat] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { gstSettings, taxCategories: tc } = await fetchTaxConfiguration();
      if (gstSettings) {
        setGstForm({
          is_gst_registered: Boolean(gstSettings.is_gst_registered),
          gstin: gstSettings.gstin || '',
          legal_business_name: gstSettings.legal_business_name || '',
          registered_address: gstSettings.registered_address || '',
          registered_state: gstSettings.registered_state || '',
          registered_state_code: gstSettings.registered_state_code || '',
          seller_contact_email: gstSettings.seller_contact_email || '',
          seller_contact_phone: gstSettings.seller_contact_phone || '',
          pricing_tax_mode: gstSettings.pricing_tax_mode || 'inclusive',
          shipping_tax_treatment: gstSettings.shipping_tax_treatment || 'exempt',
          shipping_sac_code: gstSettings.shipping_sac_code || '',
          shipping_gst_rate: String(gstSettings.shipping_gst_rate ?? 0),
          cod_invoice_trigger: gstSettings.cod_invoice_trigger || 'on_collection',
          invoice_prefix: gstSettings.invoice_prefix || 'BW-INV-',
          invoice_number_pattern: gstSettings.invoice_number_pattern || '{PREFIX}{FY}-{SEQ}',
          invoice_fy_label: gstSettings.invoice_fy_label || '',
          next_invoice_number: gstSettings.next_invoice_number ?? 1,
          invoice_terms: gstSettings.invoice_terms || '',
        });
      }
      setTaxCategories(tc);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveGst = async (e) => {
    e.preventDefault();
    if (gstForm.is_gst_registered) {
      if (!gstForm.legal_business_name.trim() || !gstForm.registered_state.trim() || !gstForm.gstin.trim()) {
        return toast.error(
          'Incomplete GST details',
          'Legal business name, GSTIN, and registered state are required when GST registration is active.'
        );
      }
    }
    setSavingGst(true);
    try {
      await saveGstSettings(
        {
          is_gst_registered: gstForm.is_gst_registered,
          gstin: gstForm.gstin.trim().toUpperCase() || null,
          legal_business_name: gstForm.legal_business_name.trim() || null,
          registered_address: gstForm.registered_address.trim() || null,
          registered_state: gstForm.registered_state.trim() || null,
          registered_state_code: gstForm.registered_state_code.trim() || null,
          seller_contact_email: gstForm.seller_contact_email.trim() || null,
          seller_contact_phone: gstForm.seller_contact_phone.trim() || null,
          pricing_tax_mode: gstForm.pricing_tax_mode,
          shipping_tax_treatment: gstForm.shipping_tax_treatment,
          shipping_sac_code: gstForm.shipping_sac_code.trim() || null,
          shipping_gst_rate: Number(gstForm.shipping_gst_rate || 0),
          cod_invoice_trigger: gstForm.cod_invoice_trigger,
          invoice_prefix: gstForm.invoice_prefix.trim() || 'BW-INV-',
          invoice_number_pattern: gstForm.invoice_number_pattern.trim() || '{PREFIX}{FY}-{SEQ}',
          invoice_fy_label: gstForm.invoice_fy_label.trim() || null,
          next_invoice_number: Math.max(1, Number(gstForm.next_invoice_number || 1)),
          invoice_terms: gstForm.invoice_terms.trim() || null,
        },
        user?.id
      );
      toast.success('GST configuration saved', 'Tax, business profile, and invoice settings updated.');
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSavingGst(false);
    }
  };

  const openCatModal = (cat = null) => {
    setEditingCat(cat);
    setCatForm(
      cat
        ? {
            name: cat.name || '',
            hsn_code: cat.hsn_code || '',
            tax_treatment: cat.tax_treatment || 'taxable',
            gst_rate: cat.gst_rate !== null && cat.gst_rate !== undefined ? String(cat.gst_rate) : '',
            pricing_tax_mode_override: cat.pricing_tax_mode_override || '',
            effective_from: cat.effective_from || '',
            effective_to: cat.effective_to || '',
            description: cat.description || '',
            cgst_rate: cat.cgst_rate ?? '',
            sgst_rate: cat.sgst_rate ?? '',
            igst_rate: cat.igst_rate ?? '',
            is_active: cat.is_active !== false,
          }
        : INITIAL_TAX_CAT
    );
    setModalOpen(true);
  };

  const applyGstSlab = (slabStr) => {
    const slab = Number(slabStr || 0);
    const half = Number((slab / 2).toFixed(2));
    setCatForm((p) => ({
      ...p,
      gst_rate: slabStr,
      cgst_rate: p.tax_treatment === 'taxable' ? String(half) : '0',
      sgst_rate: p.tax_treatment === 'taxable' ? String(half) : '0',
      igst_rate: p.tax_treatment === 'taxable' ? String(slab) : '0',
    }));
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const isTaxable = catForm.tax_treatment === 'taxable';
      await saveTaxCategory(
        {
          name: catForm.name.trim(),
          hsn_code: catForm.hsn_code.trim() || null,
          tax_treatment: catForm.tax_treatment || 'taxable',
          gst_rate: catForm.gst_rate === '' ? null : Number(catForm.gst_rate),
          pricing_tax_mode_override: catForm.pricing_tax_mode_override || null,
          effective_from: catForm.effective_from || null,
          effective_to: catForm.effective_to || null,
          description: catForm.description.trim() || null,
          cgst_rate: !isTaxable ? 0 : catForm.cgst_rate === '' ? null : Number(catForm.cgst_rate),
          sgst_rate: !isTaxable ? 0 : catForm.sgst_rate === '' ? null : Number(catForm.sgst_rate),
          igst_rate: !isTaxable ? 0 : catForm.igst_rate === '' ? null : Number(catForm.igst_rate),
          is_active: catForm.is_active,
        },
        editingCat?.id || null
      );
      toast.success('Tax category saved', `${catForm.name} saved.`);
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCat = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTaxCategory(deleteTarget.id, deleteTarget.name);
      toast.success('Tax category deleted', `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  if (loading) return <LoadingState label="Loading GST & tax configuration..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    { key: 'name', label: 'Tax Category', render: (c) => <span className="font-semibold">{c.name}</span> },
    { key: 'hsn_code', label: 'HSN Code', render: (c) => <span className="font-mono text-xs">{c.hsn_code || 'Unset'}</span> },
    {
      key: 'treatment',
      label: 'Treatment',
      render: (c) => <Badge tone={c.tax_treatment === 'taxable' ? 'forest' : 'neutral'}>{(c.tax_treatment || 'taxable').replaceAll('_', ' ')}</Badge>,
    },
    {
      key: 'rates',
      label: 'CGST / SGST / IGST (%)',
      render: (c) => (
        <span className="text-xs text-ink-secondary">
          {c.cgst_rate ?? '—'}% / {c.sgst_rate ?? '—'}% / {c.igst_rate ?? '—'}%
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
          <button type="button" onClick={() => openCatModal(c)} aria-label={`Edit ${c.name}`} className="rounded-editorial border border-border-soft p-1.5 hover:bg-surface-warm">
            <Pencil className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setDeleteTarget(c)} aria-label={`Delete ${c.name}`} className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PendingApprovalBanner
        title="Pending Owner & Tax Advisor Review"
        description="No default GSTIN, HSN codes, or tax rates have been pre-filled. Confirm your GST registration status, HSN classification, and CGST/SGST/IGST rates with a qualified tax professional before issuing legal GST invoices."
      />

      <Card title="Business GST & Invoice Configuration">
        <form onSubmit={handleSaveGst} className="space-y-4">
          <Checkbox
            id="gst-reg"
            label="Business has an active GST registration"
            checked={gstForm.is_gst_registered}
            onChange={(e) => setGstForm((p) => ({ ...p, is_gst_registered: e.target.checked }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="GSTIN" htmlFor="gstin">
              <Input id="gstin" value={gstForm.gstin} onChange={(e) => setGstForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} placeholder="Enter registered 15-char GSTIN" />
            </FormField>
            <FormField label="Registered Legal Business Name" htmlFor="gst-legal">
              <Input id="gst-legal" value={gstForm.legal_business_name} onChange={(e) => setGstForm((p) => ({ ...p, legal_business_name: e.target.value }))} />
            </FormField>
            <FormField label="Pricing Tax Mode" htmlFor="gst-mode">
              <Select id="gst-mode" value={gstForm.pricing_tax_mode} onChange={(e) => setGstForm((p) => ({ ...p, pricing_tax_mode: e.target.value }))}>
                <option value="inclusive">Tax Inclusive (MRP includes GST)</option>
                <option value="exclusive">Tax Exclusive (GST added at checkout)</option>
              </Select>
            </FormField>
            <FormField label="Registered State" htmlFor="gst-state">
              <Input id="gst-state" value={gstForm.registered_state} onChange={(e) => setGstForm((p) => ({ ...p, registered_state: e.target.value }))} />
            </FormField>
            <FormField label="State Code" htmlFor="gst-scode">
              <Input id="gst-scode" value={gstForm.registered_state_code} onChange={(e) => setGstForm((p) => ({ ...p, registered_state_code: e.target.value }))} placeholder="e.g. 27" />
            </FormField>
            <FormField label="Seller Invoice Contact Email">
              <Input type="email" value={gstForm.seller_contact_email} onChange={(e) => setGstForm((p) => ({ ...p, seller_contact_email: e.target.value }))} />
            </FormField>
            <FormField label="Seller Invoice Contact Phone">
              <Input value={gstForm.seller_contact_phone} onChange={(e) => setGstForm((p) => ({ ...p, seller_contact_phone: e.target.value }))} />
            </FormField>
            <FormField label="COD Invoice Trigger">
              <Select value={gstForm.cod_invoice_trigger} onChange={(e) => setGstForm((p) => ({ ...p, cod_invoice_trigger: e.target.value }))}>
                {COD_INVOICE_TRIGGER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Shipping Tax Treatment">
              <Select value={gstForm.shipping_tax_treatment} onChange={(e) => setGstForm((p) => ({ ...p, shipping_tax_treatment: e.target.value }))}>
                {SHIPPING_TAX_TREATMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Shipping SAC Code">
              <Input value={gstForm.shipping_sac_code} onChange={(e) => setGstForm((p) => ({ ...p, shipping_sac_code: e.target.value }))} placeholder="e.g. 996812" />
            </FormField>
            <FormField label="Shipping GST Rate (%)">
              <Select value={gstForm.shipping_gst_rate} onChange={(e) => setGstForm((p) => ({ ...p, shipping_gst_rate: e.target.value }))}>
                {GST_RATE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Invoice Pattern ({PREFIX}{FY}-{SEQ})">
              <Input value={gstForm.invoice_number_pattern} onChange={(e) => setGstForm((p) => ({ ...p, invoice_number_pattern: e.target.value }))} />
            </FormField>
            <FormField label="Financial Year Override (Optional)">
              <Input value={gstForm.invoice_fy_label} onChange={(e) => setGstForm((p) => ({ ...p, invoice_fy_label: e.target.value }))} placeholder="Auto e.g. 2026-27" />
            </FormField>
            <FormField label="Invoice Prefix & Next Number" htmlFor="gst-prefix">
              <div className="flex gap-2">
                <Input id="gst-prefix" value={gstForm.invoice_prefix} onChange={(e) => setGstForm((p) => ({ ...p, invoice_prefix: e.target.value }))} />
                <Input
                  type="number"
                  min="1"
                  aria-label="Next invoice number"
                  value={gstForm.next_invoice_number}
                  onChange={(e) => setGstForm((p) => ({ ...p, next_invoice_number: e.target.value }))}
                  className="w-28"
                />
              </div>
            </FormField>
          </div>
          <FormField label="Registered Business Address" htmlFor="gst-addr">
            <Textarea id="gst-addr" rows={2} value={gstForm.registered_address} onChange={(e) => setGstForm((p) => ({ ...p, registered_address: e.target.value }))} />
          </FormField>
          <FormField label="Invoice Footer Terms" htmlFor="gst-terms">
            <Textarea id="gst-terms" rows={2} value={gstForm.invoice_terms} onChange={(e) => setGstForm((p) => ({ ...p, invoice_terms: e.target.value }))} />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" loading={savingGst}>
              Save GST Settings
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Tax Categories & HSN Mappings"
        subtitle="Configure approved HSN codes and CGST/SGST/IGST rates for catalogue products."
        actions={
          <Button size="sm" onClick={() => openCatModal()}>
            <Plus className="h-4 w-4" /> Add Tax Category
          </Button>
        }
      >
        <DataTable columns={columns} rows={taxCategories} emptyTitle="No tax categories configured yet" emptyDescription="Add tax categories once GST rates and HSN codes are confirmed." />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingCat ? `Edit ${editingCat.name}` : 'Add Tax Category'}>
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Tax Category Name" required>
              <Input required value={catForm.name} onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Printed Books (Approved Rate)" />
            </FormField>
            <FormField label="HSN Code">
              <Input value={catForm.hsn_code} onChange={(e) => setCatForm((p) => ({ ...p, hsn_code: e.target.value }))} />
            </FormField>
            <FormField label="Tax Treatment" required>
              <Select
                value={catForm.tax_treatment}
                onChange={(e) => {
                  const next = e.target.value;
                  setCatForm((p) => ({
                    ...p,
                    tax_treatment: next,
                    ...(next !== 'taxable' ? { gst_rate: '0', cgst_rate: '0', sgst_rate: '0', igst_rate: '0' } : {}),
                  }));
                }}
              >
                {TAX_TREATMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Approved GST Slab">
              <Select value={catForm.gst_rate} onChange={(e) => applyGstSlab(e.target.value)} disabled={catForm.tax_treatment !== 'taxable'}>
                <option value="">Select slab (0/5/12/18/28%)...</option>
                {GST_RATE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Pricing Mode Override">
              <Select value={catForm.pricing_tax_mode_override} onChange={(e) => setCatForm((p) => ({ ...p, pricing_tax_mode_override: e.target.value }))}>
                <option value="">Use Store Global Setting</option>
                <option value="inclusive">Tax Inclusive</option>
                <option value="exclusive">Tax Exclusive</option>
              </Select>
            </FormField>
            <FormField label="Effective From (Optional)">
              <Input type="date" value={catForm.effective_from} onChange={(e) => setCatForm((p) => ({ ...p, effective_from: e.target.value }))} />
            </FormField>
            <FormField label="Effective To (Optional)">
              <Input type="date" value={catForm.effective_to} onChange={(e) => setCatForm((p) => ({ ...p, effective_to: e.target.value }))} />
            </FormField>
            <FormField label="CGST Rate (%)">
              <Input type="number" step="0.01" min="0" value={catForm.cgst_rate} onChange={(e) => setCatForm((p) => ({ ...p, cgst_rate: e.target.value }))} />
            </FormField>
            <FormField label="SGST Rate (%)">
              <Input type="number" step="0.01" min="0" value={catForm.sgst_rate} onChange={(e) => setCatForm((p) => ({ ...p, sgst_rate: e.target.value }))} />
            </FormField>
            <FormField label="IGST Rate (%)">
              <Input type="number" step="0.01" min="0" value={catForm.igst_rate} onChange={(e) => setCatForm((p) => ({ ...p, igst_rate: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Description">
            <Textarea rows={2} value={catForm.description} onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <Checkbox id="tc-active" label="Active" checked={catForm.is_active} onChange={(e) => setCatForm((p) => ({ ...p, is_active: e.target.checked }))} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={savingCat}>Save Tax Category</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCat}
        title="Delete Tax Category"
        message={`Delete tax category "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
