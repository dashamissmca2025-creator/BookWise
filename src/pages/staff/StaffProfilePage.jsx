import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { updateOwnStaffProfile } from '@/services/staffService';
import { formatDateIST } from '@/lib/formatters';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { FormField, Input } from '@/components/FormControls';

export function StaffProfilePage() {
  const { profile, staffProfile, role, permissions, hasPermission, refreshAccess } = useAuth();
  const toast = useToast();

  const canEdit = hasPermission('staff.profile.update');
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!fullName.trim()) {
      toast.error('Name required', 'Full name cannot be blank.');
      return;
    }

    setSaving(true);
    try {
      await updateOwnStaffProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
      });
      await refreshAccess();
      toast.success('Profile updated', 'Your staff contact profile has been saved.');
    } catch (err) {
      toast.error('Update failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Staff Account & Role Details" className="lg:col-span-1">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-muted">Full Name</dt>
              <dd className="font-semibold text-ink-primary">{profile?.full_name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Email</dt>
              <dd className="text-ink-primary break-all">{profile?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Assigned Role</dt>
              <dd className="mt-1">
                <Badge tone="forest">{role?.name || 'Staff'}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Account Status</dt>
              <dd className="mt-1">
                <Badge tone={profile?.is_active ? 'success' : 'danger'}>
                  {profile?.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Staff Code / Employee ID</dt>
              <dd className="font-mono text-xs text-ink-primary">{staffProfile?.staff_code || 'Pending Admin assignment'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Department &amp; Designation</dt>
              <dd className="text-ink-secondary">
                {[staffProfile?.department, staffProfile?.designation].filter(Boolean).join(' • ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Joining Date / Created</dt>
              <dd className="text-ink-secondary">
                {staffProfile?.joining_date
                  ? formatDateIST(staffProfile.joining_date)
                  : formatDateIST(profile?.created_at)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card
          title="Update Contact Details"
          subtitle="Role assignments, account status, staff codes, and permissions remain Admin-controlled."
          className="lg:col-span-2"
        >
          <form onSubmit={handleSave} className="space-y-4 max-w-lg">
            <FormField label="Full Name" htmlFor="staff-prof-name" required>
              <Input
                id="staff-prof-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={!canEdit}
                required
              />
            </FormField>

            <FormField label="Phone Number" htmlFor="staff-prof-phone">
              <Input
                id="staff-prof-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!canEdit}
                placeholder="+91-9800000000"
              />
            </FormField>

            <FormField label="Official Email (Read-only)" htmlFor="staff-prof-email">
              <Input id="staff-prof-email" value={profile?.email || ''} disabled />
            </FormField>

            {canEdit ? (
              <Button type="submit" loading={saving}>
                Save Contact Info
              </Button>
            ) : (
              <p className="text-xs text-ink-muted">
                Your role does not currently hold <code>staff.profile.update</code> permission.
              </p>
            )}
          </form>

          <div className="mt-8 border-t border-border-soft pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              Effective Permissions ({permissions.length})
            </h3>
            {permissions.length === 0 ? (
              <p className="mt-2 text-xs text-ink-muted">No permissions assigned yet.</p>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {permissions.map((perm) => (
                  <Badge key={perm} tone="neutral">
                    <span className="font-mono text-[11px]">{perm}</span>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
