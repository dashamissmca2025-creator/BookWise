import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, UserCog, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchStaffAndPermissions,
  promoteExistingUserToStaff,
  provisionStaffAccount,
  setUserPermissionOverride,
  toggleRolePermission,
  updateUserRoleAndStatus,
  upsertStaffMetadata,
} from '@/services/adminService';
import { PROPOSED_STAFF_MATRIX } from '@/utils/constants';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DataTable } from '@/components/DataTable';
import { FormField, Input, Select, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { ErrorState, LoadingState, PendingApprovalBanner } from '@/components/StateViews';

export function StaffAccessPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [rolePermissions, setRolePermissions] = useState([]);
  const [userPermissions, setUserPermissions] = useState([]);
  const [staffProfiles, setStaffProfiles] = useState([]);
  const [staffMembers, setStaffMembers] = useState([]);

  // Add / Provision Staff Account Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [provisionMode, setProvisionMode] = useState('create'); // 'create' (Edge Function) | 'promote' (No CLI)
  const [provisionError, setProvisionError] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('order_staff');
  const [newStaffCode, setNewStaffCode] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit HR Profile Modal
  const [metaTarget, setMetaTarget] = useState(null);
  const [metaStaffCode, setMetaStaffCode] = useState('');
  const [metaDept, setMetaDept] = useState('');
  const [metaDesig, setMetaDesig] = useState('');
  const [metaJoining, setMetaJoining] = useState('');
  const [metaNotes, setMetaNotes] = useState('');

  // Per-Staff Permission Overrides Modal
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchStaffAndPermissions();
      setRoles(data.roles);
      setPermissions(data.permissions);
      setRolePermissions(data.rolePermissions);
      setUserPermissions(data.userPermissions || []);
      setStaffProfiles(data.staffProfiles || []);
      setStaffMembers(data.staffMembers);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const staffRoles = useMemo(() => roles.filter((r) => r.is_staff), [roles]);
  const staffMetaMap = useMemo(() => {
    const map = new Map();
    for (const sp of staffProfiles) map.set(sp.user_id, sp);
    return map;
  }, [staffProfiles]);

  const hasRolePerm = (roleId, permId) =>
    rolePermissions.some((rp) => rp.role_id === roleId && rp.permission_id === permId);

  const getUserOverride = (userId, permId) =>
    userPermissions.find((up) => up.user_id === userId && up.permission_id === permId)?.effect || 'inherit';

  const handleTogglePerm = async (roleObj, permObj) => {
    if (!isAdmin || roleObj.code === 'admin') return;
    const currentlyEnabled = hasRolePerm(roleObj.id, permObj.id);
    try {
      await toggleRolePermission({
        roleId: roleObj.id,
        permissionId: permObj.id,
        enabled: !currentlyEnabled,
        actorId: user?.id,
      });
      toast.success(
        'Permission updated',
        `${!currentlyEnabled ? 'Granted' : 'Revoked'} "${permObj.name}" for ${roleObj.name}.`
      );
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    }
  };

  const handleStaffChange = async (member, nextRoleId, nextActive) => {
    if (!isAdmin) return;
    try {
      await updateUserRoleAndStatus({
        userId: member.id,
        roleId: nextRoleId,
        isActive: nextActive,
        email: member.email,
      });
      toast.success('Staff member updated', `${member.email} updated.`);
      load();
    } catch (err) {
      toast.error('Update failed', err.message);
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setProvisionError('');
    setSubmitting(true);
    try {
      if (provisionMode === 'promote') {
        await promoteExistingUserToStaff({
          email: newEmail.trim(),
          fullName: newFullName.trim(),
          phone: newPhone.trim() || null,
          roleCode: newRoleCode,
          staffCode: newStaffCode.trim() || null,
          department: newDepartment.trim() || null,
          designation: newDesignation.trim() || null,
        });
        toast.success('Staff role assigned', `${newEmail} promoted to ${newRoleCode.replaceAll('_', ' ')}.`);
      } else {
        await provisionStaffAccount({
          email: newEmail.trim(),
          password: newPassword,
          full_name: newFullName.trim(),
          phone: newPhone.trim() || null,
          role_code: newRoleCode,
          staff_code: newStaffCode.trim() || null,
          department: newDepartment.trim() || null,
          designation: newDesignation.trim() || null,
        });
        toast.success('Staff account provisioned', `${newEmail} created as ${newRoleCode.replaceAll('_', ' ')}.`);
      }
      setCreateOpen(false);
      setProvisionError('');
      setNewEmail('');
      setNewPassword('');
      setNewFullName('');
      setNewPhone('');
      setNewStaffCode('');
      setNewDepartment('');
      setNewDesignation('');
      load();
    } catch (err) {
      setProvisionError(err.message);
      toast.error(provisionMode === 'promote' ? 'Assignment failed' : 'Provisioning failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openMetaModal = (member) => {
    const existing = staffMetaMap.get(member.id);
    setMetaTarget(member);
    setMetaStaffCode(existing?.staff_code || '');
    setMetaDept(existing?.department || '');
    setMetaDesig(existing?.designation || '');
    setMetaJoining(existing?.joining_date || '');
    setMetaNotes(existing?.notes || '');
  };

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    if (!metaTarget || !isAdmin) return;
    setSubmitting(true);
    try {
      await upsertStaffMetadata({
        userId: metaTarget.id,
        staffCode: metaStaffCode,
        department: metaDept,
        designation: metaDesig,
        joiningDate: metaJoining || null,
        notes: metaNotes,
      });
      toast.success('Staff profile saved', `${metaTarget.email} HR metadata updated.`);
      setMetaTarget(null);
      load();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOverrideChange = async (permId, effect) => {
    if (!overrideTarget || !isAdmin) return;
    try {
      await setUserPermissionOverride({
        userId: overrideTarget.id,
        permissionId: permId,
        effect: effect === 'inherit' ? 'clear' : effect,
        reason: overrideReason,
      });
      toast.success('Override saved', 'Per-staff permission updated cleanly.');
      load();
    } catch (err) {
      toast.error('Override failed', err.message);
    }
  };

  if (loading) return <LoadingState label="Loading staff and permissions..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PendingApprovalBanner
        title="RBAC Precedence & Least-Privilege Security"
        description="Effective permissions follow: Inactive Account -> None | Admin Role -> All | Explicit Deny Override > Explicit Grant Override > Role Permissions. Verify phase3_staff_setup.sql is executed in Supabase."
      />

      <Card
        title="Role & Permission Matrix"
        subtitle="Admin always retains full system access. Toggle role permissions below for Manager, Inventory Staff, and Order Staff."
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border-soft text-xs">
            <thead className="bg-surface-warm/70">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold uppercase tracking-wide text-ink-secondary">
                  Permission
                </th>
                <th className="px-3 py-2.5 text-left font-semibold uppercase tracking-wide text-ink-secondary">
                  Module
                </th>
                {staffRoles.map((r) => (
                  <th key={r.id} className="px-3 py-2.5 text-center font-semibold uppercase tracking-wide text-ink-secondary">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-soft">
              {permissions.map((perm) => (
                <tr key={perm.id} className="hover:bg-surface-ivory/60">
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-ink-primary">{perm.name}</p>
                    <p className="text-[11px] text-ink-muted font-mono">{perm.key}</p>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">{perm.module}</td>
                  {staffRoles.map((r) => {
                    const enabled = r.code === 'admin' || hasRolePerm(r.id, perm.id);
                    const isProposed = (PROPOSED_STAFF_MATRIX[r.code] || []).includes(perm.key);
                    return (
                      <td key={r.id} className="px-3 py-2.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <input
                            type="checkbox"
                            aria-label={`${r.name} ${perm.name}`}
                            checked={enabled}
                            disabled={!isAdmin || r.code === 'admin'}
                            onChange={() => handleTogglePerm(r, perm)}
                            className="h-4 w-4 accent-brand-forest cursor-pointer disabled:cursor-not-allowed"
                          />
                          {r.code !== 'admin' && isProposed && !enabled && (
                            <span className="text-[10px] text-brand-olive">Proposed</span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Staff Accounts & Onboarding"
        subtitle="Provision staff via deployed Edge Function (admin-staff-manage) or create Auth users in Supabase Dashboard and assign roles here."
        actions={
          isAdmin && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <UserPlus className="h-4 w-4" /> Provision Staff Account
            </Button>
          )
        }
      >
        <DataTable
          columns={[
            {
              key: 'full_name',
              label: 'Staff Member',
              render: (m) => {
                const meta = staffMetaMap.get(m.id);
                return (
                  <div>
                    <p className="font-semibold text-ink-primary">{m.full_name || 'Staff User'}</p>
                    <p className="text-xs text-ink-muted">{m.email}</p>
                    {meta && (meta.staff_code || meta.designation || meta.department) && (
                      <p className="text-[11px] text-brand-olive">
                        {[meta.staff_code, meta.department, meta.designation].filter(Boolean).join(' • ')}
                      </p>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'role',
              label: 'Assigned Role',
              render: (m) =>
                isAdmin && m.id !== user?.id ? (
                  <Select
                    aria-label={`Role for ${m.email}`}
                    value={m.role_id}
                    onChange={(e) => handleStaffChange(m, e.target.value, m.is_active)}
                    className="w-44"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Badge tone="forest">{m.roles?.name}</Badge>
                ),
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (m) => (
                <div className="flex items-center gap-2">
                  <Badge tone={m.is_active ? 'success' : 'danger'}>{m.is_active ? 'Active' : 'Inactive'}</Badge>
                  {isAdmin && m.id !== user?.id && (
                    <button
                      type="button"
                      onClick={() => handleStaffChange(m, m.role_id, !m.is_active)}
                      className="text-xs text-brand-forest hover:underline"
                    >
                      {m.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </div>
              ),
            },
            {
              key: 'controls',
              label: 'HR & Overrides',
              render: (m) => (
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && (
                    <Button size="sm" variant="outline" onClick={() => openMetaModal(m)}>
                      <UserCog className="h-3.5 w-3.5" /> HR Profile
                    </Button>
                  )}
                  {isAdmin && m.roles?.code !== 'admin' && (
                    <Button size="sm" variant="secondary" onClick={() => { setOverrideTarget(m); setOverrideReason(''); }}>
                      <KeyRound className="h-3.5 w-3.5" /> Overrides
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          rows={staffMembers}
          emptyTitle="No staff accounts found"
        />
      </Card>

      {/* Provision / Assign Staff Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setProvisionError('');
        }}
        title="Add Staff Member"
      >
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div className="flex rounded-editorial border border-border-soft bg-surface-ivory p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setProvisionMode('create');
                setProvisionError('');
              }}
              className={`flex-1 rounded-editorial px-3 py-2 transition-colors ${
                provisionMode === 'create'
                  ? 'bg-brand-forest text-surface-white font-semibold'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Create Staff + Assign Role
            </button>
            <button
              type="button"
              onClick={() => {
                setProvisionMode('promote');
                setProvisionError('');
              }}
              className={`flex-1 rounded-editorial px-3 py-2 transition-colors ${
                provisionMode === 'promote'
                  ? 'bg-brand-forest text-surface-white font-semibold'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Assign Existing Auth User
            </button>
          </div>

          {provisionMode === 'promote' ? (
            <p className="rounded-editorial border border-border-soft bg-surface-warm/60 p-2.5 text-xs text-ink-secondary">
              <strong>Step 1:</strong> Create the user in Supabase Dashboard &rarr; Authentication &rarr; Users &rarr; Add User (with Auto Confirm enabled).{' '}
              <strong>Step 2:</strong> Enter their email and staff details below.
            </p>
          ) : (
            <p className="rounded-editorial border border-border-soft bg-surface-warm/60 p-2.5 text-xs text-ink-secondary">
              Creates both the Supabase Auth login and Staff profile in one step. Requires <code>admin-staff-manage</code> Edge Function deployed via Supabase CLI.
            </p>
          )}

          {provisionError && (
            <div role="alert" className="rounded-editorial border border-status-error/30 bg-status-error/5 p-3 text-xs text-status-error">
              {provisionError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Full Name" htmlFor="new-st-name" required>
              <Input id="new-st-name" required value={newFullName} onChange={(e) => setNewFullName(e.target.value)} />
            </FormField>
            <FormField label="Staff Role" htmlFor="new-st-role" required>
              <Select id="new-st-role" value={newRoleCode} onChange={(e) => setNewRoleCode(e.target.value)}>
                <option value="order_staff">Order Staff</option>
                <option value="inventory_staff">Inventory Staff</option>
                <option value="manager">Manager</option>
              </Select>
            </FormField>
            <FormField label="Email" htmlFor="new-st-email" required>
              <Input id="new-st-email" type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </FormField>
            {provisionMode === 'create' && (
              <FormField label="Temporary Password" htmlFor="new-st-pass" required hint="Min 8 characters">
                <Input id="new-st-pass" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </FormField>
            )}
            <FormField label="Phone" htmlFor="new-st-phone">
              <Input id="new-st-phone" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
            </FormField>
            <FormField label="Staff Code" htmlFor="new-st-code">
              <Input id="new-st-code" value={newStaffCode} onChange={(e) => setNewStaffCode(e.target.value)} placeholder="BW-EMP-001" />
            </FormField>
            <FormField label="Department" htmlFor="new-st-dept">
              <Input id="new-st-dept" value={newDepartment} onChange={(e) => setNewDepartment(e.target.value)} placeholder="Fulfilment" />
            </FormField>
            <FormField label="Designation" htmlFor="new-st-desig">
              <Input id="new-st-desig" value={newDesignation} onChange={(e) => setNewDesignation(e.target.value)} placeholder="Order Executive" />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCreateOpen(false);
                setProvisionError('');
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {provisionMode === 'promote' ? 'Assign Staff Role' : 'Create Staff User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff HR Profile Modal */}
      <Modal open={Boolean(metaTarget)} onClose={() => setMetaTarget(null)} title={`HR Metadata — ${metaTarget?.full_name || metaTarget?.email || ''}`}>
        <form onSubmit={handleSaveMeta} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Staff Code" htmlFor="meta-code">
              <Input id="meta-code" value={metaStaffCode} onChange={(e) => setMetaStaffCode(e.target.value)} placeholder="BW-EMP-001" />
            </FormField>
            <FormField label="Joining Date" htmlFor="meta-join">
              <Input id="meta-join" type="date" value={metaJoining} onChange={(e) => setMetaJoining(e.target.value)} />
            </FormField>
            <FormField label="Department" htmlFor="meta-dept">
              <Input id="meta-dept" value={metaDept} onChange={(e) => setMetaDept(e.target.value)} />
            </FormField>
            <FormField label="Designation" htmlFor="meta-desig">
              <Input id="meta-desig" value={metaDesig} onChange={(e) => setMetaDesig(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Internal Admin Notes" htmlFor="meta-notes">
            <Textarea id="meta-notes" rows={2} value={metaNotes} onChange={(e) => setMetaNotes(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setMetaTarget(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Metadata</Button>
          </div>
        </form>
      </Modal>

      {/* Per-Staff Permission Overrides Modal */}
      <Modal
        open={Boolean(overrideTarget)}
        onClose={() => setOverrideTarget(null)}
        title={`Individual Overrides — ${overrideTarget?.full_name || overrideTarget?.email || ''}`}
      >
        {overrideTarget && (
          <div className="space-y-4">
            <FormField label="Audit Reason (optional)" htmlFor="ovr-reason">
              <Input
                id="ovr-reason"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Temporary shift coverage or explicit restriction..."
              />
            </FormField>
            <div className="max-h-96 overflow-y-auto divide-y divide-border-soft border border-border-soft rounded-editorial">
              {permissions.map((perm) => {
                const roleHas = hasRolePerm(overrideTarget.role_id, perm.id);
                const ovr = getUserOverride(overrideTarget.id, perm.id);
                return (
                  <div key={perm.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <div>
                      <p className="font-medium text-ink-primary">{perm.name}</p>
                      <p className="text-[11px] font-mono text-ink-muted">
                        {perm.key} (Role default: {roleHas ? 'Allow' : 'None'})
                      </p>
                    </div>
                    <Select
                      aria-label={`Override ${perm.key}`}
                      value={ovr}
                      onChange={(e) => handleOverrideChange(perm.id, e.target.value)}
                      className="w-36"
                    >
                      <option value="inherit">Inherit ({roleHas ? 'Allow' : 'None'})</option>
                      <option value="grant">Explicit Grant</option>
                      <option value="deny">Explicit Deny</option>
                    </Select>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
