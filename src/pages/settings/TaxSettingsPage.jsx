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
    pricing_tax_mode: 'inclusive',
    invoice_prefix: 'BW-INV-',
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
          pricing_tax_mode: gstSettings.pricing_tax_mode || 'inclusive',
          invoice_prefix: gstSettings.invoice_prefix || 'BW-INV-',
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
          pricing_tax_mode: gstForm.pricing_tax_mode,
          invoice_prefix: gstForm.invoice_prefix.trim() || 'BW-INV-',
          next_invoice_number: Math.max(1, Number(gstForm.next_invoice_number || 1)),
          invoice_terms: gstForm.invoice_terms.trim() || null,
        },
        user?.id
      );
      toast.success('GST configuration saved', 'Tax and invoice settings updated.');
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

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      await saveTaxCategory(
        {
          name: catForm.name.trim(),
          hsn_code: catForm.hsn_code.trim() || null,
          description: catForm.description.trim() || null,
          cgst_rate: catForm.cgst_rate === '' ? null : Number(catForm.cgst_rate),
          sgst_rate: catForm.sgst_rate === '' ? null : Number(catForm.sgst_rate),
          igst_rate: catForm.igst_rate === '' ? null : Number(catForm.igst_rate),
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
