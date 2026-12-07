import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  deleteShippingMethod,
  deleteShippingZone,
  fetchShippingConfiguration,
  saveShippingMethod,
  saveShippingSettings,
  saveShippingZone,
} from '@/services/settingsService';
import { deletePincodeRule, fetchPincodeRules, savePincodeRule } from '@/services/paymentService';
import { formatINR } from '@/lib/formatters';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox, FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { Modal } from '@/components/Modal';
import { ErrorState, LoadingState, PendingApprovalBanner } from '@/components/StateViews';

export function ShippingSettingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [settingsForm, setSettingsForm] = useState({
    free_shipping_enabled: false,
    free_shipping_threshold: '',
    default_flat_shipping_charge: '0',
    pincode_serviceability_mode: 'all_india',
    cod_enabled: true,
    cod_min_order_amount: '',
    cod_max_order_amount: '',
    cod_fee: '0',
    default_estimated_delivery_text: '',
    shipping_policy_content: '',
  });
  const [zones, setZones] = useState([]);
  const [methods, setMethods] = useState([]);
  const [pincodeRules, setPincodeRules] = useState([]);
  const [pinModal, setPinModal] = useState(false);
  const [pinForm, setPinForm] = useState({
    pincode: '',
    city: '',
    state: '',
    is_serviceable: true,
    cod_allowed: true,
    extra_shipping_charge: '0',
    estimated_delivery_text: '',
  });

  const [zoneModal, setZoneModal] = useState(false);
  const [zoneForm, setZoneForm] = useState({ name: '', regionsText: '', is_pan_india: false, is_active: true });

  const [methodModal, setMethodModal] = useState(false);
  const [methodForm, setMethodForm] = useState({
    zone_id: '',
    name: '',
    description: '',
    flat_rate: '0',
    estimated_delivery_text: '',
    cod_supported: true,
    is_active: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [{ settings, zones: z, methods: m }, pins] = await Promise.all([
        fetchShippingConfiguration(),
        fetchPincodeRules().catch(() => []),
      ]);
      if (settings) {
        setSettingsForm({
          free_shipping_enabled: Boolean(settings.free_shipping_enabled),
          free_shipping_threshold: settings.free_shipping_threshold ?? '',
          default_flat_shipping_charge: settings.default_flat_shipping_charge ?? '0',
          pincode_serviceability_mode: settings.pincode_serviceability_mode || 'all_india',
          cod_enabled: settings.cod_enabled !== false,
          cod_min_order_amount: settings.cod_min_order_amount ?? '',
          cod_max_order_amount: settings.cod_max_order_amount ?? '',
          cod_fee: settings.cod_fee ?? '0',
          default_estimated_delivery_text: settings.default_estimated_delivery_text || '',
          shipping_policy_content: settings.shipping_policy_content || '',
        });
      }
      setZones(z);
      setMethods(m);
      setPincodeRules(pins);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveShippingSettings(
        {
          free_shipping_enabled: settingsForm.free_shipping_enabled,
          free_shipping_threshold:
            settingsForm.free_shipping_threshold === '' ? null : Number(settingsForm.free_shipping_threshold),
          default_flat_shipping_charge: Number(settingsForm.default_flat_shipping_charge || 0),
          pincode_serviceability_mode: settingsForm.pincode_serviceability_mode || 'all_india',
          cod_enabled: settingsForm.cod_enabled,
          cod_min_order_amount:
            settingsForm.cod_min_order_amount === '' ? null : Number(settingsForm.cod_min_order_amount),
          cod_max_order_amount:
            settingsForm.cod_max_order_amount === '' ? null : Number(settingsForm.cod_max_order_amount),
          cod_fee: Number(settingsForm.cod_fee || 0),
          default_estimated_delivery_text: settingsForm.default_estimated_delivery_text.trim() || null,
          shipping_policy_content: settingsForm.shipping_policy_content.trim() || null,
        },
        user?.id
      );
      toast.success('Shipping settings saved');
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateZone = async (e) => {
    e.preventDefault();
    try {
      const regions = zoneForm.regionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await saveShippingZone({
        name: zoneForm.name.trim(),
        regions,
        is_pan_india: zoneForm.is_pan_india,
        is_active: zoneForm.is_active,
      });
      toast.success('Shipping zone added');
      setZoneModal(false);
      setZoneForm({ name: '', regionsText: '', is_pan_india: false, is_active: true });
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    }
  };

  const handleCreateMethod = async (e) => {
    e.preventDefault();
    try {
      await saveShippingMethod({
        zone_id: methodForm.zone_id,
        name: methodForm.name.trim(),
        description: methodForm.description.trim() || null,
        flat_rate: Number(methodForm.flat_rate || 0),
        estimated_delivery_text: methodForm.estimated_delivery_text.trim() || null,
        cod_supported: methodForm.cod_supported,
        is_active: methodForm.is_active,
      });
      toast.success('Shipping method added');
      setMethodModal(false);
      setMethodForm({ zone_id: '', name: '', description: '', flat_rate: '0', estimated_delivery_text: '', cod_supported: true, is_active: true });
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    }
  };

  const handleSavePinRule = async (e) => {
    e.preventDefault();
    try {
      await savePincodeRule({
        pincode: pinForm.pincode.trim(),
        city: pinForm.city.trim() || null,
        state: pinForm.state.trim() || null,
        is_serviceable: pinForm.is_serviceable,
        cod_allowed: pinForm.cod_allowed,
        extra_shipping_charge: Number(pinForm.extra_shipping_charge || 0),
        estimated_delivery_text: pinForm.estimated_delivery_text.trim() || null,
        is_active: true,
      });
      toast.success('PIN rule saved');
      setPinModal(false);
      setPinForm({ pincode: '', city: '', state: '', is_serviceable: true, cod_allowed: true, extra_shipping_charge: '0', estimated_delivery_text: '' });
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    }
  };

  if (loading) return <LoadingState label="Loading shipping settings..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PendingApprovalBanner
        title="Courier Partner & Final Delivery Charges Pending"
        description="Pan-India delivery is required, while your courier partner and final rate rules are awaiting confirmation. Live courier API integration is excluded from Step 5."
      />

      <Card title="General Delivery & COD Rules">
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Checkbox
                id="ship-free"
                label="Enable Free-Shipping Threshold"
                checked={settingsForm.free_shipping_enabled}
                onChange={(e) => setSettingsForm((p) => ({ ...p, free_shipping_enabled: e.target.checked }))}
              />
              <FormField label="Free-Shipping Threshold (₹)">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={settingsForm.free_shipping_threshold}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, free_shipping_threshold: e.target.value }))}
                />
              </FormField>
              <FormField label="Default Flat Shipping (₹)" hint="Used if no method selected">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={settingsForm.default_flat_shipping_charge}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, default_flat_shipping_charge: e.target.value }))}
                />
              </FormField>
              <FormField label="PIN Code Serviceability Mode">
                <Select
                  value={settingsForm.pincode_serviceability_mode}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, pincode_serviceability_mode: e.target.value }))}
                >
                  <option value="all_india">All Pan-India PIN Codes</option>
                  <option value="whitelist">Only Approved PIN Rules</option>
                  <option value="blacklist">All India Except Blocked PINs</option>
                </Select>
              </FormField>
            </div>

            <div className="space-y-2">
              <Checkbox
                id="ship-cod"
                label="Enable Cash on Delivery (COD)"
                checked={settingsForm.cod_enabled}
                onChange={(e) => setSettingsForm((p) => ({ ...p, cod_enabled: e.target.checked }))}
              />
              <FormField label="COD Handling Fee (₹)">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={settingsForm.cod_fee}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, cod_fee: e.target.value }))}
                />
              </FormField>
            </div>

            <div className="space-y-3">
              <FormField label="COD Min Order (₹)">
                <Input
                  type="number"
                  min="0"
                  value={settingsForm.cod_min_order_amount}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, cod_min_order_amount: e.target.value }))}
                />
              </FormField>
              <FormField label="COD Max Order (₹)">
                <Input
                  type="number"
                  min="0"
                  value={settingsForm.cod_max_order_amount}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, cod_max_order_amount: e.target.value }))}
                />
              </FormField>
            </div>
          </div>

          <FormField label="Default Estimated Delivery Text">
            <Input
              value={settingsForm.default_estimated_delivery_text}
              onChange={(e) => setSettingsForm((p) => ({ ...p, default_estimated_delivery_text: e.target.value }))}
              placeholder="Only enter approved delivery commitments"
            />
          </FormField>

          <FormField label="Shipping Policy Content">
            <Textarea
              rows={4}
              value={settingsForm.shipping_policy_content}
              onChange={(e) => setSettingsForm((p) => ({ ...p, shipping_policy_content: e.target.value }))}
            />
          </FormField>

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save Shipping Settings
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Shipping Zones"
        actions={
          <Button size="sm" onClick={() => setZoneModal(true)}>
            <Plus className="h-4 w-4" /> Add Zone
          </Button>
        }
      >
        <DataTable
          columns={[
            { key: 'name', label: 'Zone Name', render: (z) => <span className="font-semibold">{z.name}</span> },
            {
              key: 'regions',
              label: 'Regions / Coverage',
              render: (z) => (
                <span className="text-xs text-ink-secondary">
                  {z.is_pan_india ? 'Pan-India' : Array.isArray(z.regions) && z.regions.length ? z.regions.join(', ') : '—'}
                </span>
              ),
            },
            { key: 'is_active', label: 'Status', render: (z) => <Badge tone={z.is_active ? 'success' : 'neutral'}>{z.is_active ? 'Active' : 'Inactive'}</Badge> },
            {
              key: 'actions',
              label: 'Remove',
              render: (z) => (
                <button
                  type="button"
                  onClick={() => deleteShippingZone(z.id).then(load)}
                  aria-label={`Delete ${z.name}`}
                  className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ),
            },
          ]}
          rows={zones}
          emptyTitle="No shipping zones configured"
        />
      </Card>

      <Card
        title="Shipping Methods & Charges"
        actions={
          <Button
            size="sm"
            disabled={zones.length === 0}
            onClick={() => {
              setMethodForm((p) => ({ ...p, zone_id: zones[0]?.id || '' }));
              setMethodModal(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Method
          </Button>
        }
      >
        <DataTable
          columns={[
            { key: 'name', label: 'Method', render: (m) => <span className="font-semibold">{m.name}</span> },
            { key: 'zone', label: 'Zone', render: (m) => <span className="text-xs">{m.zone?.name || '—'}</span> },
            { key: 'flat_rate', label: 'Charge', render: (m) => <span className="font-medium">{formatINR(m.flat_rate)}</span> },
            { key: 'cod_supported', label: 'COD', render: (m) => <Badge tone={m.cod_supported ? 'success' : 'neutral'}>{m.cod_supported ? 'Supported' : 'No COD'}</Badge> },
            {
              key: 'actions',
              label: 'Remove',
              render: (m) => (
                <button
                  type="button"
                  onClick={() => deleteShippingMethod(m.id).then(load)}
                  aria-label={`Delete ${m.name}`}
                  className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ),
            },
          ]}
          rows={methods}
          emptyTitle="No shipping methods configured"
          emptyDescription="Create a shipping zone first, then add shipping methods."
        />
      </Card>

      <Card
        title="PIN Code Serviceability & COD Exceptions"
        actions={
          <Button size="sm" onClick={() => setPinModal(true)}>
            <Plus className="h-4 w-4" /> Add PIN Rule
          </Button>
        }
      >
        <DataTable
          columns={[
            { key: 'pincode', label: 'PIN Code', render: (r) => <span className="font-mono font-semibold">{r.pincode}</span> },
            { key: 'place', label: 'City / State', render: (r) => <span className="text-xs">{[r.city, r.state].filter(Boolean).join(', ') || '—'}</span> },
            { key: 'service', label: 'Serviceable', render: (r) => <Badge tone={r.is_serviceable ? 'success' : 'danger'}>{r.is_serviceable ? 'Yes' : 'Blocked'}</Badge> },
            { key: 'cod', label: 'COD', render: (r) => <Badge tone={r.cod_allowed ? 'success' : 'neutral'}>{r.cod_allowed ? 'Allowed' : 'No COD'}</Badge> },
            { key: 'extra', label: 'Extra Charge', render: (r) => <span className="text-xs">{formatINR(r.extra_shipping_charge)}</span> },
            {
              key: 'actions',
              label: 'Remove',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => deletePincodeRule(r.id).then(load)}
                  aria-label={`Delete ${r.pincode}`}
                  className="rounded-editorial border border-border-soft p-1.5 text-status-error hover:bg-status-error/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ),
            },
          ]}
          rows={pincodeRules}
          emptyTitle="No PIN code exceptions configured"
          emptyDescription="Add PIN rules when restricting delivery zones, blocking COD, or adding remote-area charges."
        />
      </Card>

      <Modal open={zoneModal} onClose={() => setZoneModal(false)} title="Add Shipping Zone" maxWidth="max-w-md">
        <form onSubmit={handleCreateZone} className="space-y-4">
          <FormField label="Zone Name" required>
            <Input required value={zoneForm.name} onChange={(e) => setZoneForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Pan-India Standard" />
          </FormField>
          <Checkbox id="z-pan" label="Covers All India (Pan-India)" checked={zoneForm.is_pan_india} onChange={(e) => setZoneForm((p) => ({ ...p, is_pan_india: e.target.checked }))} />
          {!zoneForm.is_pan_india && (
            <FormField label="States / Regions (comma-separated)">
              <Input value={zoneForm.regionsText} onChange={(e) => setZoneForm((p) => ({ ...p, regionsText: e.target.value }))} placeholder="Maharashtra, Karnataka, Delhi" />
            </FormField>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setZoneModal(false)}>Cancel</Button>
            <Button type="submit">Add Zone</Button>
          </div>
        </form>
      </Modal>

      <Modal open={methodModal} onClose={() => setMethodModal(false)} title="Add Shipping Method" maxWidth="max-w-md">
        <form onSubmit={handleCreateMethod} className="space-y-4">
          <FormField label="Shipping Zone" required>
            <Select required value={methodForm.zone_id} onChange={(e) => setMethodForm((p) => ({ ...p, zone_id: e.target.value }))}>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>{z.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Method Name" required>
            <Input required value={methodForm.name} onChange={(e) => setMethodForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Standard Surface Delivery" />
          </FormField>
          <FormField label="Shipping Charge (₹)" required>
            <Input type="number" min="0" step="0.01" required value={methodForm.flat_rate} onChange={(e) => setMethodForm((p) => ({ ...p, flat_rate: e.target.value }))} />
          </FormField>
          <FormField label="Estimated Delivery Text">
            <Input value={methodForm.estimated_delivery_text} onChange={(e) => setMethodForm((p) => ({ ...p, estimated_delivery_text: e.target.value }))} />
          </FormField>
          <Checkbox id="m-cod" label="Supports Cash on Delivery" checked={methodForm.cod_supported} onChange={(e) => setMethodForm((p) => ({ ...p, cod_supported: e.target.checked }))} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMethodModal(false)}>Cancel</Button>
            <Button type="submit">Add Method</Button>
          </div>
        </form>
      </Modal>

      <Modal open={pinModal} onClose={() => setPinModal(false)} title="Add PIN Code Serviceability Rule" maxWidth="max-w-md">
        <form onSubmit={handleSavePinRule} className="space-y-4">
          <FormField label="6-Digit PIN Code" required>
            <Input required maxLength={6} value={pinForm.pincode} onChange={(e) => setPinForm((p) => ({ ...p, pincode: e.target.value }))} placeholder="560001" />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="City">
              <Input value={pinForm.city} onChange={(e) => setPinForm((p) => ({ ...p, city: e.target.value }))} />
            </FormField>
            <FormField label="State">
              <Input value={pinForm.state} onChange={(e) => setPinForm((p) => ({ ...p, state: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Extra Shipping Charge (₹)">
            <Input type="number" min="0" step="0.01" value={pinForm.extra_shipping_charge} onChange={(e) => setPinForm((p) => ({ ...p, extra_shipping_charge: e.target.value }))} />
          </FormField>
          <div className="flex gap-4">
            <Checkbox id="pin-svc" label="Delivery Serviceable" checked={pinForm.is_serviceable} onChange={(e) => setPinForm((p) => ({ ...p, is_serviceable: e.target.checked }))} />
            <Checkbox id="pin-cod" label="COD Allowed" checked={pinForm.cod_allowed} onChange={(e) => setPinForm((p) => ({ ...p, cod_allowed: e.target.checked }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPinModal(false)}>Cancel</Button>
            <Button type="submit">Save PIN Rule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
