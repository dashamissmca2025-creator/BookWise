import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { fetchWebsiteSettings, saveWebsiteSettings } from '@/services/settingsService';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox, FormField, Input, Textarea } from '@/components/FormControls';
import { ErrorState, LoadingState, PendingApprovalBanner } from '@/components/StateViews';
import { ImageUploadField } from '@/components/ImageUploadField';

export function WebsiteSettingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    store_name: 'BookWise',
    tagline: 'READ • SHOP • EXPLORE',
    logo_storage_path: '',
    support_email: '',
    support_phone: '',
    business_address: '',
    currency_code: 'INR',
    currency_symbol: '₹',
    country: 'India',
    timezone: 'Asia/Kolkata',
    announcement_text: '',
    announcement_active: false,
    customer_support_hours: '',
    instagram: '',
    facebook: '',
    twitter: '',
    youtube: '',
    footer_about: '',
    privacy_policy_content: '',
    terms_content: '',
    refund_policy_content: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchWebsiteSettings();
      if (data) {
        setForm({
          store_name: data.store_name || 'BookWise',
          tagline: data.tagline || '',
          logo_storage_path: data.logo_storage_path || '',
          support_email: data.support_email || '',
          support_phone: data.support_phone || '',
          business_address: data.business_address || '',
          currency_code: data.currency_code || 'INR',
          currency_symbol: data.currency_symbol || '₹',
          country: data.country || 'India',
          timezone: data.timezone || 'Asia/Kolkata',
          announcement_text: data.announcement_text || '',
          announcement_active: Boolean(data.announcement_active),
          customer_support_hours: data.customer_support_hours || '',
          instagram: data.social_links?.instagram || '',
          facebook: data.social_links?.facebook || '',
          twitter: data.social_links?.twitter || '',
          youtube: data.social_links?.youtube || '',
          footer_about: data.footer_about || '',
          privacy_policy_content: data.privacy_policy_content || '',
          terms_content: data.terms_content || '',
          refund_policy_content: data.refund_policy_content || '',
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveWebsiteSettings(
        {
          store_name: form.store_name.trim() || 'BookWise',
          tagline: form.tagline.trim() || null,
          logo_storage_path: form.logo_storage_path || null,
          support_email: form.support_email.trim() || null,
          support_phone: form.support_phone.trim() || null,
          business_address: form.business_address.trim() || null,
          currency_code: form.currency_code.trim() || 'INR',
          currency_symbol: form.currency_symbol.trim() || '₹',
          country: form.country.trim() || 'India',
          timezone: form.timezone.trim() || 'Asia/Kolkata',
          announcement_text: form.announcement_text.trim() || null,
          announcement_active: form.announcement_active,
          customer_support_hours: form.customer_support_hours.trim() || null,
          social_links: {
            instagram: form.instagram.trim() || null,
            facebook: form.facebook.trim() || null,
            twitter: form.twitter.trim() || null,
            youtube: form.youtube.trim() || null,
          },
          footer_about: form.footer_about.trim() || null,
          privacy_policy_content: form.privacy_policy_content.trim() || null,
          terms_content: form.terms_content.trim() || null,
          refund_policy_content: form.refund_policy_content.trim() || null,
        },
        user?.id
      );
      toast.success('Website settings saved');
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading website settings..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PendingApprovalBanner
        title="Business Contact & Legal Copy"
        description="Official support email, phone number, registered address, and legal policy texts are intentionally blank until you enter verified business details."
      />

      <Card title="Brand Identity & Regional Settings">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Store Name" required>
            <Input required value={form.store_name} onChange={(e) => setForm((p) => ({ ...p, store_name: e.target.value }))} />
          </FormField>
          <FormField label="Tagline">
            <Input value={form.tagline} onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))} />
          </FormField>
          <FormField label="Timezone">
            <Input value={form.timezone} onChange={(e) => setForm((p) => ({ ...p, timezone: e.target.value }))} />
          </FormField>
          <FormField label="Currency">
            <Input value={`${form.currency_code} (${form.currency_symbol})`} disabled />
          </FormField>
          <FormField label="Country">
            <Input value={form.country} disabled />
          </FormField>
          <FormField label="Support Hours">
            <Input value={form.customer_support_hours} onChange={(e) => setForm((p) => ({ ...p, customer_support_hours: e.target.value }))} placeholder="e.g. Mon–Sat, 10 AM – 6 PM IST" />
          </FormField>
        </div>
        <div className="mt-4">
          <ImageUploadField
            label="Custom Brand Logo (Supabase Storage)"
            bucket={STORAGE_BUCKETS.BRAND_ASSETS}
            folder="brand"
            value={form.logo_storage_path}
            onChange={(path) => setForm((p) => ({ ...p, logo_storage_path: path }))}
            onError={(msg) => toast.error('Upload error', msg)}
            accept="image/jpeg,image/png,image/webp,image/svg+xml"
          />
        </div>
      </Card>

      <Card title="Contact & Announcement Bar">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Support Email">
            <Input type="email" value={form.support_email} onChange={(e) => setForm((p) => ({ ...p, support_email: e.target.value }))} />
          </FormField>
          <FormField label="Support Phone">
            <Input value={form.support_phone} onChange={(e) => setForm((p) => ({ ...p, support_phone: e.target.value }))} />
          </FormField>
          <FormField label="Business Address" className="sm:col-span-2">
            <Textarea rows={2} value={form.business_address} onChange={(e) => setForm((p) => ({ ...p, business_address: e.target.value }))} />
          </FormField>
          <FormField label="Top Announcement Bar Text" className="sm:col-span-2">
            <Input value={form.announcement_text} onChange={(e) => setForm((p) => ({ ...p, announcement_text: e.target.value }))} />
          </FormField>
          <div className="sm:col-span-2">
            <Checkbox
              id="ann-active"
              label="Show announcement bar on future storefront"
              checked={form.announcement_active}
              onChange={(e) => setForm((p) => ({ ...p, announcement_active: e.target.checked }))}
            />
          </div>
        </div>
      </Card>

      <Card title="Social Links & Footer Content">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Instagram URL">
            <Input type="url" value={form.instagram} onChange={(e) => setForm((p) => ({ ...p, instagram: e.target.value }))} />
          </FormField>
          <FormField label="Facebook URL">
            <Input type="url" value={form.facebook} onChange={(e) => setForm((p) => ({ ...p, facebook: e.target.value }))} />
          </FormField>
          <FormField label="X / Twitter URL">
            <Input type="url" value={form.twitter} onChange={(e) => setForm((p) => ({ ...p, twitter: e.target.value }))} />
          </FormField>
          <FormField label="YouTube URL">
            <Input type="url" value={form.youtube} onChange={(e) => setForm((p) => ({ ...p, youtube: e.target.value }))} />
          </FormField>
          <FormField label="Footer About Statement" className="sm:col-span-2">
            <Textarea rows={2} value={form.footer_about} onChange={(e) => setForm((p) => ({ ...p, footer_about: e.target.value }))} />
          </FormField>
        </div>
      </Card>

      <Card title="Legal Pages Content">
        <div className="space-y-4">
          <FormField label="Privacy Policy">
            <Textarea rows={4} value={form.privacy_policy_content} onChange={(e) => setForm((p) => ({ ...p, privacy_policy_content: e.target.value }))} />
          </FormField>
          <FormField label="Terms & Conditions">
            <Textarea rows={4} value={form.terms_content} onChange={(e) => setForm((p) => ({ ...p, terms_content: e.target.value }))} />
          </FormField>
          <FormField label="Cancellation & Refund Policy">
            <Textarea rows={4} value={form.refund_policy_content} onChange={(e) => setForm((p) => ({ ...p, refund_policy_content: e.target.value }))} />
          </FormField>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Save Website Settings
        </Button>
      </div>
    </form>
  );
}
