import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { getCanonicalAppOrigin, getRazorpayWebhookUrl, SUPABASE_PROJECT_URL } from '@/config/appConfig';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchEmailLogs,
  fetchPaymentSettings,
  savePaymentSettings,
  verifyRazorpayConnection,
} from '@/services/paymentService';
import { fetchTaxConfiguration, saveGstSettings } from '@/services/settingsService';
import { formatDateTimeIST } from '@/lib/formatters';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { Checkbox, FormField, Input, Select } from '@/components/FormControls';
import { ErrorState, LoadingState } from '@/components/StateViews';

export function PaymentSettingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingPay, setSavingPay] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);

  const [payForm, setPayForm] = useState({
    razorpay_enabled: false,
    razorpay_mode: 'test',
    razorpay_key_id_public: '',
    auto_refund_on_cancel: false,
    reservation_timeout_minutes: 30,
    connection_status: 'unverified',
    webhook_status: 'unverified',
    last_verified_at: null,
    last_webhook_received_at: null,
  });

  const [emailForm, setEmailForm] = useState({
    email_notifications_enabled: false,
    email_provider: '',
    email_from_name: 'BookWise',
    email_from_address: '',
  });

  const [emailLogs, setEmailLogs] = useState([]);
  const webhookUrl = getRazorpayWebhookUrl();
  const canonicalUrl = getCanonicalAppOrigin();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payRow, taxData, logs] = await Promise.all([
        fetchPaymentSettings().catch(() => null),
        fetchTaxConfiguration(),
        fetchEmailLogs().catch(() => []),
      ]);
      if (payRow) {
        setPayForm({
          razorpay_enabled: Boolean(payRow.razorpay_enabled),
          razorpay_mode: payRow.razorpay_mode || 'test',
          razorpay_key_id_public: payRow.razorpay_key_id_public || '',
          auto_refund_on_cancel: Boolean(payRow.auto_refund_on_cancel),
          reservation_timeout_minutes: payRow.reservation_timeout_minutes ?? 30,
          connection_status: payRow.connection_status || 'unverified',
          webhook_status: payRow.webhook_status || 'unverified',
          last_verified_at: payRow.last_verified_at,
          last_webhook_received_at: payRow.last_webhook_received_at,
        });
      }
      if (taxData?.gstSettings) {
        setEmailForm({
          email_notifications_enabled: Boolean(taxData.gstSettings.email_notifications_enabled),
          email_provider: taxData.gstSettings.email_provider || '',
          email_from_name: taxData.gstSettings.email_from_name || 'BookWise',
          email_from_address: taxData.gstSettings.email_from_address || '',
        });
      }
      setEmailLogs(logs);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSavePayment = async (e) => {
    e.preventDefault();
    setSavingPay(true);
    try {
      await savePaymentSettings(
        {
          razorpay_enabled: payForm.razorpay_enabled,
          razorpay_mode: payForm.razorpay_mode,
          razorpay_key_id_public: payForm.razorpay_key_id_public.trim() || null,
          webhook_endpoint_url: webhookUrl || null,
          auto_refund_on_cancel: payForm.auto_refund_on_cancel,
          reservation_timeout_minutes: Math.max(5, Number(payForm.reservation_timeout_minutes || 30)),
        },
        user?.id
      );
      toast.success('Payment settings saved');
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSavingPay(false);
    }
  };

  const handleVerifyConnection = async () => {
    setVerifying(true);
    try {
      const res = await verifyRazorpayConnection();
      toast.success(
        'Razorpay backend verified',
        `Connected in ${res.mode.toUpperCase()} mode (${res.key_id_masked}).`
      );
      load();
    } catch (err) {
      toast.error('Connection verification failed', err.message);
      load();
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveEmail = async (e) => {
    e.preventDefault();
    setSavingEmail(true);
    try {
      await saveGstSettings(
        {
          email_notifications_enabled: emailForm.email_notifications_enabled,
          email_provider: emailForm.email_provider || null,
          email_from_name: emailForm.email_from_name.trim() || 'BookWise',
          email_from_address: emailForm.email_from_address.trim() || null,
        },
        user?.id
      );
      toast.success('Email & notification settings saved');
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSavingEmail(false);
    }
  };

  const copyText = async (txt, label) => {
    try {
      await navigator.clipboard.writeText(txt);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Copy failed');
    }
  };

  if (loading) return <LoadingState label="Loading payment & integration settings..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="rounded-editorial border border-brand-forest/25 bg-brand-forest/5 p-4 text-xs text-ink-primary flex items-start gap-3">
        <ShieldAlert className="h-4 w-4 shrink-0 text-brand-forest mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Security Rule: Razorpay Secrets Stay Server-Side</p>
          <p className="text-ink-secondary">
            <code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>, <code>RAZORPAY_WEBHOOK_SECRET</code>, and{' '}
            <code>RESEND_API_KEY</code> are never stored in browser storage, frontend <code>VITE_*</code> env vars, or database tables. Configure them strictly in{' '}
            <strong>Supabase Dashboard → Edge Functions → Secrets</strong>.
          </p>
        </div>
      </div>

      {/* Razorpay Settings */}
      <Card
        title="Razorpay Gateway Configuration"
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={getStatusTone(payForm.connection_status === 'connected' ? 'matched' : payForm.connection_status)}>
              API: {payForm.connection_status}
            </Badge>
            <Badge tone={getStatusTone(payForm.webhook_status === 'active' ? 'matched' : payForm.webhook_status)}>
              Webhook: {payForm.webhook_status}
            </Badge>
          </div>
        }
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <div className="flex flex-wrap gap-6">
            <Checkbox
              id="rzp-enabled"
              label="Enable Razorpay Online Checkout (UPI, Cards, Net Banking)"
              checked={payForm.razorpay_enabled}
              onChange={(e) => setPayForm((p) => ({ ...p, razorpay_enabled: e.target.checked }))}
            />
            <Checkbox
              id="rzp-auto-refund"
              label="Allow auto-refund trigger on verified admin cancellation"
              checked={payForm.auto_refund_on_cancel}
              onChange={(e) => setPayForm((p) => ({ ...p, auto_refund_on_cancel: e.target.checked }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Gateway Mode">
              <Select
                value={payForm.razorpay_mode}
                onChange={(e) => setPayForm((p) => ({ ...p, razorpay_mode: e.target.value }))}
              >
                <option value="test">Test Mode (Sandbox)</option>
                <option value="live">Live Mode (Production — Requires Owner Approval)</option>
              </Select>
            </FormField>
            <FormField label="Public Key ID (Optional Display)" hint="Prefix rzp_test_ or rzp_live_ only">
              <Input
                value={payForm.razorpay_key_id_public}
                onChange={(e) => setPayForm((p) => ({ ...p, razorpay_key_id_public: e.target.value }))}
                placeholder="rzp_test_..."
              />
            </FormField>
            <FormField label="Stock Reservation Timeout (Minutes)">
              <Input
                type="number"
                min="5"
                max="1440"
                value={payForm.reservation_timeout_minutes}
                onChange={(e) => setPayForm((p) => ({ ...p, reservation_timeout_minutes: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="rounded-editorial border border-border-soft bg-surface-ivory/60 p-3.5 text-xs space-y-2">
            <p className="font-semibold text-ink-primary">Razorpay Webhook URL (Configure in Razorpay Dashboard)</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 rounded bg-surface-white px-2.5 py-1.5 border border-border-soft font-mono text-[11px] break-all">
                {webhookUrl || 'Configure VITE_SUPABASE_URL first'}
              </code>
              {webhookUrl && (
                <Button type="button" variant="secondary" size="sm" onClick={() => copyText(webhookUrl, 'Webhook URL')}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
              )}
            </div>
            <p className="text-[11px] text-ink-muted">
              Last API verification: {formatDateTimeIST(payForm.last_verified_at)} • Last webhook event:{' '}
              {formatDateTimeIST(payForm.last_webhook_received_at)}
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" loading={verifying} onClick={handleVerifyConnection}>
              <CheckCircle2 className="h-4 w-4" /> Verify Backend Credentials
            </Button>
            <Button type="submit" loading={savingPay}>Save Payment Settings</Button>
          </div>
        </form>
      </Card>

      {/* Email & Notification Settings */}
      <Card title="Transactional Email & Notification Settings">
        <form onSubmit={handleSaveEmail} className="space-y-4">
          <Checkbox
            id="email-enabled"
            label="Enable automatic order, payment, refund & invoice emails (requires provider secret in Supabase)"
            checked={emailForm.email_notifications_enabled}
            onChange={(e) => setEmailForm((p) => ({ ...p, email_notifications_enabled: e.target.checked }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Email Provider">
              <Select
                value={emailForm.email_provider}
                onChange={(e) => setEmailForm((p) => ({ ...p, email_provider: e.target.value }))}
              >
                <option value="">Not Configured</option>
                <option value="resend">Resend (RESEND_API_KEY in Edge Secrets)</option>
              </Select>
            </FormField>
            <FormField label="Sender Name">
              <Input
                value={emailForm.email_from_name}
                onChange={(e) => setEmailForm((p) => ({ ...p, email_from_name: e.target.value }))}
                placeholder="BookWise"
              />
            </FormField>
            <FormField label="Verified Sender Email">
              <Input
                type="email"
                value={emailForm.email_from_address}
                onChange={(e) => setEmailForm((p) => ({ ...p, email_from_address: e.target.value }))}
                placeholder="orders@yourdomain.com"
              />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={savingEmail}>Save Email Settings</Button>
          </div>
        </form>

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-2">Recent Email Dispatch Log</p>
          <DataTable
            rows={emailLogs}
            emptyTitle="No email dispatch events recorded"
            columns={[
              { key: 'template_key', label: 'Template', render: (e) => <span className="font-mono text-xs">{e.template_key}</span> },
              { key: 'recipient', label: 'Recipient', render: (e) => <span className="text-xs">{e.recipient_email}</span> },
              { key: 'status', label: 'Status', render: (e) => <Badge tone={getStatusTone(e.status === 'sent' ? 'success' : e.status === 'failed' ? 'danger' : 'neutral')}>{e.status}</Badge> },
              { key: 'created_at', label: 'Timestamp', render: (e) => <span className="text-xs">{formatDateTimeIST(e.created_at)}</span> },
            ]}
          />
        </div>
      </Card>

      {/* Integration Status Summary */}
      <Card title="Production Integration & Domain Status">
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-editorial border border-border-soft p-3">
            <p className="text-ink-muted">Canonical App Origin (VITE_APP_URL)</p>
            <p className="font-mono font-medium text-ink-primary mt-0.5 break-all">{canonicalUrl || 'Unset'}</p>
          </div>
          <div className="rounded-editorial border border-border-soft p-3">
            <p className="text-ink-muted">Supabase Project Endpoint</p>
            <p className="font-mono font-medium text-ink-primary mt-0.5 break-all">{SUPABASE_PROJECT_URL || 'Unset'}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
